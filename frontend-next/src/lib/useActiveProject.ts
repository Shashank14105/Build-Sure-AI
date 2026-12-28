"use client";

import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { getProjects, type Project } from "@/lib/api";

const ACTIVE_PROJECT_KEY = "activeProjectId";

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }

  return error instanceof Error ? error.message : "Unable to load projects.";
}

export function useActiveProject() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      setLoading(true);
      setError("");

      try {
        const loadedProjects = await getProjects();
        const savedProjectId = localStorage.getItem(ACTIVE_PROJECT_KEY);
        const selectedProject =
          loadedProjects.find(
            (item) => String(item.id) === savedProjectId
          ) ?? loadedProjects[0] ?? null;

        if (!active) return;

        setProjects(loadedProjects);
        setProject(selectedProject);
        if (selectedProject) {
          localStorage.setItem(
            ACTIVE_PROJECT_KEY,
            String(selectedProject.id)
          );
        } else {
          localStorage.removeItem(ACTIVE_PROJECT_KEY);
        }
      } catch (loadError) {
        if (active) {
          setProjects([]);
          setProject(null);
          setError(getErrorMessage(loadError));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProjects();

    return () => {
      active = false;
    };
  }, []);

  const selectProject = useCallback(
    (projectId: number) => {
      const selectedProject = projects.find(
        (item) => item.id === projectId
      );

      if (!selectedProject) {
        setError("Select a project returned by the Projects API.");
        return false;
      }

      try {
        localStorage.setItem(
          ACTIVE_PROJECT_KEY,
          String(selectedProject.id)
        );
      } catch {
        setError("Unable to save the selected project in browser storage.");
        return false;
      }

      setError("");
      setProject(selectedProject);
      return true;
    },
    [projects]
  );

  return { projects, project, loading, error, selectProject };
}
