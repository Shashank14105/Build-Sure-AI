"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Image as ImageIcon,
  RefreshCw,
  Search,
  Clock,
  Layers,
  AlertCircle,
} from "lucide-react";
import { API_BASE_URL, getFrames, type VideoFrame } from "@/lib/api";
import { useActiveProject } from "@/lib/useActiveProject";

export default function FrameGallery() {
  const {
    project,
    loading: projectLoading,
    error: projectError,
  } = useActiveProject();
  const [analysisId, setAnalysisId] = useState("");
  const [frames, setFrames] = useState<VideoFrame[]>([]);
  const [totalFrames, setTotalFrames] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedFrameIds, setFailedFrameIds] = useState<Set<number>>(
    new Set()
  );

  const fetchFrames = useCallback(async () => {
    if (!project) return;

    setLoading(true);
    setError("");
    setFrames([]);
    setTotalFrames(null);
    setFailedFrameIds(new Set());

    try {
      const response = await getFrames(
        project.id,
        analysisId ? Number(analysisId) : undefined
      );

      if (
        response.project_id !== project.id ||
        !Array.isArray(response.frames) ||
        typeof response.total_frames !== "number"
      ) {
        throw new Error("The frame response did not match the selected project.");
      }

      setFrames(response.frames);
      setTotalFrames(response.total_frames);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to retrieve project frames."
      );
    } finally {
      setLoading(false);
    }
  }, [analysisId, project]);

  useEffect(() => {
    if (project) void fetchFrames();
  }, [fetchFrames, project]);

  const totalDetections = frames.reduce(
    (sum, frame) => sum + frame.detection_count,
    0
  );
  const visibleError = projectError || error;
  const statsUnavailable =
    projectLoading ||
    loading ||
    !project ||
    totalFrames === null ||
    Boolean(visibleError);

  return (
    <main className="min-h-screen bg-[#0b1120] p-6 text-slate-200 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <p className="text-sm text-blue-400">
            Workspace / Frame Gallery
          </p>

          <h1 className="mt-2 text-3xl font-bold text-white">
            Video Frame Gallery
          </h1>

          <p className="mt-2 text-slate-400">
            Browse annotated frames extracted from construction-site videos.
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Active project:{" "}
            {projectLoading
              ? "Loading..."
              : project
                ? `${project.name} (ID: ${project.id})`
                : "No project selected"}
          </p>
        </header>

        <section className="rounded-xl border border-slate-800 bg-[#111c2e] p-6">
          <h2 className="font-semibold text-white">
            Filter Frames
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Project ID
              </label>
              <div className="rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white">
                {project ? project.id : "—"}
              </div>
            </div>

            <div>
              <label
                htmlFor="frame-analysis-id"
                className="mb-2 block text-sm text-slate-400"
              >
                Analysis ID (optional)
              </label>
              <input
                id="frame-analysis-id"
                type="number"
                min="1"
                placeholder="All analyses"
                value={analysisId}
                onChange={(event) => setAnalysisId(event.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={() => void fetchFrames()}
                disabled={projectLoading || !project || loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {loading ? (
                  <RefreshCw className="animate-spin" size={18} />
                ) : (
                  <Search size={18} />
                )}
                Load Frames
              </button>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
            <ImageIcon className="text-blue-400" />
            <p className="mt-4 text-sm text-slate-400">
              Total Frames
            </p>
            <p className="mt-2 text-3xl font-bold text-white">
              {statsUnavailable ? "—" : totalFrames}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
            <Layers className="text-purple-400" />
            <p className="mt-4 text-sm text-slate-400">
              Analyses Represented
            </p>
            <p className="mt-2 text-3xl font-bold text-white">
              {statsUnavailable
                ? "—"
                : new Set(frames.map((frame) => frame.analysis_id)).size}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
            <Search className="text-orange-400" />
            <p className="mt-4 text-sm text-slate-400">
              Frame Detections
            </p>
            <p className="mt-2 text-3xl font-bold text-white">
              {statsUnavailable ? "—" : totalDetections}
            </p>
          </div>
        </section>

        {visibleError && (
          <div className="flex items-center gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle size={20} />
            {visibleError}
          </div>
        )}

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-white">
                Annotated Frames
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Each frame includes its timestamp and detection count.
              </p>
            </div>

            <span className="rounded-full bg-blue-500/10 px-3 py-2 text-sm text-blue-400">
              {statsUnavailable ? "—" : `${totalFrames} frames`}
            </span>
          </div>

          {projectLoading || loading ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="mx-auto mb-3 animate-spin" />
              Loading frames...
            </div>
          ) : !visibleError && !project ? (
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] py-16 text-center text-slate-400">
              No projects are available. Create a project to view its frames.
            </div>
          ) : !visibleError && frames.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] py-20 text-center">
              <ImageIcon
                className="mx-auto text-slate-600"
                size={45}
              />
              <p className="mt-4 font-medium text-white">
                No saved frames for this project
              </p>
            </div>
          ) : !visibleError ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {frames.map((frame) => {
                const imageUrl = new URL(
                  frame.frame_url,
                  API_BASE_URL
                ).toString();

                return (
                  <article
                    key={frame.id}
                    className="overflow-hidden rounded-xl border border-slate-800 bg-[#111c2e] transition hover:border-blue-500/60"
                  >
                    <a
                      href={imageUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {failedFrameIds.has(frame.id) ? (
                        <div className="flex aspect-video w-full items-center justify-center bg-[#0b1120] text-sm text-red-300">
                          Frame image could not be loaded
                        </div>
                      ) : (
                        <img
                          src={imageUrl}
                          alt={`Frame ${frame.frame_number}`}
                          loading="lazy"
                          onError={() =>
                            setFailedFrameIds((current) => {
                              const next = new Set(current);
                              next.add(frame.id);
                              return next;
                            })
                          }
                          className="aspect-video w-full bg-[#0b1120] object-contain"
                        />
                      )}
                    </a>

                    <div className="space-y-4 p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          Frame #{frame.frame_number}
                        </span>

                        <span className="text-xs text-blue-400">
                          Analysis #{frame.analysis_id}
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-sm">
                        <span className="flex items-center gap-2 text-slate-400">
                          <Clock size={15} />
                          {frame.timestamp_seconds.toFixed(2)}s
                        </span>

                        <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs text-purple-400">
                          {frame.detection_count} detections
                        </span>
                      </div>

                      <a
                        href={imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-center text-sm text-blue-400 hover:underline"
                      >
                        View full frame
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
