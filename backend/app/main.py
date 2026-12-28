
import cv2
import numpy as np
import uuid
import shutil
import subprocess
import imageio_ffmpeg
import os

from pathlib import Path

from fastapi import (
    FastAPI,
    UploadFile,
    File,
    Form,
    HTTPException,
    Depends,
)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.api.compliance import router as compliance_router
from app.api.insurance import router as insurance_router
from app.api.risk_intelligence import router as risk_intelligence_router
from sqlalchemy.orm import Session
from app.api.reports import router as reports_router
from app.api.analysis_history import router as analysis_history_router
from app.database.database import get_db
from app.database.models import (
    Project,
    MediaFile,
    Analysis,
    Detection,
    SiteRisk,
    VideoFrame,
    PPEViolation,
    Alert,
)
from app.api.frames import router as frames_router
from app.api.projects import router as projects_router
from app.agents.site_risk_agent import SiteRiskAgent
from app.detection.object_detector import ObjectDetector
from app.detection.visualizer import DetectionVisualizer
from app.risk_engine.processing.video_processor import VideoProcessor
from app.api.dashboard import router as dashboard_router
from app.api.safety import router as safety_router
from app.api.corrective_actions import router as corrective_actions_router
from app.agents.safety_agent import SafetyAgent
# ==================================================
# DIRECTORIES
# ==================================================

BASE_DIR = Path(__file__).resolve().parent.parent

UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "outputs"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# ==================================================
# FASTAPI CONFIGURATION
# ==================================================

app = FastAPI(
    title="BUILD SURE AI",
    description="AI Construction Risk Intelligence Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000",
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(analysis_history_router)
app.include_router(projects_router)
app.include_router(frames_router)
app.include_router(reports_router)
app.include_router(dashboard_router)
app.include_router(safety_router)
app.include_router(corrective_actions_router)
app.include_router(compliance_router, prefix="/api")
app.include_router(insurance_router, prefix="/api")
app.include_router(risk_intelligence_router, prefix="/api")
app.mount(
    "/outputs",
    StaticFiles(directory=OUTPUT_DIR),
    name="outputs"
)


# ==================================================
# YOLO MODEL
# ==================================================

_detector = None


def get_detector():
    global _detector

    if _detector is None:
        _detector = ObjectDetector()

    return _detector


# ==================================================
# DATABASE HELPERS
# ==================================================

def get_project_or_404(project_id: int, db: Session):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found."
        )

    return project



def save_analysis_to_database(
    db: Session,
    project_id: int,
    media_id: int,
    analysis_type: str,
    detections: list,
    risk_result: dict,
    safety_result: dict = None,
):
    """
    Save analysis, YOLO detections, construction risks,
    PPE violations and safety alerts.
    Returns the saved Analysis object.
    """

    # 1. Combine construction risk and safety results.
    combined_result = {
        **risk_result,
        "safety_analysis": safety_result or {},
    }

    # 2. Save analysis.
    analysis = Analysis(
        project_id=project_id,
        media_file_id=media_id,
        analysis_type=analysis_type,
        status="completed",
        risk_score=risk_result.get("risk_score"),
        risk_level=risk_result.get("risk_level"),
        total_detections=len(detections),
        result_data=combined_result,
    )

    db.add(analysis)
    db.flush()

    # 3. Save individual YOLO detections.
    for item in detections:
        detection = Detection(
            analysis_id=analysis.id,
            class_id=item.get("class_id"),
            class_name=item.get("class_name", "Unknown"),
            confidence=float(item.get("confidence", 0)),
            bounding_box=item.get("bbox"),
            timestamp_seconds=item.get("timestamp"),
        )

        db.add(detection)

    # 4. Match recommendations to their hazards.
    recommendations = {
        item.get("hazard"): item
        for item in risk_result.get("recommendations", [])
    }

    # 5. Save construction risk findings.
    for finding in risk_result.get("findings", []):
        hazard = finding.get("hazard", "Unknown")
        recommendation = recommendations.get(hazard, {})

        risk = SiteRisk(
            project_id=project_id,
            hazard_type=hazard,
            severity=recommendation.get(
                "priority", "Unverified"
            ),
            confidence=finding.get("confidence"),
            description=(
                "AI-generated finding. "
                f"Risk contribution: "
                f"{finding.get('risk_contribution', 0)}"
            ),
            recommendation=recommendation.get("action"),
            timestamp_seconds=finding.get("timestamp"),
            verification_status="requires_human_verification",
        )

        db.add(risk)

    # 6. Save Safety Agent PPE violations.
    if safety_result:
        for violation in safety_result.get("violations", []):

            ppe_violation = PPEViolation(
                project_id=project_id,
                analysis_id=analysis.id,
                violation_type=violation["violation_type"],
                confidence=violation.get("confidence"),
                timestamp_seconds=item.get("timestamp"),
                verification_status="requires_human_verification",
            )

            db.add(ppe_violation)

        # 7. Save safety alerts.
        for candidate in safety_result.get(
            "alert_candidates", []
        ):

            alert = Alert(
                project_id=project_id,
                alert_type=candidate.get(
                    "alert_type", "PPE Violation"
                ),
                message=candidate["message"],
                severity=candidate.get("severity"),
                is_read=False,
            )

            db.add(alert)

    db.flush()

    return analysis



