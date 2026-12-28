# Build Sure AI

AI-Powered Construction Risk Intelligence Platform

Build Sure AI is an AI-based construction-site monitoring and risk assessment platform that combines computer vision, safety analytics, compliance monitoring, and insurance risk assessment.

## Features

- YOLO-based construction object detection.
- PPE and safety violation monitoring.
- Construction compliance assessment.
- Site risk intelligence and scoring.
- Insurance risk assessment.
- Project and media management.
- Video frame extraction and verification.
- PDF report generation and analytics dashboard.

## Technology Stack

- Frontend: Next.js, React, TypeScript, Tailwind CSS.
- Backend: Python, FastAPI.
- Database: PostgreSQL, SQLAlchemy.
- Computer Vision: YOLO, Ultralytics, OpenCV, NumPy.
- Video Processing: imageio-ffmpeg.
- Reporting: ReportLab.

## Project Structure

- backend/ - FastAPI backend, AI agents, detection, database and risk engine.
- frontend-next/ - Next.js frontend application.
- datasets/ - Dataset resources.
- documentation/ - Project documentation.
- models/ - Additional model resources.

## Prerequisites

- Python 3.11
- Node.js and npm
- PostgreSQL
- Git

## Setup Instructions

### 1. Clone the repository

    git clone https://github.com/Shashank14105/Build-Sure-AI.git
    cd Build-Sure-AI

### 2. Backend Setup

    cd backend
    python -m venv .venv

Activate the environment in PowerShell:

    .\.venv\Scripts\Activate.ps1

Install dependencies:

    pip install -r requirements.txt

Create the environment file:

    Copy-Item .env.example .env

Configure your PostgreSQL credentials in backend/.env.

Create a PostgreSQL database named construct_nexus_iq.

Initialize database tables:

    python -m app.database.init_db

Start the backend:

    uvicorn app.main:app --reload

Backend: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

### 3. Frontend Setup

Open another terminal:

    cd frontend-next
    npm install

Create the environment file:

    Copy-Item .env.example .env.local

Configure:

    NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000

Start the frontend:

    npm run dev

Frontend: http://localhost:3000

## Environment and Security

- Never commit actual environment files or database credentials.
- Use the provided .env.example files as templates.
- The YOLO model backend/yolo11n.pt is included.
- Generated files, virtual environments and build artifacts are excluded through .gitignore.

## Development Status

This project is under active development.

## License

See the LICENSE file.
