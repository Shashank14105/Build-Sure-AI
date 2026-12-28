
"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  ClipboardCheck,
} from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";

interface Risk {
  id: number;
  hazard_type: string;
  severity: string;
  confidence: number;
  description?: string;
  recommendation?: string;
  timestamp_seconds?: number;
  verification_status: string;
}

export default function VerificationPage() {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const {
    project,
    loading: projectLoading,
    error: projectError,
  } = useActiveProject();
  const projectId = project ? String(project.id) : "";

  const loadRisks = useCallback(async (id: string) => {
    if (!id) return;

    setLoading(true);
    setError("");
    setRisks([]);

    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/projects/${id}/risks`
      );

      if (response.data.project_id !== Number(id)) {
        throw new Error("Risk findings did not match the selected project.");
      }

      setRisks(response.data.risks || []);
    } catch (err: any) {
      setRisks([]);
      setError(
        err.response?.data?.detail || "Unable to load risk findings."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (project) {
      void loadRisks(String(project.id));
    } else {
      setRisks([]);
    }
  }, [loadRisks, project]);

  async function updateStatus(
    riskId: number,
    status: string
  ) {
    setUpdatingId(riskId);
    setError("");

    try {
      await axios.patch(
        `${API_BASE_URL}/api/projects/${projectId}/risks/${riskId}/verification`,
        { verification_status: status }
      );

      await loadRisks(projectId);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        "Unable to update verification status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const pending = risks.filter(
    (r) => r.verification_status === "requires_human_verification"
  ).length;

  const verified = risks.filter(
    (r) => r.verification_status === "verified"
  ).length;

  const rejected = risks.filter(
    (r) => r.verification_status === "rejected"
  ).length;

  const filteredRisks = risks.filter((risk) => {
    if (filter === "all") return true;
    if (filter === "pending")
      return risk.verification_status === "requires_human_verification";
    return risk.verification_status === filter;
  });

  return (
    <main className="min-h-screen bg-[#0b1120] p-6 text-slate-200 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">

        <header>
          <p className="text-sm text-blue-400">
            Workspace / Human Verification
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Risk Verification Centre
          </h1>
          <p className="mt-2 text-slate-400">
            Review AI-detected construction hazards and record human decisions.
          </p>
        </header>

        {/* Statistics */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Findings",
              value: risks.length,
              icon: ClipboardCheck,
              color: "text-blue-400",
            },
            {
              label: "Pending Review",
              value: pending,
              icon: Clock,
              color: "text-yellow-400",
            },
            {
              label: "Verified",
              value: verified,
              icon: CheckCircle2,
              color: "text-green-400",
            },
            {
              label: "Rejected",
              value: rejected,
              icon: XCircle,
              color: "text-red-400",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-xl border border-slate-800 bg-[#111c2e] p-5"
              >
                <Icon size={25} className={item.color} />
                <p className="mt-4 text-sm text-slate-400">
                  {item.label}
                </p>
                <p className="mt-2 text-3xl font-bold text-white">
                  {projectLoading || loading || projectError || error || !project
                    ? "—"
                    : item.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Filter and refresh */}
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              ["all", "All Findings"],
              ["pending", "Pending"],
              ["verified", "Verified"],
              ["rejected", "Rejected"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={`rounded-lg px-4 py-2 text-sm ${
                  filter === value
                    ? "bg-blue-600 text-white"
                    : "border border-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => project && void loadRisks(String(project.id))}
            disabled={loading || projectLoading || !project}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:border-blue-500"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </section>

        {(projectError || error) && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {projectError || error}
          </div>
        )}

        {project && (
          <div className="rounded-lg border border-slate-800 bg-[#111c2e] p-4 text-sm">
            <span className="text-slate-400">Active Project: </span>
            <span className="font-semibold text-white">
              {project.name} (ID: {project.id})
            </span>
          </div>
        )}

        {/* Risk cards */}
        <section className="space-y-4">
          {projectLoading || loading ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="mx-auto mb-3 animate-spin" />
              Loading risk findings...
            </div>
          ) : projectError || error ? null : !project ? (
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] py-20 text-center text-slate-400">
              No projects are available.
            </div>
          ) : filteredRisks.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] py-20 text-center">
              <ShieldCheck
                size={45}
                className="mx-auto text-slate-600"
              />
              <p className="mt-4 font-semibold text-white">
                No findings in this category
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Try another filter or analyze more site media.
              </p>
            </div>
          ) : (
            filteredRisks.map((risk) => {
              const isPending =
                risk.verification_status ===
                "requires_human_verification";

              return (
                <article
                  key={risk.id}
                  className="rounded-xl border border-slate-800 bg-[#111c2e] p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-orange-500/10 p-3">
                        <AlertTriangle
                          className="text-orange-400"
                          size={23}
                        />
                      </div>

                      <div>
                        <h2 className="text-lg font-semibold text-white">
                          {risk.hazard_type}
                        </h2>
                        <p className="mt-1 text-sm text-slate-400">
                          Risk ID: {risk.id}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        isPending
                          ? "bg-yellow-500/10 text-yellow-400"
                          : risk.verification_status === "verified"
                          ? "bg-green-500/10 text-green-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {isPending
                        ? "Pending Review"
                        : risk.verification_status === "verified"
                        ? "Verified"
                        : "Rejected"}
                    </span>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg bg-[#0b1120] p-4">
                      <p className="text-xs text-slate-500">
                        Severity
                      </p>
                      <p className="mt-2 font-semibold text-white">
                        {risk.severity}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#0b1120] p-4">
                      <p className="text-xs text-slate-500">
                        Model Confidence
                      </p>
                      <p className="mt-2 font-semibold text-white">
                        {(risk.confidence * 100).toFixed(1)}%
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#0b1120] p-4">
                      <p className="text-xs text-slate-500">
                        Timestamp
                      </p>
                      <p className="mt-2 font-semibold text-white">
                        {risk.timestamp_seconds != null
                          ? `${risk.timestamp_seconds.toFixed(2)}s`
                          : "Not available"}
                      </p>
                    </div>
                  </div>

                  {risk.description && (
                    <div className="mt-5">
                      <p className="text-xs text-slate-500">
                        Description
                      </p>
                      <p className="mt-2 text-sm text-slate-300">
                        {risk.description}
                      </p>
                    </div>
                  )}

                  {risk.recommendation && (
                    <div className="mt-5 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
                      <p className="text-xs font-semibold text-blue-400">
                        RECOMMENDED ACTION
                      </p>
                      <p className="mt-2 text-sm text-slate-300">
                        {risk.recommendation}
                      </p>
                    </div>
                  )}

                  {isPending && (
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        disabled={updatingId === risk.id}
                        onClick={() =>
                          updateStatus(risk.id, "verified")
                        }
                        className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-500 disabled:opacity-50"
                      >
                        <CheckCircle2 size={17} />
                        Verify Finding
                      </button>

                      <button
                        disabled={updatingId === risk.id}
                        onClick={() =>
                          updateStatus(risk.id, "rejected")
                        }
                        className="flex items-center gap-2 rounded-lg border border-red-500/40 px-4 py-3 text-sm font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        <XCircle size={17} />
                        Reject Finding
                      </button>
                    </div>
                  )}

                  {updatingId === risk.id && (
                    <p className="mt-3 text-xs text-slate-400">
                      Saving review decision...
                    </p>
                  )}
                </article>
              );
            })
          )}
        </section>

        <p className="text-xs text-slate-500">
          Model confidence is not a probability of actual non-compliance.
          Review decisions should be based on site evidence and applicable
          safety requirements.
        </p>
      </div>
    </main>
  );
}
