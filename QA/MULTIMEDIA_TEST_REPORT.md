# CineVault — Multimedia & DTS:X Ultra Test Report

## A. Video Format Compatibility (MP4, MKV, AVI, MOV, WMV, WebM, M4V)
- **Status:** **BLOCKED** (for playback), **PASS** (for extension indexing).
- **Scanner/Watcher:** `VIDEO_EXTENSIONS` in `src-tauri/src/lib.rs` recognizes `mp4`, `mkv`, `avi`, `mov`, `webm`, `m4v`, `wmv`, `flv`, `ts`, `m2ts`, `mpg`, `mpeg`, `3gp`.
- **Playback Engine:** `mpv` / `libmpv` is not installed (`where.exe mpv` not found) and not integrated in `src-tauri`. `PlayerPreviewModal.tsx` does not decode video frames.

## B. Audio Track & Codec Support
- **Status:** **BLOCKED** (`BUG-001`, `BUG-009`).
- No audio track enumeration, language switching, or multichannel decoder pipeline exists yet.

## C. DTS:X Ultra Compatibility Assessment
- **Observed Capability:** `detect_audio_enhancement` in `src-tauri/src/lib.rs` inspects:
  1. `HKCU\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages` for `*DTS*` packages.
  2. `HKLM\SOFTWARE\DTS` for DTS Audio Processing Object keys.
  3. `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Render` (`DeviceState == 1`) for the active Windows playback device name.
- **Limitation:** DTS:X Ultra enhancement toggle in UI (`dtsXUltraEnabled`) currently updates settings/badge state only; no actual audio bitstream passthrough, WASAPI exclusive/shared routing, or spatial audio rendering is implemented (`BUG-009`).
- **Stream Verification Table:** *Unverified (no active audio playback engine).*

## D. FFmpeg Integration
- **Host Binary:** `ffmpeg version 9.0.1-full_build-www.gyan.dev` present in `PATH` (supports `cuda`, `nvdec`, `nvenc`, `d3d11va`, `dxva2`, `libass`, `whisper`).
- **App Integration:** **Not Implemented** (`BUG-004`). Default path in `sampleCatalog.ts` (`C:\ffmpeg\bin\ffmpeg.exe`) does not match `PATH` executable.
