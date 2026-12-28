
"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  Activity,
  Upload,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  BarChart3,
} from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";

const COLORS = ["#22c55e", "#eab308", "#f97316", "#ef4444"];

interface Analytics {
  project_id: number;
  project_name: string;
  total_uploads: number;
  total_analyses: number;
  total_detections: number;
  unverified_risks: number;
  media_distribution: Record<string, number>;
  risk_distribution: Record<string, number>;
  hazard_distribution: Record<string, number>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const {
    project,
    loading: projectLoading,
    error: projectError,
  } = useActiveProject();

  const fetchAnalytics = useCallback(async (id: number) => {
    setLoading(true);
    setError("");
    setData(null);

    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/projects/${id}/analytics`
      );

      setData(response.data);
    } catch (err: any) {
      setData(null);
      setError(
        err.response?.data?.detail ||
        "Unable to load analytics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (project) void fetchAnalytics(project.id);
  }, [fetchAnalytics, project]);

  const riskData = ["Low", "Moderate", "High", "Critical"]
    .map((level) => ({
      name: level,
      value: data?.risk_distribution?.[level] || 0,
    }))
    .filter((item) => item.value > 0);

  const mediaData = Object.entries(
    data?.media_distribution || {}
  ).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
  }));

  const hazardData = Object.entries(
    data?.hazard_distribution || {}
  ).map(([name, value]) => ({
    name,
    count: value,
  }));

  const cards = [
    {
      title: "Total Uploads",
      value: data?.total_uploads ?? 0,
      icon: Upload,
      color: "text-blue-400",
    },
    {
      title: "Total Analyses",
      value: data?.total_analyses ?? 0,
      icon: Activity,
      color: "text-purple-400",
    },
    {
      title: "Object Detections",
      value: data?.total_detections ?? 0,
      icon: ShieldAlert,
      color: "text-cyan-400",
    },
    {
      title: "Unverified Risks",
      value: data?.unverified_risks ?? 0,
      icon: AlertTriangle,
      color: "text-orange-400",
    },
  ];

  return (
    <main className="min-h-screen bg-[#0b1120] p-6 text-slate-200 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-blue-400">
              Workspace / Analytics
            </p>
            <h1 className="mt-2 text-3xl font-bold text-white">
              Risk Analytics
            </h1>
            <p className="mt-2 text-slate-400">
              Construction site performance and hazard statistics.
            </p>
          </div>

          <button
            onClick={() => project && void fetchAnalytics(project.id)}
            disabled={loading || projectLoading || !project}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-3 text-white hover:border-blue-500 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </header>

        {project && (
          <div className="rounded-lg border border-slate-800 bg-[#111c2e] p-4">
            <p className="text-sm text-slate-400">Active Project</p>
            <p className="mt-1 font-semibold text-white">
              {project.name} (ID: {project.id})
            </p>
          </div>
        )}

        {(projectError || error) && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
            {projectError || error}
          </div>
        )}

        {projectLoading || loading ? (
          <div className="py-24 text-center text-slate-400">
            <RefreshCw className="mx-auto mb-3 animate-spin" />
            Loading project analytics...
          </div>
        ) : !projectError && !error && !project ? (
          <div className="py-24 text-center text-slate-400">
            No projects are available.
          </div>
        ) : !projectError && !error && data ? (
          <>
            {/* KPI cards */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {cards.map((card) => {
                const Icon = card.icon;

                return (
                  <div
                    key={card.title}
                    className="rounded-xl border border-slate-800 bg-[#111c2e] p-5"
                  >
                    <Icon size={25} className={card.color} />
                    <p className="mt-4 text-sm text-slate-400">
                      {card.title}
                    </p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {card.value.toLocaleString()}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* Charts */}
            <section className="grid gap-6 lg:grid-cols-2">

              {/* Risk distribution */}
              <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <h2 className="text-lg font-semibold text-white">
                  Risk Distribution
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Number of analyses in each risk category.
                </p>

                <div className="mt-6 h-80">
                  {riskData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={riskData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          outerRadius={105}
                          label={({ name, value }) =>
                            `${name}: ${value}`
                          }
                        >
                          {riskData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={
                                COLORS[
                                  ["Low", "Moderate", "High", "Critical"]
                                    .indexOf(entry.name)
                                ]
                              }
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
                      No risk distribution data available.
                    </div>
                  )}
                </div>
              </div>

              {/* Media distribution */}
              <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <h2 className="text-lg font-semibold text-white">
                  Upload Distribution
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Images and videos uploaded to this project.
                </p>

                <div className="mt-6 h-80">
                  {mediaData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={mediaData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          outerRadius={105}
                          label={({ name, value }) =>
                            `${name}: ${value}`
                          }
                        >
                          {mediaData.map((entry, index) => (
                            <Cell
                              key={entry.name}
                              fill={index === 0 ? "#3b82f6" : "#a855f7"}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-500">
                      No upload data available.
                    </div>
                  )}
                </div>
              </div>

            </section>

            {/* Hazard distribution */}
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <h2 className="text-lg font-semibold text-white">
                Hazard Frequency
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Recorded risk findings by hazard type.
              </p>

              <div className="mt-6 h-80">
                {hazardData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={hazardData}
                      margin={{ top: 15, right: 20, left: 0, bottom: 45 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#263449"
                      />
                      <XAxis
                        dataKey="name"
                        stroke="#94a3b8"
                        angle={-20}
                        textAnchor="end"
                        interval={0}
                      />
                      <YAxis
                        allowDecimals={false}
                        stroke="#94a3b8"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#111c2e",
                          border: "1px solid #334155",
                          borderRadius: "8px",
                          color: "#fff",
                        }}
                      />
                      <Bar
                        dataKey="count"
                        fill="#3b82f6"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-500">
                    No hazard findings recorded.
                  </div>
                )}
              </div>
            </section>

            {/* Hazard table */}
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <h2 className="mb-5 text-lg font-semibold text-white">
                Hazard Summary
              </h2>

              {hazardData.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-700 text-slate-400">
                      <tr>
                        <th className="py-3">Hazard Type</th>
                        <th className="py-3">Recorded Findings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hazardData.map((hazard) => (
                        <tr
                          key={hazard.name}
                          className="border-b border-slate-800"
                        >
                          <td className="py-4 font-medium text-white">
                            {hazard.name}
                          </td>
                          <td className="py-4 text-slate-300">
                            {hazard.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No hazard records found.
                </p>
              )}
            </section>

            <p className="text-xs text-slate-500">
              Analytics reflect saved experimental AI assessments.
              Risk findings require human verification.
              Repeated video observations are not unique worker counts.
            </p>
          </>
        ) : null}
      </div>
    </main>
  );
}
