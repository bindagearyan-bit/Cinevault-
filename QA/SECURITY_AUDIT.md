# CineVault — Security Audit Report

## Scope Reviewed
- `src-tauri/tauri.conf.json`
- `src-tauri/capabilities/default.json`
- `src-tauri/src/lib.rs`
- `src/services/systemBridge.ts`, `src/services/tmdb.ts`

## Findings

| ID | Severity | Finding | Location | Recommendation |
|---|---|---|---|---|
| **BUG-005a** | **HIGH** | Content Security Policy is explicitly disabled (`"csp": null`). | `src-tauri/tauri.conf.json:27` | Set a strict CSP restricting `script-src 'self'`, `object-src 'none'`, and explicit `img-src` / `connect-src` origins. |
| **BUG-005b** | **HIGH** | `get_videos_folder_status`, `scan_videos_folder`, and `start_videos_watcher` accept arbitrary `custom_path: Option<String>` from IPC without canonicalization or path-safety validation. | `src-tauri/src/lib.rs` | Canonicalize paths, reject non-directory/system roots (e.g., `C:\Windows`), and validate against user-approved folders. |
| **SEC-03** | **LOW** | `register_as_default_video_app` and `open_windows_settings` spawn `cmd /c start "" <uri>`. `open_windows_settings` uses a strict `match` allowlist (safe), and `pick_videos_folder` uses a static PowerShell script (safe). | `src-tauri/src/lib.rs` | Replace `cmd /c start` with `ShellExecuteW` or `tauri-plugin-opener` where possible to minimize shell spawning. |
| **SEC-04** | **INFO** | `tmdbApiKey` is stored in plain WebView `localStorage` (`cinevault.settings.v1`). | `src/App.tsx` | Acceptable for Phase-1 UI; move sensitive tokens to Windows Credential Manager or encrypted app storage in production. |

## Positive Controls Observed
- Original media files are never modified or deleted by the scanner or watcher.
- No personal media or subtitles are uploaded to external servers (`tmdb.ts` is offline/stubbed).
- `open_windows_settings` enforces a strict 4-value allowlist (`videos`, `microphone`, `sound`, `defaultapps`).
