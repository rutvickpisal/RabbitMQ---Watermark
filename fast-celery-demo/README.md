# Fast Celery Demo

## Overview

This repository contains a simple asynchronous PDF watermarking service built with:

- `FastAPI` for the HTTP API
- `Celery` for background task execution
- `RabbitMQ` as the Celery broker
- `Redis` as the Celery backend
- `pypdf` for PDF reading/writing
- `reportlab` for generating watermark pages

The service accepts PDF uploads, schedules a Celery task to watermark the document, and provides endpoints to query task status and download the completed watermarked PDF.

## Repository Structure

- `main.py` - FastAPI application that accepts uploads, validates files, saves the temporary PDF, and dispatches the watermarking task.
- `celery_worker.py` - Celery application and worker task definitions for generating the watermark and merging it into each PDF page.
- `uploads/` - Directory used to store incoming PDF uploads and output watermarked PDFs.

## Features

- Accepts only `.pdf` files
- Enforces a maximum upload size of 5 MB
- Uses Celery to perform watermarking in the background
- Returns a task ID for status polling
- Supports downloading the processed watermarked PDF after completion

## Prerequisites

Make sure the following services are running locally before starting the app:

- RabbitMQ
- Redis

Also install Python 3.11+ or any compatible Python 3 runtime.

## Dependencies

The project relies on these Python packages:

- `fastapi`
- `uvicorn`
- `celery`
- `pypdf`
- `reportlab`
- `redis`

If you want to install them manually, use:

```bash
python -m pip install fastapi uvicorn celery pypdf reportlab redis
```

## Setup and Run

1. Create and activate a virtual environment (recommended):

```bash
python -m venv venv
venv\Scripts\activate
```

2. Install dependencies:

```bash
python -m pip install fastapi uvicorn celery pypdf reportlab redis
```

3. Confirm RabbitMQ and Redis are running locally.

4. Start the Celery worker from the repository root:

```bash
celery -A celery_worker.celery_app worker --loglevel=info
```

5. Start the FastAPI server:

```bash
uvicorn main:app --reload
```

The API will be available at `http://127.0.0.1:8000`.

## API Endpoints

### 1. Upload and Watermark

- URL: `POST /upload-watermark/`
- Content type: `multipart/form-data`
- Form fields:
  - `file` - PDF file to watermark
  - `watermark_text` - watermark text to apply (default: `CONFIDENTIAL`)

Example `curl` request:

```bash
curl -X POST "http://127.0.0.1:8000/upload-watermark/" \
  -F "file=@path/to/document.pdf" \
  -F "watermark_text=CONFIDENTIAL"
```

Response:

- `message`: confirmation text
- `task_id`: Celery task ID
- `status_check_url`: endpoint to poll task status

### 2. Check Task Status

- URL: `GET /tasks/{task_id}`

Response fields:

- `task_id`
- `status`: Celery task status (`PENDING`, `STARTED`, `SUCCESS`, `FAILURE`, etc.)
- `download_url`: URL to download the watermarked PDF once the task is ready
- `result`: returned task payload when successful

### 3. Download Watermarked PDF

- URL: `GET /download/{task_id}`

This returns the final watermarked PDF as a file download if the task completed successfully.

## How It Works

1. `main.py` validates the uploaded file:
   - checks the `.pdf` extension
   - enforces a maximum file size of 5 MB

2. The uploaded file is saved to `uploads/`.

3. A Celery task is dispatched via `watermark_pdf_task.delay(...)`.

4. `celery_worker.py` creates a temporary watermark PDF overlay using `reportlab`.

5. The overlay is merged into every page of the uploaded PDF using `pypdf`.

6. The resulting watermarked PDF is written back to disk.

7. The original uploaded file and temporary watermark file are cleaned up.

## Notes and Recommendations

- The current broker URL is hardcoded to `amqp://guest:guest@localhost:5672//`.
- The Redis backend URL is hardcoded to `redis://localhost:6379/0`.
- The app stores uploaded and processed files under the `uploads/` directory.
- The task result contains:
  - `status`: always `SUCCESS` on success
  - `output_path`: path to the saved watermarked PDF
  - `filename`: output file name

## Security and Production Considerations

- This implementation is intended as a demo and not production hardened.
- Add authentication/authorization before exposing the upload or download endpoints.
- Use stronger file validation and avoid trust in the file extension alone.
- Consider handling duplicate upload filenames by generating unique names.
- Implement a cleanup policy for old files in `uploads/`.
- Use environment variables or configuration files for broker/backend URLs.

## Potential Improvements

- Add a `.env` or config loader for RabbitMQ and Redis connection strings.
- Add better error handling for failed Celery tasks.
- Add support for multiple watermark styles, positions, and opacity.
- Add a UI or Swagger/OpenAPI client usage examples.
- Add automated tests for the FastAPI routes and Celery task.

## File Summary

- `main.py` - FastAPI app, upload handling, task dispatch, status polling, and file download
- `celery_worker.py` - Celery app configuration and PDF watermarking worker task
- `uploads/` - storage directory for temporary and output PDF files

## Quick Start

```bash
python -m venv venv
venv\Scripts\activate
python -m pip install fastapi uvicorn celery pypdf reportlab redis
celery -A celery_worker.celery_app worker --loglevel=info
uvicorn main:app --reload
```

Then upload a PDF via `POST /upload-watermark/`, poll `/tasks/{task_id}`, and download from `/download/{task_id}`.
