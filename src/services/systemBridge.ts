import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import {
  AudioEnhancementStatus,
  DbSnapshot,
  DefaultAppStatus,
  MediaProbeResult,
  MovieItem,
  PermissionState,
  Playlist,
  SubtitleCue,
  SubtitleTrack,
  VideoFilePayload,
  VideosFolderStatus,
  WhisperEnvStatus,
  WhisperResultPayload,
} from "../types/media";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function toAssetUrl(filePath: string | undefined): string | undefined {
  if (!filePath) return undefined;
  if (
    filePath.startsWith("/") ||
    filePath.startsWith("http://") ||
    filePath.startsWith("https://") ||
    filePath.startsWith("asset:") ||
    filePath.startsWith("data:")
  ) {
    return filePath;
  }
  if (!isTauriRuntime()) return undefined;
  return convertFileSrc(filePath);
}

export function videoPayloadToMovieItem(payload: VideoFilePayload): MovieItem {
  return {
    id: payload.id,
    title: payload.title,
    year: payload.year,
    runtimeMinutes: 0,
    genres: ["Local Media", "Videos Folder"],
    director: "Local Library",
    rating: "LOCAL",
    synopsis: `Automatically indexed from your Windows Videos folder (${payload.fileName}).`,
    artworkSource: "ffmpeg-local",
    artworkAttribution: `Local file (${payload.extension}) — FFmpeg thumbnail ready`,
    ffmpegThumbnailPending: true,
    isLocalWatcherItem: true,
    videoSpec: {
      resolution: payload.resolutionGuess,
      codec: payload.extension,
      audio: "Auto-detected on playback",
      container: payload.extension,
      fileSize: payload.fileSizeFormatted,
      filePath: payload.filePath,
    },
    subtitles: [],
    addedAt: payload.addedAt,
    isFavourite: false,
  };
}

// SQLite Persistence Commands
export async function dbLoadSnapshot(): Promise<DbSnapshot | null> {
  if (!isTauriRuntime()) return null;
  return invoke<DbSnapshot>("db_load_snapshot");
}

export async function dbUpsertMoviesBatch(movies: MovieItem[]): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_upsert_movies_batch", { movies });
}

export async function dbUpsertMovie(movie: MovieItem): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_upsert_movie", { movie });
}

export async function dbUpdateWatchProgress(
  movieId: string,
  progressPercent: number,
  watchedMinutes: number,
  lastWatchedAt?: string,
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_update_watch_progress", {
    movieId,
    progressPercent,
    watchedMinutes,
    lastWatchedAt: lastWatchedAt ?? null,
  });
}

export async function dbClearHistoryItem(movieId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_clear_history_item", { movieId });
}

export async function dbSetFavourite(
  movieId: string,
  isFavourite: boolean,
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_set_favourite", { movieId, isFavourite });
}

export async function dbUpsertPlaylist(playlist: Playlist): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_upsert_playlist", { playlist });
}

export async function dbDeletePlaylist(playlistId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_delete_playlist", { playlistId });
}

export async function dbSaveSubtitleTrack(
  movieId: string,
  track: SubtitleTrack,
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("db_save_subtitle_track", {
    track: {
      ...track,
      movieId,
      isDefault: Boolean(track.isDefault),
    },
  });
}

// Videos Folder & Watcher
export async function getVideosFolderStatus(
  customPath?: string,
): Promise<VideosFolderStatus> {
  if (!isTauriRuntime()) {
    return {
      path: customPath || "C:\\Users\\Administrator\\Videos",
      exists: false,
      readable: false,
      videoCount: 0,
      error: "Desktop Tauri runtime required for direct folder access.",
    };
  }
  return invoke<VideosFolderStatus>("get_videos_folder_status", {
    customPath: customPath?.trim() ? customPath : null,
  });
}

export async function scanVideosFolder(
  customPath?: string,
): Promise<VideoFilePayload[]> {
  if (!isTauriRuntime()) return [];
  return invoke<VideoFilePayload[]>("scan_videos_folder", {
    customPath: customPath?.trim() ? customPath : null,
  });
}

export async function startVideosWatcher(customPath?: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string>("start_videos_watcher", {
    customPath: customPath?.trim() ? customPath : null,
  });
}

export async function stopVideosWatcher(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("stop_videos_watcher");
}

export async function pickVideosFolder(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string | null>("pick_videos_folder");
}

// FFmpeg, Media Probing, Screenshots & MPV
export async function generateVideoThumbnail(
  ffmpegPath: string,
  videoPath: string,
  movieId: string,
  seekSeconds = 5,
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string>("generate_video_thumbnail", {
    ffmpegPath,
    videoPath,
    movieId,
    seekSeconds,
  });
}

export async function probeMediaMetadata(
  ffmpegPath: string,
  videoPath: string,
): Promise<MediaProbeResult | null> {
  if (!isTauriRuntime()) return null;
  return invoke<MediaProbeResult>("probe_media_metadata", {
    ffmpegPath,
    videoPath,
  });
}

export async function saveScreenshotPng(
  fileName: string,
  dataUrl: string,
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string>("save_screenshot_png", { fileName, dataUrl });
}

// Removed duplicate launchExternalMpv definition

export async function installRuntimeComponent(
  component: "faster-whisper" | "mpv",
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Runtime installation requires desktop Tauri runtime.");
  }
  return invoke<string>("install_runtime_component", { component });
}

// Faster-Whisper Subtitle Generation & SRT/VTT Helpers
export async function checkWhisperEnvironment(): Promise<WhisperEnvStatus> {
  if (!isTauriRuntime()) {
    return {
      pythonAvailable: false,
      fasterWhisperInstalled: false,
      cudaAvailable: false,
      mpvAvailable: false,
      message: "Desktop Tauri runtime required.",
    };
  }
  return invoke<WhisperEnvStatus>("check_whisper_environment");
}

