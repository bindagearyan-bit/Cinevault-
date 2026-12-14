import { AppSettings, MovieItem, Playlist } from "../types/media";

export const SAMPLE_MOVIES: MovieItem[] = [];

export const INITIAL_PLAYLISTS: Playlist[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  showSplashOnLaunch: true,
  compactSidebar: false,
  videosFolderPath: "",
  videosAccessGranted: true,
  microphoneGranted: false,
  dtsXUltraEnabled: false,
  libraryFolders: [],
  ffmpegPath: "ffmpeg",
  ffmpegThumbnailOffsetPercent: 15,
  tmdbApiKey: "",
  tmdbLanguage: "en-US",
  hardwareAcceleration: true,
  defaultSubtitleLanguage: "English (en)",
};
