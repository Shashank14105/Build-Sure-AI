

# Buil Sure AI
### AI-Powered Construction Safety Monitoring & Risk Intelligence Platform

Buil Sure AI is an AI-assisted construction-site monitoring and risk intelligence platform that combines computer vision, safety analysis, compliance assessment, insurance risk indicators, human verification, analytics, and automated PDF reporting.

The platform is designed to help construction teams identify potential hazards, review safety findings, understand project-level risks, and maintain structured reporting records.

---

## Table of Contents

1. [Overview](#1-overview)
2. [System Architecture](#2-system-architecture)
3. [Milestones and Agent Capabilities](#3-milestones-and-agent-capabilities)
4. [Composite Risk Scoring Model](#4-composite-risk-scoring-model)
5. [Dashboard Walkthrough — 13 Functional Areas](#5-dashboard-walkthrough--13-functional-areas)
6. [Quick Start](#6-quick-start)
7. [Optional Integrations and Environment Configuration](#7-optional-integrations-and-environment-configuration)
8. [Automated Verification](#8-automated-verification)
9. [Project Structure](#9-project-structure)
10. [Tech Stack](#10-tech-stack)
11. [Security, Honest Scope and Limitations](#11-security-honest-scope-and-limitations)
12. [License](#12-license)
13. [Author](#13-author)

---

## 1. Overview

Construction sites involve multiple interconnected risks:

- Unsafe working conditions and environmental hazards.
- Missing or incorrectly used Personal Protective Equipment (PPE).
- Inconsistent safety inspections and compliance records.
- Insurance exposure and incident-related risks.
- Fragmented reporting and delayed risk assessments.

Buil Sure AI addresses these challenges through a unified platform that processes construction-site media, identifies potential hazards, evaluates risk indicators, and presents findings through an interactive dashboard.

### Core Capabilities

- **AI-based Detection:** YOLO11n-powered object detection for construction-site images and video.
- **Video Processing:** Frame extraction and annotated video generation using OpenCV and FFmpeg.
- **Risk Assessment:** Preliminary risk classification and consolidated project risk intelligence.
- **Specialized Agents:** Site Risk, Safety, Compliance, Insurance, and Reporting agents.
- **Human Verification:** Review and acknowledgement workflows for safety findings.
- **Analytics:** Project statistics, risk trends, and historical comparisons.
- **PDF Reporting:** Generate, store, retrieve, and download structured construction risk reports.

### Project Objectives

1. Improve visibility into potential construction-site hazards.
2. Support proactive worker-safety monitoring.
3. Consolidate risk indicators across different assessment domains.
4. Improve traceability through historical records and reports.
5. Keep human reviewers involved in important safety decisions.

---

## 2. System Architecture

Buil Sure AI follows a frontend-backend-database architecture with specialized analysis modules.

### High-Level Architecture

```mermaid
flowchart TD
    A["Construction Site Image / Video"] --> B["Next.js Frontend"]
    B --> C["FastAPI REST API"]

    C --> D["Media Processing"]
    D --> E["OpenCV / FFmpeg"]
    E --> F["YOLO11n Detection"]

    F --> G["Detection Results"]
    G --> H["Risk Scoring Engine"]
    H --> I["Recommendation Engine"]

    I --> J["Specialized Risk Agents"]
    J --> J1["Site Risk Agent"]
    J --> J2["Safety Agent"]
    J --> J3["Compliance Agent"]
    J --> J4["Insurance Agent"]

    J1 --> K["Construction Risk Intelligence"]
    J2 --> K
    J3 --> K
    J4 --> K

    K --> L["Human Verification"]
    L --> M["PostgreSQL Database"]

    M --> N["Analytics Dashboard"]
    M --> O["Reporting Agent"]
    O --> P["PDF Report Generation"]
    P --> Q["Report History and Downloads"]
```

### Processing Workflow

| Stage | Component | Responsibility |
|---|---|---|
| 1 | Frontend | Project management and media uploads |
| 2 | FastAPI | API requests and application orchestration |
| 3 | OpenCV / FFmpeg | Image and video processing |
| 4 | YOLO11n | Object and hazard-related detection |
| 5 | Risk Engine | Preliminary risk scoring |
| 6 | Specialized Agents | Domain-specific risk assessment |
| 7 | Recommendation Engine | Corrective-action suggestions |
| 8 | Human Verification | Review and verification of findings |
| 9 | PostgreSQL | Persistent project and assessment records |
| 10 | Analytics and Reporting | Visualization and PDF generation |

### Architectural Principles

- Modular backend organization.
- Separation of API, service, agent, and database responsibilities.
- Persistent project-level assessment history.
- Human-in-the-loop verification.
- Reusable risk assessment and reporting components.

---

## 3. Milestones and Agent Capabilities

The project is organized into four development milestones.

<details>
<summary><strong>Milestone 1 — Site Risk Monitoring and Hazard Detection</strong></summary>

**Objective:** Establish the computer-vision foundation for construction-site monitoring.

**Implemented capabilities:**

- YOLO11n-based object detection.
- Construction-site image and video processing.
- Detection visualization and annotated outputs.
- Preliminary hazard risk classification.
- Risk scoring and corrective-action recommendations.
- Site monitoring interface.
- Initial project analytics.

**Key components:**

- Object Detector
- Video Processor
- Risk Scoring Engine
- Recommendation Engine

**Outcome:** A working foundation for identifying potential construction-site hazards from uploaded media.

</details>

<details>
<summary><strong>Milestone 2 — Safety Intelligence and Worker Protection</strong></summary>

**Objective:** Extend hazard detection into worker-safety monitoring.

**Implemented capabilities:**

- Safety Agent.
- PPE-related detection analysis.
- Safety findings and violation records.
- Safety alerts and corrective actions.
- Safety analytics.
- Human Verification Centre.
- Alert acknowledgement support.

**Safety Agent responsibilities:**

- Analyze PPE-related findings.
- Identify potential worker-safety concerns.
- Prioritize safety observations.
- Generate recommendations for review.

**Outcome:** A structured safety-monitoring workflow with human review.

</details>

<details>
<summary><strong>Milestone 3 — Compliance and Insurance Intelligence</strong></summary>

**Objective:** Extend risk analysis beyond visual hazards into compliance and insurance-related indicators.

**Implemented capabilities:**

**Compliance Agent**
- Evaluate configured construction safety requirements.
- Assess PPE and site-safety compliance indicators.
- Identify missing compliance requirements.
- Generate compliance findings and recommendations.

**Insurance Agent**
- Assess insurance exposure indicators.
- Evaluate incident severity and risk information.
- Analyze claim-related risk indicators.
- Generate preliminary insurance risk assessments.

**Additional capabilities:**
- Compliance service and API integration.
- Insurance service and API integration.
- Integration with the broader project risk assessment.

**Outcome:** Compliance and insurance information becomes part of the consolidated project risk assessment.

</details>

<details>
<summary><strong>Milestone 4 — Reporting Intelligence and Risk Consolidation</strong></summary>

**Objective:** Bring the individual assessment domains together and improve reporting, traceability, and historical analysis.

**Implemented capabilities:**

**Reporting Agent**
- Collect assessment outputs.
- Aggregate risk summaries.
- Organize recommendations.
- Prepare structured report information.

**Construction Risk Intelligence Engine**
- Consolidate site risk, safety, compliance, and insurance outputs.
- Calculate a unified project risk score.
- Assign an overall risk classification.
- Generate recommendations.
- Retain human-verification status.

**Reporting enhancements**
- Comprehensive PDF report generation.
- Report history and downloads.
- Assessment-to-report linkage.
- Daily report endpoint.
- Report metadata and traceability.
- Historical risk trend visualization.
- Report filtering and comparison features.
- Safety alert read-state support.

**Outcome:** A more integrated construction risk intelligence and reporting platform.

</details>

### Agent Capability Summary

| Agent / Engine | Primary Responsibility |
|---|---|
| Site Risk Agent | Site hazards, environmental conditions, and equipment-related risk indicators |
| Safety Agent | PPE findings and worker-safety observations |
| Compliance Agent | Configured regulatory and safety requirement checks |
| Insurance Agent | Insurance exposure and claim-risk indicators |
| Reporting Agent | Structured reporting and assessment summaries |
| Construction Risk Intelligence Engine | Consolidated project-level risk assessment |

---

## 4. Composite Risk Scoring Model

Buil Sure AI uses a unified risk assessment approach to consolidate information from different risk domains.

The objective is to provide a project-level view instead of relying on isolated detection results.

### Risk Assessment Components

| Component | Responsible Module | Assessment Focus |
|---|---|---|
| Site Hazard Risk | Site Risk Agent | Unsafe conditions, hazard severity, environmental and equipment-related indicators |
| Worker Safety Risk | Safety Agent | PPE findings, safety violations, and worker-safety observations |
| Compliance Risk | Compliance Agent | Missing requirements, inspection conditions, and configured compliance checks |
| Insurance Risk | Insurance Agent | Incident severity, insurance exposure, and claim-related risk indicators |

### Reference Weighting Model

The following is an **illustrative reference allocation**, not a claim about fixed percentage constants in the current implementation. The actual implementation should be treated as authoritative when documenting deployed weights.

| Risk Component | Illustrative Weight |
|---|---:|
| Site Hazard Risk | 30% |
| Worker Safety Risk | 30% |
| Compliance Risk | 20% |
| Insurance Risk | 20% |
| **Total** | **100%** |

Using these reference weights, the conceptual formula is:

```text
Composite Risk Score =
    (Site Hazard Score × 0.30)
  + (Worker Safety Score × 0.30)
  + (Compliance Score × 0.20)
  + (Insurance Score × 0.20)
```

Each component is conceptually normalized to a 0–100 scale before aggregation.

### Risk Classification

The platform uses the following risk categories:

| Risk Score | Classification |
|---|---|
| 0–24 | Low |
| 25–49 | Moderate |
| 50–74 | High |
| 75–100 | Critical |

*These are reference presentation bands; the engine's actual classification thresholds should be checked against its implementation.*

### Risk Assessment Outputs

The consolidated assessment can include:

- Unified risk score.
- Overall risk classification.
- Site risk assessment.
- Safety assessment.
- Compliance assessment.
- Insurance assessment.
- Consolidated recommendations.
- Human-verification status.
- Historical assessment records.

The purpose of this model is decision support, not automatic certification or replacement of professional safety assessments.

---

## 5. Dashboard Walkthrough — 13 Functional Areas

The dashboard provides access to project monitoring, safety analysis, risk intelligence, and reporting.

The 13 areas below describe functional sections of the platform. Some are standalone frontend routes, while others are features within a larger page.

| No. | Functional Area | Description |
|---:|---|---|
| 1 | Overview Dashboard | Project-level summary, key metrics, and risk indicators. |
| 2 | Analytics | Visual analytics for detections, project activity, and risk information. |
| 3 | Project Management | Create, select, and manage construction projects. |
| 4 | Site Monitoring | Upload and analyze construction-site images and videos. |
| 5 | Frame Gallery | Browse extracted video frames and associated media. |
| 6 | Safety Dashboard | Review PPE-related findings, violations, and safety information. |
| 7 | Human Verification | Review, verify, or reject AI-generated findings. |
| 8 | Compliance Assessment | Examine configured safety requirements and compliance findings. |
| 9 | Insurance Assessment | Review insurance exposure and claim-risk indicators. |
| 10 | Risk Intelligence | View consolidated project risk assessments and recommendations. |
| 11 | Report Generation | Generate comprehensive construction risk PDF reports. |
| 12 | Report History | Retrieve previously generated reports and download PDFs. |
| 13 | Risk Trends and Comparison | Examine historical risk scores and compare available assessments. |

### Standalone Frontend Routes

The current Next.js frontend includes these routes:

| Page | Route |
|---|---|
| Overview | `/` |
| Analytics | `/analytics` |
| Projects | `/projects` |
| Site Monitoring | `/site-monitoring` |
| Frame Gallery | `/frame-gallery` |
| Safety | `/safety` |
| Verification | `/verification` |
| Risk Intelligence | `/risk-intelligence` |
| Reports | `/reports` |

Compliance, insurance, report history, and risk comparison are represented as functional areas within the platform rather than being counted as additional standalone routes.

### PDF Report Generation

The reporting workflow supports:

1. Collecting project analyses and risk findings.
2. Retrieving the latest unified risk assessment.
3. Preparing report data through the Reporting Agent and Reporting Service.
4. Generating a structured PDF using ReportLab.
5. Saving report metadata in PostgreSQL.
6. Retrieving historical reports.
7. Downloading generated PDF documents.

**Report contents include:**

- Executive Summary.
- Risk Level Distribution.
- Human Verification Summary.
- Hazard Distribution.
- Risk Findings and Corrective Actions.
- Unified Construction Risk Intelligence.
- Detailed Site Risk Findings.
- Safety and PPE Findings.
- Insurance Risk Summary.
- Consolidated Recommendations.
- Important Limitations.

The report history also supports risk classification display, historical risk trends, and report comparisons when the required assessment data is available.

---

## 6. Quick Start

### Prerequisites

Install the following:

- Python 3.11
- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Shashank14105/Build-Sure-AI.git
cd Build-Sure-AI
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure your PostgreSQL credentials in `.env`.

Example:

```env
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=construct_nexus_iq

CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

Create the PostgreSQL database:

```sql
CREATE DATABASE construct_nexus_iq;
```

Initialize database tables:

```bash
python -m app.database.init_db
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload
```

Backend API:

```text
http://127.0.0.1:8000
```

Interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

### 3. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend-next
```

Install dependencies:

```bash
npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env.local
```

Configure the backend API URL:

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

Frontend:

```text
http://localhost:3000
```

### 4. Basic Workflow

Once both services are running:

1. Open the frontend.
2. Create or select a construction project.
3. Upload construction-site media.
4. Run the available detection and analysis workflow.
5. Review detected objects and risk findings.
6. Verify or reject findings where applicable.
7. Open Risk Intelligence to inspect the consolidated assessment.
8. Generate and download a PDF report.

---

## 7. Optional Integrations and Environment Configuration

Buil Sure AI uses environment variables to separate local configuration from source code.

### Backend `.env`

| Variable | Purpose |
|---|---|
| `DB_USER` | PostgreSQL username |
| `DB_PASSWORD` | PostgreSQL password |
| `DB_HOST` | Database host |
| `DB_PORT` | Database port |
| `DB_NAME` | Database name |
| `CORS_ORIGINS` | Allowed frontend origins |

### Frontend `.env.local`

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI backend base URL |

### Integration Scope

The architecture can be extended to support:

- External notification providers.
- Email-based incident notifications.
- Microsoft Teams or Slack integrations.
- SMS alert providers.
- Live CCTV or RTSP streams.
- External insurance or compliance data sources.

These are integration opportunities, not claims that every provider integration is currently implemented.

Never commit `.env` or `.env.local` files. Use the provided `.env.example` templates instead.

---

## 8. Automated Verification

Verification is important because the platform combines multiple backend services, frontend pages, database models, and reporting workflows.

### Frontend TypeScript Verification

Run from `frontend-next`:

```bash
npx tsc --noEmit
```

This checks TypeScript compatibility without generating build output.

### Backend Python Compilation

Run from `backend`:

```bash
python -m compileall -q app
```

This checks Python source files for compilation errors.

### Git Whitespace Verification

Run from the repository root:

```bash
git diff --check
```

For staged changes:

```bash
git diff --cached --check
```

### Functional Verification Checklist

| Area | Verification |
|---|---|
| Backend startup | FastAPI application starts successfully |
| Database | PostgreSQL connection and table initialization |
| Project APIs | Project creation and retrieval |
| Media processing | Image and video processing |
| Object detection | YOLO model loading and inference |
| Risk assessment | Risk score generation and classification |
| Safety | Safety findings and alert retrieval |
| Verification | Finding verification and rejection |
| Compliance | Configured requirement assessment |
| Insurance | Insurance risk assessment generation |
| Reporting | PDF report generation |
| Report history | Report retrieval and metadata |
| Downloads | PDF download endpoint |
| Risk trends | Historical assessment comparison |
| Frontend | TypeScript compilation |

### Reporting Validation Scenarios

The reporting module should also be checked against:

- Reports with unified assessments.
- Reports without unified assessments.
- Missing risk findings.
- Multiple historical reports.
- Empty report history.
- Invalid project IDs.
- PDF download failures.
- Risk trends with insufficient historical data.

A successful compilation check does not replace runtime, integration, or model-performance testing.

---

## 9. Project Structure

```text
Build-Sure-AI/
│
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   │   ├── compliance_agent.py
│   │   │   ├── insurance_agent.py
│   │   │   ├── reporting_agent.py
│   │   │   ├── safety_agent.py
│   │   │   └── site_risk_agent.py
│   │   │
│   │   ├── api/
│   │   │   ├── analysis_history.py
│   │   │   ├── compliance.py
│   │   │   ├── corrective_actions.py
│   │   │   ├── dashboard.py
│   │   │   ├── frames.py
│   │   │   ├── insurance.py
│   │   │   ├── projects.py
│   │   │   ├── reports.py
│   │   │   ├── risk_intelligence.py
│   │   │   └── safety.py
│   │   │
│   │   ├── database/
│   │   │   ├── database.py
│   │   │   ├── init_db.py
│   │   │   └── models.py
│   │   │
│   │   ├── detection/
│   │   │   ├── object_detector.py
│   │   │   └── visualizer.py
│   │   │
│   │   ├── risk_engine/
│   │   │   ├── construction_risk_engine.py
│   │   │   ├── recommendation.py
│   │   │   ├── risk_scoring.py
│   │   │   └── processing/
│   │   │       └── video_processor.py
│   │   │
│   │   ├── schemas/
│   │   └── services/
│   │       ├── compliance_service.py
│   │       ├── insurance_service.py
│   │       └── reporting_service.py
│   │
│   ├── migrations/
│   ├── requirements.txt
│   ├── .env.example
│   └── yolo11n.pt
│
├── datasets/
│   └── construction-safety/
│       └── data.yaml
│
├── frontend-next/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── analytics/
│   │   │   ├── frame-gallery/
│   │   │   ├── projects/
│   │   │   ├── reports/
│   │   │   ├── risk-intelligence/
│   │   │   ├── safety/
│   │   │   ├── site-monitoring/
│   │   │   └── verification/
│   │   │
│   │   ├── components/
│   │   │   └── Sidebar.tsx
│   │   │
│   │   └── lib/
│   │       ├── api.ts
│   │       └── useActiveProject.ts
│   │
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
│
├── .gitignore
├── LICENSE
├── README.md
├── MILESTONE_4_CHANGELOG.md
├── MILESTONE_4_HANDOVER.md
└── MILESTONE_4_PROGRESS.md
```

---

## 10. Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| Next.js 16 | React application framework |
| React 19 | UI development |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| Recharts | Analytics and charts |
| Lucide React | Interface icons |
| Axios | HTTP communication |

### Backend

| Technology | Purpose |
|---|---|
| Python 3.11 | Backend development |
| FastAPI | REST API framework |
| SQLAlchemy | Database ORM |
| Pydantic | Data validation |
| Uvicorn | ASGI server |
| ReportLab | PDF report generation |

### AI and Computer Vision

| Technology | Purpose |
|---|---|
| YOLO11n | Object detection |
| Ultralytics | YOLO model framework |
| OpenCV | Image and video processing |
| NumPy | Numerical operations |
| FFmpeg | Video processing support |

### Database and Infrastructure

- PostgreSQL 18
- SQLAlchemy ORM
- Git and GitHub
- Environment-based configuration

---

## 11. Security, Honest Scope and Limitations

Buil Sure AI is designed as an experimental, human-in-the-loop construction risk intelligence platform.

### Security Practices

- Environment variables are used for local database configuration.
- Secret environment files are excluded through `.gitignore`.
- Example environment templates contain placeholders rather than real credentials.
- Database operations are handled through SQLAlchemy.
- Report downloads are associated with project and report records.
- CORS configuration restricts permitted browser origins.
- Generated media and local data are excluded from version control where appropriate.

**Deployment considerations:** Production use requires appropriate authentication, authorization, HTTPS, secure secret management, database access controls, upload validation, rate limiting, logging, and backup policies. These protections must be configured and independently validated for the deployment environment.

### Honest Scope and Limitations

**1. Experimental AI Model**

YOLO11n detection results depend on training data, image quality, camera angle, lighting, and environmental conditions. Detection outputs may contain false positives and false negatives.

**2. Human Verification Is Essential**

AI-generated observations are not automatically verified safety violations. Important findings should be reviewed by qualified personnel.

**3. Person Detection Is Not Worker Identification**

Person detections must not be interpreted as unique worker identities or reliable workforce attendance counts.

**4. Preliminary Risk Assessment**

Risk scores are indicators intended to support review and prioritization. They are not certified safety assessments.

**5. Compliance Limitations**

Compliance checks depend on configured requirements and available project information. The platform does not guarantee legal or regulatory compliance.

**6. Insurance Limitations**

Insurance outputs are risk indicators, not actual claim predictions, underwriting decisions, or actuarial valuations.

**7. Live Monitoring and Integrations**

Live CCTV/RTSP processing and external notification integrations require additional implementation and configuration where not currently available.

**8. Data and Model Limitations**

Performance depends on dataset coverage and model evaluation. More training, validation, and real-world testing are needed before operational safety deployment.

Buil Sure AI is a decision-support tool. It does not replace qualified safety officers, regulatory authorities, insurance professionals, or formal site inspections.

---

## 12. License

This project is distributed under the license specified in the repository's [`LICENSE`](LICENSE) file.

Review the license and the terms of any third-party model weights, datasets, or dependencies before redistribution or commercial use.

---

## 13. Author

**Shashank Kumar**

Computer Science and Engineering — Artificial Intelligence

Project: **Buil Sure AI**

GitHub: [@Shashank14105](https://github.com/Shashank14105)

Repository: [Build-Sure-AI](https://github.com/Shashank14105/Build-Sure-AI)

---

*Buil Sure AI — Towards safer, smarter, and more informed construction-site operations.*

