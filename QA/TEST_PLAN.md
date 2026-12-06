# CineVault — Master QA Test Plan

**Version:** 1.0  
**Application:** CineVault v0.1.0 (Tauri 2 + React 19 + TypeScript + Rust)  
**Target Platform:** Windows 10 / Windows 11 (`x86_64-pc-windows-msvc`)  
**Host Under Test:** Windows 11 (`10.0.26300.0`), NVIDIA GeForce RTX 4050 Laptop GPU (`6141 MiB`, Driver `610.88`), FFmpeg `9.0.1`, Python `3.12.10`.

## 1. Scope
Covers Phases 1–16 of the Enterprise QA Audit:
- Project inspection & feature inventory
- Smoke, Functional, Integration, Database, Multimedia, Subtitle Quality, UI/UX, Performance, Security, Compatibility, Recovery, Regression, and Installation testing.

## 2. Entry Criteria
- Clean read-only inspection of `src/`, `src-tauri/`, `branding/assets/`, and `public/media/`.
- `npm run build` (`tsc && vite build`) and `cargo check` executable on host.

## 3. Exit / Release Criteria
- 0 unresolved Critical or High defects affecting core functionality.
- 100% Smoke Test pass rate.
- Verified SQLite persistence, MPV playback, FFmpeg thumbnails, Faster-Whisper subtitles, and Windows installer.

## 4. Test Execution Rules
- No blocked or unexecuted test case is counted as Passed.
- Features without backend implementation are marked `BLOCKED` or `NOT EXECUTED` with exact root cause.
- Source code (`src/`, `src-tauri/`) is not modified during the initial audit.
