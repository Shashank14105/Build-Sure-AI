
"use client";

import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import {
  getSafetySummary,
  getSafetyViolations,
  getSafetyAlerts,
  updateSafetyAlertReadState,
  updatePPEVerification,
} from "@/lib/api";
import Sidebar from "@/components/Sidebar";

import {
  ShieldAlert,
  HardHat,
  AlertTriangle,
  Bell,
  CheckCircle,
  Clock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useActiveProject } from "@/lib/useActiveProject";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";

interface SafetySummary {
  project_id: number;
  project_name: string;
  statistics: {
    total_ppe_violations: number;
    pending_verification: number;
    verified_violations: number;
    total_incidents: number;
    unverified_incidents: number;
    total_alerts: number;
    unread_alerts: number;
  };
  violation_breakdown: Record<string, number>;
}

interface Violation {
  id: number;
  analysis_id: number | null;
  violation_type: string;
  confidence: number | null;
  timestamp_seconds: number | null;
  verification_status: string;
  created_at: string | null;
}

interface SafetyAlert {
  id: number;
  alert_type: string;
  message: string;
  severity: string | null;
  is_read: boolean;
  created_at: string | null;
}

type AlertFilter = "all" | "unread" | "read";

const COLORS = ["#f97316", "#eab308", "#ef4444", "#3b82f6"];

function getRequestError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }

  return error instanceof Error ? error.message : fallback;
}

