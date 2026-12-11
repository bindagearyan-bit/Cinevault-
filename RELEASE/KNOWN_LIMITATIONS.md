# CineVault v0.1.0 — Known Limitations

1. **WebView2 Codec Coverage vs. MPV:** In-window HTML5 `<video>` decodes MP4 (H.264/AAC), WebM (VP8/VP9/Opus), and MOV. Containers/codecs unsupported by WebView2 (such as MKV/HEVC/AC3 5.1) open via external `mpv` (`C:\Program Files\MPV Player\mpv.exe` or `PATH`), which must be installed on the target PC.
2. **Faster-Whisper Offline Model Cache:** `python/transcribe_worker.py` requires Python 3 + `faster-whisper` on the host and a one-time download of Whisper model weights from HuggingFace before offline AI transcription runs. (Core video playback and `.srt`/`.vtt` editing work 100% offline.)
3. **DTS:X Ultra Spatial Processing:** CineVault detects Windows DTS packages/APO keys and active playback endpoints; hardware spatial rendering depends on OEM DTS:X Ultra drivers and Windows Spatial Sound settings.
4. **Windows 10 Verification:** Tested on Windows 11 (`10.0.26300.0`); Windows 10 was not tested on a separate physical host/VM.
