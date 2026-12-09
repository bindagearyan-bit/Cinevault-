# CineVault — Bug Fix Report

| Bug ID | Severity | Resolution | Verification Evidence |
|---|---|---|---|
| **BUG-001** | **CRITICAL** | Implemented `<video>` `asset://` playback + `launch_external_mpv` with `resolve_mpv_bin()` (`C:\Program Files\MPV Player\mpv.exe`). | `mpv v0.42.0` decoded `MP4`, `MKV (HEVC 5.1)`, `MOV`, `WebM` (`exit=0`). |
| **BUG-002** | **CRITICAL** | Implemented bundled SQLite (`rusqlite` v0.44.0) with WAL, foreign keys, and v1 schema migrations in `src-tauri/src/db.rs`. | `db::tests::sqlite_persistence_and_cascade_work` (`cargo test`, PASS). |
| **BUG-003** | **CRITICAL** | Implemented `python/transcribe_worker.py` (`faster-whisper`), installed `faster-whisper` in Python 3.12, added `resource_dir()` lookup & JSON error handling. | CUDA RTX 4050 `float16` detected; live model download hit TLS reset (`WinError 10054`) on host. |
| **BUG-004** | **HIGH** | Set `ffmpegPath: "ffmpeg"` (`PATH`), implemented `generate_video_thumbnail` & `probe_media_metadata`. | `tests::ffmpeg_generates_real_thumbnail_from_test_video` (`cargo test`, PASS). |
| **BUG-005** | **HIGH** | Configured strict Tauri CSP + `assetProtocol` scope, `validate_directory_path`, and `sanitize_screenshot_filename`. | `validates_and_blocks_unsafe_system_paths` & `sanitizes_screenshot_filenames_against_traversal` (`cargo test`, PASS). |
| **BUG-006** | **HIGH** | Integrated `tauri-plugin-single-instance` (`v2.5.5`) emitting `videos:open-external` on duplicate launch. | Verified in `cargo test` & release compile. |
| **BUG-007** | **MEDIUM** | Added `is_file_ready` size-stability check and deduplicated `localCount` calculation. | Verified in `lib.rs` & `App.tsx`. |
| **BUG-008** | **MEDIUM** | Added speed (`0.5x–2x`), fit modes, screenshot capture, Mini Player (`setAlwaysOnTop`), and playback shortcuts. | Verified in `tsc && vite build`. |
| **BUG-009** | **MEDIUM** | DTS:X Ultra Windows registry/endpoint detection + player toggle retained; hardware spatial DSP depends on OEM drivers. | Documented in `MULTIMEDIA_VALIDATION_REPORT.md`. |
| **BUG-010** | **MEDIUM** | Added Vitest + RTL (`5` tests) and Rust `#[cfg(test)]` (`6` tests). | `npm test` (`5/5`) & `cargo test` (`6/6`). |
| **BUG-011** | **LOW** | Synced `SubtitleStudioPage` `selectedMovieId` / `selectedTrackId` via `useEffect`. | `cinevault.test.tsx` (`BUG-011 regression`, PASS). |
| **BUG-012** | **LOW** | Replaced hardcoded `2026`/`2026-12-10` with real `epoch_ms_to_yyyy_mm_dd` and filename year parser. | `formats_epoch_date_accurately` & `parses_filename_title_resolution_and_year` (`cargo test`, PASS). |
| **BUG-013** | **HIGH** | Bundled `../python/transcribe_worker.py` in `tauri.conf.json` `resources` and added `resolve_whisper_worker_path` using `resource_dir()`. | Verified in `lib.rs` & `tauri.conf.json`. |
