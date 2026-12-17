import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Camera,
  Captions,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { MovieItem, AudioTrackInfo } from "../../types/media";
import { CineVaultSymbol } from "../brand/CineVaultLogo";
import { ArtworkImage } from "../common/ArtworkImage";
import { formatDuration } from "../common/MovieCard";
import {
  formatCuesToSrt,
  isTauriRuntime,
  launchExternalMpv,
  prepareAudioTrackVideo,
  probeMediaMetadata,
  saveScreenshotPng,
  toAssetUrl,
} from "../../services/systemBridge";

function parseSrtTimeToSeconds(ts: string): number {
  const clean = ts.replace(",", ".").trim();
  const parts = clean.split(":");
  if (parts.length !== 3) return 0;
  return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
}

interface PlayerPreviewModalProps {
  movie: MovieItem | null;
  dtsXUltraEnabled: boolean;
  onToggleDtsXUltra: (enabled: boolean) => void;
  onProgressSave: (movieId: string, progressPercent: number, watchedMinutes: number) => void;
  onClose: () => void;
  onOpenSubtitles: (movieId: string) => void;
}

type FitMode = "contain" | "cover" | "fill";

export const PlayerPreviewModal: React.FC<PlayerPreviewModalProps> = ({
  movie,
  dtsXUltraEnabled,
  onToggleDtsXUltra,
  onProgressSave,
  onClose,
  onOpenSubtitles,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastSavedBucketRef = useRef<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(82);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [fitMode, setFitMode] = useState<FitMode>("contain");
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [selectedTrackIdx, setSelectedTrackIdx] = useState(0);
  const [audioTracks, setAudioTracks] = useState<AudioTrackInfo[]>(
    movie?.videoSpec.audioTracks ?? [],
  );
  const [selectedAudioTrackId, setSelectedAudioTrackId] = useState<number>(1);
  const [preparedAudioMap, setPreparedAudioMap] = useState<Record<number, string>>({});
  const [switchingAudio, setSwitchingAudio] = useState(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(
    (movie?.subtitles.length ?? 0) > 0,
  );

  const mediaSrc = movie ? toAssetUrl(movie.videoSpec.filePath) : undefined;
  const activeAudioSrc =
    selectedAudioTrackId > 1 && preparedAudioMap[selectedAudioTrackId]
      ? toAssetUrl(preparedAudioMap[selectedAudioTrackId])
      : undefined;
  const hasLocalVideoFile = Boolean(
    movie && movie.videoSpec.filePath && !movie.videoSpec.filePath.startsWith("D:\\CinemaVault\\"),
  );

  useEffect(() => {
    setMediaError(null);
    setStatusNotice(null);
    setIsPlaying(Boolean(hasLocalVideoFile && movie?.videoSpec.filePath));
    setSubtitlesEnabled((movie?.subtitles.length ?? 0) > 0);
    setSelectedTrackIdx(0);
    setCurrentTimeSec(0);
    setDurationSec((movie?.runtimeMinutes ?? 0) * 60);
    lastSavedBucketRef.current = -1;
    setPreparedAudioMap({});
    const preloaded = movie?.videoSpec.audioTracks ?? [];
    setAudioTracks(preloaded);
    setSelectedAudioTrackId(preloaded[0]?.id ?? 1);

    let cancelled = false;
    const prewarm = (tracks: AudioTrackInfo[]) => {
      if (!movie || !hasLocalVideoFile) return;
      for (const t of tracks) {
        if (t.id <= 1) continue;
        void prepareAudioTrackVideo("", movie.videoSpec.filePath, t.id)
          .then((path) => {
            if (!cancelled) {
              setPreparedAudioMap((prev) => ({ ...prev, [t.id]: path }));
            }
          })
          .catch(() => {});
      }
    };

    if (movie && hasLocalVideoFile) {
      if (preloaded.length > 0) {
        prewarm(preloaded);
      } else {
        void probeMediaMetadata("", movie.videoSpec.filePath)
          .then((res) => {
            if (!cancelled && res?.audioTracks && res.audioTracks.length > 0) {
              setAudioTracks(res.audioTracks);
              setSelectedAudioTrackId(res.audioTracks[0].id);
              prewarm(res.audioTracks);
            }
          })
          .catch(() => {});
      }
    }
    return () => {
      cancelled = true;
    };
  }, [movie?.id, hasLocalVideoFile, movie?.runtimeMinutes, movie?.subtitles.length]);

  // Mini player always-on-top window control
  useEffect(() => {
    if (!isTauriRuntime()) return;
    const win = getCurrentWindow();
    void win.setAlwaysOnTop(isMiniPlayer).catch(() => {});
    return () => {
      void win.setAlwaysOnTop(false).catch(() => {});
    };
  }, [isMiniPlayer]);

  // Keyboard shortcuts (Space/K play/pause, Left/Right ±5s, J/L ±10s, M mute, F fullscreen, Esc close)
  useEffect(() => {
    if (!movie) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      const video = videoRef.current;
      switch (e.key.toLowerCase()) {
        case " ":
        case "k":
          e.preventDefault();
          if (video && mediaSrc) {
            if (video.paused) {
              void video.play();
              setIsPlaying(true);
            } else {
              video.pause();
              setIsPlaying(false);
            }
          } else {
            setIsPlaying((p) => !p);
          }
          break;
        case "arrowleft":
          e.preventDefault();
          if (video && mediaSrc) video.currentTime = Math.max(0, video.currentTime - 5);
          break;
        case "arrowright":
          e.preventDefault();
          if (video && mediaSrc) {
            video.currentTime = Math.min(video.duration || 0, video.currentTime + 5);
          }
          break;
        case "j":
          if (video && mediaSrc) video.currentTime = Math.max(0, video.currentTime - 10);
          break;
        case "l":
          if (video && mediaSrc) {
            video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
          }
          break;
        case "m":
          setIsMuted((m) => {
            if (video) video.muted = !m;
            return !m;
          });
          break;
        case "f":
          if (document.fullscreenElement) {
            void document.exitFullscreen();
          } else {
            void document.documentElement.requestFullscreen().catch(() => {});
          }
          break;
        case "escape":
          if (isMiniPlayer) {
            setIsMiniPlayer(false);
          } else {
            onClose();
          }
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [movie, mediaSrc, isMiniPlayer, onClose]);

  if (!movie) return null;

  const totalSec = Math.max(1, durationSec || movie.runtimeMinutes * 60 || 60);
  const progressPercent =
    durationSec > 0
      ? Math.min(100, Math.round((currentTimeSec / totalSec) * 100))
      : (movie.progressPercent ?? 0);

  const activeTrack =
    subtitlesEnabled && movie.subtitles.length > 0
      ? movie.subtitles[selectedTrackIdx] ?? movie.subtitles[0]
      : null;

  const activeCueText = (() => {
    if (!activeTrack || activeTrack.cues.length === 0) return null;
    const offsetSec = (activeTrack.offsetMs ?? 0) / 1000;
    const matched = activeTrack.cues.find((c) => {
      const start = parseSrtTimeToSeconds(c.startTime) + offsetSec;
      const end = parseSrtTimeToSeconds(c.endTime) + offsetSec;
      return currentTimeSec >= start && currentTimeSec <= end;
    });
    return matched?.text ?? null;
  })();

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (video && mediaSrc && hasLocalVideoFile) {
      if (video.paused) {
        void video.play().catch((err) => setMediaError(String(err)));
        setIsPlaying(true);
      } else {
        video.pause();
        setIsPlaying(false);
      }
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  const handleSeek = (pct: number) => {
    const targetSec = (pct / 100) * totalSec;
    setCurrentTimeSec(targetSec);
    if (videoRef.current && mediaSrc && hasLocalVideoFile) {
      videoRef.current.currentTime = targetSec;
    }
    onProgressSave(movie.id, pct, Math.round(targetSec / 60));
  };

  const handleCaptureScreenshot = async () => {
    const video = videoRef.current;
    if (!video || !hasLocalVideoFile || video.videoWidth === 0) {
      setStatusNotice("Screenshot capture requires an active decoded video frame.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    const saved = await saveScreenshotPng(
      `${movie.title.replace(/\s+/g, "_")}_${Math.round(video.currentTime)}s.png`,
      dataUrl,
    );
    setStatusNotice(saved ? `Screenshot saved: ${saved}` : "Screenshot captured.");
  };

  const handleOpenExternalMpv = async () => {
    try {
      const srt = activeTrack ? formatCuesToSrt(activeTrack.cues) : null;
      await launchExternalMpv(movie.videoSpec.filePath, srt, selectedAudioTrackId);
      onProgressSave(
        movie.id,
        Math.max(progressPercent, 1),
        Math.round(currentTimeSec / 60),
      );
      setStatusNotice(
        srt
          ? "Launched in external MPV player with generated subtitles."
          : "Launched in external MPV player.",
      );
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleAudioTrackChange = async (trackId: number) => {
    setSelectedAudioTrackId(trackId);
    const chosen = audioTracks.find((t) => t.id === trackId);
    const label = chosen ? (chosen.title || chosen.language.toUpperCase()) : `Track ${trackId}`;

    if (trackId <= 1) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setStatusNotice(`Audio language: ${label}`);
      return;
    }

    if (preparedAudioMap[trackId]) {
      setStatusNotice(`Audio language: ${label}`);
      return;
    }

    setSwitchingAudio(true);
    setStatusNotice(`Preparing ${label} audio...`);
    try {
      const preparedPath = await prepareAudioTrackVideo(
        "",
        movie.videoSpec.filePath,
        trackId,
      );
      setPreparedAudioMap((prev) => ({ ...prev, [trackId]: preparedPath }));
      setStatusNotice(`Audio language: ${label}`);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : String(err));
    } finally {
      setSwitchingAudio(false);
    }
  };

  return (
    <div
      className={isMiniPlayer ? "cv-mini-backdrop" : "cv-modal-backdrop"}
      role="dialog"
      aria-modal={!isMiniPlayer}
      aria-label={`${movie.title} player`}
      onClick={isMiniPlayer ? undefined : onClose}
    >
      <div
        className={`cv-modal-panel cv-player-modal ${isMiniPlayer ? "is-mini" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cv-player-topbar">
          <div className="cv-player-brand">
            <CineVaultSymbol size={22} />
            <div>
              <h3 className="cv-player-title">{movie.title}</h3>
              <span className="cv-player-subtitle">
                {movie.videoSpec.resolution} · {movie.videoSpec.codec} ·{" "}
                {movie.videoSpec.audio}
              </span>
            </div>
          </div>
          <div className="cv-player-top-actions">
            {dtsXUltraEnabled && (
              <span className="cv-phase-badge">DTS:X Ultra Active</span>
            )}
            <button
              type="button"
              className="cv-icon-btn"
              onClick={() => setIsMiniPlayer((m) => !m)}
              title={isMiniPlayer ? "Restore Full Player" : "Mini Player (Always on Top)"}
              aria-label={isMiniPlayer ? "Restore Full Player" : "Mini Player"}
            >
              {isMiniPlayer ? (
                <Maximize2 size={16} strokeWidth={1.9} />
              ) : (
                <PictureInPicture2 size={16} strokeWidth={1.9} />
              )}
            </button>
            <button
              type="button"
              className="cv-icon-btn"
              onClick={() => {
                onProgressSave(
                  movie.id,
                  progressPercent,
                  Math.round(currentTimeSec / 60),
                );
                onClose();
              }}
              aria-label="Close player"
            >
              <X size={18} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        <div className="cv-player-stage">
          {hasLocalVideoFile && mediaSrc ? (
            <>
              <video
                ref={videoRef}
                src={mediaSrc}
                className="cv-player-video"
                style={{ objectFit: fitMode }}
                autoPlay
                muted={isMuted || Boolean(activeAudioSrc)}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  setDurationSec(v.duration || 0);
                  v.volume = volume / 100;
                  v.playbackRate = playbackRate;
                  if (movie.progressPercent && movie.progressPercent > 0 && movie.progressPercent < 98) {
                    v.currentTime = (movie.progressPercent / 100) * (v.duration || 0);
                  }
                }}
                onPlay={() => {
                  setIsPlaying(true);
                  const a = audioRef.current;
                  const v = videoRef.current;
                  if (a && v && activeAudioSrc) {
                    a.currentTime = v.currentTime;
                    a.playbackRate = v.playbackRate;
                    a.volume = volume / 100;
                    void a.play().catch(() => {});
                  }
                }}
                onPause={() => {
                  setIsPlaying(false);
                  audioRef.current?.pause();
                }}
                onSeeked={() => {
                  const a = audioRef.current;
                  const v = videoRef.current;
                  if (a && v && activeAudioSrc) {
                    a.currentTime = v.currentTime;
                  }
                }}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  setCurrentTimeSec(v.currentTime);
                  const a = audioRef.current;
                  if (a && activeAudioSrc && Math.abs(a.currentTime - v.currentTime) > 0.25) {
                    a.currentTime = v.currentTime;
                  }
                  const bucket = Math.floor(v.currentTime / 5);
                  if (v.duration > 0 && v.currentTime >= 2 && bucket !== lastSavedBucketRef.current) {
                    lastSavedBucketRef.current = bucket;
                    const rawPct = Math.round((v.currentTime / v.duration) * 100);
                    const pct = v.currentTime >= v.duration - 2 ? 100 : Math.max(1, rawPct);
                    onProgressSave(movie.id, pct, Math.round(v.currentTime / 60));
                  }
                }}
                onError={() => {
                  setIsPlaying(false);
                  setMediaError(
                    `WebView2 could not decode ${movie.videoSpec.container} (${movie.videoSpec.codec}). Launch in MPV or install codec support.`,
                  );
                }}
              />
              {activeAudioSrc && (
                <audio
                  ref={audioRef}
                  src={activeAudioSrc}
                  muted={isMuted}
                  onLoadedMetadata={(e) => {
                    const a = e.currentTarget;
                    const v = videoRef.current;
                    a.volume = volume / 100;
                    if (v) {
                      a.currentTime = v.currentTime;
                      a.playbackRate = v.playbackRate;
                      if (!v.paused) {
                        void a.play().catch(() => {});
                      }
                    }
                  }}
                />
              )}
            </>
          ) : (
            <>
              <ArtworkImage
                src={movie.backdropUrl ?? movie.posterUrl}
                alt={movie.title}
                className="cv-player-stage-img"
                placeholderLabel={movie.videoSpec.resolution}
                subtitle={movie.videoSpec.filePath}
              />
              <div className="cv-player-stage-scrim" />
            </>
          )}

          {activeCueText && (
            <div className="cv-player-subtitle-preview">{activeCueText}</div>
          )}

          {(mediaError || statusNotice) && (
            <div className="cv-player-notice">
              {mediaError ?? statusNotice}
            </div>
          )}
        </div>

        <div className="cv-player-controls">
          <div className="cv-player-scrubber-row">
            <span className="cv-timecode">
              {formatDuration(Math.round(currentTimeSec / 60))}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={progressPercent}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="cv-range-slider"
              aria-label="Playback timeline position"
            />
            <span className="cv-timecode">
              {formatDuration(Math.round(totalSec / 60))}
            </span>
          </div>

          <div className="cv-player-bar">
            <div className="cv-player-bar-left">
              <button
                type="button"
                className="cv-btn-primary cv-btn-sm"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause size={15} strokeWidth={2.2} fill="currentColor" />
                ) : (
                  <Play size={15} strokeWidth={2.2} fill="currentColor" />
                )}
              </button>
              <button
                type="button"
                className="cv-icon-btn"
                onClick={() => handleSeek(Math.max(0, progressPercent - 5))}
                title="Rewind (J / Left)"
                aria-label="Rewind"
              >
                <RotateCcw size={16} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                className="cv-icon-btn"
                onClick={() => handleSeek(Math.min(100, progressPercent + 5))}
                title="Forward (L / Right)"
                aria-label="Forward"
              >
                <RotateCw size={16} strokeWidth={1.8} />
              </button>

              <div className="cv-volume-group">
                <button
                  type="button"
                  className="cv-icon-btn"
                  onClick={() => {
                    const next = !isMuted;
                    setIsMuted(next);
                    if (videoRef.current) videoRef.current.muted = next;
                  }}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX size={16} strokeWidth={1.8} />
                  ) : (
                    <Volume2 size={16} strokeWidth={1.8} />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    if (videoRef.current) {
                      videoRef.current.volume = v / 100;
                      videoRef.current.muted = Boolean(activeAudioSrc);
                    }
                    if (audioRef.current) {
                      audioRef.current.volume = v / 100;
                      audioRef.current.muted = false;
                    }
                    if (isMuted) setIsMuted(false);
                  }}
                  className="cv-volume-slider"
                  aria-label="Volume"
                />
              </div>

              <select
                className="cv-select cv-select-xs"
                value={playbackRate}
                onChange={(e) => {
                  const rate = Number(e.target.value);
                  setPlaybackRate(rate);
                  if (videoRef.current) videoRef.current.playbackRate = rate;
                  if (audioRef.current) audioRef.current.playbackRate = rate;
                }}
                aria-label="Playback speed"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>

              <select
                className="cv-select cv-select-xs"
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value as FitMode)}
                aria-label="Aspect ratio fit"
              >
                <option value="contain">Fit</option>
                <option value="cover">Crop</option>
                <option value="fill">Stretch</option>
              </select>
            </div>

            <div className="cv-player-bar-right">
              <button
                type="button"
                className="cv-icon-btn"
                onClick={() => void handleCaptureScreenshot()}
                title="Capture Screenshot"
                aria-label="Capture Screenshot"
              >
                <Camera size={15} strokeWidth={1.8} />
              </button>

              {hasLocalVideoFile && (
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={() => void handleOpenExternalMpv()}
                  title="Open in external MPV player"
                >
                  <ExternalLink size={13} strokeWidth={1.8} />
                  <span>MPV</span>
                </button>
              )}

              {audioTracks.length > 0 && (
                <select
                  className="cv-select cv-select-xs"
                  value={selectedAudioTrackId}
                  disabled={switchingAudio}
                  onChange={(e) => void handleAudioTrackChange(Number(e.target.value))}
                  aria-label="Audio Language"
                  title="Select Audio Language"
                >
                  {audioTracks.map((t) => {
                    const langLabel =
                      t.title || (t.language === "und" ? `Audio ${t.id}` : t.language.toUpperCase());
                    return (
                      <option key={t.id} value={t.id}>
                        {langLabel} ({t.codec} {t.channels}ch)
                      </option>
                    );
                  })}
                </select>
              )}

              <button
                type="button"
                className={`cv-btn-secondary cv-btn-sm ${dtsXUltraEnabled ? "is-fav-active" : ""}`}
                onClick={() => onToggleDtsXUltra(!dtsXUltraEnabled)}
              >
                <AudioLines size={15} strokeWidth={1.8} />
                <span>{dtsXUltraEnabled ? "DTS:X Ultra" : "Stereo"}</span>
              </button>

              <button
                type="button"
                className={`cv-btn-secondary cv-btn-sm ${subtitlesEnabled ? "is-fav-active" : ""}`}
                onClick={() => setSubtitlesEnabled((s) => !s)}
                disabled={movie.subtitles.length === 0}
              >
                <Captions size={15} strokeWidth={1.8} />
                <span>
                  {movie.subtitles.length === 0
                    ? "No Subtitles"
                    : subtitlesEnabled
                      ? `${activeTrack?.language} On`
                      : "Subtitles Off"}
                </span>
              </button>

              <button
                type="button"
                className="cv-btn-secondary cv-btn-sm"
                onClick={() => {
                  onClose();
                  onOpenSubtitles(movie.id);
                }}
              >
                <span>Subtitle Studio</span>
              </button>

              <button
                type="button"
                className="cv-icon-btn"
                onClick={() => {
                  if (document.fullscreenElement) {
                    void document.exitFullscreen();
                  } else {
                    void document.documentElement.requestFullscreen().catch(() => {});
                  }
                }}
                title="Toggle Fullscreen (F)"
                aria-label="Toggle Fullscreen"
              >
                {document.fullscreenElement ? (
                  <Minimize2 size={16} strokeWidth={1.8} />
                ) : (
                  <Maximize2 size={16} strokeWidth={1.8} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
