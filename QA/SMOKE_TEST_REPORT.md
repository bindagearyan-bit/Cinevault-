# CineVault — Smoke Test Report

| # | Smoke Check | Result | Evidence |
|---|---|---|---|
| 1 | Frontend compiles (`tsc && vite build`) | **PASS** | `npm run build` exited 0 (`1.98s`, 2239 modules). |
| 2 | Rust backend compiles (`cargo check`) | **PASS** | `cargo check` exited 0 in `src-tauri`. |
| 3 | Home screen & 8 navigation views wired | **PASS** | All 8 routes present in `src/App.tsx` and `Sidebar.tsx`. |
| 4 | Media library opens & scans `Videos` | **PASS** | `LibraryPage.tsx` + `scan_videos_folder` in `lib.rs`. |
| 5 | Video opens in real playback engine | **FAIL** | `PlayerPreviewModal.tsx` is a static preview UI; no `mpv`/`libmpv` (`BUG-001`). |
| 6 | Playback controls control real stream | **FAIL** | Local React state only (`isPlaying`, `positionPercent`). |
| 7 | Database connection works | **FAIL** | No SQLite dependency or schema (`BUG-002`). |
| 8 | Watch history persists across restart | **FAIL** | React state lost on close (`BUG-002`). |
| 9 | Clean exit & watcher shutdown | **PASS** | `stop_videos_watcher` sets `AtomicBool` stop flag. |

**Smoke Verdict:** **FAIL** — Core playback (`BUG-001`) and persistence (`BUG-002`) are not implemented yet.
