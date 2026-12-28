
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    Text,
    DateTime,
    ForeignKey,
    JSON,
    func,
)
from sqlalchemy.orm import relationship

from app.database.database import Base


# --------------------------------------------------
# 1. PROJECTS
# --------------------------------------------------

class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    location = Column(String(300), nullable=True)
    status = Column(String(50), default="active")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    media_files = relationship(
        "MediaFile", back_populates="project",
        cascade="all, delete-orphan"
    )
    analyses = relationship(
        "Analysis", back_populates="project",
        cascade="all, delete-orphan"
    )
    site_risks = relationship(
        "SiteRisk", back_populates="project",
        cascade="all, delete-orphan"
    )
    reports = relationship(
        "Report", back_populates="project",
        cascade="all, delete-orphan"
    )
    alerts = relationship(
        "Alert", back_populates="project",
        cascade="all, delete-orphan"
    )


# --------------------------------------------------
# 2. MEDIA FILES
# --------------------------------------------------

class MediaFile(Base):
    __tablename__ = "media_files"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False)
    media_type = Column(String(30), nullable=False)  # image / video
    storage_path = Column(Text, nullable=False)
    file_size = Column(Integer, nullable=True)
    duration_seconds = Column(Float, nullable=True)
    status = Column(String(50), default="uploaded")
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="media_files")
    analyses = relationship(
        "Analysis", back_populates="media_file",
        cascade="all, delete-orphan"
    )


# --------------------------------------------------
# 3. ANALYSES
# --------------------------------------------------

class Analysis(Base):
    __tablename__ = "analyses"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    media_file_id = Column(
        Integer, ForeignKey("media_files.id"), nullable=False, index=True
    )
    frames = relationship(
        "VideoFrame",
        back_populates="analysis",
        cascade="all, delete-orphan"
    )
    analysis_type = Column(String(50), nullable=False)
    status = Column(String(50), default="completed")
    risk_score = Column(Float, nullable=True)
    risk_level = Column(String(50), nullable=True)
    total_detections = Column(Integer, default=0)
    result_data = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="analyses")
    media_file = relationship("MediaFile", back_populates="analyses")
    detections = relationship(
        "Detection", back_populates="analysis",
        cascade="all, delete-orphan"
    )


# --------------------------------------------------
# 4. DETECTIONS
# --------------------------------------------------

class Detection(Base):
    __tablename__ = "detections"

    id = Column(Integer, primary_key=True, index=True)
    analysis_id = Column(
        Integer, ForeignKey("analyses.id"), nullable=False, index=True
    )
    class_id = Column(Integer, nullable=True)
    class_name = Column(String(100), nullable=False)
    confidence = Column(Float, nullable=False)
    bounding_box = Column(JSON, nullable=True)
    timestamp_seconds = Column(Float, nullable=True)
    frame_path = Column(Text, nullable=True)

    analysis = relationship("Analysis", back_populates="detections")


# --------------------------------------------------
# 5. SITE RISKS
# --------------------------------------------------

class SiteRisk(Base):
    __tablename__ = "site_risks"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    hazard_type = Column(String(100), nullable=False)
    severity = Column(String(50), nullable=False)
    confidence = Column(Float, nullable=True)
    description = Column(Text, nullable=True)
    recommendation = Column(Text, nullable=True)
    timestamp_seconds = Column(Float, nullable=True)
    verification_status = Column(
        String(50), default="requires_human_verification"
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="site_risks")


# --------------------------------------------------
# 6. SAFETY INCIDENTS
# --------------------------------------------------

class SafetyIncident(Base):
    __tablename__ = "safety_incidents"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    incident_type = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    severity = Column(String(50), nullable=True)
    incident_time = Column(DateTime(timezone=True), nullable=True)
    verification_status = Column(String(50), default="unverified")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# --------------------------------------------------
# 7. PPE VIOLATIONS
# --------------------------------------------------

