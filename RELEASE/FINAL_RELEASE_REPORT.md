# CineVault v0.1.0 — Final Release Report

## 1. Release Artifact
- **Distributable:** `RELEASE/CineVault_0.1.0_x64-setup.exe` (`8.19 MiB` / `8,584,226` bytes)
- **Checksum:** `RELEASE/CineVault_0.1.0_x64-setup.exe.sha256` (`425EB77F243BE2336C8120BC22608EDDF6FA549B65A3E0D3AB1A66C38F80A60E`)

## 2. Verification Summary
- **Rust Backend (`cargo test`):** `6 passed, 0 failed` (`0.39s`)
- **Frontend (`npm test` / Vitest):** `5 passed, 0 failed` (`3.81s`, zero warnings)
- **TypeScript + Vite Production Build (`npm run build`):** `0` errors (`1.23s`)
- **Release LTO Build & NSIS Packaging (`npx tauri build --bundles nsis`):** `0` errors (`3m 40s`)
- **Multimedia Decode (`mpv v0.42.0` + `ffmpeg 9.0.1`):** `MP4`, `MKV (HEVC 4K + AC3 5.1)`, `MOV`, `WebM` decoded (`exit=0`)
- **Clean Install / Launch / DB / Uninstall Test:** All 5 executed checks **PASSED**

## 3. Documented Limitations
1. `mpv` and `faster-whisper` are invoked from the host environment rather than bundled inside the `8.18 MiB` NSIS installer (core WebView2 playback, library management, SQLite persistence, and `.srt`/`.vtt` editing work standalone; external `mpv` and `faster-whisper` must be installed on the target PC for MKV/HEVC playback and AI transcription).
2. First-run Faster-Whisper model download from HuggingFace encountered a TLS reset (`WinError 10054`) on the test host, so live WER/timestamp accuracy on spoken speech remains unverified until model weights are cached.
3. DTS:X Ultra spatial DSP relies on Windows Spatial Sound / OEM DTS APO drivers on supported hardware.
4. Windows 10 was not tested on a separate physical host or VM.

## 4. Final Release Verdict
### **READY WITH DOCUMENTED LIMITATIONS**
