# CineVault — Compatibility Report

## 1. Operating Systems
| OS Target | Status | Notes |
|---|---|---|
| **Windows 11 (`10.0.26300.0`)** | **Verified (Build & Toolchain)** | `tsc`, `vite build`, `cargo check`, and `RegisteredApplications` HKCU registration verified. |
| **Windows 10** | **NOT EXECUTED** | Physical Windows 10 machine / VM unavailable in current test environment. |

## 2. Hardware & Runtime Dependencies
| Component | Host Status | Compatibility Assessment |
|---|---|---|
| **GPU:** NVIDIA GeForce RTX 4050 Laptop (`6141 MiB`, Driver `610.88`) | Present | Ready for NVDEC/CUDA hardware acceleration once MPV & Faster-Whisper are integrated. |
| **FFmpeg:** `9.0.1-full_build` (WinGet, in `PATH`) | Present | Available in `PATH`; CineVault currently hardcodes `C:\ffmpeg\bin\ffmpeg.exe` (`BUG-004`). |
| **Python:** `3.12.10` | Present | Missing `faster-whisper`, `ctranslate2`, `torch` (`BUG-003`). |
| **MPV / libmpv:** | **Missing** | Required for video playback (`BUG-001`). |
| **SQLite:** | **Missing** | Required for persistent library & watch history (`BUG-002`). |

## 3. UI Responsiveness & Accessibility
- Responsive CSS breakpoints at `1080px` and `880px` (`src/App.css`) collapse the sidebar cleanly down to `800×600` min-window size.
- Automated Chrome DevTools visual verification was **BLOCKED** (`DevToolsActivePort` ENOENT on host).
