
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import {
  FolderKanban,
  Plus,
  RefreshCw,
  MapPin,
  CalendarDays,
  Search,
  X,
  AlertCircle,
} from "lucide-react";
import { API_BASE_URL, getProjects, type Project } from "@/lib/api";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  async function loadProjects() {
    setLoading(true);
    setError("");

    try {
      setProjects(await getProjects());
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err) && typeof err.response?.data?.detail === "string"
          ? err.response.data.detail
          : err instanceof Error
            ? err.message
            : "Unable to load projects."
      );
    } finally {
      setLoading(false);
    }
  }

  async function createProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      await axios.post(`${API_BASE_URL}/api/projects/`, {
        name: name.trim(),
        location: location.trim(),
        description: description.trim(),
      });

      setName("");
      setLocation("");
      setDescription("");
      setShowForm(false);

      await loadProjects();
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err) && typeof err.response?.data?.detail === "string"
          ? err.response.data.detail
          : "Unable to create project. Check the project API fields."
      );
    } finally {
      setCreating(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  const filteredProjects = projects.filter((project) => {
    return (
      project.name.toLowerCase().includes(search.toLowerCase()) ||
      (project.location || "").toLowerCase().includes(search.toLowerCase())
    );
  });

  return (
    <main className="min-h-screen bg-[#0b1120] p-6 text-slate-200 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-blue-400">
              Workspace / Projects
            </p>
            <h1 className="mt-2 text-3xl font-bold text-white">
              Construction Projects
            </h1>
            <p className="mt-2 text-slate-400">
              Manage your construction sites and their risk analysis history.
            </p>
          </div>

          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500"
          >
            <Plus size={19} />
            New Project
          </button>
        </header>

        {/* Statistics */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
            <FolderKanban className="text-blue-400" size={25} />
            <p className="mt-4 text-sm text-slate-400">
              Total Projects
            </p>
            <p className="mt-2 text-3xl font-bold text-white">
              {loading || error ? "—" : projects.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111c2e] p-5">
            <MapPin className="text-purple-400" size={25} />
            <p className="mt-4 text-sm text-slate-400">
              Projects with Locations
            </p>
            <p className="mt-2 text-3xl font-bold text-white">
              {loading || error
                ? "—"
                : projects.filter((project) => project.location).length}
            </p>
          </div>
        </section>

        {/* Search */}
        <section className="flex flex-wrap gap-3">
          <div className="flex flex-1 items-center gap-3 rounded-lg border border-slate-700 bg-[#111c2e] px-4">
            <Search size={19} className="text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by name or location..."
              className="w-full bg-transparent py-3 text-white outline-none"
            />
          </div>

          <button
            onClick={loadProjects}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-3 text-slate-300 hover:border-blue-500"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </section>

        {error && (
          <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle size={19} />
            <span>{error}</span>
          </div>
        )}

        {/* Project cards */}
        <section>
          <h2 className="mb-5 text-xl font-semibold text-white">
            All Projects
          </h2>

          {loading ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="mx-auto mb-3 animate-spin" />
              Loading projects...
            </div>
          ) : error ? null : filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111c2e] py-16 text-center">
              <FolderKanban
                size={42}
                className="mx-auto text-slate-600"
              />
              <p className="mt-4 font-semibold text-white">
                No projects found
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Create a project to start managing site analyses.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredProjects.map((project) => (
                <article
                  key={project.id}
                  className="rounded-xl border border-slate-800 bg-[#111c2e] p-6 transition hover:border-blue-500/60"
                >
                  <div className="flex items-start justify-between">
                    <div className="rounded-lg bg-blue-500/10 p-3">
                      <FolderKanban
                        className="text-blue-400"
                        size={25}
                      />
                    </div>

                    <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs text-green-400">
                      {project.status || "Registered"}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-semibold text-white">
                    {project.name}
                  </h3>

                  <p className="mt-2 min-h-10 text-sm text-slate-400">
                    {project.description || "No project description provided."}
                  </p>

                  <div className="mt-5 space-y-3 border-t border-slate-800 pt-4 text-sm text-slate-400">
                    <div className="flex items-center gap-2">
                      <MapPin size={16} />
                      {project.location || "Location not specified"}
                    </div>

                    <div className="flex items-center gap-2">
                      <CalendarDays size={16} />
                      Project ID: {project.id}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      try {
                        localStorage.setItem(
                          "activeProjectId",
                          String(project.id)
                        );
                        window.location.href = "/";
                      } catch {
                        setError(
                          "Unable to save the selected project in browser storage."
                        );
                      }
                    }}
                    className="mt-6 w-full rounded-lg border border-blue-500/40 bg-blue-500/10 py-3 text-sm font-semibold text-blue-400 hover:bg-blue-500/20"
                  >
                    Select Project
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Create project modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <form
              onSubmit={createProject}
              className="w-full max-w-lg space-y-5 rounded-xl border border-slate-700 bg-[#111c2e] p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-white">
                  Create New Project
                </h2>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X size={22} />
                </button>
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  Project Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bhopal Construction Site"
                  className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  Location
                </label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Bhopal, Madhya Pradesh"
                  className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe this construction project..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Project"}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
