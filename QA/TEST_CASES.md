# CineVault — Master Test Case Inventory

| ID | Category | Test Case | Status | Notes |
|---|---|---|---|---|
| TC-01 | Smoke | Frontend TypeScript & Vite build (`npm run build`) | **PASSED** | Built in `1.98s` (`tsc && vite build`). |
| TC-02 | Smoke | Rust backend compilation check (`cargo check`) | **PASSED** | Zero errors (`src-tauri/src/lib.rs`). |
| TC-03 | Smoke | Home screen & 8-page navigation state transitions | **PASSED (Code Audit)** | State-driven navigation across all 8 views. |
| TC-04 | Smoke | Video playback starts via MPV / libmpv | **FAILED** | `PlayerPreviewModal` is a UI surface only; no MPV engine. |
| TC-05 | Smoke | SQLite database connection & history persistence | **FAILED** | No SQLite crate or schema implemented. |
| TC-06 | Functional | Search input filtering & `Ctrl+K` shortcut | **PASSED (Code Audit)** | Filters title, director, genres, codec, year. |
| TC-07 | Functional | Playlists create, add, remove | **PARTIAL / FAILED (Persistence)** | Works in React state; lost on restart; no rename/delete/reorder. |
| TC-08 | Functional | Favourites toggle & filtering | **PARTIAL / FAILED (Persistence)** | Works in React state; lost on restart. |
| TC-09 | Functional | Subtitle Studio cue edit & offset adjustment | **PARTIAL** | Works in memory; `initialMovieId` change bug (`BUG-011`); no `.srt` file I/O. |
| TC-10 | Functional | Videos folder scan & silent `notify` watcher | **PASSED (Code Audit)** | `notify` v9.0.0; `100ms` settle race (`BUG-007`). |
| TC-11 | Functional | Mini player & playback keyboard shortcuts | **NOT EXECUTED (Missing)** | Not implemented (`BUG-008`). |
| TC-12 | Integration | React ↔ Tauri IPC (`invoke` & `videos:file-added`) | **PASSED (Code Audit)** | Typed wrappers in `systemBridge.ts`. |
| TC-13 | Integration | Rust ↔ MPV / FFmpeg / Faster-Whisper / SQLite | **BLOCKED** | Engines not yet integrated (`BUG-001`, `BUG-002`, `BUG-003`, `BUG-004`). |
| TC-14 | Database | SQLite init, migrations, transactions, crash recovery | **BLOCKED** | SQLite not implemented (`BUG-002`). |
| TC-15 | Multimedia | Format playback (MP4/MKV/AVI/MOV/WMV/WebM/M4V) | **BLOCKED** | No playback engine (`BUG-001`). |
| TC-16 | Multimedia | DTS:X Ultra Windows registry/device detection | **PASSED (Code Audit)** | `detect_audio_enhancement` reads `AppModel` & `MMDevices`; no spatial DSP routing (`BUG-009`). |
| TC-17 | Subtitle Gen | Faster-Whisper GPU/CPU transcription & WER | **BLOCKED** | `faster-whisper` / `torch` not installed (`BUG-003`). |
| TC-18 | Security | Tauri CSP, capabilities, IPC path validation | **FAILED** | `"csp": null` and unvalidated `custom_path` (`BUG-005`). |
| TC-19 | Compatibility | Windows 11 host toolchain & GPU verification | **PASSED (Partial)** | Win11 `10.0.26300.0` + RTX 4050 verified; Win10 `NOT EXECUTED`. |
| TC-20 | Installation | Release MSI/NSIS installer & clean install | **NOT EXECUTED** | Deferred until post-fix verification per release instructions. |

## Summary Counts
- **Total Test Cases:** 20
- **Passed:** 6 (including code-verified checks)
- **Failed:** 4
- **Partial / Blocked / Not Executed:** 10
- **Pass Percentage (Strict):** 30.0% (6 / 20)
