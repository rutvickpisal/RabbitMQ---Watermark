import os
import shutil
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from celery.result import AsyncResult
from celery_worker import celery_app, watermark_pdf_task
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Async PDF Watermarker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

@app.post("/upload-watermark/")
async def upload_and_watermark(
    file: UploadFile = File(...),
    watermark_text: str = Form("CONFIDENTIAL")
):
    # 1. Validate File Extension
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    # 2. Validate File Size (Max 5MB)
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds maximum limit of 5MB.")

    # 3. Save uploaded file temporarily on server
    temp_input_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(temp_input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # 4. Dispatch job to Celery via RabbitMQ
    task = watermark_pdf_task.delay(temp_input_path, watermark_text)

    return {
        "message": "File uploaded successfully. Processing started.",
        "task_id": task.id,
        "status_check_url": f"/tasks/{task.id}"
    }

@app.get("/tasks/{task_id}")
def get_task_status(task_id: str):
    task_result = AsyncResult(task_id, app=celery_app)
    
    response = {
        "task_id": task_id,
        "status": task_result.status,
        "download_url": f"/download/{task_id}" if task_result.ready() else None
    }
    
    if task_result.ready() and task_result.successful():
        response["result"] = task_result.result
        
    return response

@app.get("/download/{task_id}")
def download_file(task_id: str):
    task_result = AsyncResult(task_id, app=celery_app)
    
    if not task_result.ready() or task_result.status != "SUCCESS":
        raise HTTPException(status_code=400, detail="File is not ready or task failed.")

    output_path = task_result.result.get("output_path")
    filename = task_result.result.get("filename")

    if not os.path.exists(output_path):
        raise HTTPException(status_code=44, detail="File not found on server.")

    return FileResponse(path=output_path, filename=filename, media_type="application/pdf")