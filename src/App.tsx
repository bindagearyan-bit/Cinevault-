import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SETTINGS,
  INITIAL_PLAYLISTS,
  SAMPLE_MOVIES,
} from "./data/sampleCatalog";
import {
  AppSettings,
  AudioEnhancementStatus,
  DefaultAppStatus,
  MovieItem,
  NavSection,
  PermissionState,
  Playlist,
  SubtitleCue,
  SubtitleTrack,
  VideoFilePayload,
  VideosFolderStatus,
} from "./types/media";
import {
  checkDefaultVideoApp,
  dbClearHistoryItem,
  dbDeletePlaylist,
  dbLoadSnapshot,
  dbSaveSubtitleTrack,
  dbSetFavourite,
  dbUpdateWatchProgress,
  dbUpsertMovie,
  dbUpsertMoviesBatch,
  dbUpsertPlaylist,
  detectAudioEnhancement,
  generateVideoThumbnail,
  getLaunchVideo,
  getVideosFolderStatus,
  openWindowsSettings,
  pickVideosFolder,
  probeMediaMetadata,
  queryMicrophoneState,
  registerAsDefaultVideoApp,
  requestMicrophonePermission,
  scanVideosFolder,
  startVideosWatcher,
  subscribeToOpenExternalVideo,
  subscribeToVideosWatcher,
  videoPayloadToMovieItem,
} from "./services/systemBridge";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { SplashScreen } from "./components/common/SplashScreen";
import { MovieDetailModal } from "./components/modals/MovieDetailModal";
import { PlayerPreviewModal } from "./components/modals/PlayerPreviewModal";
import { SystemPermissionsModal } from "./components/modals/SystemPermissionsModal";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { ContinueWatchingPage } from "./pages/ContinueWatchingPage";
import { WatchHistoryPage } from "./pages/WatchHistoryPage";
import { PlaylistsPage } from "./pages/PlaylistsPage";
import { FavouritesPage } from "./pages/FavouritesPage";
import { SubtitleStudioPage } from "./pages/SubtitleStudioPage";
import { SettingsPage } from "./pages/SettingsPage";

const SETTINGS_STORAGE_KEY = "cinevault.settings.v1";
const ONBOARDING_STORAGE_KEY = "cinevault.permissionsOnboarded.v1";

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function mergeLocalVideos(
  currentMovies: MovieItem[],
  payloads: VideoFilePayload[],
): MovieItem[] {
  const existingByPath = new Map(
    currentMovies.map((m) => [m.videoSpec.filePath.toLowerCase(), m]),
  );
  const incomingItems = payloads.map((p) => {
    const prev = existingByPath.get(p.filePath.toLowerCase());
    const fresh = videoPayloadToMovieItem(p);
    if (!prev) return fresh;
    return {
      ...fresh,
      posterUrl: prev.posterUrl,
      ffmpegThumbnailPending: prev.ffmpegThumbnailPending,
      runtimeMinutes: prev.runtimeMinutes || fresh.runtimeMinutes,
      videoSpec: prev.runtimeMinutes > 0 ? prev.videoSpec : fresh.videoSpec,
      progressPercent: prev.progressPercent,
      watchedMinutes: prev.watchedMinutes,
      lastWatchedAt: prev.lastWatchedAt,
      isFavourite: prev.isFavourite,
      subtitles: prev.subtitles.length > 0 ? prev.subtitles : fresh.subtitles,
    };
  });
  const incomingPathSet = new Set(
    incomingItems.map((m) => m.videoSpec.filePath.toLowerCase()),
  );
  const preserved = currentMovies.filter(
    (m) => !m.isLocalWatcherItem && !incomingPathSet.has(m.videoSpec.filePath.toLowerCase()),
  );
  return [...incomingItems, ...preserved];
}

