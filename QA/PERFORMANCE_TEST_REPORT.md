# CineVault — Performance & Stress Test Report

## Measured Host Metrics
- **Frontend Production Build (`npm run build`):** `1.98s` Vite bundle (`9,467 ms` total including `tsc` typecheck).
  - `dist/index.html`: `0.55 kB`
  - `dist/assets/index-D3NOx4sx.css`: `41.86 kB` (`7.49 kB` gzip)
  - `dist/assets/index-BC0I23fC.js`: `320.35 kB` (`93.39 kB` gzip)
  - Local `@fontsource/inter` `.woff2`/`.woff` subsets bundled offline.
- **Rust Backend Check (`cargo check`):** `4.90s` incremental check.

## Unexecuted / Blocked Benchmarks
- **4K Video Playback & GPU Utilization (RTX 4050):** `BLOCKED` (`BUG-001` — no MPV engine).
- **Large Library Scan (1,000+ files) & SQLite Query Latency:** `BLOCKED` (`BUG-002` — no SQLite DB).
- **FFmpeg Thumbnail Generation Throughput:** `BLOCKED` (`BUG-004` — no FFmpeg worker).
- **Faster-Whisper Transcription Speed & VRAM Usage:** `BLOCKED` (`BUG-003` — no Python/Faster-Whisper worker).

## Code-Level Performance Risks Identified
1. `start_videos_watcher` (`src-tauri/src/lib.rs`) wakes every `50ms` in a polling loop around `rx.recv_timeout(Duration::from_millis(50))`. While lightweight, large directory trees (`max_depth(4)`) during initial `scan_videos_folder` run synchronously on the Tauri command thread rather than an async/blocking task pool (`tauri::async_runtime::spawn_blocking`).
2. `HomePage` and `LibraryPage` re-filter `movies` in React without virtualization; for libraries >2,000 items, DOM poster grids will degrade scroll frame pacing unless virtualized or paginated.