# ==================================================
# BASIC ENDPOINTS
# ==================================================

@app.get("/")
def home():
    return {
        "message": "BUILD SURE AI API is running",
        "status": "online"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# ==================================================
# IMAGE ANALYSIS
# ==================================================

@app.post("/api/analyze/image")
async def analyze_image(
    project_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):

    allowed_extensions = {".jpg", ".jpeg", ".png"}
    extension = Path(file.filename or "").suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, JPEG and PNG images are supported."
        )

    job_id = uuid.uuid4().hex

    # Project-wise directories.
    project_upload_dir = UPLOAD_DIR / str(project_id)
    project_output_dir = OUTPUT_DIR / str(project_id)

    original_path = project_upload_dir / f"{job_id}{extension}"
    output_path = project_output_dir / f"{job_id}_annotated.jpg"

    saved = False

    try:
        # Validate project.
        get_project_or_404(project_id, db)

        project_upload_dir.mkdir(parents=True, exist_ok=True)
        project_output_dir.mkdir(parents=True, exist_ok=True)

        # Read image with a 15 MB limit.
        contents = await file.read(15 * 1024 * 1024 + 1)

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="Uploaded image is empty."
            )

        if len(contents) > 15 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Image exceeds the 15 MB limit."
            )

        # Preserve original image.
        original_path.write_bytes(contents)

        # Decode image.
        image_array = np.frombuffer(
            contents,
            dtype=np.uint8
        )

        image = cv2.imdecode(
            image_array,
            cv2.IMREAD_COLOR
        )

        if image is None:
            raise HTTPException(
                status_code=400,
                detail="Invalid or unreadable image."
            )

        image_height, image_width = image.shape[:2]

        # Run YOLO detection.
        detections = get_detector().detect(image)

        # Draw class-specific bounding boxes.
        annotated_image = DetectionVisualizer.draw(
            image,
            detections
        )

        # Save annotated image.
        if not cv2.imwrite(
            str(output_path),
            annotated_image
        ):
            raise RuntimeError(
                "Could not save annotated image."
            )

        # Generate risk analysis.
        risk_result = SiteRiskAgent().analyze(detections)

        # Store annotated output information.
        risk_result["media_outputs"] = {
            "annotated_image_path": str(
                output_path.relative_to(BASE_DIR)
            )
        }

        # Save media metadata.
        media = MediaFile(
            project_id=project_id,
            original_filename=file.filename or original_path.name,
            stored_filename=original_path.name,
            media_type="image",
            storage_path=str(
                original_path.relative_to(BASE_DIR)
            ),
            file_size=len(contents),
            status="analyzed",
        )

        db.add(media)
        db.flush()

        # Run Safety Agent on actual image detections.
        safety_agent = SafetyAgent()

        safety_result = safety_agent.analyze(detections)

        analysis = save_analysis_to_database(
            db=db,
            project_id=project_id,
            media_id=media.id,
            analysis_type="image",
            detections=detections,
            risk_result=risk_result,
            safety_result=safety_result,
        )

        db.commit()
        saved = True

        return {
            "job_id": job_id,
            "project_id": project_id,
            "media_id": media.id,
            "analysis_id": analysis.id,
            "media_type": "image",
            "image_name": file.filename,
            "image_width": image_width,
            "image_height": image_height,
            "total_detections": len(detections),
            "detections": detections,
            "risk_analysis": risk_result,
            "annotated_image_url": (
                f"/outputs/{project_id}/{output_path.name}"
            ),
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Image analysis failed: {str(error)}"
        )

    finally:
        if not saved:
            for path in [original_path, output_path]:
                if path.exists():
                    path.unlink()

        await file.close()


# ==================================================
# VIDEO ANALYSIS
# ==================================================

