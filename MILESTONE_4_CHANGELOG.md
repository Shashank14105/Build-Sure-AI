# Milestone 4 Changelog

Enhancements are recorded here only after their relevant verification has actually run.

## Phase 1 - Historical Risk Trend Chart

- Date: 2026-12-08
- Status: Implemented; TypeScript verification passed.
- Files changed: `frontend-next/src/app/reports/page.tsx`.
- Database changes: None.
- API changes: None.
- Verification: `npx tsc --noEmit` passed (exit code 0). Targeted lint reports an existing React state-in-effect error and dependency warning; linting the saved pre-change page reports the same issues.
- Rollback reference: Restore the page from `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-page-pre-phase1.tsx`.

## Phase 2 - Executive PDF Summary and Sparse-Data Handling

- Date: 2026-12-08
- Status: Available-data summary improvements implemented and verified; source-media references are unavailable in the stored assessment schema.
- Files changed: `backend/app/api/reports.py`.
- Database changes: None.
- API changes: None.
- Verification: Backend Python compilation and PDF smoke checks passed for populated, partial, and missing assessment data. ReportLab story assertions passed for assessment ID/date, component scores, unavailable values, worker-count limitations, and corrective actions.
- Rollback reference: Restore the API file from `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-api-pre-phase2.py`.

## Phase 3 - Daily Site Reports

- Date: 2026-12-08
- Status: Implemented and locally verified; live PostgreSQL integration was not run.
- Files changed: `backend/app/api/reports.py`, `frontend-next/src/app/reports/page.tsx`.
- Database changes: None.
- API changes: Added `POST /api/projects/{project_id}/reports/daily?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD`.
- Verification: Populated and no-activity PDF smoke checks passed. Stubbed API checks passed for report save response, reusing an existing period snapshot, invalid range (400), and unknown project (404). `npx tsc --noEmit` passed. Targeted lint still reports only the existing React effect error/warning.
- Rollback reference: Restore the files from `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-api-pre-phase3.py` and `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-page-pre-phase3.tsx`.

## Phase 4 - Project Health Reports

- Date: 2026-12-08
- Status: Implemented and locally verified; live PostgreSQL integration was not run.
- Files changed: `backend/app/api/reports.py`, `frontend-next/src/app/reports/page.tsx`.
- Database changes: None.
- API changes: Added `POST /api/projects/{project_id}/reports/health`.
- Verification: Health PDF/API checks passed for populated assessment history, no assessment history, and unknown project (404). `npx tsc --noEmit` passed. Targeted lint still reports only the existing React effect error/warning.
- Rollback reference: Restore the files from `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-api-pre-phase4.py` and `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-page-pre-phase4.tsx`.

## Phase 5 - Audit-Ready Report and Assessment History

- Date: 2026-12-08
- Status: Implemented, migrated on the configured local PostgreSQL database, and live-verified.
- Files changed: `backend/app/database/models.py`, `backend/app/api/reports.py`, `backend/app/api/analysis_history.py`, `frontend-next/src/app/reports/page.tsx`; added the migration and rollback SQL under `backend/migrations`.
- Database changes: Added nullable `reports.assessment_id` FK and index, with `ON DELETE SET NULL`, via the up migration. Existing report rows remain null; no historical IDs were inferred.
- API changes: Comprehensive/health generation responses and report history expose `assessment_id`; existing assessment history/detail responses include the site-risk result. No route path added.
- Verification: Verified custom-format backup before migration (73,311 bytes; SHA-256 `716BAAC7977D70257CF92D52D0352A86DA54C778E70312277E86CB6531EF99AC`; `pg_restore --list` and restore-stream generation passed). PostgreSQL 18.6 migration verified column/nullability/FK/index. Live tests passed for report generation/history/downloads: all 7 historical PDFs remained downloadable and null-linked; generated comprehensive/health reports linked to source assessment #10; daily remained null-linked; assessment history/detail and project-scoped 404 passed. Browser fixture test passed, then a live browser round trip generated a temporary report through Uvicorn, loaded it from PostgreSQL, and fetched/rendered source assessment details. Temporary database rows/files were cleaned and counts returned to baseline. `npx tsc --noEmit` and backend `py_compile` passed; targeted ESLint retains only the known pre-existing diagnostics.
- Rollback reference: `backend/migrations/rollback_2026_12_08_add_report_assessment_id.sql`; source backups at `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\models-pre-phase5.py`, `reports-api-pre-phase5.py`, and `reports-page-pre-phase5.tsx`. Remove the two added site-risk response fields separately if reverting `analysis_history.py`.

