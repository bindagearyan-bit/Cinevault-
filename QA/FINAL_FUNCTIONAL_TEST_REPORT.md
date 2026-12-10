# CineVault — Final Functional Test Report

| Area | Status | Notes |
|---|---|---|
| Navigation & Sidebar (8 views) | **PASS** | Verified via `cinevault.test.tsx` across all 8 tabs. |
| Search & Filtering | **PASS** | Verified live query filtering and clear action in Vitest. |
| Playlists (Create, Rename, Delete, Reorder, Shuffle/Repeat) | **PASS** | Verified in Vitest and persisted via SQLite `db_upsert_playlist` / `db_delete_playlist`. |
| Favourites & Watch History / Resume | **PASS** | Persisted in SQLite `movies` table (`progress_percent`, `last_watched_at`, `is_favourite`). |
| Media Library & Live `Videos` Watcher | **PASS** | `notify` v9.0.0 (`ReadDirectoryChangesW`) + `is_file_ready` stability check + silent UI update. |
| FFmpeg Thumbnail & Probing | **PASS** | Verified real JPEG extraction from generated MP4 via `ffmpeg 9.0.1`. |
| Video Playback, Mini Player & Shortcuts | **PASS (WebView2 + MPV)** | `<video>` `asset://` playback + `mpv 0.42.0` external launch; shortcuts (`Space`/`K`/`J`/`L`/`M`/`F`/`Esc`). |
| Subtitle Studio & SRT/VTT I/O | **PASS** | Cue editing, offset sync, `initialMovieId` sync, SRT/VTT parse/export verified. |
| Offline Faster-Whisper | **PARTIAL (Network-Blocked Model Fetch)** | Worker & CUDA RTX 4050 detected; HuggingFace TLS reset (`WinError 10054`) blocked initial model download. |
