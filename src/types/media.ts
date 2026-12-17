export type NavSection =
  | "home"
  | "library"
  | "continue-watching"
  | "watch-history"
  | "playlists"
  | "favourites"
  | "subtitle-studio"
  | "settings";

export type ArtworkSource =
  | "wikimedia-commons"
  | "blender-studio"
  | "ffmpeg-local"
  | "tmdb";

export type PermissionState = "unknown" | "prompt" | "granted" | "denied" | "unavailable";

export interface SubtitleCue {
  id: string;
  startTime: string;
  endTime: string;
  text: string;
}

export interface SubtitleTrack {
  id: string;
  movieId?: string;
  language: string;
  code: string;
  format: "SRT" | "ASS" | "VTT";
  isDefault?: boolean;
  offsetMs: number;
  cues: SubtitleCue[];
}

export interface VideoSpec {
  resolution: string;
  codec: string;
  audio: string;
  audioTracks?: AudioTrackInfo[];
  container: string;
  fileSize: string;
  filePath: string;
}

export interface MovieItem {
  id: string;
  title: string;
  year: number;
  runtimeMinutes: number;
  genres: string[];
  director: string;
  rating: string;
  synopsis: string;
  posterUrl?: string;
  backdropUrl?: string;
  artworkSource: ArtworkSource;
  artworkAttribution: string;
  ffmpegThumbnailPending?: boolean;
  isLocalWatcherItem?: boolean;
  videoSpec: VideoSpec;
  subtitles: SubtitleTrack[];
  progressPercent?: number;
  watchedMinutes?: number;
  lastWatchedAt?: string;
  addedAt: string;
  isFavourite: boolean;
  isFeatured?: boolean;
  tmdbId?: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  movieIds: string[];
  updatedAt: string;
}

export interface AppSettings {
  showSplashOnLaunch: boolean;
  compactSidebar: boolean;
  videosFolderPath: string;
  videosAccessGranted: boolean;
  microphoneGranted: boolean;
  dtsXUltraEnabled: boolean;
  libraryFolders: string[];
  ffmpegPath: string;
  ffmpegThumbnailOffsetPercent: number;
  tmdbApiKey: string;
  tmdbLanguage: string;
  hardwareAcceleration: boolean;
  defaultSubtitleLanguage: string;
}

export interface VideoFilePayload {
  id: string;
  title: string;
  year: number;
  fileName: string;
  filePath: string;
  extension: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  resolutionGuess: string;
  addedAt: string;
  modifiedEpochMs: number;
}

export interface VideosFolderStatus {
  path: string;
  exists: boolean;
  readable: boolean;
  videoCount: number;
  error: string | null;
}

export interface DefaultAppStatus {
  isRegistered: boolean;
  isDefaultMp4: boolean;
  isDefaultMkv: boolean;
  isDefaultMov: boolean;
  currentMp4Progid: string | null;
  exePath: string;
}

export interface AudioEnhancementStatus {
  dtsXUltraInstalled: boolean;
  dtsPackageName: string | null;
  spatialSoundAvailable: boolean;
  activeRenderDevice: string;
  sampleRateHint: string;
}

export interface AudioTrackInfo {
  id: number;
  language: string;
  title?: string;
  codec: string;
  channels: number;
}

export interface MediaProbeResult {
  durationMinutes: number;
  resolution: string;
  codec: string;
  audio: string;
  audioTracks?: AudioTrackInfo[];
}

export interface WhisperEnvStatus {
  pythonAvailable: boolean;
  fasterWhisperInstalled: boolean;
  cudaAvailable: boolean;
  mpvAvailable: boolean;
  message: string;
}

export interface WhisperResultPayload {
  language: string;
  cues: SubtitleCue[];
}

export interface DbSnapshot {
  movies: MovieItem[];
  playlists: Playlist[];
}
