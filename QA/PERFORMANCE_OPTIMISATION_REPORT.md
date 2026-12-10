# CineVault — Performance Optimisation Report

1. **Off-Main-Thread I/O:** `scan_videos_folder`, `generate_video_thumbnail`, `probe_media_metadata`, and `generate_subtitles_whisper` execute on `tauri::async_runtime::spawn_blocking` so the UI thread never freezes during disk scans or FFmpeg/Whisper work.
2. **SQLite WAL Mode:** Enabled `PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;` with indexed `movies(added_at DESC)`, `movies(last_watched_at)`, `subtitle_tracks(movie_id)`, and `playlist_items(playlist_id, position)`.
3. **Watcher Coalescing:** `start_videos_watcher` coalesces rapid Windows filesystem bursts within `160ms` and verifies file-size stability before emitting events.
4. **Frontend Bundle:** Production bundle compiles to `351.90 kB` JS (`102.28 kB` gzip) and `42.61 kB` CSS (`7.69 kB` gzip) in `1.23s`.
