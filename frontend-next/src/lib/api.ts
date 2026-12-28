
import axios from "axios";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export interface Project {
  id: number;
  name: string;
  description?: string | null;
  location?: string | null;
  status?: string;
}

export interface ProjectMediaAnalysis {
  analysis_id: number;
  analysis_type: string;
  status: string;
  risk_score: number | null;
  risk_level: string | null;
  total_detections: number | null;
  created_at: string | null;
}

export interface ProjectMediaFile {
  id: number;
  project_id: number;
  original_filename: string;
  media_type: string;
  file_size: number | null;
  duration_seconds: number | null;
  status: string;
  uploaded_at: string | null;
  media_url: string;
  analyses: ProjectMediaAnalysis[];
}

export interface ProjectMediaResponse {
  project_id: number;
  total_media: number;
  media_files: ProjectMediaFile[];
}

export interface AnalysisDetection {
  id: number;
  class_id: number | null;
  class_name: string;
  confidence: number;
  bounding_box: unknown;
  timestamp_seconds: number | null;
}

export interface AnalysisPPEViolation {
  id: number;
  violation_type: string;
  confidence: number | null;
  timestamp_seconds: number | null;
  verification_status: string;
  created_at: string | null;
}

export interface AnalysisDetail {
  project_id: number;
  analysis_id: number;
  analysis_type: string;
  status: string;
  risk_score: number | null;
  risk_level: string | null;
  total_detections: number | null;
  created_at: string | null;
  result_data: Record<string, unknown> | null;
  media_file: {
    id: number;
    original_filename: string;
    media_type: string;
    media_url: string;
  } | null;
  detections: AnalysisDetection[];
  ppe_violations: AnalysisPPEViolation[];
}

export interface VideoFrame {
  id: number;
  analysis_id: number;
  frame_number: number;
  timestamp_seconds: number;
  detection_count: number;
  frame_path: string;
  frame_url: string;
}

export interface ProjectFramesResponse {
  project_id: number;
  total_frames: number;
  frames: VideoFrame[];
}

function isProject(value: unknown): value is Project {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "id" in value &&
    typeof value.id === "number" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

export async function getProjects(): Promise<Project[]> {
  const response = await api.get<unknown>("/api/projects/");
  if (!Array.isArray(response.data)) {
    throw new Error("The projects response was invalid.");
  }

  const projects = response.data.filter(isProject);
  if (projects.length !== response.data.length) {
    throw new Error("The projects response was invalid.");
  }

  return projects;
}

export async function getDashboard(projectId: number) {
  const response = await api.get(
    `/api/projects/${projectId}/dashboard`
  );
  return response.data;
}

export async function getAnalyses(projectId: number) {
  const response = await api.get(
    `/api/projects/${projectId}/analyses`
  );
  return response.data;
}

export async function getProjectMedia(
  projectId: number
): Promise<ProjectMediaResponse> {
  const response = await api.get<ProjectMediaResponse>(
    `/api/projects/${projectId}/media`
  );

  return response.data;
}

export async function getAnalysisDetail(
  projectId: number,
  analysisId: number
): Promise<AnalysisDetail> {
  const response = await api.get<AnalysisDetail>(
    `/api/projects/${projectId}/analyses/${analysisId}`
  );

  return response.data;
}

export async function getFrames(
  projectId: number,
  analysisId?: number
): Promise<ProjectFramesResponse> {
  const response = await api.get<ProjectFramesResponse>(
    `/api/projects/${projectId}/frames`,
    { params: { analysis_id: analysisId } }
  );
  return response.data;
}


export async function getSafetySummary(projectId: number) {
  const response = await api.get(
    `/api/projects/${projectId}/safety/summary`
  );
  return response.data;
}

export async function getSafetyViolations(projectId: number) {
  const response = await api.get(
    `/api/projects/${projectId}/safety/violations`
  );
  return response.data;
}

export async function getSafetyAlerts(projectId: number) {
  const response = await api.get(
    `/api/projects/${projectId}/safety/alerts`
  );
  return response.data;
}

export async function updateSafetyAlertReadState(
  projectId: number,
  alertId: number,
  isRead: boolean
) {
  const response = await api.patch(
    `/api/projects/${projectId}/safety/alerts/${alertId}/read`,
    { is_read: isRead }
  );

  return response.data;
}


export async function updatePPEVerification(
  projectId: number,
  violationId: number,
  verificationStatus: "verified" | "rejected" | "requires_human_verification"
) {
  const response = await api.patch(
    `/api/projects/${projectId}/safety/violations/${violationId}/verification`,
    {
      verification_status: verificationStatus,
    }
  );

  return response.data;
}


// Unified Construction Risk Intelligence

export interface RiskIntelligenceRequest {
  project_id: number;
  inspection_evidence: Record<string, unknown>;
  previous_accidents: number;
  insurance_coverage: "unknown" | "available" | "not_available";
  detections?: Record<string, unknown>[] | null;
}

export async function analyzeConstructionRisk(
  payload: RiskIntelligenceRequest
) {
  const response = await api.post(
    "/api/risk-intelligence/analyze",
    payload
  );

  return response.data;
}

export async function getRiskIntelligenceHistory(
  projectId: number,
  skip: number = 0,
  limit: number = 10
) {
  const response = await api.get(
    `/api/projects/${projectId}/risk-intelligence/history`,
    {
      params: { skip, limit },
    }
  );

  return response.data;
}

export async function getRiskIntelligenceDetail(
  projectId: number,
  assessmentId: number
) {
  const response = await api.get(
    `/api/projects/${projectId}/risk-intelligence/${assessmentId}`
  );

  return response.data;
}

export interface CorrectiveActionPayload {
  finding_type: "safety" | "ppe" | "site_risk" | "compliance" | "insurance";
  finding_id?: number | null;
  assessment_id?: number | null;
  alert_id?: number | null;
  title: string;
  description: string;
  severity?: string | null;
  source_key?: string | null;
}

export async function getCorrectiveActions(
  projectId: number,
  status?: "pending" | "in_progress" | "completed"
) {
  const response = await api.get(
    `/api/projects/${projectId}/corrective-actions`,
    { params: status ? { status } : undefined }
  );
  return response.data;
}

export async function createCorrectiveAction(
  projectId: number,
  payload: CorrectiveActionPayload
) {
  const response = await api.post(
    `/api/projects/${projectId}/corrective-actions`,
    payload
  );
  return response.data;
}

export async function updateCorrectiveActionStatus(
  projectId: number,
  actionId: number,
  status: "pending" | "in_progress" | "completed"
) {
  const response = await api.patch(
    `/api/projects/${projectId}/corrective-actions/${actionId}`,
    { status }
  );
  return response.data;
}