export function App() {
  const [initialSettings] = useState<AppSettings>(() => loadInitialSettings());
  const [activeNav, setActiveNav] = useState<NavSection>("home");
  const [searchQuery, setSearchQuery] = useState("");
  const [movies, setMovies] = useState<MovieItem[]>(SAMPLE_MOVIES);
  const [playlists, setPlaylists] = useState<Playlist[]>(INITIAL_PLAYLISTS);
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [detailMovieId, setDetailMovieId] = useState<string | null>(null);
  const [playerMovieId, setPlayerMovieId] = useState<string | null>(null);
  const [studioMovieId, setStudioMovieId] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState<boolean>(
    initialSettings.showSplashOnLaunch,
  );
  const [showPermissionsModal, setShowPermissionsModal] = useState<boolean>(false);

  const [videosStatus, setVideosStatus] = useState<VideosFolderStatus | null>(null);
  const [videosSyncActive, setVideosSyncActive] = useState<boolean>(false);
  const [micState, setMicState] = useState<PermissionState>("prompt");
  const [micDeviceLabel, setMicDeviceLabel] = useState<string | undefined>(undefined);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<AudioEnhancementStatus | null>(null);
  const [defaultAppStatus, setDefaultAppStatus] = useState<DefaultAppStatus | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage write errors
    }
  }, [settings]);

  const enrichLocalItemWithFfmpeg = useCallback(
    async (item: MovieItem, ffmpegPath: string) => {
      try {
        const probe = await probeMediaMetadata(ffmpegPath, item.videoSpec.filePath);
        const seekSec =
          probe && probe.durationMinutes > 1
            ? Math.min(90, Math.max(15, Math.round(probe.durationMinutes * 60 * 0.15)))
            : 3;
        const thumbPath = await generateVideoThumbnail(
          ffmpegPath,
          item.videoSpec.filePath,
          item.id,
          seekSec,
        );
        if (!thumbPath && !probe) return;
        setMovies((prev) =>
          prev.map((m) => {
            if (m.id !== item.id) return m;
            const updated: MovieItem = {
              ...m,
              posterUrl: thumbPath ?? m.posterUrl,
              ffmpegThumbnailPending: thumbPath ? false : m.ffmpegThumbnailPending,
              runtimeMinutes: probe?.durationMinutes ?? m.runtimeMinutes,
              videoSpec: probe
                ? {
                    ...m.videoSpec,
                    resolution: probe.resolution,
                    codec: probe.codec,
                    audio: probe.audio,
                    audioTracks: probe.audioTracks ?? m.videoSpec.audioTracks,
                  }
                : m.videoSpec,
            };
            void dbUpsertMovie(updated);
            return updated;
          }),
        );
      } catch {
        // Non-fatal if FFmpeg cannot extract frame for an unsupported container
      }
    },
    [],
  );

  // Initial SQLite hydration, system discovery & launch argument playback
  useEffect(() => {
    let cancelled = false;
    let unlistenExternal: (() => void) | undefined;

    const bootstrap = async () => {
      const snapshot = await dbLoadSnapshot();
      if (!cancelled && snapshot) {
        if (snapshot.movies.length > 0) {
          setMovies(snapshot.movies);
        }
        if (snapshot.playlists.length > 0) {
          setPlaylists(snapshot.playlists);
        }
      }

      const [vStatus, aStatus, dStatus, mState, launchVideo] = await Promise.all([
        getVideosFolderStatus(settings.videosFolderPath),
        detectAudioEnhancement(),
        checkDefaultVideoApp(),
        queryMicrophoneState(),
        getLaunchVideo(),
      ]);

      if (cancelled) return;
      setVideosStatus(vStatus);
      setAudioStatus(aStatus);
      setDefaultAppStatus(dStatus);
      setMicState(mState.state);
      if (mState.deviceLabel) setMicDeviceLabel(mState.deviceLabel);

      if (launchVideo) {
        const launchItem = videoPayloadToMovieItem(launchVideo);
        const ts = new Date().toISOString();
        const withHistory = { ...launchItem, lastWatchedAt: ts };
        void dbUpsertMovie(withHistory).then(() =>
          dbUpdateWatchProgress(withHistory.id, withHistory.progressPercent ?? 0, withHistory.watchedMinutes ?? 0, ts),
        );
        setMovies((prev) => {
          const exists = prev.some(
            (m) =>
              m.videoSpec.filePath.toLowerCase() ===
              launchItem.videoSpec.filePath.toLowerCase(),
          );
          return exists
            ? prev.map((m) =>
                m.videoSpec.filePath.toLowerCase() === launchItem.videoSpec.filePath.toLowerCase()
                  ? { ...m, lastWatchedAt: ts }
                  : m,
              )
            : [withHistory, ...prev];
        });
        setShowSplash(false);
        setPlayerMovieId(launchItem.id);
      }

      unlistenExternal = await subscribeToOpenExternalVideo((payload) => {
        const item = videoPayloadToMovieItem(payload);
        const ts = new Date().toISOString();
        const withHistory = { ...item, lastWatchedAt: ts };
        void dbUpsertMovie(withHistory).then(() =>
          dbUpdateWatchProgress(withHistory.id, withHistory.progressPercent ?? 0, withHistory.watchedMinutes ?? 0, ts),
        );
        setMovies((prev) => {
          const exists = prev.some(
            (m) =>
              m.videoSpec.filePath.toLowerCase() ===
              item.videoSpec.filePath.toLowerCase(),
          );
          return exists
            ? prev.map((m) =>
                m.videoSpec.filePath.toLowerCase() === item.videoSpec.filePath.toLowerCase()
                  ? { ...m, lastWatchedAt: ts }
                  : m,
              )
            : [withHistory, ...prev];
        });
        setDetailMovieId(null);
        setPlayerMovieId(item.id);
      });
    };

    void bootstrap();
    return () => {
      cancelled = true;
      if (unlistenExternal) unlistenExternal();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
    try {
      const onboarded = localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true";
      if (!onboarded) {
        localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
        setShowPermissionsModal(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Silent real-time Videos folder scan & sub-second filesystem watcher
  useEffect(() => {
    if (!settings.videosAccessGranted) {
      setVideosSyncActive(false);
      return;
    }

    let disposed = false;
    let unlisten: (() => void) | undefined;

    const activateWatcher = async () => {
      try {
        const [scanned, status] = await Promise.all([
          scanVideosFolder(settings.videosFolderPath),
          getVideosFolderStatus(settings.videosFolderPath),
        ]);
        if (disposed) return;

        setVideosStatus(status);
        setMovies((prev) => {
          const merged = mergeLocalVideos(prev, scanned);
          void dbUpsertMoviesBatch(merged.filter((m) => m.isLocalWatcherItem));
          return merged;
        });

        for (const payload of scanned) {
          const item = videoPayloadToMovieItem(payload);
          void enrichLocalItemWithFfmpeg(item, settings.ffmpegPath);
        }

        await startVideosWatcher(settings.videosFolderPath);
        if (disposed) return;

        unlisten = await subscribeToVideosWatcher(
          (payload) => {
            const nextItem = videoPayloadToMovieItem(payload);
            const targetPath = nextItem.videoSpec.filePath.toLowerCase();
            void dbUpsertMovie(nextItem);
            void enrichLocalItemWithFfmpeg(nextItem, settings.ffmpegPath);

            setMovies((prev) => {
              const filtered = prev.filter(
                (m) => m.videoSpec.filePath.toLowerCase() !== targetPath,
              );
              const nextMovies = [nextItem, ...filtered];
              const localCount = nextMovies.filter((m) => m.isLocalWatcherItem).length;
              setVideosStatus((vs) =>
                vs ? { ...vs, videoCount: localCount } : vs,
              );
              return nextMovies;
            });
          },
          (removedPath) => {
            const normalized = removedPath.toLowerCase();
            setMovies((prev) => {
              const nextMovies = prev.filter(
                (m) =>
                  !(
                    m.isLocalWatcherItem &&
                    m.videoSpec.filePath.toLowerCase() === normalized
                  ),
              );
              const localCount = nextMovies.filter((m) => m.isLocalWatcherItem).length;
              setVideosStatus((vs) =>
                vs ? { ...vs, videoCount: localCount } : vs,
              );
              return nextMovies;
            });
          },
        );

        if (!disposed) {
          setVideosSyncActive(true);
        }
      } catch {
        if (!disposed) {
          setVideosSyncActive(false);
        }
      }
    };

    void activateWatcher();

    return () => {
      disposed = true;
      if (unlisten) unlisten();
    };
  }, [
    settings.videosAccessGranted,
    settings.videosFolderPath,
    settings.ffmpegPath,
    enrichLocalItemWithFfmpeg,
  ]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleGrantVideosAccess = useCallback(async () => {
    const status = await getVideosFolderStatus(settings.videosFolderPath);
    setVideosStatus(status);
    if (status.readable) {
      const scanned = await scanVideosFolder(settings.videosFolderPath);
      setMovies((prev) => mergeLocalVideos(prev, scanned));
      setSettings((prev) => ({
        ...prev,
        videosAccessGranted: true,
        videosFolderPath: status.path,
        libraryFolders: prev.libraryFolders.includes(status.path)
          ? prev.libraryFolders
          : [status.path, ...prev.libraryFolders],
      }));
    }
  }, [settings.videosFolderPath]);

  const handleChangeVideosFolder = useCallback(async () => {
    const chosen = await pickVideosFolder();
    if (!chosen) return;
    const status = await getVideosFolderStatus(chosen);
    setVideosStatus(status);
    if (status.readable) {
      const scanned = await scanVideosFolder(chosen);
      setMovies((prev) => mergeLocalVideos(prev, scanned));
      setSettings((prev) => ({
        ...prev,
        videosFolderPath: chosen,
        videosAccessGranted: true,
        libraryFolders: prev.libraryFolders.includes(chosen)
          ? prev.libraryFolders
          : [chosen, ...prev.libraryFolders],
      }));
    }
  }, []);

  const handleRequestMicrophone = useCallback(async () => {
    setMicError(null);
    const result = await requestMicrophonePermission();
    setMicState(result.state);
    if (result.deviceLabel) setMicDeviceLabel(result.deviceLabel);
    if (result.error) setMicError(result.error);
    if (result.state === "granted") {
      setSettings((prev) => ({ ...prev, microphoneGranted: true }));
    }
  }, []);

  const handleRegisterDefaultPlayer = useCallback(async () => {
    const updated = await registerAsDefaultVideoApp(true);
    setDefaultAppStatus(updated);
  }, []);

  const handleClosePermissionsModal = useCallback(() => {
    setShowPermissionsModal(false);
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const detailMovie = useMemo(
    () => movies.find((m) => m.id === detailMovieId) ?? null,
    [movies, detailMovieId],
  );

  const playerMovie = useMemo(
    () => movies.find((m) => m.id === playerMovieId) ?? null,
    [movies, playerMovieId],
  );

  const matchingCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return movies.length;
    return movies.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.director.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q)) ||
        m.videoSpec.codec.toLowerCase().includes(q) ||
        String(m.year).includes(q),
    ).length;
  }, [movies, searchQuery]);

  const counts = useMemo(
    () => ({
      library: movies.length,
      continueWatching: movies.filter(
        (m) =>
          typeof m.progressPercent === "number" &&
          m.progressPercent > 0 &&
          m.progressPercent < 100,
      ).length,
      favourites: movies.filter((m) => m.isFavourite).length,
      playlists: playlists.length,
    }),
    [movies, playlists],
  );

  const handleToggleFavourite = useCallback((movieId: string) => {
    setMovies((prev) =>
      prev.map((m) => {
        if (m.id !== movieId) return m;
        const nextFav = !m.isFavourite;
        void dbSetFavourite(movieId, nextFav);
        return { ...m, isFavourite: nextFav };
      }),
    );
  }, []);

  const handlePlayMovie = useCallback((movie: MovieItem) => {
    setDetailMovieId(null);
    setPlayerMovieId(movie.id);
    const nextPct =
      typeof movie.progressPercent === "number" && movie.progressPercent > 0
        ? movie.progressPercent
        : 0;
    const timestamp = new Date().toISOString();
    void dbUpdateWatchProgress(movie.id, nextPct, movie.watchedMinutes ?? 0, timestamp);
    setMovies((prev) =>
      prev.map((m) =>
        m.id === movie.id
          ? {
              ...m,
              lastWatchedAt: timestamp,
              progressPercent: nextPct,
            }
          : m,
      ),
    );
  }, []);

  const handleUpdateProgress = useCallback(
    (movieId: string, progressPercent: number, watchedMinutes = 0) => {
      const timestamp = new Date().toISOString();
      void dbUpdateWatchProgress(movieId, progressPercent, watchedMinutes, timestamp);
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId
            ? { ...m, progressPercent, watchedMinutes, lastWatchedAt: timestamp }
            : m,
        ),
      );
    },
    [],
  );

  const handleRemoveHistoryItem = useCallback((movieId: string) => {
    void dbClearHistoryItem(movieId);
    setMovies((prev) =>
      prev.map((m) => (m.id === movieId ? { ...m, lastWatchedAt: undefined } : m)),
    );
  }, []);

  const handleCreatePlaylist = useCallback((name: string, description: string) => {
    const newPlaylist: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      description,
      movieIds: [],
      updatedAt: "Updated just now",
    };
    void dbUpsertPlaylist(newPlaylist);
    setPlaylists((prev) => [newPlaylist, ...prev]);
  }, []);

  const handleRenamePlaylist = useCallback((playlistId: string, name: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const updated = { ...pl, name, updatedAt: "Updated just now" };
        void dbUpsertPlaylist(updated);
        return updated;
      }),
    );
  }, []);

  const handleDeletePlaylist = useCallback((playlistId: string) => {
    void dbDeletePlaylist(playlistId);
    setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
  }, []);

  const handleAddMovieToPlaylist = useCallback((playlistId: string, movieId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId || pl.movieIds.includes(movieId)) return pl;
        const updated = {
          ...pl,
          movieIds: [...pl.movieIds, movieId],
          updatedAt: "Updated just now",
        };
        void dbUpsertPlaylist(updated);
        return updated;
      }),
    );
  }, []);

  const handleRemoveMovieFromPlaylist = useCallback(
    (playlistId: string, movieId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const updated = {
            ...pl,
            movieIds: pl.movieIds.filter((id) => id !== movieId),
            updatedAt: "Updated just now",
          };
          void dbUpsertPlaylist(updated);
          return updated;
        }),
      );
    },
    [],
  );

  const handleReorderPlaylistMovie = useCallback(
    (playlistId: string, movieId: string, direction: "up" | "down") => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const idx = pl.movieIds.indexOf(movieId);
          if (idx === -1) return pl;
          const targetIdx = direction === "up" ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= pl.movieIds.length) return pl;
          const nextIds = [...pl.movieIds];
          [nextIds[idx], nextIds[targetIdx]] = [nextIds[targetIdx], nextIds[idx]];
          const updated = {
            ...pl,
            movieIds: nextIds,
            updatedAt: "Updated just now",
          };
          void dbUpsertPlaylist(updated);
          return updated;
        }),
      );
    },
    [],
  );

  const handleOpenSubtitlesForMovie = useCallback((movieId: string) => {
    setStudioMovieId(movieId);
    setActiveNav("subtitle-studio");
  }, []);

  const handleUpdateCueText = useCallback(
    (movieId: string, trackId: string, cueId: string, nextText: string) => {
      setMovies((prev) =>
        prev.map((m) => {
          if (m.id !== movieId) return m;
          return {
            ...m,
            subtitles: m.subtitles.map((t) => {
              if (t.id !== trackId) return t;
              const updatedTrack = {
                ...t,
                cues: t.cues.map((c) =>
                  c.id === cueId ? { ...c, text: nextText } : c,
                ),
              };
              void dbSaveSubtitleTrack(movieId, updatedTrack);
              return updatedTrack;
            }),
          };
        }),
      );
    },
    [],
  );

  const handleAdjustOffset = useCallback(
    (movieId: string, trackId: string, deltaMs: number) => {
      setMovies((prev) =>
        prev.map((m) => {
          if (m.id !== movieId) return m;
          return {
            ...m,
            subtitles: m.subtitles.map((t) => {
              if (t.id !== trackId) return t;
              const updatedTrack = { ...t, offsetMs: t.offsetMs + deltaMs };
              void dbSaveSubtitleTrack(movieId, updatedTrack);
              return updatedTrack;
            }),
          };
        }),
      );
    },
    [],
  );

  const handleResetOffset = useCallback((movieId: string, trackId: string) => {
    setMovies((prev) =>
      prev.map((m) => {
        if (m.id !== movieId) return m;
        return {
          ...m,
          subtitles: m.subtitles.map((t) => {
            if (t.id !== trackId) return t;
            const updatedTrack = { ...t, offsetMs: 0 };
            void dbSaveSubtitleTrack(movieId, updatedTrack);
            return updatedTrack;
          }),
        };
      }),
    );
  }, []);

  const handleAddCue = useCallback(
    (movieId: string, trackId: string, cue: SubtitleCue) => {
      setMovies((prev) =>
        prev.map((m) => {
          if (m.id !== movieId) return m;
          return {
            ...m,
            subtitles: m.subtitles.map((t) => {
              if (t.id !== trackId) return t;
              const updatedTrack = { ...t, cues: [...t.cues, cue] };
              void dbSaveSubtitleTrack(movieId, updatedTrack);
              return updatedTrack;
            }),
          };
        }),
      );
    },
    [],
  );

  const handleImportOrReplaceTrack = useCallback(
    (movieId: string, track: SubtitleTrack) => {
      void dbSaveSubtitleTrack(movieId, track);
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId ? { ...m, subtitles: [track, ...m.subtitles] } : m,
        ),
      );
    },
    [],
  );

  return (
    <div className="cv-app-shell">
      <SplashScreen visible={showSplash} onComplete={handleSplashComplete} />

      <Sidebar
        activeNav={activeNav}
        compact={settings.compactSidebar}
        counts={counts}
        onNavigate={setActiveNav}
      />

      <div className="cv-main-column">
        <TopBar
          activeNav={activeNav}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          compactSidebar={settings.compactSidebar}
          onToggleCompactSidebar={() =>
            handleUpdateSettings({ compactSidebar: !settings.compactSidebar })
          }
          onOpenSettings={() => setActiveNav("settings")}
          onOpenPermissions={() => setShowPermissionsModal(true)}
          videosSyncActive={videosSyncActive}
          matchingCount={matchingCount}
        />

        <main className="cv-content-scroll">
          {activeNav === "home" && (
            <HomePage
              movies={movies}
              searchQuery={searchQuery}
              onPlay={handlePlayMovie}
              onSelectMovie={(m) => setDetailMovieId(m.id)}
              onToggleFavourite={handleToggleFavourite}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === "library" && (
            <LibraryPage
              movies={movies}
              searchQuery={searchQuery}
              onPlay={handlePlayMovie}
              onSelectMovie={(m) => setDetailMovieId(m.id)}
              onToggleFavourite={handleToggleFavourite}
            />
          )}

          {activeNav === "continue-watching" && (
            <ContinueWatchingPage
              movies={movies}
              searchQuery={searchQuery}
              onPlay={handlePlayMovie}
              onSelectMovie={(m) => setDetailMovieId(m.id)}
              onToggleFavourite={handleToggleFavourite}
              onUpdateProgress={(id, pct) => handleUpdateProgress(id, pct, 0)}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === "watch-history" && (
            <WatchHistoryPage
              movies={movies}
              searchQuery={searchQuery}
              onPlay={handlePlayMovie}
              onSelectMovie={(m) => setDetailMovieId(m.id)}
              onRemoveHistoryItem={handleRemoveHistoryItem}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === "playlists" && (
            <PlaylistsPage
              playlists={playlists}
              movies={movies}
              searchQuery={searchQuery}
              onCreatePlaylist={handleCreatePlaylist}
              onRenamePlaylist={handleRenamePlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onAddMovieToPlaylist={handleAddMovieToPlaylist}
              onRemoveMovieFromPlaylist={handleRemoveMovieFromPlaylist}
              onReorderPlaylistMovie={handleReorderPlaylistMovie}
              onPlay={handlePlayMovie}
              onSelectMovie={(m) => setDetailMovieId(m.id)}
            />
          )}

          {activeNav === "favourites" && (
            <FavouritesPage
              movies={movies}
              searchQuery={searchQuery}
              onPlay={handlePlayMovie}
              onSelectMovie={(m) => setDetailMovieId(m.id)}
              onToggleFavourite={handleToggleFavourite}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === "subtitle-studio" && (
            <SubtitleStudioPage
              movies={movies}
              initialMovieId={studioMovieId}
              onUpdateCueText={handleUpdateCueText}
              onAdjustOffset={handleAdjustOffset}
              onResetOffset={handleResetOffset}
              onAddCue={handleAddCue}
              onImportOrReplaceTrack={handleImportOrReplaceTrack}
            />
          )}

          {activeNav === "settings" && (
            <SettingsPage
              settings={settings}
              videosStatus={videosStatus}
              micState={micState}
              micDeviceLabel={micDeviceLabel}
              audioStatus={audioStatus}
              defaultAppStatus={defaultAppStatus}
              onUpdateSettings={handleUpdateSettings}
              onPreviewSplash={() => setShowSplash(true)}
              onOpenPermissionsModal={() => setShowPermissionsModal(true)}
              onGrantVideosAccess={handleGrantVideosAccess}
              onChangeVideosFolder={handleChangeVideosFolder}
              onRequestMicrophone={handleRequestMicrophone}
              onRegisterDefaultPlayer={handleRegisterDefaultPlayer}
              onOpenWindowsSettings={(target) => void openWindowsSettings(target)}
            />
          )}
        </main>
      </div>

      <MovieDetailModal
        movie={detailMovie}
        playlists={playlists}
        tmdbApiKey={settings.tmdbApiKey}
        tmdbLanguage={settings.tmdbLanguage}
        onUpdateMovie={(updated) => {
          void dbUpsertMovie(updated);
          setMovies((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }}
        onClose={() => setDetailMovieId(null)}
        onPlay={handlePlayMovie}
        onToggleFavourite={handleToggleFavourite}
        onAddToPlaylist={handleAddMovieToPlaylist}
        onOpenSubtitles={handleOpenSubtitlesForMovie}
      />

      <PlayerPreviewModal
        movie={playerMovie}
        dtsXUltraEnabled={settings.dtsXUltraEnabled}
        onToggleDtsXUltra={(enabled) =>
          handleUpdateSettings({ dtsXUltraEnabled: enabled })
        }
        onProgressSave={handleUpdateProgress}
        onClose={() => setPlayerMovieId(null)}
        onOpenSubtitles={handleOpenSubtitlesForMovie}
      />

      <SystemPermissionsModal
        open={showPermissionsModal}
        videosStatus={videosStatus}
        videosAccessGranted={settings.videosAccessGranted}
        micState={micState}
        micDeviceLabel={micDeviceLabel}
        micError={micError}
        audioStatus={audioStatus}
        dtsXUltraEnabled={settings.dtsXUltraEnabled}
        defaultAppStatus={defaultAppStatus}
        onGrantVideosAccess={handleGrantVideosAccess}
        onChangeVideosFolder={handleChangeVideosFolder}
        onRequestMicrophone={handleRequestMicrophone}
        onToggleDtsXUltra={(enabled) =>
          handleUpdateSettings({ dtsXUltraEnabled: enabled })
        }
        onRegisterDefaultPlayer={handleRegisterDefaultPlayer}
        onOpenWindowsSettings={(target) => void openWindowsSettings(target)}
        onClose={handleClosePermissionsModal}
      />
    </div>
  );
}

export default App;
