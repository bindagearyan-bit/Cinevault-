# CineVault — Post-QA Defect Resolution Plan (Executed)

> **Execution Status:** Batch 1, Batch 2, and Batch 3 implementations completed and verified via `cargo test` (`5/5` passed), `npm test` (`5/5` passed), and `npm run build` (`0` errors). See `QA/POST_FIX_QA_REPORT.md` and `QA/BUG_REPORT.md` for final per-defect status.

This plan cross-checks all defects from `QA/BUG_REPORT.md` against the actual source code and prioritizes **Critical** and **High** severity issues first, while preserving the existing React + Tauri 2 architecture and visual identity.

---

## Priority 1 — Critical Defects

### BUG-002: SQLite Persistence Layer (Watch History, Resume, Playlists, Favourites, Subtitles)
- **Severity:** CRITICAL
- **Affected Modules:** `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src/App.tsx`, `src/services/systemBridge.ts`
- **Root Cause:** All library metadata, watch progress, history, playlists, favourites, and subtitle cues are held in volatile React state and lost on restart.
- **Proposed Solution:**
  - Add `rusqlite` (bundled SQLite) in `src-tauri/Cargo.toml` with versioned schema migrations (`movies`, `watch_history`, `playlists`, `playlist_items`, `subtitles`, `settings`).
  - Expose Tauri commands for loading initial state, saving watch progress/history, toggling favourites, managing playlists (including rename/delete/reorder), and persisting subtitle cues/offsets.
  - Use transactional writes and WAL mode for crash resilience.
- **Dependencies:** `rusqlite = { version = "0.32", features = ["bundled"] }` (or `tauri-plugin-sql`).
- **Verification Method:** Rust `cargo test` DB migration, CRUD, rollback, and restart-persistence tests + UI restart test.

### BUG-001: Video Playback Engine Integration
- **Severity:** CRITICAL
- **Affected Modules:** `src/components/modals/PlayerPreviewModal.tsx`, `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`
- **Root Cause:** `PlayerPreviewModal` is a UI mockup with no decoder; `mpv` / `libmpv` is not present on the host.
- **Proposed Solution:**
  - Integrate native HTML5 `<video>` + Tauri `asset://` protocol (for web-compatible MP4/WebM/MOV) paired with `libmpv` / `mpv` sidecar IPC (JSON-IPC named pipe) for full MKV/AVI/HEVC/DTS multichannel playback, speed, aspect ratio, audio track switching, and screenshot capture.
  - Persist playback position periodically to SQLite (`BUG-002`) for true Resume Playback.
- **Dependencies:** `mpv` / `libmpv` binary or `tauri-plugin-mpv` / JSON-IPC controller.
- **Verification Method:** Smoke & multimedia playback tests across MP4, MKV, WebM, MOV, AVI + resume-after-restart test.

### BUG-003: Faster-Whisper Subtitle Generation Worker
- **Severity:** CRITICAL
- **Affected Modules:** `src-tauri/src/lib.rs`, `src/pages/SubtitleStudioPage.tsx`, new `python/transcribe_worker.py`
- **Root Cause:** No Python worker exists and `faster-whisper` / `ctranslate2` are not installed.
- **Proposed Solution:**
  - Create a dedicated Python worker (`python/transcribe_worker.py`) using `faster-whisper` with RTX 4050 CUDA detection and automatic CPU fallback, streaming progress & `.srt` segments over stdout JSON lines with clean cancellation support.
  - Wire Tauri command `generate_subtitles` + `cancel_subtitle_generation` and connect to `SubtitleStudioPage.tsx`.
- **Dependencies:** `faster-whisper` (Python 3.12), FFmpeg audio extraction (`ffmpeg.exe` already in `PATH`).
- **Verification Method:** Transcribe sample audio with reference transcript; measure WER, timestamp alignment, cancellation, and cleanup.

---

## Priority 2 — High-Severity Defects

### BUG-004: FFmpeg Thumbnail & Media Probing Execution + `PATH` Resolution
- **Severity:** HIGH
- **Affected Modules:** `src-tauri/src/lib.rs`, `src/data/sampleCatalog.ts`, `src/components/common/ArtworkImage.tsx`
- **Root Cause:** `DEFAULT_SETTINGS.ffmpegPath` hardcodes `C:\ffmpeg\bin\ffmpeg.exe` (host has `ffmpeg.exe` via WinGet in `PATH`), and no Rust command runs FFmpeg.
- **Proposed Solution:**
  - Default `ffmpegPath` to `"ffmpeg"` (auto-resolved from `PATH` or user override) and add `generate_video_thumbnail` / `probe_media_metadata` commands using `std::process::Command` safely (no shell).
  - Cache extracted PNG/WebP thumbnails in `app.path().app_cache_dir()`.
- **Dependencies:** `ffmpeg.exe` (already installed in `PATH`, v9.0.1).
- **Verification Method:** Rust integration test extracting thumbnail + resolution/codec metadata from a sample video.

### BUG-005: Security Hardening (CSP + `custom_path` Validation)
- **Severity:** HIGH
- **Affected Modules:** `src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`
- **Root Cause:** `"csp": null` disables CSP; `resolve_videos_dir` accepts arbitrary `custom_path` strings without canonicalization or safety checks.
- **Proposed Solution:**
  - Configure a strict Tauri CSP in `tauri.conf.json` (`default-src 'self'; img-src 'self' asset: https://asset.localhost data:; style-src 'self' 'unsafe-inline';`).
  - Canonicalize `custom_path` in `lib.rs`, verify it is an existing directory, and reject system root paths (`Windows`, `Program Files`, `System32`).
