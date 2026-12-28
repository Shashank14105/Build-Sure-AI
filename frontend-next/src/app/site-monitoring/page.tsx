
"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  UploadCloud,
  Image as ImageIcon,
  Video,
  ShieldCheck,
  Loader2,
  FileCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from "lucide-react";
import {
  API_BASE_URL,
  getAnalysisDetail,
  getProjectMedia,
  type AnalysisDetail,
  type ProjectMediaFile,
} from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";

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

export default function SiteMonitoring() {
  const {
    project,
    loading: projectLoading,
    error: projectError,
  } = useActiveProject();
  const projectId = project ? String(project.id) : "";
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savedMedia, setSavedMedia] = useState<ProjectMediaFile[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [selectedAnalysis, setSelectedAnalysis] =
    useState<AnalysisDetail | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<number | null>(null);
  const [detailError, setDetailError] = useState("");

  const isVideo = file?.type.startsWith("video/");

  function mediaUrl(path?: string) {
    if (!path) return "";
    const normalizedPath = path.replace(/\\/g, "/");
    if (/^https?:\/\//i.test(normalizedPath)) return normalizedPath;
    return new URL(normalizedPath, API_BASE_URL).toString();
  }

  const loadSavedMedia = useCallback(async (projectId: number) => {
    setHistoryLoading(true);
    setHistoryError("");
    setSavedMedia([]);
    setSelectedAnalysis(null);
    setDetailError("");

    try {
      const response = await getProjectMedia(projectId);
      if (
        response.project_id !== projectId ||
        !Array.isArray(response.media_files)
      ) {
        throw new Error("The media response did not match the selected project.");
      }

      setSavedMedia(response.media_files);
    } catch (loadError) {
      setHistoryError(
        getErrorMessage(loadError, "Unable to load saved project media.")
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (project) void loadSavedMedia(project.id);
  }, [loadSavedMedia, project]);

  async function handleUpload() {
    if (!file) {
      setError("Please select an image or video.");
      return;
    }

    if (!projectId || Number(projectId) <= 0) {
      setError("Select an existing project before analyzing media.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("project_id", projectId);
    formData.append("file", file);

    try {
      const endpoint = isVideo
        ? `${API_BASE_URL}/api/analyze/video`
        : `${API_BASE_URL}/api/analyze/image`;

      const response = await axios.post(endpoint, formData);

      console.log("COMPLETE BACKEND RESPONSE:", response.data);

      setResult(response.data);
      if (project) void loadSavedMedia(project.id);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        "Analysis failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadAnalysisDetail(analysisId: number) {
    if (!project) return;

    setDetailLoadingId(analysisId);
    setDetailError("");
    setSelectedAnalysis(null);

    try {
      const detail = await getAnalysisDetail(project.id, analysisId);
      if (
        detail.project_id !== project.id ||
        detail.analysis_id !== analysisId
      ) {
        throw new Error("The analysis response did not match the selected project.");
      }

      setSelectedAnalysis(detail);
    } catch (loadError) {
      setDetailError(
        getErrorMessage(loadError, "Unable to load the saved analysis.")
      );
    } finally {
      setDetailLoadingId(null);
    }
  }

  // Your video API nests risk fields inside risk_analysis.
  // Image API may return them at the top level.
  const risk = result?.risk_analysis || result || {};
  const score = risk.risk_score;
  const level = risk.risk_level;
  const findings = risk.findings || [];
  const recommendations = risk.recommendations || [];

  const totalDetections =
    result?.total_detections ??
    risk.total_detections ??
    result?.total_detections_count ??
    0;

  const videoUrl =
    result?.annotated_video_url ||
    risk?.media_outputs?.annotated_video_path ||
    result?.annotated_video_path;

  const imageUrl =
    result?.annotated_image_url ||
    risk?.media_outputs?.annotated_image_path ||
    result?.annotated_image_path;

  const frames =
    result?.annotated_frames ||
    risk?.media_outputs?.annotated_frames ||
    [];
  const savedResultData = selectedAnalysis?.result_data;
  const savedMediaOutputs = isRecord(savedResultData?.media_outputs)
    ? savedResultData.media_outputs
    : null;
  const savedAnnotatedImage =
    typeof savedMediaOutputs?.annotated_image_path === "string"
      ? savedMediaOutputs.annotated_image_path
      : null;
  const savedAnnotatedVideo =
    typeof savedMediaOutputs?.annotated_video_path === "string"
      ? savedMediaOutputs.annotated_video_path
      : null;
  const savedFindings = Array.isArray(savedResultData?.findings)
    ? savedResultData.findings.filter(isRecord)
    : [];
  const savedSafetyAnalysis = isRecord(savedResultData?.safety_analysis)
    ? savedResultData.safety_analysis
    : null;
  const savedSafetyViolations = Array.isArray(
    savedSafetyAnalysis?.violations
  )
    ? savedSafetyAnalysis.violations.filter(isRecord)
    : [];

  const riskColor: Record<string, string> = {
    Low: "text-green-400 bg-green-500/10",
    Moderate: "text-yellow-400 bg-yellow-500/10",
    High: "text-orange-400 bg-orange-500/10",
    Critical: "text-red-400 bg-red-500/10",
  };

  return (
    <main className="min-h-screen bg-[#0b1120] p-6 text-slate-200 md:p-10">
      <div className="mx-auto max-w-6xl space-y-8">

        <div>
          <p className="text-sm text-blue-400">
            Workspace / Monitoring
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Site Monitoring
          </h1>
          <p className="mt-2 text-slate-400">
            AI-powered construction site hazard detection and risk analysis.
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Active project:{" "}
            {projectLoading
              ? "Loading..."
              : project
                ? `${project.name} (ID: ${project.id})`
                : "No project selected"}
          </p>
        </div>

        {/* Upload section */}
        <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
          <div className="flex items-center gap-3">
            <ShieldCheck className="text-blue-400" size={25} />
            <h2 className="text-lg font-semibold text-white">
              New Site Analysis
            </h2>
          </div>

          <div className="mt-7 space-y-6">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Project ID
              </label>
              <div className="rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white">
                {project ? project.id : "—"}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Upload construction-site media
              </label>

              <label className="flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#0b1120] p-8 text-center hover:border-blue-500">
                {file ? (
                  <>
                    {isVideo ? (
                      <Video size={42} className="text-purple-400" />
                    ) : (
                      <ImageIcon size={42} className="text-blue-400" />
                    )}

                    <p className="mt-4 break-all font-medium text-white">
                      {file.name}
                    </p>

                    <p className="mt-2 text-sm text-slate-500">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>

                    <p className="mt-3 text-xs text-blue-400">
                      Click to select another file
                    </p>
                  </>
                ) : (
                  <>
                    <UploadCloud size={45} className="text-blue-400" />
                    <p className="mt-4 font-medium text-white">
                      Click to select an image or video
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      JPG, JPEG, PNG, MP4, AVI, MOV, MKV
                    </p>
                  </>
                )}

                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.mp4,.avi,.mov,.mkv"
                  className="hidden"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] || null);
                    setResult(null);
                    setError("");
                  }}
                />
              </label>
            </div>

            <button
              onClick={handleUpload}
              disabled={loading || projectLoading || !project || !file}
              className="flex w-full items-center justify-center gap-3 rounded-lg bg-blue-600 px-5 py-4 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Processing with YOLO...
                </>
              ) : (
                <>
                  <UploadCloud size={20} />
                  Upload and Analyze
                </>
              )}
            </button>

            {loading && (
              <p className="text-center text-sm text-slate-400">
                Processing media. Video analysis may take some time on CPU.
              </p>
            )}

            {(projectError || error) && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                {projectError || error}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Existing Uploads and Analyses
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Previously saved media and results for the selected project.
              </p>
            </div>
            <button
              onClick={() => project && void loadSavedMedia(project.id)}
              disabled={projectLoading || historyLoading || !project}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-blue-500 disabled:opacity-50"
            >
              {historyLoading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {(projectError || historyError) ? (
            <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {projectError || historyError}
            </div>
          ) : projectLoading || historyLoading ? (
            <p className="mt-5 py-8 text-center text-slate-400">
              Loading saved project media...
            </p>
          ) : !project ? (
            <p className="mt-5 py-8 text-center text-slate-400">
              No projects are available.
            </p>
          ) : savedMedia.length === 0 ? (
            <p className="mt-5 py-8 text-center text-slate-400">
              No saved uploads were returned for this project.
            </p>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {savedMedia.map((media) => (
                <article
                  key={media.id}
                  className="rounded-lg border border-slate-700 bg-[#0b1120] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-all font-semibold text-white">
                        {media.original_filename}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        {media.media_type} · {media.status}
                        {media.file_size !== null
                          ? ` · ${(media.file_size / (1024 * 1024)).toFixed(2)} MB`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-500/10 px-3 py-1 text-xs text-blue-300">
                      Media #{media.id}
                    </span>
                  </div>

                  {media.media_type === "image" ? (
                    <a
                      href={mediaUrl(media.media_url)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={mediaUrl(media.media_url)}
                        alt={media.original_filename}
                        loading="lazy"
                        className="mt-4 max-h-64 w-full rounded-lg bg-black object-contain"
                      />
                    </a>
                  ) : (
                    <a
                      href={mediaUrl(media.media_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-block text-sm text-blue-400 hover:underline"
                    >
                      Open stored video
                    </a>
                  )}

                  <div className="mt-4 border-t border-slate-700 pt-3">
                    <p className="text-sm font-medium text-slate-300">
                      Saved analyses: {media.analyses.length}
                    </p>
                    {media.analyses.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {media.analyses.map((analysis) => (
                          <li
                            key={analysis.analysis_id}
                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                          >
                            <span className="text-slate-400">
                              #{analysis.analysis_id} · {analysis.analysis_type} ·{" "}
                              {analysis.total_detections ?? "—"} detections
                            </span>
                            <button
                              onClick={() =>
                                void loadAnalysisDetail(analysis.analysis_id)
                              }
                              disabled={detailLoadingId === analysis.analysis_id}
                              className="text-blue-400 hover:underline disabled:opacity-50"
                            >
                              {detailLoadingId === analysis.analysis_id
                                ? "Loading..."
                                : "View saved results"}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-slate-500">
                        No saved analysis is linked to this upload.
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {detailError && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {detailError}
          </div>
        )}

        {selectedAnalysis && (
          <section className="space-y-5 rounded-xl border border-slate-800 bg-[#111c2e] p-6">
            <div>
              <p className="text-sm text-blue-400">
                Saved Analysis #{selectedAnalysis.analysis_id}
              </p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                {selectedAnalysis.media_file?.original_filename ??
                  selectedAnalysis.analysis_type}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                {selectedAnalysis.total_detections ?? "—"} detections ·{" "}
                {selectedAnalysis.risk_score ?? "Risk score unavailable"}{" "}
                {selectedAnalysis.risk_level
                  ? `/100 · ${selectedAnalysis.risk_level}`
                  : ""}
              </p>
            </div>

            {savedAnnotatedImage && (
              <div>
                <h3 className="mb-2 font-medium text-white">
                  Saved annotated image
                </h3>
                <a
                  href={mediaUrl(savedAnnotatedImage)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    src={mediaUrl(savedAnnotatedImage)}
                    alt="Saved annotated analysis output"
                    loading="lazy"
                    className="max-h-[520px] w-full rounded-lg bg-black object-contain"
                  />
                </a>
              </div>
            )}

            {savedAnnotatedVideo && (
              <div>
                <h3 className="mb-2 font-medium text-white">
                  Saved annotated video
                </h3>
                <video
                  controls
                  preload="metadata"
                  src={mediaUrl(savedAnnotatedVideo)}
                  className="w-full rounded-lg border border-slate-700"
                />
              </div>
            )}

            {savedFindings.length > 0 && (
              <div>
                <h3 className="mb-2 font-medium text-white">
                  Saved risk findings
                </h3>
                <ul className="space-y-2">
                  {savedFindings.map((finding, index) => (
                    <li
                      key={index}
                      className="rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-sm text-slate-300"
                    >
                      {String(finding.hazard ?? "Risk finding")}
                      {typeof finding.confidence === "number"
                        ? ` · ${(finding.confidence * 100).toFixed(1)}% confidence`
                        : ""}
                      {typeof finding.risk_contribution === "number"
                        ? ` · contribution ${finding.risk_contribution}`
                        : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="mb-2 font-medium text-white">
                Object detections ({selectedAnalysis.detections.length})
              </h3>
              {selectedAnalysis.detections.length > 0 ? (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {selectedAnalysis.detections.map((detection) => (
                    <div
                      key={detection.id}
                      className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#0b1120] p-3 text-sm"
                    >
                      <span className="text-slate-200">
                        {detection.class_name}
                      </span>
                      <span className="text-slate-400">
                        {(detection.confidence * 100).toFixed(1)}% confidence
                        {detection.timestamp_seconds !== null
                          ? ` · ${detection.timestamp_seconds.toFixed(2)}s`
                          : ""}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  No detection records were returned for this analysis.
                </p>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-medium text-white">
                PPE / safety findings (
                {selectedAnalysis.ppe_violations.length ||
                  savedSafetyViolations.length}
                )
              </h3>
              {selectedAnalysis.ppe_violations.length > 0 ||
              savedSafetyViolations.length > 0 ? (
                <ul className="space-y-2">
                  {selectedAnalysis.ppe_violations.length > 0
                    ? selectedAnalysis.ppe_violations.map((violation) => (
                    <li
                      key={violation.id}
                      className="rounded-lg bg-[#0b1120] p-3 text-sm text-slate-300"
                    >
                      {violation.violation_type} · {violation.verification_status}
                    </li>
                  ))
                    : savedSafetyViolations.map((violation, index) => (
                    <li
                      key={`stored-${index}`}
                      className="rounded-lg bg-[#0b1120] p-3 text-sm text-slate-300"
                    >
                      {String(violation.violation_type ?? "Safety finding")}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">
                  No PPE or safety findings were returned for this analysis.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Analysis results */}
        {result && (
          <div className="space-y-6">

            <section className="rounded-xl border border-green-500/30 bg-[#111c2e] p-6">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="text-green-400" size={25} />
                <h2 className="text-lg font-semibold text-white">
                  Analysis Completed
                </h2>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg bg-[#0b1120] p-5">
                  <p className="text-sm text-slate-400">Risk Score</p>
                  <p className="mt-3 text-3xl font-bold text-white">
                    {score ?? "Not returned"}
                    {score !== undefined && "/100"}
                  </p>
                </div>

                <div className="rounded-lg bg-[#0b1120] p-5">
                  <p className="text-sm text-slate-400">Risk Level</p>
                  <p className={`mt-3 inline-block rounded-full px-3 py-1 text-xl font-bold ${
                    riskColor[level] || "text-slate-300"
                  }`}>
                    {level ?? "Not returned"}
                  </p>
                </div>

                <div className="rounded-lg bg-[#0b1120] p-5">
                  <p className="text-sm text-slate-400">Total Detections</p>
                  <p className="mt-3 text-3xl font-bold text-white">
                    {totalDetections}
                  </p>
                </div>
              </div>

              <div className="mt-5 text-sm text-slate-400">
                Assessment status:{" "}
                <span className="text-orange-300">
                  {risk.assessment_status || "Requires review"}
                </span>
              </div>
            </section>

            {/* Annotated video */}
            {videoUrl && (
              <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <h2 className="mb-4 text-lg font-semibold text-white">
                  Annotated Video
                </h2>

                <video
                  key={videoUrl}
                  controls
                  playsInline
                  className="w-full rounded-lg border border-slate-700"
                  src={mediaUrl(videoUrl)}
                />

                <a
                  href={mediaUrl(videoUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-block text-sm text-blue-400 hover:underline"
                >
                  Open annotated video separately
                </a>
              </section>
            )}

            {/* Annotated image */}
            {imageUrl && (
              <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <h2 className="mb-4 text-lg font-semibold text-white">
                  Annotated Image
                </h2>

                <a href={mediaUrl(imageUrl)} target="_blank" rel="noreferrer">
                  <img
                    src={mediaUrl(imageUrl)}
                    alt="YOLO annotated construction site"
                    className="max-h-[650px] w-full rounded-lg object-contain"
                  />
                </a>
              </section>
            )}

            {/* Risk findings */}
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold text-white">
                <AlertTriangle className="text-orange-400" />
                Detected Risks
              </h2>

              {findings.length ? (
                <div className="space-y-3">
                  {findings.map((finding: any, index: number) => (
                    <div
                      key={index}
                      className="rounded-lg border border-slate-700 bg-[#0b1120] p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-semibold text-orange-300">
                          {finding.hazard}
                        </p>
                        <span className="text-sm text-slate-400">
                          Confidence: {(finding.confidence * 100).toFixed(1)}%
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-5 text-sm text-slate-400">
                        <span>
                          Risk contribution: {finding.risk_contribution}
                        </span>
                        {finding.timestamp !== undefined && (
                          <span className="flex items-center gap-1">
                            <Clock size={14} />
                            {finding.timestamp}s
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-xs text-orange-300">
                        Human verification required
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  No risk findings returned. This does not prove the site is hazard-free.
                </p>
              )}
            </section>

            {/* Recommendations */}
            <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
              <h2 className="mb-5 text-lg font-semibold text-white">
                AI Recommendations
              </h2>

              {recommendations.length ? (
                <div className="space-y-3">
                  {recommendations.map((item: any, index: number) => (
                    <div
                      key={index}
                      className="rounded-lg bg-[#0b1120] p-4"
                    >
                      <div className="flex justify-between gap-3">
                        <p className="font-medium text-white">
                          {item.hazard}
                        </p>
                        <span className="text-xs text-yellow-400">
                          {item.priority} Priority
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-400">
                        {item.action}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  No recommendations returned.
                </p>
              )}
            </section>

            {/* Processed video frames */}
            {frames.length > 0 && (
              <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
                <h2 className="mb-5 text-lg font-semibold text-white">
                  Processed Frame Gallery ({frames.length})
                </h2>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {frames.map((frame: any, index: number) => (
                    <a
                      key={index}
                      href={mediaUrl(frame.image_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="overflow-hidden rounded-lg border border-slate-700 bg-[#0b1120]"
                    >
                      <img
                        src={mediaUrl(frame.image_url)}
                        alt={`Frame at ${frame.timestamp} seconds`}
                        loading="lazy"
                        className="aspect-video w-full object-cover"
                      />
                      <div className="flex justify-between p-3 text-xs">
                        <span className="text-slate-300">
                          {frame.timestamp}s
                        </span>
                        <span className="text-blue-400">
                          {frame.detection_count} detections
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              </section>
            )}

            <p className="text-xs text-slate-500">
              AI-assisted experimental assessment. All identified risks require
              human verification. A low score does not guarantee a safe site.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
