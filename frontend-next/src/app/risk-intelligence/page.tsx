"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import Sidebar from "@/components/Sidebar";
import {
  analyzeConstructionRisk,
  createCorrectiveAction,
  getCorrectiveActions,
  getRiskIntelligenceDetail,
  getRiskIntelligenceHistory,
  updateCorrectiveActionStatus,
} from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";
import {
  Activity,
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileSearch,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

interface SafetyAssessment {
  total_detections?: number;
  ppe_violation_count?: number;
}

interface ComplianceAssessment {
  findings?: unknown[];
  total_findings?: number;
  compliant_count?: number;
  non_compliant_count?: number;
  insufficient_evidence_count?: number;
}

interface InsuranceAssessment {
  risk_score?: number;
  risk_level?: string;
  findings?: unknown[];
}

interface RiskAssessment {
  assessment_id: number;
  project_id?: number;
  source_analysis_id?: number | null;
  detection_source?: string;
  detection_count?: number;
  risk_score: number;
  risk_level: string;
  assessment_status: string;
  created_at?: string | null;
  safety_assessment?: SafetyAssessment | null;
  compliance_assessment?: ComplianceAssessment | null;
  insurance_assessment?: InsuranceAssessment | null;
  recommendations?: unknown[] | null;
}

interface CorrectiveAction {
  id: number;
  finding_type: string;
  finding_id: number | null;
  assessment_id: number | null;
  alert_id: number | null;
  title: string;
  description: string;
  severity: string | null;
  status: "pending" | "in_progress" | "completed";
  source_key: string | null;
  created_at: string | null;
  completed_at: string | null;
}

const HISTORY_LIMIT = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }

  return error instanceof Error ? error.message : fallback;
}

function riskColor(level?: string | null) {
  switch (level?.toLowerCase()) {
    case "low":
      return "text-green-400";
    case "moderate":
      return "text-yellow-400";
    case "high":
      return "text-orange-400";
    case "critical":
      return "text-red-400";
    default:
      return "text-slate-400";
  }
}

function formatScore(score: number | undefined) {
  return typeof score === "number" && Number.isFinite(score)
    ? score.toFixed(1)
    : "—";
}