- **Dependencies:** None.
- **Verification Method:** Rust unit tests for path traversal / invalid path rejection + Vite/Tauri CSP runtime check.

### BUG-006: Single-Instance Handling for Default Video File Launches
- **Severity:** HIGH
- **Affected Modules:** `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src/App.tsx`
- **Root Cause:** Double-clicking a second video in Windows Explorer spawns a second `cinevault.exe` instance instead of focusing the running window and playing the new file.
- **Proposed Solution:**
  - Add `tauri-plugin-single-instance`, focus the main window on second launch, parse the incoming video argument, and emit `videos:open-external` to the frontend.
- **Dependencies:** `tauri-plugin-single-instance = "2"`.
- **Verification Method:** Launch CineVault twice with a video path argument; verify single window remains and switches playback.

---

## Priority 3 — Medium & Low Defects

### BUG-007: Watcher Settle Race & `videoCount` Drift
- **Severity:** MEDIUM
- **Affected Modules:** `src-tauri/src/lib.rs`, `src/App.tsx`
- **Root Cause:** Fixed `100ms` settle window does not verify file-size stability/read-lock release; `App.tsx` increments `videoCount` even when replacing an existing path.
- **Proposed Solution:**
  - In `lib.rs`, verify file size stability across two checks (or non-exclusive read open) before emitting `videos:file-added`.
  - In `App.tsx`, compute `videoCount` from actual deduplicated local items (`nextMovies.filter(m => m.isLocalWatcherItem).length`) instead of `prev.videoCount + 1`.
- **Dependencies:** None.
- **Verification Method:** Watcher unit/integration test + React state test.

### BUG-008: Mini Player, Playback Controls & Keyboard Shortcuts
- **Severity:** MEDIUM
- **Affected Modules:** `src/components/modals/PlayerPreviewModal.tsx`, `src/App.tsx`, `src-tauri/src/lib.rs`
- **Root Cause:** Playback speed, aspect ratio, screenshot capture, mini player (`alwaysOnTop` compact window), and keyboard shortcuts (`Space`, `J`/`K`/`L`, `F`, `M`, Arrow keys) are not implemented.
- **Proposed Solution:**
  - Add keyboard shortcut handler (ignoring focused `<input>`/`<textarea>`/`<select>`), speed/aspect/screenshot controls, and Tauri `WebviewWindow` mini-player toggle (`set_always_on_top`, compact resize).
- **Dependencies:** None (`tauri` window APIs built-in).
- **Verification Method:** Vitest keyboard shortcut & UI interaction tests + Tauri window state verification.

### BUG-009: DTS:X Ultra & Audio Track Selection
- **Severity:** MEDIUM
- **Affected Modules:** `src-tauri/src/lib.rs`, `src/components/modals/PlayerPreviewModal.tsx`
- **Root Cause:** Audio enhancement is currently a registry check + UI toggle; no audio track selection or spatial output routing is wired to playback.
- **Proposed Solution:**
  - Expose MPV audio track enumeration & switching (`aid`) and WASAPI/spatial audio output options (`audio-spdif` / multichannel) once `BUG-001` is integrated.
- **Dependencies:** `BUG-001` (MPV/libmpv).
- **Verification Method:** Multichannel & multi-track MKV playback verification.

### BUG-010: Automated Test Suite (Vitest + RTL + Rust `cargo test`)
- **Severity:** MEDIUM
- **Affected Modules:** `package.json`, `vite.config.ts` / `vitest.config.ts`, `src/**/__tests__/*`, `src-tauri/src/lib.rs`
- **Root Cause:** Zero automated unit, integration, or regression tests exist.
- **Proposed Solution:**
  - Add `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` for frontend unit/component/regression tests, and `#[cfg(test)]` suite in `src-tauri/src/lib.rs` for watcher, scanner, path validation, and SQLite tests.
- **Dependencies:** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
- **Verification Method:** `npm test` and `cargo test` execute cleanly in CI/local.

### BUG-011: `SubtitleStudioPage` Stale `initialMovieId` Prop
- **Severity:** LOW
- **Affected Modules:** `src/pages/SubtitleStudioPage.tsx`
- **Root Cause:** `useState(initialMovieId ?? ...)` does not update when `initialMovieId` changes on subsequent navigations.
- **Proposed Solution:**
  - Add `useEffect` syncing `selectedMovieId` and `selectedTrackId` whenever `initialMovieId` changes.
- **Dependencies:** None.
- **Verification Method:** React Testing Library test navigating to Subtitle Studio with two different movies sequentially.

### BUG-012: Hardcoded Timestamps & Year on Local Watcher Items
- **Severity:** LOW
- **Affected Modules:** `src-tauri/src/lib.rs`, `src/services/systemBridge.ts`
- **Root Cause:** `build_video_payload` hardcodes `added_at: "2026-12-10"` and `videoPayloadToMovieItem` hardcodes `year: 2026`.
- **Proposed Solution:**
  - Format `added_at` from actual file `modified_epoch_ms` / current system date, and parse 4-digit release year from filename when present (or omit `year` / show `"Local"` when unknown).
- **Dependencies:** None.
- **Verification Method:** Rust unit test on `build_video_payload` & `infer_title_and_resolution`.
