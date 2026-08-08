import os
from celery import Celery
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter

celery_app = Celery(
    "tasks",
    broker="amqp://guest:guest@localhost:5672//",
    backend="redis://localhost:6379/0"
)

def create_watermark_layer(text: str, output_path: str):
    """Generates a temporary transparent PDF containing just the watermark text."""
    c = canvas.Canvas(output_path, pagesize=letter)
    c.setFont("Helvetica-Bold", 36)
    c.setFillColorRGB(0.5, 0.5, 0.5, alpha=0.3)  # Semi-transparent gray
    c.saveState()
    c.translate(300, 400)
    c.rotate(45)
    c.drawCentredString(0, 0, text)
    c.restoreState()
    c.save()

@celery_app.task(name="watermark_pdf_task")
def watermark_pdf_task(input_path: str, watermark_text: str):
    output_path = input_path.replace(".pdf", "_watermarked.pdf")
    temp_watermark_path = f"temp_wm_{os.path.basename(input_path)}"

    # 1. Generate the watermark page overlay
    create_watermark_layer(watermark_text, temp_watermark_path)
    watermark_obj = PdfReader(temp_watermark_path).pages[0]

    reader = PdfReader(input_path)
    writer = PdfWriter()

    # 2. Iterate through each page and merge the watermark overlay
    for page in reader.pages:
        page.merge_page(watermark_obj)
        writer.add_page(page)

    # 3. Write out the final watermarked PDF
    with open(output_path, "wb") as f:
        writer.write(f)

    # Cleanup temporary files
    if os.path.exists(temp_watermark_path):
        os.remove(temp_watermark_path)
    if os.path.exists(input_path):
        os.remove(input_path)

    return {
        "status": "SUCCESS",
        "output_path": output_path,
        "filename": os.path.basename(output_path)
    }