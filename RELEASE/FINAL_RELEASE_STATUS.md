# CineVault v0.1.0 — Final Release Status

- **Product:** CineVault — Your Personal Cinema
- **Version:** `0.1.0`
- **Target Platform:** Windows 10 / Windows 11 (`x64`)
- **Installer:** `RELEASE/CineVault_0.1.0_x64-setup.exe` (NSIS)
- **Status:** **READY WITH DOCUMENTED LIMITATIONS**

## Completed Core Capabilities
- Local Videos folder indexing with real-time `notify` filesystem watcher (`\\?\` extended-length path handling fixed).
- Full-viewport in-app HTML5 video player + Mini Player (`always-on-top`) + external MPV fallback (`mpv_child` tracked to prevent duplicate processes).
- FFmpeg-backed millisecond audio language switching (`prepare_audio_track_video` audio-only pre-extraction + synced `<audio>` playback) and `--aid` support in MPV.
- Faster-Whisper (`tiny`, `beam_size=1`, `cpu_threads`) offline subtitle generation, SRT/VTT import/export, live in-app caption overlay, and MPV `--sub-file` support.
- SQLite persistence (`movies`, `subtitle_tracks`, `playlists`, `playlist_items`) with all-time Continue Watching & Watch History, plus `db_backup_database` (`VACUUM INTO`) and `db_restore_database`.

## Documented Limitations
- **Code Signing:** The NSIS installer is unsigned; Windows SmartScreen will display an unrecognized-app prompt until signed with a trusted EV/OV code-signing certificate.
- **First-Run Whisper Model:** Downloading the `tiny` model (~75 MB) requires internet access on first use; subsequent runs are offline.
- **External MPV & FFmpeg:** If not present on the target machine, CineVault provides in-app runtime installation/guidance or requires `ffmpeg`/`mpv` on PATH / standard install locations.
- **DTS:X Ultra:** Windows spatial/DTS:X Ultra endpoint detection is implemented; hardware-level bitstream passthrough depends on the user's Windows audio driver and external MPV/system configuration.