export async function generateSubtitlesWhisper(
  videoPath: string,
  language = "auto",
  modelSize = "tiny",
): Promise<WhisperResultPayload> {
  if (!isTauriRuntime()) {
    throw new Error("Faster-Whisper requires desktop Tauri runtime.");
  }
  return invoke<WhisperResultPayload>("generate_subtitles_whisper", {
    videoPath,
    language,
    modelSize,
  });
}

export async function launchExternalMpv(
  videoPath: string,
  subtitleSrt?: string | null,
  audioTrackId?: number | null,
): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("MPV launch requires desktop Tauri runtime.");
  }
  await invoke<void>("launch_external_mpv", {
    videoPath,
    subtitleSrt: subtitleSrt ?? null,
    audioTrackId: audioTrackId ?? null,
  });
}

export async function prepareAudioTrackVideo(
  ffmpegPath: string,
  videoPath: string,
  audioTrackId: number,
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Audio track switching requires desktop Tauri runtime.");
  }
  return invoke<string>("prepare_audio_track_video", {
    ffmpegPath,
    videoPath,
    audioTrackId,
  });
}

export async function cancelSubtitleGeneration(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("cancel_subtitle_generation");
}

export async function subscribeToWhisperProgress(
  onProgress: (percent: number) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const unlisten = await listen<number>("whisper:progress", (event) =>
    onProgress(event.payload),
  );
  return () => unlisten();
}

export function parseSrtOrVtt(raw: string): SubtitleCue[] {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/^WEBVTT[^\n]*\n+/, "").trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const timingLineIdx = lines[0].includes("-->") ? 0 : 1;
    const timingLine = lines[timingLineIdx];
    if (!timingLine || !timingLine.includes("-->")) continue;
    const [startRaw, endRaw] = timingLine.split("-->").map((s) => s.trim().split(" ")[0]);
    const text = lines.slice(timingLineIdx + 1).join(" ");
    if (!text) continue;
    cues.push({
      id: `imp-${i + 1}`,
      startTime: startRaw.replace(".", ","),
      endTime: endRaw.replace(".", ","),
      text,
    });
  }
  return cues;
}

export function formatCuesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${cue.startTime} --> ${cue.endTime}\n${cue.text}\n`,
    )
    .join("\n");
}

// Audio, Default Player & External Launch
export async function detectAudioEnhancement(): Promise<AudioEnhancementStatus> {
  if (!isTauriRuntime()) {
    return {
      dtsXUltraInstalled: false,
      dtsPackageName: null,
      spatialSoundAvailable: true,
      activeRenderDevice: "System Default Audio Output",
      sampleRateHint: "48 kHz / 24-bit Spatial Pipeline",
    };
  }
  return invoke<AudioEnhancementStatus>("detect_audio_enhancement");
}

export async function checkDefaultVideoApp(): Promise<DefaultAppStatus> {
  if (!isTauriRuntime()) {
    return {
      isRegistered: false,
      isDefaultMp4: false,
      isDefaultMkv: false,
      isDefaultMov: false,
      currentMp4Progid: null,
      exePath: "",
    };
  }
  return invoke<DefaultAppStatus>("check_default_video_app");
}

export async function registerAsDefaultVideoApp(
  openSettings = true,
): Promise<DefaultAppStatus> {
  if (!isTauriRuntime()) {
    return checkDefaultVideoApp();
  }
  return invoke<DefaultAppStatus>("register_as_default_video_app", {
    openSettings,
  });
}

export async function openWindowsSettings(
  target: "videos" | "microphone" | "sound" | "defaultapps",
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("open_windows_settings", { target });
}

export async function getLaunchVideo(): Promise<VideoFilePayload | null> {
  if (!isTauriRuntime()) return null;
  return invoke<VideoFilePayload | null>("get_launch_video");
}

export async function subscribeToVideosWatcher(
  onAdded: (payload: VideoFilePayload) => void,
  onRemoved: (filePath: string) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const unlistenAdded: UnlistenFn = await listen<VideoFilePayload>(
    "videos:file-added",
    (event) => onAdded(event.payload),
  );
  const unlistenRemoved: UnlistenFn = await listen<string>(
    "videos:file-removed",
    (event) => onRemoved(event.payload),
  );
  return () => {
    unlistenAdded();
    unlistenRemoved();
  };
}

export async function subscribeToOpenExternalVideo(
  onOpen: (payload: VideoFilePayload) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const unlisten = await listen<VideoFilePayload>("videos:open-external", (event) =>
    onOpen(event.payload),
  );
  return () => unlisten();
}

export async function queryMicrophoneState(): Promise<{
  state: PermissionState;
  deviceLabel?: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices) {
    return { state: "unavailable" };
  }
  try {
    let state: PermissionState = "prompt";
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({
        name: "microphone" as PermissionName,
      });
      if (status.state === "granted" || status.state === "denied" || status.state === "prompt") {
        state = status.state;
      }
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    const audioInput = devices.find((d) => d.kind === "audioinput" && d.label);
    return { state, deviceLabel: audioInput?.label || undefined };
  } catch {
    return { state: "prompt" };
  }
}

export async function requestMicrophonePermission(): Promise<{
  state: PermissionState;
  deviceLabel?: string;
  error?: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return { state: "unavailable", error: "Microphone API unavailable in this environment." };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const track = stream.getAudioTracks()[0];
    const label = track?.label || "Default Windows Microphone";
    stream.getTracks().forEach((t) => t.stop());
    return { state: "granted", deviceLabel: label };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Microphone access denied.";
    return { state: "denied", error: message };
  }
}
