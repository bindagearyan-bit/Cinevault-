# CineVault — Final Security & Data Protection Audit

- **Content Security Policy:** Enabled explicit CSP in `src-tauri/tauri.conf.json` restricting `script-src 'self'` and `connect-src` to IPC and TMDB API.
- **IPC Path Validation:** `validate_directory_path` canonicalizes paths and blocks Windows system directories (`C:\Windows`, `C:\Program Files`, `C:\ProgramData`) and bare drive roots.
- **Screenshot Filename Sanitization:** `sanitize_screenshot_filename` rejects `..`, `/`, `\`, and empty names (verified by `cargo test`).
- **Safe Subprocess Execution:** FFmpeg, FFprobe, MPV, and Python Faster-Whisper are invoked directly via `std::process::Command` argument arrays (zero shell interpolation) with `CREATE_NO_WINDOW`.
- **Media & Privacy Protection:** Original media files are never modified or deleted; no personal media or subtitles are uploaded externally.
