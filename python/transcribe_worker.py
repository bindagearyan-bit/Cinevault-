#!/usr/bin/env python3
"""
CineVault Faster-Whisper Subtitle Worker.
Transcribes audio/video dialogue accurately without paraphrasing or summarizing.
Streams JSON-lines progress and final cue results to stdout.
"""

import argparse
import json
import sys


def format_srt_time(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hours = ms_total // 3_600_000
    ms_total %= 3_600_000
    minutes = ms_total // 60_000
    ms_total %= 60_000
    secs = ms_total // 1000
    ms = ms_total % 1000
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def main() -> int:
    parser = argparse.ArgumentParser(description="CineVault Faster-Whisper Worker")
    parser.add_argument("--input", required=True, help="Path to video or audio file")
    parser.add_argument("--model", default="base", help="Whisper model size")
    parser.add_argument("--language", default="auto", help="ISO language code or auto")
    args = parser.parse_args()

    try:
        import ctranslate2
        from faster_whisper import WhisperModel
    except ImportError as exc:
        print(
            json.dumps(
                {
                    "type": "error",
                    "message": (
                        f"Missing Python dependency: {exc}. "
                        "Install faster-whisper (pip install faster-whisper) to enable local AI transcription."
                    ),
                }
            ),
            flush=True,
        )
        return 2

    has_cuda = False
    try:
        has_cuda = ctranslate2.get_cuda_device_count() > 0
    except Exception:
        has_cuda = False

    device = "cuda" if has_cuda else "cpu"
    compute_type = "float16" if has_cuda else "int8"

    print(
        json.dumps(
            {
                "type": "status",
                "device": device,
                "computeType": compute_type,
                "model": args.model,
            }
        ),
        flush=True,
    )

    try:
        model = WhisperModel(args.model, device=device, compute_type=compute_type)
        lang = None if args.language == "auto" else args.language

        segments, info = model.transcribe(
            args.input,
            language=lang,
            vad_filter=True,
            beam_size=5,
        )

        cues = []
        duration = max(1.0, float(getattr(info, "duration", 1.0) or 1.0))
        for idx, seg in enumerate(segments, start=1):
            cues.append(
                {
                    "id": f"fw-{idx}",
                    "startTime": format_srt_time(seg.start),
                    "endTime": format_srt_time(seg.end),
                    "text": seg.text.strip(),
                }
            )
            pct = min(99, int((seg.end / duration) * 100))
            print(json.dumps({"type": "progress", "percent": pct}), flush=True)

        print(
            json.dumps(
                {
                    "type": "result",
                    "language": getattr(info, "language", args.language),
                    "cues": cues,
                }
            ),
            flush=True,
        )
        return 0
    except Exception as exc:
        print(
            json.dumps(
                {
                    "type": "error",
                    "message": (
                        f"Faster-Whisper transcription failed: {exc}. "
                        "If downloading a model for the first time, check network/HuggingFace access."
                    ),
                }
            ),
            flush=True,
        )
        return 3


if __name__ == "__main__":
    sys.exit(main())
