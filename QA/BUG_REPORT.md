# CineVault — Master Bug Report (Post-Fix Update)

| Bug ID | Severity | Title | Module | Post-Fix Status |
|---|---|---|---|---|
| **BUG-001** | **CRITICAL** | Video playback engine (`MPV` / `libmpv`) not implemented | `PlayerPreviewModal.tsx`, `lib.rs` | **Partially Fixed (Host-Limited)** |
| **BUG-002** | **CRITICAL** | SQLite persistence layer missing; history, progress & playlists lost on restart | `db.rs`, `App.tsx` | **Fixed & Verified** |
| **BUG-003** | **CRITICAL** | Faster-Whisper Python subtitle generation engine not implemented | `transcribe_worker.py`, `SubtitleStudioPage.tsx` | **Partially Fixed (Host-Limited)** |
| **BUG-004** | **HIGH** | FFmpeg thumbnail/metadata extraction not implemented; default path hardcoded | `lib.rs`, `sampleCatalog.ts` | **Fixed & Verified** |
| **BUG-005** | **HIGH** | CSP disabled (`"csp": null`) and `custom_path` IPC unvalidated | `tauri.conf.json`, `lib.rs` | **Fixed & Verified** |
| **BUG-006** | **HIGH** | Missing single-instance handling when opening files from Windows Explorer | `lib.rs`, `App.tsx` | **Fixed** |
| **BUG-007** | **MEDIUM** | Watcher `100ms` settle race on large copies & `videoCount` drift on re-emit | `lib.rs`, `App.tsx` | **Fixed** |
| **BUG-008** | **MEDIUM** | Missing Mini Player, playback speed, aspect ratio, screenshots & shortcuts | `PlayerPreviewModal.tsx`, `lib.rs` | **Fixed** |
| **BUG-009** | **MEDIUM** | DTS:X Ultra spatial enhancement & audio track switching are UI-only | `PlayerPreviewModal.tsx`, `lib.rs` | **Accepted (Host-Limited)** |
| **BUG-010** | **MEDIUM** | Zero automated tests (no Vitest, RTL, Playwright, or Rust `#[test]`) | `src/__tests__/`, `src-tauri/` | **Fixed & Verified** |
| **BUG-011** | **LOW** | `SubtitleStudioPage` ignores `initialMovieId` updates after initial mount | `SubtitleStudioPage.tsx` | **Fixed & Verified** |
| **BUG-012** | **LOW** | Local watcher items hardcode `year: 2026`, `addedAt: "2026-12-10"` | `lib.rs`, `systemBridge.ts` | **Fixed & Verified** |

## Resolution Evidence Notes
- **BUG-002:** Verified by `db::tests::sqlite_persistence_and_cascade_work` (`cargo test`).
- **BUG-004:** Verified by `tests::ffmpeg_generates_real_thumbnail_from_test_video` (`cargo test`) using `ffmpeg 9.0.1` in `PATH`.
- **BUG-005:** Verified by `tests::validates_and_blocks_unsafe_system_paths` (`cargo test`) and explicit CSP in `tauri.conf.json`.
- **BUG-010 & BUG-011:** Verified by `npm test` (`5/5` Vitest tests passed).
- **BUG-012:** Verified by `tests::parses_filename_title_resolution_and_year` and `tests::formats_epoch_date_accurately` (`cargo test`).
- **BUG-001 (Remaining Limitation):** WebView2 `<video>` + `asset://` protocol plays web-compatible local MP4/WebM/MOV files, and `launch_external_mpv` is wired for MKV/AVI/HEVC fallback, but `mpv` is not installed on the host.
- **BUG-003 (Remaining Limitation):** `python/transcribe_worker.py`, `check_whisper_environment`, `generate_subtitles_whisper`, and SRT/VTT import/export are implemented and tested; live Whisper inference remains blocked on host until `pip install faster-whisper` is installed.