## Phase 6 - Report Filters and Comparison

- Date: 2026-12-08
- Status: Implemented and browser-verified.
- Files changed: `frontend-next/src/app/reports/page.tsx`.
- Database changes: None.
- API changes: None; filters operate over the loaded report history.
- Verification: `npx tsc --noEmit` passed. Browser fixture checks passed for report-type filtering, inclusive UTC generated-date filtering, positive and negative selected-report comparisons, same-report rejection, and invalid date ranges. Targeted lint still reports only the pre-existing React effect error and dependency warning.
- Rollback reference: `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\reports-page-pre-phase6.tsx`.

## Phase 7 - Alert Read-State Center

- Date: 2026-12-08
- Status: Implemented and verified against live PostgreSQL and browser fixtures.
- Files changed: `backend/app/api/safety.py`, `frontend-next/src/lib/api.ts`, `frontend-next/src/app/safety/page.tsx`.
- Database changes: None.
- API changes: Added project-scoped `PATCH /api/projects/{project_id}/safety/alerts/{alert_id}/read`; existing GET alert list and summary endpoints remain the source of alert data.
- Verification: Backend compilation and frontend type-check passed. Live PostgreSQL/FastAPI checks passed for listing, read/unread transitions, unread summary updates, cross-project/missing-alert 404, and invalid-body 422. Browser checks passed for read/unread filtering, both state toggles, summary count, visible API error, and preserving alert state after failure. Twenty existing alert rows were unchanged; temporary test data was removed. Targeted lint matches the pre-edit baseline (3 errors, 1 warning).
- Rollback reference: `C:\Users\Shashank\.copilot\session-state\53e1fc5d-b027-4ada-aea9-36340a9eaff7\files\safety-api-pre-phase7.py`, `safety-page-pre-phase7.tsx`, and `frontend-api-pre-phase7.ts`.

## Troubleshooting - Stale Report Project Selection Recovery (Earlier Checkpoint)

- Date: 2026-12-08
- Status: Implemented and verified; not a new roadmap phase.
- Files changed: `frontend-next/src/app/reports/page.tsx`.
- Database changes: None.
- API changes: None.
- Change: Wait for the saved project selection before loading reports, clear prior report data at the start of a load, and report a missing selected project explicitly.
- Verification: `npx tsc --noEmit` passed. Browser check with stale project 8 displayed the missing-project message and did not show project 1 report #601. Setting the browser's active project to 1 loaded all 5 available report records (#601–#605) and the existing risk trend. No database writes or data cleanup occurred.
- Related investigation at that checkpoint: The browser frame API returned 201 rows and a referenced JPEG. The gallery race and report-context mismatch were subsequently addressed or rechecked in **Existing Backend–Frontend Integration Restoration** below.
- Rollback reference: No additional backup was created, per the user's instruction. If rollback is needed, reverse only the project-readiness gate, report clearing, and 404-message changes in `frontend-next/src/app/reports/page.tsx`; preserve the prior Phase 1–6 work in that file.

## Existing Backend–Frontend Integration Restoration

