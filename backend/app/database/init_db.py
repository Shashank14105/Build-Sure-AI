
from app.database.database import engine, Base

# Import ALL models so SQLAlchemy registers their tables.
from app.database.models import (
    Project,
    MediaFile,
    Analysis,
    Detection,
    SiteRisk,
    SafetyIncident,
    PPEViolation,
    ComplianceCheck,
    InsuranceCase,
    Report,
    Alert,
    VideoFrame,
    ConstructionRiskAssessment,
    CorrectiveAction,
)


def init_db():
    print("Connecting to PostgreSQL...")

    Base.metadata.create_all(bind=engine)

    print("Database tables created successfully!")
    print("\nRegistered tables:")

    for table_name in Base.metadata.tables.keys():
        print(f"- {table_name}")


if __name__ == "__main__":
    init_db()