@app.post("/api/analyze/video")
def analyze_video(
    project_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):

    allowed_extensions = {
        ".mp4",
        ".avi",
        ".mov",
        ".mkv"
    }

    extension = Path(file.filename or "").suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Unsupported video format."
        )

    job_id = uuid.uuid4().hex

    # Project-wise directories.
    project_upload_dir = UPLOAD_DIR / str(project_id)
    project_output_dir = OUTPUT_DIR / str(project_id)

    input_path = project_upload_dir / f"{job_id}{extension}"

    output_path = (
        project_output_dir / f"{job_id}_annotated.mp4"
    )

    h264_path = (
        project_output_dir / f"{job_id}_annotated_h264.mp4"
    )

    frame_dir = (
        project_output_dir / f"{output_path.stem}_frames"
    )

    saved = False

    try:
        # Validate project.
        get_project_or_404(project_id, db)

        project_upload_dir.mkdir(parents=True, exist_ok=True)
        project_output_dir.mkdir(parents=True, exist_ok=True)

        # Preserve original video.
        with input_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        file_size = input_path.stat().st_size

        if file_size == 0:
            raise HTTPException(
                status_code=400,
                detail="Uploaded video is empty."
            )

        # --------------------------------------------------
        # STEP 1: YOLO VIDEO PROCESSING
        # --------------------------------------------------

        video_processor = VideoProcessor(
            detector=get_detector()
        )

        video_result = video_processor.process_video(
            str(input_path),
            str(output_path)
        )

        # --------------------------------------------------
        # STEP 2: H.264 CONVERSION
        # --------------------------------------------------

        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

        subprocess.run(
            [
                ffmpeg,
                "-y",
                "-i", str(output_path),
                "-c:v", "libx264",
                "-preset", "ultrafast",
                "-crf", "23",
                "-pix_fmt", "yuv420p",
                "-movflags", "+faststart",
                "-an",
                str(h264_path)
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )

        # --------------------------------------------------
        # STEP 3: RISK ANALYSIS
        # --------------------------------------------------

        detections = video_result["detections"]

        risk_result = SiteRiskAgent().analyze(
            detections
        )

        # --------------------------------------------------
        # STEP 3.1: SAFETY AGENT ANALYSIS
        # --------------------------------------------------

        safety_agent = SafetyAgent()

        safety_result = safety_agent.analyze(detections)

        # --------------------------------------------------
        # STEP 4: PREPARE FRAME METADATA
        # --------------------------------------------------

        annotated_frames = []

        for frame in video_result["annotated_frames"]:

            frame_path = Path(frame["image"]).resolve()

            annotated_frames.append({
                "timestamp": frame["timestamp"],
                "image_url": (
                    f"/outputs/{project_id}/"
                    f"{frame_dir.name}/"
                    f"{frame_path.name}"
                ),
                "detection_count": frame["detection_count"],
            })

        # Store annotated video and frame information
        # inside the analysis JSON result.
        risk_result["media_outputs"] = {
            "annotated_video_path": str(
                h264_path.relative_to(BASE_DIR)
            ),
            "annotated_frames": annotated_frames,
        }

        # --------------------------------------------------
        # STEP 5: SAVE MEDIA METADATA
        # --------------------------------------------------

        media = MediaFile(
            project_id=project_id,
            original_filename=file.filename or input_path.name,
            stored_filename=input_path.name,
            media_type="video",
            storage_path=str(
                input_path.relative_to(BASE_DIR)
            ),
            file_size=file_size,
            duration_seconds=video_result["duration_seconds"],
            status="analyzed",
        )

        db.add(media)
        db.flush()

        # --------------------------------------------------
        # STEP 6: SAVE ANALYSIS AND DETECTIONS
        # --------------------------------------------------

        analysis = save_analysis_to_database(
            db=db,
            project_id=project_id,
            media_id=media.id,
            analysis_type="video",
            detections=detections,
            risk_result=risk_result,
            safety_result=safety_result,
        )

        # --------------------------------------------------
        # STEP 7: SAVE VIDEO FRAME METADATA
        # --------------------------------------------------

        for frame_number, frame in enumerate(
            video_result["annotated_frames"]
        ):

            frame_path = Path(
                frame["image"]
            ).resolve()

            video_frame = VideoFrame(
                analysis_id=analysis.id,
                frame_number=frame_number,
                timestamp_seconds=float(
                    frame["timestamp"]
                ),
                frame_path=str(
                    frame_path.relative_to(BASE_DIR)
                ),
                detection_count=frame["detection_count"],
            )

            db.add(video_frame)

        # Commit media, analysis, detections,
        # risks and frames together.
        db.commit()
        saved = True

        # --------------------------------------------------
        # STEP 8: RETURN API RESPONSE
        # --------------------------------------------------

        return {
            "job_id": job_id,
            "project_id": project_id,
            "media_id": media.id,
            "analysis_id": analysis.id,
            "video_name": file.filename,
            "duration_seconds": video_result["duration_seconds"],
            "processed_frames": video_result["processed_frames"],
            "total_detections": video_result["total_detections"],
            "class_counts": video_result["class_counts"],
            "risk_analysis": risk_result,
            "video_codec": "H.264",
            "annotated_video_url": (
                f"/outputs/{project_id}/{h264_path.name}"
            ),
            "annotated_frames": annotated_frames,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Video analysis failed: {str(error)}"
        )

    finally:
        # Remove incomplete files only.
        # Successful original videos and outputs are retained.
        if not saved:
            for path in [
                input_path,
                output_path,
                h264_path,
            ]:
                if path.exists():
                    path.unlink()

            if frame_dir.exists():
                shutil.rmtree(frame_dir, ignore_errors=True)

        file.file.close()
