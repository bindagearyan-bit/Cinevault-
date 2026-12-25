# CineVault — Dependency Inventory

| Component | Role | Packaging / Discovery | Licence |
|---|---|---|---|
| Tauri 2 + WebView2 | Desktop shell & UI runtime | Bundled / Windows WebView2 | MIT / Apache-2.0 |
| SQLite (`rusqlite` bundled) | Local library & history DB | Statically compiled into binary | Public Domain |
| `transcribe_worker.py` | Faster-Whisper worker | Bundled in `resources` | Project / MIT |
| FFmpeg / FFprobe | Thumbnails, probing, audio extract | Discovered on PATH / standard dirs | LGPL / GPL (external) |
| MPV (`mpv.exe`) | External MKV/HEVC fallback | Discovered on PATH / `Program Files` | GPLv2+ (external) |
| Python + `faster-whisper` | Offline speech-to-text | User/first-run environment | MIT |
