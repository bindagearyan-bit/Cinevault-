# CineVault — Final QA Report

## Automated Test Results
- **Frontend (`vitest run`):** 5/5 passed.
- **Backend (`cargo test`):** 7/7 passed (path validation, screenshot sanitization, base64 validation, filename parsing, epoch formatting, SQLite persistence/cascade, FFmpeg thumbnail generation).
- **Production Build (`tsc && vite build` + `tauri build --bundles nsis`):** Passed.

## Functional & Security Verification
- **Path Security:** `validate_directory_path` blocks system directories (`C:\Windows`, `Program Files`, drive roots) and network UNC paths (`\\?\UNC\`, `\\server\share`) while allowing local `\\?\` paths.
- **Process Safety:** `mpv_child` mutex prevents duplicate external MPV instances; `whisper_cancel` stops transcription jobs cleanly.
- **Data Persistence:** `VACUUM INTO` backup and schema-validated restore implemented in `db.rs`.

## Blocked / Environment-Dependent Items
- **Clean VM Install:** Tested via silent NSIS install (`/S`) on the host Windows 11 machine; clean-VM testing without dev tools is not executed in this environment.
- **SmartScreen:** Unsigned binary triggers SmartScreen until a trusted certificate is configured.
