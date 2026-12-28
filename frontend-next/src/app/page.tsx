
"use client";

import Link from "next/link";
import NextImage from "next/image";
import {
  ShieldCheck,
  ShieldAlert,
  LayoutDashboard,
  FolderKanban,
  Video,
  Image,
  ChartNoAxesCombined,
  FileText,
  Settings,
  Bell,
  Search,
  HardHat,
  AlertTriangle,
  Activity,
  ArrowUpRight,
  Menu,
  BrainCircuit,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

import { useEffect, useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [riskMatrix, setRiskMatrix] = useState<any>(null);
  const [matrixError, setMatrixError] = useState("");
  const [selectedCell, setSelectedCell] = useState<any>(null);
  const { project, loading: projectLoading, error: projectError } =
    useActiveProject();
  const projectId = project ? String(project.id) : "";

  // Fetch dashboard and risk matrix data.
  useEffect(() => {
    if (!projectId) return;

    async function loadDashboard() {
      try {
        setError("");

        const response = await fetch(
          `${API_BASE_URL}/api/projects/${projectId}/dashboard`
        );

        if (!response.ok) {
          throw new Error(`Dashboard API returned HTTP ${response.status}`);
        }

        setData(await response.json());
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Dashboard loading failed"
        );
      }
    }

    async function loadRiskMatrix() {
      try {
        setMatrixError("");

        const response = await fetch(
          `${API_BASE_URL}/api/projects/${projectId}/risk-matrix`
        );

        if (!response.ok) {
          throw new Error(`Risk matrix API returned HTTP ${response.status}`);
        }

        setRiskMatrix(await response.json());
        setSelectedCell(null);
      } catch (err) {
        setMatrixError(
          err instanceof Error
            ? err.message
            : "Risk matrix loading failed"
        );
      }
    }

    loadDashboard();
    loadRiskMatrix();
  }, [projectId]);

  const stats = data?.statistics;

  // Prepare risk distribution chart data.
  const chartData = Object.entries(
    data?.risk_distribution || {}
  )
    .map(([name, value]) => ({
      name,
      value: Number(value),
    }))
    .filter((item) => item.value > 0);

  // Existing risk distribution colors.
  const colors: Record<string, string> = {
    Low: "#22c55e",
    Moderate: "#eab308",
    High: "#f97316",
    Critical: "#ef4444",
  };

  // Heatmap colors are visual emphasis only.
  // They are not calibrated risk scores.
  const getMatrixColor = (
    severityIndex: number,
    confidenceIndex: number
  ) => {
    const intensity =
      ((severityIndex + 1) * (confidenceIndex + 1)) / 25;

    if (intensity <= 0.2) return "#22c55e";
    if (intensity <= 0.4) return "#a3cf45";
    if (intensity <= 0.6) return "#eab308";
    if (intensity <= 0.8) return "#f97316";

    return "#ef4444";
  };

  // Model-confidence bands.
  const confidenceLabels = [
    "0–20%",
    "20–40%",
    "40–60%",
    "60–80%",
    "80–100%",
  ];

  // Refresh the heatmap.
  async function refreshRiskMatrix() {
    try {
      setMatrixError("");

      const response = await fetch(
        `${API_BASE_URL}/api/projects/${projectId}/risk-matrix`
      );

      if (!response.ok) {
        throw new Error(`Risk matrix API returned HTTP ${response.status}`);
      }

      setRiskMatrix(await response.json());
      setSelectedCell(null);
    } catch (err) {
      setMatrixError(
        err instanceof Error
          ? err.message
          : "Risk matrix loading failed"
      );
    }
  }

  // Sidebar navigation.
  const navItems = [
    { icon: LayoutDashboard, label: "Overview", href: "/" },
    { icon: FolderKanban, label: "Projects", href: "/projects" },
    { icon: Video, label: "Site Monitoring", href: "/site-monitoring" },
    { icon: Image, label: "Frame Gallery", href: "/frame-gallery" },
    { icon: ChartNoAxesCombined, label: "Analytics", href: "/analytics" },
    { icon: FileText, label: "Reports", href: "/reports" },
    { icon: ShieldAlert, label: "Safety Intelligence", href: "/safety" },
    { icon: BrainCircuit, label: "Risk Intelligence", href: "/risk-intelligence" },
    { icon: ShieldCheck, label: "Verification", href: "/verification" },
  ];

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-200">

      {/* SIDEBAR */}
      <aside className="fixed left-0 top-0 hidden h-screen w-64 flex-col overflow-hidden border-r border-slate-800 bg-[#101827] p-6 lg:flex">

        <div className="mb-12 flex items-center gap-3">
          <NextImage
            src="/construct-nexus-iq-emblem.png"
            alt="Build Sure AI emblem"
            width={52}
            height={52}
            className="h-[52px] w-[52px] object-contain"
          />

          <div>
            <h1 className="font-bold tracking-wide text-white">
              CONSTRUCT
            </h1>

            <p className="text-xs tracking-[3px] text-blue-400">
              NEXUS IQ
            </p>
          </div>
        </div>

        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Workspace
        </p>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {navItems.map(({ icon: Icon, label, href }) => (
            <Link
              key={label}
              href={href}
              className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm ${
                href === "/"
                  ? "bg-blue-600/20 text-blue-400"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon size={19} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto shrink-0">
          <button className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm text-slate-400 hover:bg-slate-800">
            <Settings size={19} />
            Settings
          </button>

          <div className="mt-5 border-t border-slate-800 pt-5">
            <p className="text-xs text-slate-500">
              AI Risk Intelligence
            </p>

            <p className="mt-1 text-sm text-green-400">
              ● Backend connected
            </p>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="lg:ml-64">

        {/* HEADER */}
        <header className="flex h-20 items-center justify-between border-b border-slate-800 px-5 md:px-9">

          <div className="flex items-center gap-3">
            <Menu className="lg:hidden" />

            <div>
              <p className="text-xs text-slate-500">
                Workspace / Overview
              </p>

              <h2 className="font-semibold text-white">
                Construction Risk Dashboard
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <Search className="text-slate-400" size={19} />
            <Bell className="text-slate-400" size={19} />

            <NextImage
              src="/construct-nexus-iq-emblem.png"
              alt="Build Sure AI emblem"
              width={40}
              height={40}
              className="h-10 w-10 rounded-full object-contain"
            />
          </div>
        </header>

        <div className="space-y-8 p-5 md:p-9">

          {/* PROJECT OVERVIEW */}
          <section className="flex flex-wrap items-center justify-between gap-4">

            <div>
              <p className="text-sm text-slate-400">
                Welcome back
              </p>

              <h1 className="mt-1 text-2xl font-bold text-white md:text-3xl">
                Project Overview
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                Monitor site safety, hazards and construction risks.
              </p>
            </div>

            <div className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm">
              <span className="text-slate-400">
                Active Project:
              </span>

              <span className="font-semibold text-white">
                {projectLoading
                  ? "Loading projects..."
                  : project
                    ? `${project.name} (ID: ${project.id})`
                    : "No project selected"}
              </span>
            </div>

          </section>

          {/* DASHBOARD ERROR */}
          {(projectError || error) && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {projectError || error}
            </div>
          )}

          {/* KPI CARDS */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            {[
              {
                label: "Total Uploads",
                value: stats?.total_uploads,
                icon: FolderKanban,
                color: "text-blue-400",
              },
              {
                label: "Total Analyses",
                value: stats?.total_analyses,
                icon: Activity,
                color: "text-purple-400",
              },
              {
                label: "Object Detections",
                value: stats?.total_detections,
                icon: HardHat,
                color: "text-cyan-400",
              },
              {
                label: "Unverified Risks",
                value: stats?.unverified_risks,
                icon: AlertTriangle,
                color: "text-orange-400",
              },
            ].map(({ label, value, icon: Icon, color }) => (
              <div
                key={label}
                className="rounded-xl border border-slate-800 bg-[#111c2e] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">
                    {label}
                  </p>

                  <Icon className={color} size={21} />
                </div>

                <p className="mt-5 text-3xl font-bold text-white">
                  {value ?? "—"}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Live project statistics
                </p>
              </div>
            ))}

          </section>

          {/* PROJECT HEALTH AND IMPORTANT ALERTS */}
          <section className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
              <p className="text-sm text-slate-400">Unified Project Risk</p>
              <p className="mt-3 text-3xl font-bold text-white">
                {data?.unified_risk_intelligence?.latest_assessment?.risk_score ?? "—"}
              </p>
              <p className="mt-2 text-sm text-slate-300">
                {data?.unified_risk_intelligence?.latest_assessment?.risk_level || "No assessment"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
              <p className="text-sm text-slate-400">Safety and Compliance</p>
              <p className="mt-3 text-2xl font-bold text-white">
                {stats?.total_site_risks ?? "—"} site findings
              </p>
              <p className="mt-2 text-sm text-slate-300">
                {data?.safety_findings?.pending_human_verification ?? 0} PPE findings pending verification
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {data?.compliance_status?.non_compliant ?? 0} non-compliant checks
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
              <p className="text-sm text-slate-400">Unread Alerts</p>
              <p className="mt-3 text-3xl font-bold text-white">
                {data?.alerts?.unread ?? "—"}
              </p>
              <p className="mt-2 text-sm text-slate-300">
                {data?.alerts?.important?.length ?? 0} recent alerts shown
              </p>
            </div>
          </section>

          {data?.alerts?.important?.length > 0 && (
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-semibold text-white">Important Alerts</h3>
                <Link href="/safety" className="text-sm text-blue-400 hover:text-blue-300">
                  Open Safety Intelligence
                </Link>
              </div>
              <div className="space-y-3">
                {data.alerts.important.map((alert: any) => (
                  <div
                    key={alert.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 p-4"
                  >
                    <div>
                      <p className="font-semibold text-white">{alert.alert_type}</p>
                      <p className="mt-1 text-sm text-slate-400">{alert.message}</p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {alert.severity || "Unspecified"} · {alert.is_read ? "Read" : "Unread"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* CONSTRUCTION RISK MATRIX */}
          <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <h3 className="text-lg font-semibold text-white">
                  Construction Risk Heatmap
                </h3>

                <p className="mt-1 text-sm text-slate-400">
                  Severity versus YOLO model confidence
                </p>
              </div>

              <div className="flex items-center gap-3">

                <span className="rounded-lg bg-slate-900 px-3 py-2 text-xs text-slate-400">
                  {projectLoading || matrixError || projectError || !riskMatrix
                    ? "—"
                    : `${riskMatrix.included_findings} mapped findings`}
                </span>

                <button
                  onClick={refreshRiskMatrix}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Refresh
                </button>

              </div>
            </div>

            {matrixError ? (

              <div className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                {matrixError}
              </div>

            ) : projectLoading ? (
              <p className="py-12 text-center text-sm text-slate-400">
                Loading project...
              </p>
            ) : !project ? (
              <p className="py-12 text-center text-sm text-slate-400">
                No projects are available.
              </p>
            ) : !riskMatrix ? (

              <p className="py-12 text-center text-sm text-slate-400">
                Loading risk matrix...
              </p>

            ) : (

              <>

                {/* MATRIX GRID */}
                <div className="mt-7 overflow-x-auto">

                  <div className="min-w-[590px]">

                    <div className="mb-3 grid grid-cols-[115px_repeat(5,minmax(0,1fr))] gap-2">

                      <div className="flex items-center text-xs font-semibold text-slate-400">
                        SEVERITY
                      </div>

                      {confidenceLabels.map((label) => (
                        <div
                          key={label}
                          className="text-center text-xs font-semibold text-slate-400"
                        >
                          {label}
                        </div>
                      ))}

                    </div>

                    {riskMatrix.matrix.map(
                      (row: any, severityIndex: number) => (

                        <div
                          key={row.severity}
                          className="mb-2 grid grid-cols-[115px_repeat(5,minmax(0,1fr))] gap-2"
                        >

                          <div className="flex items-center text-sm font-semibold text-slate-300">
                            {row.severity}
                          </div>

                          {row.cells.map(
                            (cell: any, confidenceIndex: number) => {

                              const isSelected =
                                selectedCell?.severity === row.severity &&
                                selectedCell?.confidence_band === cell.confidence_band;

                              return (
                                <button
                                  key={cell.confidence_band}
                                  type="button"
                                  onClick={() =>
                                    setSelectedCell({
                                      severity: row.severity,
                                      confidence_band: cell.confidence_band,
                                      findings: cell.findings,
                                    })
                                  }
                                  title={`${row.severity} severity, ${cell.confidence_band} confidence, ${cell.count} findings`}
                                  aria-label={`${row.severity} severity, ${cell.confidence_band} confidence, ${cell.count} findings`}
                                  className={`flex h-16 flex-col items-center justify-center rounded-lg border transition hover:brightness-110 ${
                                    isSelected
                                      ? "border-white ring-2 ring-blue-400"
                                      : "border-white/10"
                                  }`}
                                  style={{
                                    backgroundColor: getMatrixColor(
                                      severityIndex,
                                      confidenceIndex
                                    ),
                                  }}
                                >

                                  <span className="text-xl font-bold text-white">
                                    {cell.count}
                                  </span>

                                  <span className="text-[10px] text-white/90">
                                    {cell.count === 1 ? "Finding" : "Findings"}
                                  </span>

                                </button>
                              );
                            }
                          )}

                        </div>
                      )
                    )}

                  </div>
                </div>

                {/* MATRIX LEGEND */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">

                  <p className="text-xs text-slate-400">
                    Horizontal axis: model confidence · Vertical axis: stored severity
                  </p>

                  <div className="flex flex-wrap gap-3 text-xs">

                    {[
                      ["#22c55e", "Lower visual emphasis"],
                      ["#eab308", "Moderate"],
                      ["#f97316", "High"],
                      ["#ef4444", "Highest visual emphasis"],
                    ].map(([color, label]) => (

                      <div
                        key={label}
                        className="flex items-center gap-1.5"
                      >
                        <span
                          className="h-3 w-3 rounded-sm"
                          style={{ backgroundColor: color }}
                        />

                        <span className="text-slate-400">
                          {label}
                        </span>
                      </div>

                    ))}

                  </div>
                </div>

                {/* SELECTED CELL DETAILS */}
                {selectedCell && (

                  <div className="mt-6 rounded-xl border border-blue-500/30 bg-slate-900/70 p-5">

                    <div className="flex flex-wrap items-center justify-between gap-3">

                      <div>
                        <h4 className="font-semibold text-white">
                          {selectedCell.severity} Severity
                        </h4>

                        <p className="text-sm text-slate-400">
                          Model confidence: {selectedCell.confidence_band}
                        </p>
                      </div>

                      <button
                        onClick={() => setSelectedCell(null)}
                        className="text-sm text-blue-400 hover:text-blue-300"
                      >
                        Clear selection
                      </button>

                    </div>

                    {selectedCell.findings.length === 0 ? (

                      <p className="mt-4 text-sm text-slate-400">
                        No findings in this matrix cell.
                      </p>

                    ) : (

                      <div className="mt-4 space-y-3">

                        {selectedCell.findings.map((finding: any) => (

                          <div
                            key={finding.risk_id}
                            className="rounded-lg border border-slate-700 p-4"
                          >

                            <div className="flex flex-wrap justify-between gap-2">

                              <span className="font-semibold text-white">
                                {finding.hazard_type}
                              </span>

                              <span className="text-xs text-slate-400">
                                Risk ID: {finding.risk_id}
                              </span>

                            </div>

                            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-400">

                              <span>
                                Confidence: {Number(finding.confidence).toFixed(1)}%
                              </span>

                              <span>
                                Status: {finding.verification_status || "Pending"}
                              </span>

                            </div>

                            {finding.description && (
                              <p className="mt-2 text-sm text-slate-300">
                                {finding.description}
                              </p>
                            )}

                            {finding.recommendation && (
                              <p className="mt-2 text-sm text-blue-300">
                                Recommended action: {finding.recommendation}
                              </p>
                            )}

                          </div>

                        ))}

                      </div>

                    )}

                  </div>

                )}

              </>

            )}

          </section>

          {/* RISK DISTRIBUTION AND UPLOAD SUMMARY */}
          <section className="grid gap-5 xl:grid-cols-3">

            {/* RISK DISTRIBUTION */}
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-6 xl:col-span-2">

              <h3 className="font-semibold text-white">
                Project Risk Distribution
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Distribution of analysis risk levels
              </p>

              {chartData.length > 0 ? (

                <div className="mt-5 h-64">

                  <ResponsiveContainer width="100%" height="100%">

                    <PieChart>

                      <Pie
                        data={chartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={65}
                        outerRadius={100}
                        paddingAngle={4}
                      >

                        {chartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={colors[entry.name] || "#64748b"}
                          />
                        ))}

                      </Pie>

                      <Tooltip
                        contentStyle={{
                          background: "#111c2e",
                          border: "1px solid #334155",
                          borderRadius: 8,
                        }}
                      />

                    </PieChart>

                  </ResponsiveContainer>

                </div>

              ) : (

                <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                  No risk distribution data available yet.
                </div>

              )}

              <div className="flex flex-wrap justify-center gap-5">

                {Object.entries(colors).map(([name, color]) => (

                  <div
                    key={name}
                    className="flex items-center gap-2 text-xs text-slate-400"
                  >

                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: color }}
                    />

                    {name}

                  </div>

                ))}

              </div>

            </div>

            {/* UPLOAD SUMMARY */}
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">

              <h3 className="font-semibold text-white">
                Upload Summary
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Project media overview
              </p>

              <div className="mt-8 space-y-7">

                <div className="flex items-center justify-between">

                  <div className="flex items-center gap-3">
                    <Image className="text-blue-400" />
                    <span className="text-sm text-slate-300">
                      Images
                    </span>
                  </div>

                  <strong>
                    {stats?.total_images ?? "—"}
                  </strong>

                </div>

                <div className="flex items-center justify-between">

                  <div className="flex items-center gap-3">
                    <Video className="text-purple-400" />
                    <span className="text-sm text-slate-300">
                      Videos
                    </span>
                  </div>

                  <strong>
                    {stats?.total_videos ?? "—"}
                  </strong>

                </div>

                <div className="border-t border-slate-800 pt-5">

                  <p className="text-xs text-slate-500">
                    Total media files
                  </p>

                  <p className="mt-2 text-3xl font-bold text-white">
                    {stats?.total_uploads ?? "—"}
                  </p>

                </div>

              </div>
            </div>

          </section>

          {/* RECENT ANALYSIS ACTIVITY */}
          <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">

            <div className="flex items-center justify-between">

              <div>
                <h3 className="font-semibold text-white">
                  Recent Analysis Activity
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Latest project image and video analyses
                </p>
              </div>

              <ArrowUpRight className="text-slate-500" />

            </div>

            <div className="mt-6 overflow-x-auto">

              <table className="w-full text-left text-sm">

                <thead className="border-b border-slate-800 text-xs uppercase text-slate-500">

                  <tr>
                    <th className="pb-4">Analysis</th>
                    <th className="pb-4">Type</th>
                    <th className="pb-4">Detections</th>
                    <th className="pb-4">Risk Score</th>
                    <th className="pb-4">Risk Level</th>
                  </tr>

                </thead>

                <tbody>

                  {(data?.recent_activity || []).map((item: any) => (

                    <tr
                      key={item.analysis_id}
                      className="border-b border-slate-800/70"
                    >

                      <td className="py-4 text-white">
                        {item.filename || `Analysis #${item.analysis_id}`}
                      </td>

                      <td className="py-4 capitalize text-slate-400">
                        {item.media_type || "—"}
                      </td>

                      <td className="py-4">
                        {item.total_detections}
                      </td>

                      <td className="py-4">
                        {item.risk_score}
                      </td>

                      <td className="py-4">

                        <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs text-green-400">
                          {item.risk_level}
                        </span>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

              {!data?.recent_activity?.length && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No analysis activity available.
                </p>
              )}

            </div>

          </section>

          {/* FOOTER */}
          <footer className="flex flex-wrap justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500">

            <span>
              BUILD SURE AI · Construction Risk Intelligence
            </span>

            <span>
              AI-assisted assessment · Human verification required
            </span>

            <span className="w-full text-center sm:text-right">
              Made by Shashank with 💖
            </span>

          </footer>

        </div>
      </main>
    </div>
  );
}