export default function RiskIntelligencePage() {
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [viewingAssessmentId, setViewingAssessmentId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [inspectionEvidence, setInspectionEvidence] = useState("{}");
  const [previousAccidents, setPreviousAccidents] = useState("0");
  const [insuranceCoverage, setInsuranceCoverage] = useState<
    "unknown" | "available" | "not_available"
  >("unknown");
  const [latest, setLatest] = useState<RiskAssessment | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [history, setHistory] = useState<RiskAssessment[]>([]);
  const [correctiveActions, setCorrectiveActions] = useState<CorrectiveAction[]>([]);
  const [actionsLoading, setActionsLoading] = useState(false);
  const [actionFilter, setActionFilter] = useState<"all" | "pending" | "in_progress" | "completed">("all");
  const [skip, setSkip] = useState(0);
  const [totalAssessments, setTotalAssessments] = useState(0);
  const {
    projects,
    project,
    loading: pageLoading,
    error: projectError,
    selectProject: selectActiveProject,
  } = useActiveProject();
  const projectId = project ? String(project.id) : "";

  const loadHistory = useCallback(async (id: number, offset: number) => {
    setHistoryLoading(true);
    setError("");

    try {
      const response: unknown = await getRiskIntelligenceHistory(
        id,
        offset,
        HISTORY_LIMIT
      );

      if (
        !isRecord(response) ||
        typeof response.total_assessments !== "number" ||
        !Array.isArray(response.assessment_history)
      ) {
        throw new Error("The assessment history response was invalid.");
      }

      const assessments = response.assessment_history.filter(
        (item): item is RiskAssessment =>
          isRecord(item) &&
          typeof item.assessment_id === "number" &&
          (typeof item.risk_score === "number" ||
            typeof item.risk_score === "string") &&
          typeof item.risk_level === "string" &&
          typeof item.assessment_status === "string"
      ).map((item) => ({
        ...item,
        risk_score: Number(item.risk_score),
      }));

      setHistory(assessments);
      setSkip(offset);
      setTotalAssessments(response.total_assessments);
      if (offset === 0) setLatest(assessments[0] ?? null);
    } catch (loadError) {
      setHistory([]);
      setTotalAssessments(0);
      setError(
        getErrorMessage(loadError, "Unable to load assessment history.")
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadCorrectiveActions = useCallback(async (id: number) => {
    setActionsLoading(true);
    try {
      const response = await getCorrectiveActions(
        id,
        actionFilter === "all" ? undefined : actionFilter
      );
      if (!isRecord(response) || !Array.isArray(response.actions)) {
        throw new Error("The corrective-actions response was invalid.");
      }
      setCorrectiveActions(response.actions as CorrectiveAction[]);
    } catch (actionError) {
      setError(
        getErrorMessage(actionError, "Unable to load corrective actions.")
      );
      setCorrectiveActions([]);
    } finally {
      setActionsLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    if (project) {
      void loadHistory(project.id, 0);
      void loadCorrectiveActions(project.id);
    } else {
      setHistory([]);
      setTotalAssessments(0);
      setLatest(null);
      setCorrectiveActions([]);
    }
  }, [loadHistory, loadCorrectiveActions, project]);

  function selectProject(id: string) {
    setLatest(null);
    setHistory([]);
    setSkip(0);
    setTotalAssessments(0);
    setError("");
    setMessage("");
    if (id) {
      selectActiveProject(Number(id));
    }
  }

  async function runAssessment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!projectId) {
      setError("Select a project before running an assessment.");
      return;
    }

    let parsedInspectionEvidence: unknown;

    try {
      parsedInspectionEvidence = JSON.parse(inspectionEvidence);
    } catch {
      setError("Enter valid JSON for inspection evidence.");
      return;
    }


    if (!isRecord(parsedInspectionEvidence)) {
      setError("Inspection evidence must be a JSON object.");
      return;
    }

    const accidents = Number(previousAccidents);
    if (!Number.isInteger(accidents) || accidents < 0) {
      setError("Previous accidents must be a non-negative whole number.");
      return;
    }

    setLoading(true);
    try {
      const response = await analyzeConstructionRisk({
        project_id: Number(projectId),
        inspection_evidence: parsedInspectionEvidence,
        previous_accidents: accidents,
        insurance_coverage: insuranceCoverage,
      });

      const risk = response?.overall_risk;
      setLatest({
        assessment_id: response?.assessment_id,
        project_id: response?.project_id,
        source_analysis_id: response?.source_analysis_id,
        detection_source: response?.detection_source,
        detection_count: response?.detection_count,
        risk_score: Number(risk?.risk_score),
        risk_level: risk?.risk_level ?? "Unknown",
        assessment_status:
          response?.assessment_status ?? "requires_human_verification",
        created_at: response?.created_at ?? null,
        safety_assessment: response?.safety_assessment,
        compliance_assessment: response?.compliance_assessment,
        insurance_assessment: response?.insurance_assessment,
      });
      setMessage("Assessment completed. Human verification is required.");
      await loadHistory(Number(projectId), 0);

    } catch (assessmentError) {
      setError(
        getErrorMessage(assessmentError, "Unable to run the assessment.")
      );
    } finally {
      setLoading(false);
    }
  }

  async function viewAssessment(assessmentId: number) {
    if (!projectId) return;

    setViewingAssessmentId(assessmentId);
    setError("");
    try {
      const response = await getRiskIntelligenceDetail(
        Number(projectId),
        assessmentId
      );
      setLatest(response);
      setShowDetail(true);
    } catch (detailError) {
      setError(
        getErrorMessage(detailError, "Unable to load this assessment.")
      );
    } finally {
      setViewingAssessmentId(null);
    }
  }

  async function createRecommendedAction(recommendation: unknown) {
    if (!projectId || !latest) return;
    if (!isRecord(recommendation)) return;

    const title =
      typeof recommendation.action === "string"
        ? recommendation.action
        : typeof recommendation.recommendation === "string"
          ? recommendation.recommendation
          : "Review identified construction risk";
    const priority =
      typeof recommendation.priority === "string"
        ? recommendation.priority
        : typeof recommendation.severity === "string"
          ? recommendation.severity
          : "Medium";
    const sourceKey = `assessment-${latest.assessment_id}:${title}`;

    setError("");
    setMessage("");
    try {
      await createCorrectiveAction(Number(projectId), {
        finding_type:
          typeof recommendation.finding_type === "string"
            ? (recommendation.finding_type as "safety" | "ppe" | "site_risk" | "compliance" | "insurance")
            : "site_risk",
        assessment_id: latest.assessment_id,
        title: title.slice(0, 200),
        description: title,
        severity: priority,
        source_key: sourceKey,
      });
      setMessage("Corrective action created and linked to this assessment.");
      await loadCorrectiveActions(Number(projectId));
    } catch (actionError) {
      setError(getErrorMessage(actionError, "Unable to create corrective action."));
    }
  }

  async function changeActionStatus(
    actionId: number,
    status: "pending" | "in_progress" | "completed"
  ) {
    if (!projectId) return;
    setError("");
    try {
      await updateCorrectiveActionStatus(
        Number(projectId),
        actionId,
        status
      );
      await loadCorrectiveActions(Number(projectId));
      setMessage(`Corrective action #${actionId} marked ${status.replace("_", " ")}.`);
    } catch (actionError) {
      setError(getErrorMessage(actionError, "Unable to update corrective action."));
    }
  }

  const safety = latest?.safety_assessment;
  const compliance = latest?.compliance_assessment;
  const insurance = latest?.insurance_assessment;

  return (
    <div className="min-h-screen bg-[#0b1120]">
      <Sidebar />

      <main className="min-h-screen bg-[#0b1120] p-5 text-slate-200 md:p-9 lg:ml-64">
        <div className="mx-auto max-w-7xl space-y-8">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-blue-400">
                Workspace / Risk Intelligence
              </p>
              <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold text-white">
                <BrainCircuit className="text-blue-400" size={32} />
                Unified Risk Intelligence
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Integrated Safety, Compliance and Insurance Risk Assessment
              </p>
            </div>

            <Link
              href="/"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              Back to Overview
            </Link>
          </header>

          {(projectError || error) && (
            <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-300">
              <AlertCircle size={20} />
              {projectError || error}
            </div>
          )}

          {message && (
            <div className="flex items-center gap-3 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-green-300">
              <CheckCircle2 size={20} />
              {message}
            </div>
          )}

          <section className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-white">
                <ClipboardCheck className="text-blue-400" />
                Corrective Actions
              </h2>
              <select
                value={actionFilter}
                onChange={(event) =>
                  setActionFilter(
                    event.target.value as typeof actionFilter
                  )
                }
                className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {latest?.recommendations && latest.recommendations.length > 0 && (
              <div className="mb-5 space-y-2 rounded-xl border border-blue-500/20 bg-[#0b1120] p-4">
                <p className="text-sm font-semibold text-white">
                  Available recommendations
                </p>
                {latest.recommendations.slice(0, 5).map((recommendation, index) => {
                  const record = isRecord(recommendation) ? recommendation : null;
                  const label =
                    record && typeof record.action === "string"
                      ? record.action
                      : record && typeof record.recommendation === "string"
                        ? record.recommendation
                        : String(recommendation);
                  return (
                    <div
                      key={`${label}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <span className="text-slate-300">{label}</span>
                      <button
                        type="button"
                        onClick={() => void createRecommendedAction(recommendation)}
                        className="rounded-lg border border-blue-500/40 px-3 py-2 text-xs text-blue-300 hover:bg-blue-500/10"
                      >
                        Add corrective action
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {actionsLoading ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading corrective actions...
              </p>
            ) : correctiveActions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No corrective actions found for this project.
              </p>
            ) : (
              <div className="space-y-3">
                {correctiveActions.map((action) => (
                  <div
                    key={action.id}
                    className="grid gap-3 rounded-xl border border-slate-700 bg-[#0b1120] p-4 md:grid-cols-[1fr_180px]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{action.title}</p>
                        <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">
                          {action.finding_type}
                        </span>
                        {action.severity && (
                          <span className="rounded-full bg-orange-500/10 px-2 py-1 text-xs text-orange-300">
                            {action.severity}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-slate-400">
                        {action.description}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        Assessment: {action.assessment_id ?? "—"} · Alert: {action.alert_id ?? "—"} · Finding: {action.finding_id ?? "—"}
                      </p>
                    </div>
                    <select
                      value={action.status}
                      onChange={(event) =>
                        void changeActionStatus(
                          action.id,
                          event.target.value as "pending" | "in_progress" | "completed"
                        )
                      }
                      className="h-10 rounded-lg border border-slate-700 bg-[#101827] px-3 text-sm text-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
            <div className="mb-5 flex items-center gap-3">
              <Activity className="text-blue-400" />
              <h2 className="text-lg font-semibold text-white">
                Project Selection
              </h2>
            </div>

            <select
              value={projectId}
              onChange={(event) => selectProject(event.target.value)}
              disabled={pageLoading || projects.length === 0}
              className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white md:max-w-md"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} (ID: {project.id})
                </option>
              ))}
            </select>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={runAssessment}
              className="space-y-5 rounded-2xl border border-slate-800 bg-[#101827] p-6"
            >
              <div className="flex items-center gap-3">
                <FileSearch className="text-blue-400" />
                <h2 className="text-lg font-semibold text-white">
                  Run Site Assessment
                </h2>
              </div>

              <div>
                <label
                  htmlFor="inspection-evidence"
                  className="mb-2 block text-sm text-slate-400"
                >
                  Inspection Evidence (JSON object)
                </label>
                <textarea
                  id="inspection-evidence"
                  value={inspectionEvidence}
                  onChange={(event) =>
                    setInspectionEvidence(event.target.value)
                  }
                  rows={3}
                  placeholder='{"fire_extinguisher": true, "first_aid_kit": true}'
                  className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 font-mono text-xs text-white"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="previous-accidents"
                    className="mb-2 block text-sm text-slate-400"
                  >
                    Previous Accidents
                  </label>
                  <input
                    id="previous-accidents"
                    type="number"
                    min="0"
                    step="1"
                    value={previousAccidents}
                    onChange={(event) =>
                      setPreviousAccidents(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="insurance-coverage"
                    className="mb-2 block text-sm text-slate-400"
                  >
                    Insurance Coverage
                  </label>
                  <select
                    id="insurance-coverage"
                    value={insuranceCoverage}
                    onChange={(event) =>
                      setInsuranceCoverage(
                        event.target.value as typeof insuranceCoverage
                      )
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white"
                  >
                    <option value="unknown">Unknown</option>
                    <option value="available">Available</option>
                    <option value="not_available">Not Available</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !projectId}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw className="animate-spin" size={18} />
                    Processing Assessment...
                  </>
                ) : (
                  <>
                    <BrainCircuit size={18} />
                    Run Unified Risk Assessment
                  </>
                )}
              </button>

              <p className="text-xs text-slate-500">
                YOLO detections are fetched automatically from the latest completed analysis for this project.
                Provide inspection evidence below. Results require human verification.
              </p>
            </form>

            <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#101827] p-6">
              <div className="flex items-center gap-3">
                <Activity className="text-blue-400" />
                <h2 className="text-lg font-semibold text-white">
                  Latest Assessment
                </h2>
              </div>

              {latest ? (
                <>
                  <div className="rounded-xl border border-slate-700 bg-[#0b1120] p-5">
                    <p className="text-sm text-slate-400">
                      Unified Project Risk Score
                    </p>
                    <div className="mt-3 flex items-end justify-between">
                      <span className="text-5xl font-bold text-white">
                        {formatScore(latest.risk_score)}
                      </span>
                      <span
                        className={`text-xl font-bold ${riskColor(latest.risk_level)}`}
                      >
                        {latest.risk_level}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-slate-500">
                      Experimental score; not an actuarial or independently
                      validated site-wide risk score.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-[#0b1120] p-4">
                      <ShieldAlert className="mb-2 text-orange-400" />
                      <p className="text-sm text-slate-400">
                        Safety Violations
                      </p>
                      <p className="mt-1 text-2xl font-bold text-white">
                        {safety?.ppe_violation_count ?? "—"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#0b1120] p-4">
                      <ClipboardCheck className="mb-2 text-blue-400" />
                      <p className="text-sm text-slate-400">
                        Compliance Findings
                      </p>
                      <p className="mt-1 text-2xl font-bold text-white">
                        {latest.compliance_assessment?.findings?.length ?? 0}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#0b1120] p-4">
                      <ShieldCheck className="mb-2 text-green-400" />
                      <p className="text-sm text-slate-400">
                        Insurance Findings
                      </p>
                      <p className="mt-1 text-2xl font-bold text-white">
                        {insurance?.findings?.length ?? "—"}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-yellow-300">
                      <AlertCircle size={17} />
                      Human Verification Required
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      AI-generated findings are preliminary and must be
                      reviewed by an authorized human.
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex min-h-64 flex-col items-center justify-center text-center text-slate-500">
                  <BrainCircuit size={42} className="mb-3 opacity-40" />
                  <p>
                    {historyLoading
                      ? "Loading latest assessment..."
                      : "No assessment selected."}
                  </p>
                  <p className="mt-1 text-xs">
                    Run an assessment to see results here.
                  </p>
                </div>
              )}
            </section>
          </section>

          {latest && (
            <section className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
                  <ShieldAlert className="text-orange-400" />
                  Safety Assessment
                </h3>
                <p className="text-sm text-slate-400">Total detections</p>
                <p className="mb-3 text-2xl font-bold text-white">
                  {safety?.total_detections ?? "—"}
                </p>
                <p className="text-sm text-slate-400">PPE violations</p>
                <p className="text-2xl font-bold text-orange-400">
                  {safety?.ppe_violation_count ?? "—"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
                  <ClipboardCheck className="text-blue-400" />
                  Compliance Assessment
                </h3>
                <p className="text-sm text-slate-400">Compliant</p>
                <p className="mb-3 text-2xl font-bold text-green-400">
                  {compliance?.compliant_count ?? "—"}
                </p>
                <p className="text-sm text-slate-400">Non-compliant</p>
                <p className="text-2xl font-bold text-red-400">
                  {compliance?.non_compliant_count ?? "—"}
                </p>
                <p className="mt-3 text-sm text-slate-400">
                  Insufficient evidence:{" "}
                  {compliance?.insufficient_evidence_count ?? "—"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
                  <ShieldCheck className="text-green-400" />
                  Insurance Assessment
                </h3>
                <p className="text-sm text-slate-400">Unified Project Risk Score</p>
                <p className="mb-3 text-2xl font-bold text-white">
                  {formatScore(insurance?.risk_score)}
                </p>
                <p className="text-sm text-slate-400">Unified Risk Level</p>
                <p
                  className={`text-xl font-bold ${riskColor(insurance?.risk_level)}`}
                >
                  {insurance?.risk_level ?? "—"}
                </p>
              </div>
            </section>
          )}
          {latest && (
            <section className="rounded-2xl border border-blue-500/20 bg-[#101827] p-6">
              <h2 className="mb-4 flex items-center gap-2 font-semibold text-white">
                <Activity className="text-blue-400" />
                YOLO Detection Source
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-sm text-slate-400">Detection Source</p>
                  <p className="mt-1 font-semibold text-white">
                    {latest.detection_source ?? "—"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-400">Source Analysis ID</p>
                  <p className="mt-1 font-semibold text-white">
                    {latest.source_analysis_id ?? "—"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-400">Detections Processed</p>
                  <p className="mt-1 font-semibold text-white">
                    {latest.detection_count ?? safety?.total_detections ?? "—"}
                  </p>
                </div>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-white">
                <Clock className="text-blue-400" />
                Assessment History
              </h2>
              <span className="text-sm text-slate-400">
                Total:{" "}
                {pageLoading || projectError || error || !project
                  ? "—"
                  : totalAssessments}
              </span>
            </div>

            {pageLoading || historyLoading ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading assessment history...
              </p>
            ) : projectError || error ? null : !project ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No projects are available.
              </p>
            ) : history.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No previous assessments found for this project.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-700 text-slate-400">
                    <tr>
                      <th className="p-3">Assessment</th>
                      <th className="p-3">Unified Project Score</th>
                      <th className="p-3">Unified Risk Level</th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item) => (
                      <tr
                        key={item.assessment_id}
                        className="border-b border-slate-800"
                      >
                        <td className="p-3 text-white">
                          #{item.assessment_id}
                        </td>
                        <td className="p-3">
                          {formatScore(item.risk_score)}
                        </td>
                        <td
                          className={`p-3 font-semibold ${riskColor(item.risk_level)}`}
                        >
                          {item.risk_level}
                        </td>
                        <td className="p-3 text-slate-400">
                          {item.created_at
                            ? new Date(item.created_at).toLocaleString()
                            : "—"}
                        </td>
                        <td className="p-3 text-yellow-400">
                          {item.assessment_status}
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() =>
                              void viewAssessment(item.assessment_id)
                            }
                            disabled={
                              viewingAssessmentId === item.assessment_id
                            }
                            className="rounded-lg border border-slate-700 px-3 py-2 text-xs hover:bg-slate-700 disabled:opacity-50"
                          >
                            {viewingAssessmentId === item.assessment_id
                              ? "Loading..."
                              : "View"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!projectError && !error && project && (
            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                disabled={skip === 0 || historyLoading}
                onClick={() =>
                  void loadHistory(
                    Number(projectId),
                    Math.max(0, skip - HISTORY_LIMIT)
                  )
                }
                className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <span className="text-xs text-slate-500">
                Showing{" "}
                {totalAssessments === 0 ? 0 : skip + 1}
                {" – "}
                {Math.min(skip + HISTORY_LIMIT, totalAssessments)}
                {" of "}
                {totalAssessments}
              </span>

              <button
                type="button"
                disabled={
                  skip + HISTORY_LIMIT >= totalAssessments || historyLoading
                }
                onClick={() =>
                  void loadHistory(Number(projectId), skip + HISTORY_LIMIT)
                }
                className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:opacity-40"
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
            )}
          </section>

          <footer className="border-t border-slate-800 pt-5 text-center text-xs text-slate-500">
            BUILD SURE AI · AI-assisted construction risk analysis · Human
            verification required
          </footer>

          {showDetail && latest && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
              <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#101827] p-6">

                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-white">
                      Assessment #{latest.assessment_id}
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Complete Risk Assessment Details
                    </p>
                  </div>

                  <button
                    onClick={() => setShowDetail(false)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-700"
                  >
                    Close
                  </button>
                </div>

                <div className="mb-6 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl bg-[#0b1120] p-4">
                    <p className="text-sm text-slate-400">Unified Project Risk Score</p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {Number(latest.risk_score).toFixed(1)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#0b1120] p-4">
                    <p className="text-sm text-slate-400">Unified Risk Level</p>
                    <p className={`mt-2 text-2xl font-bold ${riskColor(latest.risk_level)}`}>
                      {latest.risk_level}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#0b1120] p-4">
                    <p className="text-sm text-slate-400">Assessment Status</p>
                    <p className="mt-2 break-words text-sm text-yellow-400">
                      {latest.assessment_status}
                    </p>
                  </div>
                </div>

                {[
                  { title: "Safety Assessment", data: latest.safety_assessment },
                  { title: "Compliance Assessment", data: latest.compliance_assessment },
                  { title: "Insurance Assessment", data: latest.insurance_assessment },
                  { title: "Recommendations", data: latest.recommendations },
                ].map((section) => (
                  <section
                    key={section.title}
                    className="mb-5 rounded-xl border border-slate-700 bg-[#0b1120] p-4"
                  >
                    <h3 className="mb-3 font-semibold text-blue-400">
                      {section.title}
                    </h3>

                    <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs leading-6 text-slate-300">
                      {JSON.stringify(section.data ?? [], null, 2)}
                    </pre>
                  </section>
                ))}

                <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 text-sm text-yellow-300">
                  AI-generated findings require human verification.
                </div>

              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