export default function SafetyPage() {
  const [summary, setSummary] = useState<SafetySummary | null>(null);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [updatingViolationId, setUpdatingViolationId] = useState<number | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<number | null>(null);
  const [alertFilter, setAlertFilter] = useState<AlertFilter>("all");
  const [actionMessage, setActionMessage] = useState("");
  const {
    project,
    loading: projectLoading,
    error: projectError,
  } = useActiveProject();
  const projectId = project ? String(project.id) : "";

  const fetchSafetyData = useCallback(async (id: string) => {
    if (!id) return;

    setLoading(true);
    setError("");
    setSummary(null);
    setViolations([]);
    setAlerts([]);

    try {
      const [summaryData, violationData, alertData] =
        await Promise.all([
          getSafetySummary(Number(id)),
          getSafetyViolations(Number(id)),
          getSafetyAlerts(Number(id)),
        ]);

      setSummary(summaryData);
      setViolations(violationData.violations || []);
      setAlerts(alertData.alerts || []);
    } catch (err: any) {
      setSummary(null);
      setViolations([]);
      setAlerts([]);
      setError(
        err.response?.data?.detail ||
        "Unable to load Safety Intelligence data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePPEVerification = async (
    violationId: number,
    status: "verified" | "rejected"
  ) => {
    try {
      setUpdatingViolationId(violationId);
      setActionMessage("");
      setError("");

      await updatePPEVerification(Number(projectId), violationId, status);

      setActionMessage(
        `Violation #${violationId} successfully marked as ${status}.`
      );

      await fetchSafetyData(projectId);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        "Unable to update PPE verification status."
      );
    } finally {
      setUpdatingViolationId(null);
    }
  };

  const handleAlertReadState = async (
    alertId: number,
    isRead: boolean
  ) => {
    const currentAlert = alerts.find((alert) => alert.id === alertId);
    if (!currentAlert || currentAlert.is_read === isRead) return;

    try {
      setUpdatingAlertId(alertId);
      setActionMessage("");
      setError("");

      await updateSafetyAlertReadState(
        Number(projectId),
        alertId,
        isRead
      );

      setAlerts((currentAlerts) =>
        currentAlerts.map((alert) =>
          alert.id === alertId ? { ...alert, is_read: isRead } : alert
        )
      );
      setSummary((currentSummary) => {
        if (!currentSummary) return currentSummary;

        const unreadChange = isRead ? -1 : 1;
        return {
          ...currentSummary,
          statistics: {
            ...currentSummary.statistics,
            unread_alerts: Math.max(
              0,
              currentSummary.statistics.unread_alerts + unreadChange
            ),
          },
        };
      });
      setActionMessage(
        `Alert #${alertId} marked as ${isRead ? "read" : "unread"}.`
      );
    } catch (error) {
      setError(
        getRequestError(error, "Unable to update the alert read state.")
      );
    } finally {
      setUpdatingAlertId(null);
    }
  };

  useEffect(() => {
    if (project) {
      void fetchSafetyData(String(project.id));
    } else {
      setSummary(null);
      setViolations([]);
      setAlerts([]);
    }
  }, [fetchSafetyData, project]);

  const statistics = summary?.statistics;
  const visibleAlerts = alerts
    .filter((alert) => {
      if (alertFilter === "unread") return !alert.is_read;
      if (alertFilter === "read") return alert.is_read;
      return true;
    })
    .slice(0, 10);

  const violationData = Object.entries(
    summary?.violation_breakdown || {}
  ).map(([name, value]) => ({
    name,
    value,
  }));

  const cards = [
    {
      title: "PPE Violations",
      value: statistics?.total_ppe_violations ?? null,
      icon: HardHat,
      color: "text-orange-400",
      description: "Recorded violation events",
    },
    {
      title: "Pending Verification",
      value: statistics?.pending_verification ?? null,
      icon: Clock,
      color: "text-yellow-400",
      description: "Awaiting human review",
    },
    {
      title: "Safety Incidents",
      value: statistics?.total_incidents ?? null,
      icon: AlertTriangle,
      color: "text-red-400",
      description: "Recorded incident entries",
    },
    {
      title: "Unread Alerts",
      value: statistics?.unread_alerts ?? null,
      icon: Bell,
      color: "text-blue-400",
      description: "Require attention",
    },
  ];

  function formatDate(value: string | null) {
    if (!value) return "Not available";

    return new Date(value).toLocaleString();
  }

  function formatConfidence(value: number | null) {
    if (value === null || value === undefined) return "N/A";

    const percentage = value <= 1 ? value * 100 : value;
    return `${percentage.toFixed(1)}%`;
  }

  function severityStyle(severity: string | null) {
    switch (severity?.toLowerCase()) {
      case "critical":
        return "bg-red-500/15 text-red-400";
      case "high":
        return "bg-orange-500/15 text-orange-400";
      case "moderate":
        return "bg-yellow-500/15 text-yellow-400";
      default:
        return "bg-slate-700 text-slate-300";
    }
  }

  return (
  <div className="min-h-screen bg-[#0b1120]">
    <Sidebar />

    <main className="min-h-screen bg-[#0b1120] p-6 text-slate-200 md:p-10 lg:ml-64">
      <div className="mx-auto max-w-7xl space-y-8">

        {/* HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-blue-400">
              Workspace / Safety Intelligence
            </p>

            <h1 className="mt-2 text-3xl font-bold text-white">
              Safety Intelligence
            </h1>

            <p className="mt-2 text-slate-400">
              Monitor PPE compliance, safety violations and alerts.
            </p>
          </div>

          <button
            onClick={() => fetchSafetyData(projectId)}
            disabled={projectLoading || loading || !projectId}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-3 text-white hover:border-blue-500 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </header>

        {/* ACTIVE PROJECT */}
        {project && (
          <div className="rounded-lg border border-slate-800 bg-[#111c2e] p-4">
            <p className="text-sm text-slate-400">Active Project</p>
            <p className="mt-1 font-semibold text-white">
              {project.name} (ID: {project.id})
            </p>
          </div>
        )}

        {/* ERROR */}
        {(projectError || error) && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
            {projectError || error}
          </div>
        )}

        {actionMessage && (
          <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-green-300">
            {actionMessage}
          </div>
        )}

        {projectLoading || loading ? (
          <div className="py-24 text-center text-slate-400">
            <RefreshCw className="mx-auto mb-3 animate-spin" />
            Loading Safety Intelligence...
          </div>
        ) : !projectError && !error && !project ? (
          <div className="py-24 text-center text-slate-400">
            No projects are available.
          </div>
        ) : !projectError && !error && summary ? (
          <>
            {/* KPI CARDS */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {cards.map((card) => {
                const Icon = card.icon;

                return (
                  <div
                    key={card.title}
                    className="rounded-xl border border-slate-800 bg-[#111c2e] p-5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-slate-400">
                        {card.title}
                      </p>
                      <Icon size={24} className={card.color} />
                    </div>

                    <p className="mt-5 text-3xl font-bold text-white">
                      {card.value?.toLocaleString() ?? "—"}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      {card.description}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* VIOLATION CHART AND VERIFICATION */}
            <section className="grid gap-6 lg:grid-cols-2">

              <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <h2 className="text-lg font-semibold text-white">
                  PPE Violation Distribution
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Recorded violations by PPE category.
                </p>

                <div className="mt-6 h-80">
                  {violationData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={violationData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          outerRadius={105}
                          label={({ name, value }) =>
                            `${name}: ${value}`
                          }
                        >
                          {violationData.map((entry, index) => (
                            <Cell
                              key={entry.name}
                              fill={COLORS[index % COLORS.length]}
                            />
                          ))}
                        </Pie>

                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#111c2e",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#fff",
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-500">
                      No PPE violations recorded.
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="text-blue-400" size={25} />
                  <h2 className="text-lg font-semibold text-white">
                    Verification Overview
                  </h2>
                </div>

                <div className="mt-7 space-y-6">

                  <div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">
                        Pending verification
                      </span>
                      <strong className="text-yellow-400">
                        {statistics?.pending_verification ?? "—"}
                      </strong>
                    </div>

                    <div className="mt-2 h-2 rounded-full bg-slate-800">
                      <div
                        className="h-2 rounded-full bg-yellow-500"
                        style={{
                          width: `${
                            statistics?.total_ppe_violations
                              ? (statistics.pending_verification /
                                  statistics.total_ppe_violations) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">
                        Verified violations
                      </span>
                      <strong className="text-green-400">
                        {statistics?.verified_violations ?? "—"}
                      </strong>
                    </div>

                    <div className="mt-2 h-2 rounded-full bg-slate-800">
                      <div
                        className="h-2 rounded-full bg-green-500"
                        style={{
                          width: `${
                            statistics?.total_ppe_violations
                              ? (statistics.verified_violations /
                                  statistics.total_ppe_violations) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-5">
                    <p className="text-sm text-slate-400">
                      Human verification is required before treating
                      model-generated violations as confirmed incidents.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 rounded-lg bg-blue-500/10 p-4">
                    <ShieldAlert className="text-blue-400" />
                    <p className="text-sm text-blue-300">
                      AI-assisted safety assessment
                    </p>
                  </div>

                </div>
              </div>

            </section>

            {/* PPE VIOLATIONS TABLE */}
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <h2 className="text-lg font-semibold text-white">
                PPE Violation Records
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Latest recorded PPE violation events.
              </p>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-700 text-slate-400">
                    <tr>
                      <th className="py-3">Violation</th>
                      <th className="py-3">Analysis ID</th>
                      <th className="py-3">Confidence</th>
                      <th className="py-3">Timestamp</th>
                      <th className="py-3">Verification</th>
                      <th className="py-3">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {violations.map((violation) => (
                      <tr
                        key={violation.id}
                        className="border-b border-slate-800"
                      >
                        <td className="py-4 font-medium text-white">
                          {violation.violation_type}
                        </td>

                        <td className="py-4 text-slate-400">
                          {violation.analysis_id ?? "N/A"}
                        </td>

                        <td className="py-4 text-slate-300">
                          {formatConfidence(violation.confidence)}
                        </td>

                        <td className="py-4 text-slate-400">
                          {violation.timestamp_seconds !== null
                            ? `${violation.timestamp_seconds}s`
                            : "N/A"}
                        </td>

                        <td className="py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs ${
                              violation.verification_status === "verified"
                                ? "bg-green-500/10 text-green-400"
                                : violation.verification_status === "rejected"
                                ? "bg-red-500/10 text-red-400"
                                : "bg-yellow-500/10 text-yellow-400"
                            }`}
                          >
                            {violation.verification_status === "requires_human_verification"
                              ? "Pending"
                              : violation.verification_status === "verified"
                              ? "Verified"
                              : violation.verification_status === "rejected"
                              ? "Rejected"
                              : violation.verification_status}
                          </span>
                        </td>

                        <td className="py-4">
                          {violation.verification_status === "requires_human_verification" ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => handlePPEVerification(violation.id, "verified")}
                                disabled={updatingViolationId !== null}
                                className="rounded-md bg-green-600 px-3 py-2 text-xs font-medium text-white hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {updatingViolationId === violation.id ? "Updating..." : "Verify"}
                              </button>

                              <button
                                onClick={() => handlePPEVerification(violation.id, "rejected")}
                                disabled={updatingViolationId !== null}
                                className="rounded-md bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">Reviewed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!violations.length && (
                  <p className="py-8 text-center text-slate-500">
                    No violation records available.
                  </p>
                )}
              </div>
            </section>

            {/* SAFETY ALERTS */}
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Safety Alerts
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    {statistics?.total_alerts ?? "—"} stored ·{" "}
                    {statistics?.unread_alerts ?? "—"} unread
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label
                    htmlFor="safety-alert-filter"
                    className="text-xs text-slate-400"
                  >
                    Show
                  </label>
                  <select
                    id="safety-alert-filter"
                    value={alertFilter}
                    onChange={(event) =>
                      setAlertFilter(event.target.value as AlertFilter)
                    }
                    className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-sm text-white"
                  >
                    <option value="all">All alerts</option>
                    <option value="unread">Unread</option>
                    <option value="read">Read</option>
                  </select>
                  <Bell className="text-blue-400" />
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {visibleAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle
                        className={
                          alert.severity?.toLowerCase() === "high"
                            ? "mt-1 text-orange-400"
                            : "mt-1 text-yellow-400"
                        }
                      />

                      <div>
                        <p className="text-xs text-slate-400">
                          {alert.alert_type}
                        </p>
                        <p className="font-medium text-white">
                          {alert.message}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(alert.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs ${severityStyle(
                          alert.severity
                        )}`}
                      >
                        {alert.severity || "Unspecified"}
                      </span>

                      <span className="text-xs text-slate-500">
                        {alert.is_read ? "Read" : "Unread"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleAlertReadState(alert.id, !alert.is_read)
                        }
                        disabled={updatingAlertId === alert.id}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                      >
                        {updatingAlertId === alert.id
                          ? "Saving..."
                          : alert.is_read
                            ? "Mark unread"
                            : "Mark read"}
                      </button>
                    </div>
                  </div>
                ))}

                {!visibleAlerts.length && (
                  <p className="py-8 text-center text-slate-500">
                    {alerts.length
                      ? `No ${alertFilter} safety alerts available.`
                      : "No safety alerts available."}
                  </p>
                )}
              </div>
              <p className="mt-4 text-xs text-slate-500">
                Read state is a viewing marker only. Alert resolution and
                acknowledgement are not tracked.
              </p>
            </section>

            {/* FOOTER */}
            <footer className="flex flex-wrap justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500">
              <span>
                BUILD SURE AI · Safety Intelligence
              </span>

              <span>
                Experimental AI assessment · Human verification required
              </span>
            </footer>
          </>
        ) : null}
      </div>
    </main>
  </div>
  );
}