- Status: Implemented and browser-verified; not a roadmap phase.
- Scope: Restore project selection and display of existing project-scoped data across Dashboard, Projects, Site Monitoring, Frame Gallery, Analytics, Reports, Safety Intelligence, Risk Intelligence, and Verification. No new analytics or milestone features were added.
- Files changed: `backend/app/api/projects.py`, `backend/app/api/analysis_history.py`, `frontend-next/src/lib/api.ts`, `frontend-next/src/lib/useActiveProject.ts`, and the nine frontend pages listed above.
- API changes: Added read-only `GET /api/projects/{project_id}/media`, `GET /api/projects/{project_id}/media/{media_id}/file`, and `GET /api/projects/{project_id}/analyses/{analysis_id}`. Existing persisted media and analysis details are retrieved; no analysis is regenerated.
- Project selection: The shared loader reads FastAPI projects, validates the saved `activeProjectId` against those results, and selects/persists an actual returned ID when needed. The current validated project is ID 1, Bhopal Construction Site.
- Frame Gallery: Fetches after the selected project has loaded. FastAPI returned all 201 existing frame rows; stored frame image retrieval and browser rendering succeeded.
- Verified current data: 19 uploads/analyses, 1,272 detections, 27 site-risk findings, 20 PPE violations, 20 alerts, 9 unified assessments, 201 frames, and 8 reports (IDs 1–7 and 12). Dashboard showed 19 uploads, 19 analyses, 1,272 detections, and 26 unverified risks.
- Reports discrepancy: The current browser and PowerShell API responses agree. An older browser context returned #601–#605 while PowerShell returned #1–#7; that result is not reproducible, and the prior runtime/database context remains unknown. No records were merged or changed.
- Data/configuration: No database settings, schema, rows, uploaded files, frame images, reports, browser storage, or caches were changed or cleared.
- Verification: `npx tsc --noEmit` passed; Python syntax checks passed for `projects.py` and `analysis_history.py`; ESLint passed for `api.ts` and `useActiveProject.ts`. Browser checks confirmed real project data across all nine pages. Targeted ESLint across the touched frontend files reports 25 errors and 10 warnings (including `no-explicit-any`, effect-state, and image diagnostics); a pre-change baseline was not established for every file.
- Roadmap: Phases 8–13 remain paused; do not begin further milestone work without explicit user authorization.

## Phase 8–11 - Milestone Completion

- Date: 2026-12-09
- Status: Implemented through Phase 11; stopped before Phases 12–13.
- Phase 8 files: `backend/app/api/dashboard.py`, `frontend-next/src/app/page.tsx`.
- Phase 9 files: existing engine, agent, reporting service, risk API/page remain the central assessment/reporting chain; no duplicate orchestration framework was added.
- Phase 10 files: `backend/app/database/models.py`, `backend/app/api/corrective_actions.py`, `backend/app/main.py`, `frontend-next/src/lib/api.ts`, `frontend-next/src/app/risk-intelligence/page.tsx`, and the new migration pair.
- Phase 11 files: `backend/app/main.py`, `frontend-next/src/lib/api.ts`, `backend/.env.example`, `frontend-next/.env.example`.
- Database changes: Added `corrective_actions` to the configured local PostgreSQL database only. Existing projects, reports, assessments, alerts, analyses, detections, and their counts remain unchanged.
- Schema: project FK uses `ON DELETE RESTRICT`; assessment and alert FKs use `ON DELETE SET NULL`; finding_id has no cross-table FK; status and finding-type CHECK constraints and source-key deduplication index are present; update trigger refreshes `updated_at`.
- API changes: Added project-scoped corrective-action list/create/update endpoints. Existing alert read-state endpoints remain unchanged and alerts remain visible on the dashboard.
- Environment changes: CORS origins and Next.js API base URL now support environment variables with local defaults. No `.env` file or database settings were changed.
- Verification: migration SQL was limited to additive CREATE operations; function conflict check passed; table, FK constraints, indexes, CHECK constraints, trigger, and unchanged baseline counts were verified.
