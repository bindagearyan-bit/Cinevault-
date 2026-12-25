#!/usr/bin/env python3
"""
CineVault Faster-Whisper Subtitle Worker.
Downloads CTranslate2 Whisper model files via curl.exe if not cached locally,
then transcribes spoken dialogue offline using CUDA (if available) or CPU.
"""

import argparse
import gc
import json
import os
import subprocess
import sys
from pathlib import Path


MODEL_REPOS = {
    "tiny": "Systran/faster-whisper-tiny",
    "tiny.en": "Systran/faster-whisper-tiny.en",
    "base": "Systran/faster-whisper-base",
    "base.en": "Systran/faster-whisper-base.en",
    "small": "Systran/faster-whisper-small",
}

MODEL_FILES = ["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"]


def format_srt_time(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hours = ms_total // 3_600_000
    ms_total %= 3_600_000
    minutes = ms_total // 60_000
    ms_total %= 60_000
    secs = ms_total // 1000
    ms = ms_total % 1000
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def ensure_local_model(model_name: str) -> Path:
    repo = MODEL_REPOS.get(model_name, f"Systran/faster-whisper-{model_name}")
    local_app = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    model_dir = Path(local_app) / "CineVault" / "whisper-models" / model_name
    model_dir.mkdir(parents=True, exist_ok=True)

    missing = [f for f in MODEL_FILES if not (model_dir / f).exists() or (model_dir / f).stat().st_size == 0]
    if not missing:
        return model_dir

    print(json.dumps({"type": "progress", "percent": 5}), flush=True)
    hosts = ["https://huggingface.co", "https://hf-mirror.com"]

    for fname in missing:
        dest = model_dir / fname
        downloaded = False
        last_err = ""
        for host in hosts:
            url = f"{host}/{repo}/resolve/main/{fname}"
            res = subprocess.run(
                [
                    "curl.exe",
                    "--http1.1",
                    "-fSL",
                    "--retry",
                    "5",
                    "--retry-all-errors",
                    "--connect-timeout",
                    "20",
                    "-o",
                    str(dest),
                    url,
                ],
                capture_output=True,
                text=True,
            )
            if res.returncode == 0 and dest.exists() and dest.stat().st_size > 0:
                downloaded = True
                break
            last_err = res.stderr.strip()
        if not downloaded:
            raise RuntimeError(f"Failed downloading {fname} for model '{model_name}': {last_err}")

    return model_dir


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
        import numpy as np
        model_path = ensure_local_model(args.model)
        lang = None if args.language == "auto" else args.language

        # Decode audio cleanly with FFmpeg to 16kHz mono float32 PCM (avoids PyAV metadata_errors bug)
        ff = subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                args.input,
                "-vn",
                "-ac",
                "1",
                "-ar",
                "16000",
                "-f",
                "f32le",
                "pipe:1",
            ],
            capture_output=True,
        )
        if ff.returncode != 0 or not ff.stdout:
            raise RuntimeError(
                f"FFmpeg audio extraction failed: {ff.stderr.decode('utf-8', errors='replace').strip()}"
            )
        audio_np = np.frombuffer(ff.stdout, dtype=np.float32)

        def run_transcribe(dev: str, ctype: str):
            mdl = WhisperModel(
                str(model_path),
                device=dev,
                compute_type=ctype,
                cpu_threads=os.cpu_count() or 4,
                local_files_only=True,
            )
            segs, inf = mdl.transcribe(
                audio_np,
                language=lang,
                vad_filter=True,
                beam_size=1,
            )
            return list(segs), inf

        try:
            segments, info = run_transcribe(device, compute_type)
        except Exception as cuda_exc:
            if device == "cuda":
                print(
                    json.dumps(
                        {
                            "type": "status",
                            "device": "cpu",
                            "computeType": "int8",
                            "model": args.model,
                            "fallbackReason": str(cuda_exc),
                        }
                    ),
                    flush=True,
                )
                segments, info = run_transcribe("cpu", "int8")
            else:
                raise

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
                    "message": f"Faster-Whisper transcription failed: {exc}",
                }
            ),
            flush=True,
        )
        return 3
    finally:
        gc.collect()


if __name__ == "__main__":
    sys.exit(main())
