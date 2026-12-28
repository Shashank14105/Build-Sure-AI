
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FileText,
  Download,
  RefreshCw,
  Plus,
  Clock,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  FileSearch,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
} from "recharts";

import { API_BASE_URL } from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";

interface Report {
  id: number;
  project_id: number;
  assessment_id?: number | null;
  report_type: string;
  summary: string | null;
  generated_at: string | null;
  download_url: string;
}

interface RiskInfo {
  score: number;
  level: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface RiskChartPoint extends RiskInfo {
  reportId: number;
  chartKey: string;
  dateLabel: string;
  dateTimestamp: number | null;
  isLatest: boolean;
}

type ReportType =
  | "construction_risk_assessment"
  | "daily_site_report"
  | "project_health_report";

type ReportHistoryType = "all" | ReportType;

export default function ReportsPage() {
  const [reportType, setReportType] =
    useState<ReportType>("construction_risk_assessment");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [auditAssessmentId, setAuditAssessmentId] = useState<number | null>(null);
  const [auditAssessment, setAuditAssessment] =
    useState<Record<string, unknown> | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [historyType, setHistoryType] =
    useState<ReportHistoryType>("all");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [comparisonReportId, setComparisonReportId] = useState("");
  const [comparisonReportId2, setComparisonReportId2] = useState("");
  const {
    project,
    loading: projectLoading,
    error: projectError,
  } = useActiveProject();
  const projectId = project ? String(project.id) : "";

  const loadReports = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    setError("");
    setReports([]);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${project.id}/reports`
      );

      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? "The selected project was not found. Choose a project from the Projects page."
            : `Could not load reports (${response.status})`
        );
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error("The report history response was invalid.");
      }
      setReports(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load reports"
      );
    } finally {
      setLoading(false);
    }
  }, [project]);

  useEffect(() => {
    if (project) {
      void loadReports();
    } else if (!projectLoading) {
      setReports([]);
      setLoading(false);
    }
  }, [loadReports, project, projectLoading]);

  async function generateReport() {
    setGenerating(true);
    setError("");
    setSuccess("");

    try {
      if (
        reportType === "daily_site_report" &&
        (!startDate || !endDate || startDate > endDate)
      ) {
        throw new Error("Choose a valid daily report date range.");
      }

      const endpoint =
        reportType === "daily_site_report"
          ? `${API_BASE_URL}/api/projects/${projectId}/reports/daily?start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`
          : reportType === "project_health_report"
            ? `${API_BASE_URL}/api/projects/${projectId}/reports/health`
          : `${API_BASE_URL}/api/projects/${projectId}/reports/generate`;
      const response = await fetch(
        endpoint,
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Report generation failed");
      }

      setSuccess(
        data.reused_existing
          ? `Daily report #${data.report_id} already exists; its saved snapshot was reused.`
          : `Report #${data.report_id} generated successfully.`
      );
      await loadReports();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Report generation failed"
      );
    } finally {
      setGenerating(false);
    }
  }

  function downloadReport(report: Report) {
    window.open(
      `${API_BASE_URL}${report.download_url}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function viewSourceAssessment(report: Report) {
    if (report.assessment_id == null) return;

    setAuditAssessmentId(report.assessment_id);
    setAuditAssessment(null);
    setAuditError("");
    setAuditLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${report.project_id}/risk-intelligence/${report.assessment_id}`
      );
      const data: unknown = await response.json();

      if (!response.ok) {
        const detail =
          isRecord(data) && typeof data.detail === "string"
            ? data.detail
            : `Could not load assessment (${response.status})`;
        throw new Error(detail);
      }

      if (
        !isRecord(data) ||
        data.assessment_id !== report.assessment_id ||
        data.project_id !== report.project_id
      ) {
        throw new Error("The source assessment response was invalid.");
      }

      setAuditAssessment(data);
    } catch (loadError) {
      setAuditError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load the source assessment."
      );
    } finally {
      setAuditLoading(false);
    }
  }

  const formatDate = (date: string | null) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // Extract unified risk information from the report summary.
  const getRiskInfo = (summary: string | null): RiskInfo | null => {
    if (!summary) return null;

    const match = summary.match(
      /Unified Project Risk:\s*([\d.]+)\/100\s*\(([^)]+)\)/i
    );

    if (!match) return null;

    const score = Number(match[1]);
    if (!Number.isFinite(score)) return null;

    return {
      score,
      level: match[2],
    };
  };

  const historyDateRangeValid =
    !historyStartDate ||
    !historyEndDate ||
    historyStartDate <= historyEndDate;

  const filteredReports = reports.filter((report) => {
    if (historyType !== "all" && report.report_type !== historyType) {
      return false;
    }

    if (!historyStartDate && !historyEndDate) return true;

    if (!report.generated_at) return false;
    const generatedAt = new Date(report.generated_at);
    if (Number.isNaN(generatedAt.getTime())) return false;

    const generatedDate = generatedAt.toISOString().slice(0, 10);
    return (
      (!historyStartDate || generatedDate >= historyStartDate) &&
      (!historyEndDate || generatedDate <= historyEndDate)
    );
  });

  const comparableReports = filteredReports.filter((report) =>
    getRiskInfo(report.summary)
  );
  const comparisonReport = comparableReports.find(
    (report) => String(report.id) === comparisonReportId
  );
  const comparisonReport2 = comparableReports.find(
    (report) => String(report.id) === comparisonReportId2
  );
  const comparisonRisk = comparisonReport
    ? getRiskInfo(comparisonReport.summary)
    : null;
  const comparisonRisk2 = comparisonReport2
    ? getRiskInfo(comparisonReport2.summary)
    : null;
  const comparisonDelta =
    comparisonRisk && comparisonRisk2
      ? Number((comparisonRisk2.score - comparisonRisk.score).toFixed(2))
      : null;

  // Risk classification styling.
  const getRiskStyle = (level: string) => {
    switch (level.toLowerCase()) {
      case "critical":
        return "bg-red-500/10 text-red-400 border-red-500/30";

      case "high":
        return "bg-orange-500/10 text-orange-400 border-orange-500/30";

      case "moderate":
        return "bg-yellow-500/10 text-yellow-400 border-yellow-500/30";

      case "low":
        return "bg-green-500/10 text-green-400 border-green-500/30";

      default:
        return "bg-slate-500/10 text-slate-400 border-slate-500/30";
    }
  };

  const riskHistory = reports
    .map((report) => ({
      id: report.id,
      generated_at: report.generated_at,
      risk: getRiskInfo(report.summary),
    }))
    .filter(
      (item): item is typeof item & { risk: RiskInfo } =>
        item.risk !== null
    )
    .sort((a, b) => {
      const dateA = a.generated_at
        ? new Date(a.generated_at).getTime()
        : 0;

      const dateB = b.generated_at
        ? new Date(b.generated_at).getTime()
        : 0;

      return dateB - dateA || b.id - a.id;
    });

  const latestRisk = riskHistory[0]?.risk ?? null;
  const previousRisk = riskHistory[1]?.risk ?? null;

  const riskChange =
    latestRisk && previousRisk
      ? Number((latestRisk.score - previousRisk.score).toFixed(2))
      : null;

  const riskChartData: RiskChartPoint[] = riskHistory
    .map((item) => {
      const date = item.generated_at
        ? new Date(item.generated_at)
        : null;
      const hasValidDate = date !== null && !Number.isNaN(date.getTime());

      return {
        reportId: item.id,
        chartKey: String(item.id),
        score: item.risk.score,
        level: item.risk.level,
        dateTimestamp: hasValidDate ? date.getTime() : null,
        dateLabel: hasValidDate
          ? date.toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : "Date unavailable",
        isLatest: item.id === riskHistory[0]?.id,
      };
    })
    .sort((a, b) => {
      if (a.dateTimestamp === null && b.dateTimestamp !== null) return -1;
      if (a.dateTimestamp !== null && b.dateTimestamp === null) return 1;
      if (
        a.dateTimestamp !== null &&
        b.dateTimestamp !== null &&
        a.dateTimestamp !== b.dateTimestamp
      ) {
        return a.dateTimestamp - b.dateTimestamp;
      }

      return a.reportId - b.reportId;
    });

  const latestChartPoint =
    riskChartData.find((point) => point.isLatest) ?? null;

  return (
    <div className="min-h-screen bg-[#0b1120] text-white p-6 md:p-10">
      <div className="max-w-7xl mx-auto">

        {/* Page Header */}
        <div className="mb-8">
          <p className="text-blue-400 text-sm mb-2">
            Workspace / Reports
          </p>

          <h1 className="text-3xl font-bold">
            Reports & Documentation
          </h1>

          <p className="text-slate-400 mt-2">
            Generate, manage and download construction risk assessment reports.
          </p>
        </div>

        {/* Report Generation */}
        <div className="bg-[#131e30] border border-slate-800 rounded-xl p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h2 className="text-lg font-semibold">Generate a Project Report</h2>

            <p className="text-slate-400 text-sm mt-1">
              {reportType === "daily_site_report"
                ? "Summarize stored project activity and findings for a selected UTC date range."
                : reportType === "project_health_report"
                  ? "Summarize the current assessment, stored assessment history, project findings, and alert read state."
                  : "Generate a PDF containing assessment results, hazards, recommendations and verification status."}
            </p>

            <p className="text-blue-400 text-sm mt-3">
              Active Project:{" "}
              {projectLoading
                ? "Loading..."
                : project
                  ? `${project.name} (ID: ${project.id})`
                  : "No project selected"}
            </p>

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="report-type"
                  className="block text-xs text-slate-400 mb-1"
                >
                  Report type
                </label>
                <select
                  id="report-type"
                  value={reportType}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (
                      value === "construction_risk_assessment" ||
                      value === "daily_site_report" ||
                      value === "project_health_report"
                    ) {
                      setReportType(value);
                    }
                  }}
                  className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
                >
                  <option value="construction_risk_assessment">
                    Comprehensive Risk Assessment
                  </option>
                  <option value="daily_site_report">Daily Site Report</option>
                  <option value="project_health_report">
                    Project Health Report
                  </option>
                </select>
              </div>

              {reportType === "daily_site_report" && (
                <>
                  <div>
                    <label
                      htmlFor="daily-report-start"
                      className="block text-xs text-slate-400 mb-1"
                    >
                      Start date (UTC)
                    </label>
                    <input
                      id="daily-report-start"
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="daily-report-end"
                      className="block text-xs text-slate-400 mb-1"
                    >
                      End date (UTC)
                    </label>
                    <input
                      id="daily-report-end"
                      type="date"
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            onClick={generateReport}
            disabled={
              projectLoading ||
              generating ||
              !project ||
              (reportType === "daily_site_report" &&
                (!startDate || !endDate || startDate > endDate))
            }
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-3 rounded-lg font-semibold transition"
          >
            {generating ? (
              <RefreshCw size={18} className="animate-spin" />
            ) : (
              <Plus size={18} />
            )}

            {generating
              ? "Generating..."
              : reportType === "daily_site_report"
                ? "Generate Daily Site PDF"
                : reportType === "project_health_report"
                  ? "Generate Project Health PDF"
                : "Generate PDF Report"}
          </button>
        </div>

        {/* Success Message */}
        {success && (
          <div className="mb-5 p-4 rounded-lg border border-green-800 bg-green-950/40 text-green-400 flex gap-2">
            <CheckCircle2 size={20} />
            {success}
          </div>
        )}

        {/* Error Message */}
        {(projectError || error) && (
          <div className="mb-5 p-4 rounded-lg border border-red-800 bg-red-950/40 text-red-400 flex gap-2">
            <AlertCircle size={20} />
            {projectError || error}
          </div>
        )}


        {/* Risk Trend Analysis */}
        {latestRisk && (
          <div className="bg-[#131e30] border border-slate-800 rounded-xl p-6 mb-8">
            <div className="flex items-center gap-2 mb-5">
              <ShieldAlert className="text-blue-400" size={21} />
              <h2 className="text-lg font-semibold">
                Project Risk Trend
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-[#0b1120] rounded-lg p-4">
                <p className="text-slate-400 text-sm">Latest Risk Score</p>
                <p className="text-2xl font-bold mt-2">
                  {latestRisk.score.toFixed(2)}
                  <span className="text-sm text-slate-500"> / 100</span>
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  {latestRisk.level}
                </p>
              </div>

              <div className="bg-[#0b1120] rounded-lg p-4">
                <p className="text-slate-400 text-sm">Previous Risk Score</p>
                <p className="text-2xl font-bold mt-2">
                  {previousRisk
                    ? previousRisk.score.toFixed(2)
                    : "N/A"}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  {previousRisk ? previousRisk.level : "No previous assessment"}
                </p>
              </div>

              <div className="bg-[#0b1120] rounded-lg p-4">
                <p className="text-slate-400 text-sm">Risk Change</p>

                {riskChange !== null ? (
                  <>
                    <p
                      className={`text-2xl font-bold mt-2 ${
                        riskChange > 0
                          ? "text-red-400"
                          : riskChange < 0
                          ? "text-green-400"
                          : "text-slate-300"
                      }`}
                    >
                      {riskChange > 0 ? "+" : ""}
                      {riskChange.toFixed(2)}
                    </p>

                    <p className="text-sm text-slate-400 mt-1">
                      {riskChange > 0
                        ? "Risk increased"
                        : riskChange < 0
                        ? "Risk decreased"
                        : "No change"}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-400 mt-3">
                    Generate another assessment to compare.
                  </p>
                )}
              </div>
            </div>

            {riskChange !== null && (
              <p className="text-xs text-slate-500 mt-4">
                Comparison uses the two most recent reports containing unified
                risk scores. A lower score indicates lower assessed risk.
              </p>
            )}
          </div>
        )}

        {/* Historical Risk Trend */}
        {!projectLoading && !projectError && !error && project && (
        <div className="bg-[#131e30] border border-slate-800 rounded-xl p-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg font-semibold">
                Historical Project Risk Trend
              </h2>
              <p className="text-slate-400 text-sm mt-1">
                {riskChartData.length} report(s) with unified risk scores.
                Dates show report generation time; assessment timestamps are
                not available in report history.
              </p>
            </div>
            {latestChartPoint && (
              <span className="text-sm text-green-400">
                Latest available report: #{latestChartPoint.reportId}
              </span>
            )}
          </div>

          {riskChartData.length >= 2 ? (
            <div
              className="h-72 w-full"
              role="img"
              aria-label="Historical unified project risk score by report generation date"
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={riskChartData}
                  margin={{ top: 12, right: 16, bottom: 8, left: 0 }}
                >
                  <CartesianGrid
                    stroke="#334155"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="chartKey"
                    tickFormatter={(value: string) =>
                      riskChartData.find(
                        (point) => point.chartKey === String(value)
                      )?.dateLabel ?? "Date unavailable"
                    }
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    axisLine={{ stroke: "#475569" }}
                    tickLine={{ stroke: "#475569" }}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 20, 40, 60, 80, 100]}
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0b1120",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      color: "#e2e8f0",
                    }}
                    labelStyle={{ color: "#cbd5e1" }}
                    labelFormatter={(_label, payload) => {
                      const point = payload[0]?.payload as
                        | RiskChartPoint
                        | undefined;
                      return point
                        ? `Report #${point.reportId} · ${point.dateLabel} · ${point.level}`
                        : "Report risk";
                    }}
                    formatter={(value) => [
                      `${Number(value).toFixed(2)} / 100`,
                      "Unified risk score",
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Unified risk score"
                    stroke="#60a5fa"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#60a5fa", strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: "#93c5fd" }}
                  />
                  {latestChartPoint && (
                    <ReferenceDot
                      x={latestChartPoint.chartKey}
                      y={latestChartPoint.score}
                      r={7}
                      fill="#22c55e"
                      stroke="#e2e8f0"
                      strokeWidth={2}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-lg bg-[#0b1120] px-5 py-10 text-center">
              <p className="font-medium text-slate-200">
                {riskChartData.length === 1
                  ? "Not enough history to show a trend yet."
                  : "No report history contains a unified risk score yet."}
              </p>
              <p className="text-sm text-slate-400 mt-2">
                {riskChartData.length === 1
                  ? "A second report with a unified risk score is needed to compare historical results."
                  : "Generate a report after a unified assessment is available to begin tracking project risk."}
              </p>
            </div>
          )}
        </div>
        )}

        <section className="mb-5 rounded-xl border border-slate-800 bg-[#131e30] p-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Filter report history</h2>
            <p className="mt-1 text-sm text-slate-400">
              Date filters use the report generation date in UTC.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="history-report-type" className="text-xs text-slate-400">
                Report type
              </label>
              <select
                id="history-report-type"
                value={historyType}
                onChange={(event) =>
                  setHistoryType(event.target.value as ReportHistoryType)
                }
                className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
              >
                <option value="all">All report types</option>
                <option value="construction_risk_assessment">
                  Comprehensive Risk Assessment
                </option>
                <option value="daily_site_report">Daily Site Report</option>
                <option value="project_health_report">
                  Project Health Report
                </option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-start-date" className="text-xs text-slate-400">
                Generated from (UTC)
              </label>
              <input
                id="history-start-date"
                type="date"
                value={historyStartDate}
                onChange={(event) => setHistoryStartDate(event.target.value)}
                className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-end-date" className="text-xs text-slate-400">
                Generated through (UTC)
              </label>
              <input
                id="history-end-date"
                type="date"
                value={historyEndDate}
                onChange={(event) => setHistoryEndDate(event.target.value)}
                className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setHistoryType("all");
                setHistoryStartDate("");
                setHistoryEndDate("");
                setComparisonReportId("");
                setComparisonReportId2("");
              }}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              Clear filters
            </button>
          </div>
          {!historyDateRangeValid && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              The start date must be on or before the end date.
            </p>
          )}
        </section>

        <section className="mb-8 rounded-xl border border-slate-800 bg-[#131e30] p-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Compare risk reports</h2>
            <p className="mt-1 text-sm text-slate-400">
              Choose two reports with unified risk scores from the filtered history.
            </p>
          </div>
          {comparableReports.length < 2 ? (
            <p className="text-sm text-slate-400">
              At least two risk-scored reports must match the current filters.
            </p>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="comparison-report-one" className="text-xs text-slate-400">
                    First report
                  </label>
                  <select
                    id="comparison-report-one"
                    value={comparisonReportId}
                    onChange={(event) => setComparisonReportId(event.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
                  >
                    <option value="">Choose a report</option>
                    {comparableReports.map((report) => (
                      <option key={report.id} value={report.id}>
                        #{report.id} · {getRiskInfo(report.summary)?.score.toFixed(2)} / 100 · {formatDate(report.generated_at)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="comparison-report-two" className="text-xs text-slate-400">
                    Second report
                  </label>
                  <select
                    id="comparison-report-two"
                    value={comparisonReportId2}
                    onChange={(event) => setComparisonReportId2(event.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
                  >
                    <option value="">Choose a report</option>
                    {comparableReports.map((report) => (
                      <option key={report.id} value={report.id}>
                        #{report.id} · {getRiskInfo(report.summary)?.score.toFixed(2)} / 100 · {formatDate(report.generated_at)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {comparisonDelta !== null &&
              comparisonReport &&
              comparisonReport2 &&
              comparisonReport.id !== comparisonReport2.id ? (
                <div className="mt-4 rounded-lg bg-[#0b1120] p-4">
                  <p className="text-sm text-slate-300">
                    Report #{comparisonReport.id}: {comparisonRisk?.score.toFixed(2)} / 100 ({comparisonRisk?.level})
                    {" → "}
                    Report #{comparisonReport2.id}: {comparisonRisk2?.score.toFixed(2)} / 100 ({comparisonRisk2?.level})
                  </p>
                  <p
                    className={`mt-2 text-lg font-semibold ${
                      comparisonDelta > 0
                        ? "text-red-400"
                        : comparisonDelta < 0
                          ? "text-green-400"
                          : "text-slate-300"
                    }`}
                  >
                    Change: {comparisonDelta > 0 ? "+" : ""}
                    {comparisonDelta.toFixed(2)} points
                    {comparisonDelta > 0
                      ? " (risk increased)"
                      : comparisonDelta < 0
                        ? " (risk decreased)"
                        : " (no change)"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    A lower score indicates lower assessed risk. This compares
                    stored report summaries, not independently verified outcomes.
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-400">
                  Select two different reports to see their score change.
                </p>
              )}
            </>
          )}
        </section>

        {/* Report History Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-semibold">
              Generated Reports
            </h2>

            <p className="text-slate-400 text-sm mt-1">
              {projectLoading || loading || projectError || error || !project
                ? "Report history unavailable"
                : `Showing ${filteredReports.length} of ${reports.length} report(s)`}
            </p>
          </div>

          <button
            onClick={() => void loadReports()}
            disabled={loading || projectLoading || !project}
            className="flex items-center gap-2 border border-slate-700 hover:bg-slate-800 px-4 py-2 rounded-lg"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* Report History */}
        {projectLoading || loading ? (
          <div className="text-center py-16 text-slate-400">
            Loading reports...
          </div>
        ) : projectError || error ? null : !project ? (
          <div className="bg-[#131e30] border border-slate-800 rounded-xl text-center py-16">
            <FileText size={45} className="mx-auto text-slate-500 mb-4" />
            <h3 className="text-lg font-semibold">No projects are available</h3>
          </div>
        ) : reports.length === 0 || !historyDateRangeValid ? (
          <div className="bg-[#131e30] border border-slate-800 rounded-xl text-center py-16">
            <FileText
              size={45}
              className="mx-auto text-slate-500 mb-4"
            />

            <h3 className="text-lg font-semibold">
              {reports.length === 0
                ? "No reports generated yet"
                : "No reports match these filters"}
            </h3>
            <p className="text-slate-400 text-sm mt-2">
              {reports.length === 0
                ? "Generate your first project risk assessment PDF."
                : "Adjust or clear the report type and date filters."}
            </p>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="bg-[#131e30] border border-slate-800 rounded-xl text-center py-16">
            <FileText size={45} className="mx-auto text-slate-500 mb-4" />
            <h3 className="text-lg font-semibold">No reports match these filters</h3>
            <p className="text-slate-400 text-sm mt-2">
              Adjust or clear the report type and date filters.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredReports.map((report) => {
              const riskInfo = getRiskInfo(report.summary);

              return (
                <div
                  key={report.id}
                  className="bg-[#131e30] border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="flex items-start gap-4">
                    <div className="bg-blue-500/10 text-blue-400 p-3 rounded-lg">
                      <FileText size={25} />
                    </div>

                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">
                        {report.report_type === "daily_site_report"
                          ? `Daily Site Report #${report.id}`
                          : report.report_type === "project_health_report"
                            ? `Project Health Report #${report.id}`
                          : `Construction Risk Assessment #${report.id}`}
                      </h3>

                      <p className="text-slate-400 text-sm mt-1 capitalize">
                        {report.report_type.replaceAll("_", " ")}
                      </p>

                      {/* Unified Risk Information */}
                      {riskInfo && (
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2">
                            <ShieldAlert
                              size={17}
                              className="text-slate-400"
                            />

                            <span className="text-slate-300 text-sm">
                              Unified Risk:
                            </span>

                            <span className="text-white font-semibold text-sm">
                              {riskInfo.score.toFixed(2)}/100
                            </span>
                          </div>

                          <span
                            className={`px-3 py-1 rounded-full border text-xs font-semibold ${getRiskStyle(
                              riskInfo.level
                            )}`}
                          >
                            {riskInfo.level}
                          </span>
                        </div>
                      )}

                      {/* Report Summary */}
                      <p className="text-slate-300 text-sm mt-3 leading-relaxed">
                        {report.summary || "No summary available"}
                      </p>

                      {/* Generation Date */}
                      <div className="flex items-center gap-2 text-slate-500 text-xs mt-3">
                        <Clock size={14} />
                        {formatDate(report.generated_at)}
                      </div>
                    </div>
                  </div>

                  {/* Download */}
                  <div className="flex flex-col gap-2 shrink-0">
                    {typeof report.assessment_id === "number" && (
                      <button
                        onClick={() => void viewSourceAssessment(report)}
                        disabled={auditLoading}
                        className="flex items-center justify-center gap-2 border border-slate-700 hover:bg-slate-800 px-4 py-2.5 rounded-lg font-medium disabled:opacity-50"
                      >
                        <FileSearch size={17} />
                        {auditLoading &&
                        auditAssessmentId === report.assessment_id
                          ? "Loading assessment..."
                          : `View assessment #${report.assessment_id}`}
                      </button>
                    )}
                    <button
                      onClick={() => downloadReport(report)}
                      className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2.5 rounded-lg font-medium"
                    >
                      <Download size={17} />
                      Download PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {auditAssessmentId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-assessment-title"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-[#131e30] p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2
                id="audit-assessment-title"
                className="text-xl font-semibold"
              >
                Source Assessment #{auditAssessmentId}
              </h2>
              <button
                onClick={() => {
                  setAuditAssessmentId(null);
                  setAuditAssessment(null);
                  setAuditError("");
                }}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            {auditLoading ? (
              <p className="text-slate-400">Loading assessment details...</p>
            ) : auditError ? (
              <p role="alert" className="text-red-300">
                {auditError}
              </p>
            ) : auditAssessment ? (
              <>
                <div className="mb-4 grid gap-3 sm:grid-cols-2">
                  <p className="rounded-lg bg-slate-900 p-3">
                    Risk score:{" "}
                    {typeof auditAssessment.risk_score === "number" &&
                    Number.isFinite(auditAssessment.risk_score)
                      ? auditAssessment.risk_score.toFixed(2)
                      : "Not available"}
                  </p>
                  <p className="rounded-lg bg-slate-900 p-3">
                    Risk level:{" "}
                    {typeof auditAssessment.risk_level === "string"
                      ? auditAssessment.risk_level
                      : "Not available"}
                  </p>
                  <p className="rounded-lg bg-slate-900 p-3">
                    Status:{" "}
                    {typeof auditAssessment.assessment_status === "string"
                      ? auditAssessment.assessment_status.replaceAll("_", " ")
                      : "Not available"}
                  </p>
                  <p className="rounded-lg bg-slate-900 p-3">
                    Assessed:{" "}
                    {typeof auditAssessment.created_at === "string"
                      ? formatDate(auditAssessment.created_at)
                      : "Date unavailable"}
                  </p>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-300">
                  {JSON.stringify(auditAssessment, null, 2)}
                </pre>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
