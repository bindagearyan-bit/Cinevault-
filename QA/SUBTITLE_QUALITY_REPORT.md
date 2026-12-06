# CineVault — Subtitle Quality & Faster-Whisper Report

## 1. Subtitle Studio (UI)
- **Implemented:** Inline cue text editing, timing offset controls (`±250ms`, reset to `0ms`), `+ Add Cue`, and live safe-area preview (`src/pages/SubtitleStudioPage.tsx`).
- **Missing / Defective:**
  - Does not parse or export real `.srt` / `.vtt` / `.ass` files from disk.
  - Does not apply font size, font colour, position, background, or outline styling.
  - `selectedTrackId` / `selectedMovieId` does not sync when `initialMovieId` prop updates after initial mount (`BUG-011`).

## 2. Faster-Whisper Generation Engine
- **Environment Check:**
  - `Python 3.12.10` is installed on host.
  - `faster-whisper`, `torch`, `ctranslate2`, and `onnx` are **NOT installed** (`pip list` check returned 0 matches).
  - No Python worker script or Rust subprocess bridge exists in `src-tauri/` (`BUG-003`).
- **Test Status:**
  - Model initialization, GPU inference (RTX 4050), CPU fallback, WER/CER, and timestamp accuracy: **BLOCKED** pending Faster-Whisper worker implementation.
