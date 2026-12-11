# Changelog — CineVault v0.1.0

## [0.1.0] — 2026-12-11
### Added
- Original geometric CineVault brand identity (`branding/assets/`) and Windows application icons (`src-tauri/icons/`).
- Dark glassmorphism desktop UI (`#09090D` / `#111116` / `#191922` / `#8B5CF6`) with 8 navigation views (`Home`, `My Library`, `Continue Watching`, `Watch History`, `Playlists`, `Favourites`, `Subtitle Studio`, `Settings`).
- Bundled SQLite persistence (`rusqlite` v0.44.0) with WAL mode and versioned migrations for library metadata, watch history, resume positions, playlists, and subtitle tracks.
- Real-time Windows `Videos` folder watcher (`notify` v9.0.0) with silent sub-second indexing and size-stability verification.
- Windows Default Video App registration (`HKCU\Software\RegisteredApplications` + installer `fileAssociations`) and single-instance file launch routing.
- FFmpeg thumbnail extraction & `ffprobe` metadata probing.
- In-app `<video>` playback with speed, aspect fit, screenshot capture, Mini Player (`alwaysOnTop`), keyboard shortcuts, and external `mpv` fallback.
- Subtitle Studio with `.srt`/`.vtt` import/export, timing offset sync, and `Faster-Whisper` Python worker (`python/transcribe_worker.py`).
- Automated Vitest (`5` tests) and Rust `cargo test` (`6` tests) suites.