class PPEViolation(Base):
    __tablename__ = "ppe_violations"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    analysis_id = Column(
        Integer, ForeignKey("analyses.id"), nullable=True
    )
    violation_type = Column(String(100), nullable=False)
    confidence = Column(Float, nullable=True)
    timestamp_seconds = Column(Float, nullable=True)
    verification_status = Column(
        String(50), default="requires_human_verification"
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# --------------------------------------------------
# 8. COMPLIANCE CHECKS (FUTURE MILESTONE)
# --------------------------------------------------

class ComplianceCheck(Base):
    __tablename__ = "compliance_checks"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    regulation_name = Column(String(200), nullable=True)
    check_description = Column(Text, nullable=True)
    status = Column(String(50), default="pending")
    findings = Column(JSON, nullable=True)
    checked_at = Column(DateTime(timezone=True), server_default=func.now())


# --------------------------------------------------
# 9. INSURANCE CASES (FUTURE MILESTONE)
# --------------------------------------------------

class InsuranceCase(Base):
    __tablename__ = "insurance_cases"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    case_type = Column(String(100), nullable=True)
    claim_reference = Column(String(150), nullable=True)
    estimated_exposure = Column(Float, nullable=True)
    severity = Column(String(50), nullable=True)
    status = Column(String(50), default="pending")
    details = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# --------------------------------------------------
# 10. REPORTS
# --------------------------------------------------

class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    assessment_id = Column(
        Integer,
        ForeignKey("construction_risk_assessments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    report_type = Column(String(100), nullable=False)
    file_path = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    generated_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="reports")
    assessment = relationship("ConstructionRiskAssessment")


# --------------------------------------------------
# 11. ALERTS
# --------------------------------------------------

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer, ForeignKey("projects.id"), nullable=False, index=True
    )
    alert_type = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String(50), nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="alerts")


# --------------------------------------------------
# 12. VIDEO FRAMES
# --------------------------------------------------

class VideoFrame(Base):
    __tablename__ = "video_frames"

    id = Column(Integer, primary_key=True, index=True)

    analysis_id = Column(
        Integer,
        ForeignKey("analyses.id"),
        nullable=False,
        index=True
    )

    frame_number = Column(Integer, nullable=False)
    timestamp_seconds = Column(Float, nullable=False)
    frame_path = Column(Text, nullable=False)
    detection_count = Column(Integer, default=0)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    analysis = relationship(
        "Analysis",
        back_populates="frames"
    )

class ConstructionRiskAssessment(Base):
    __tablename__ = "construction_risk_assessments"

    id = Column(Integer, primary_key=True, index=True)

    project_id = Column(
        Integer,
        ForeignKey("projects.id"),
        nullable=False,
        index=True
    )

    risk_score = Column(Float, nullable=False)
    risk_level = Column(String, nullable=False)

    site_risk_result = Column(JSON, nullable=True)
    safety_result = Column(JSON, nullable=False)
    compliance_result = Column(JSON, nullable=False)
    insurance_result = Column(JSON, nullable=False)

    recommendations = Column(JSON, nullable=True)

    assessment_status = Column(
        String,
        default="requires_human_verification"
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    project = relationship("Project")


class CorrectiveAction(Base):
    __tablename__ = "corrective_actions"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(
        Integer,
        ForeignKey("projects.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    finding_type = Column(String(50), nullable=False)
    finding_id = Column(Integer, nullable=True)
    assessment_id = Column(
        Integer,
        ForeignKey(
            "construction_risk_assessments.id",
            ondelete="SET NULL",
        ),
        nullable=True,
        index=True,
    )
    alert_id = Column(
        Integer,
        ForeignKey("alerts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    severity = Column(String(50), nullable=True)
    status = Column(String(30), nullable=False, default="pending")
    source_key = Column(String(255), nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
    )
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
    )
    completed_at = Column(DateTime(timezone=True), nullable=True)