# CineVault — Functional Test Report

## A. Navigation (`Home`, `Library`, `Continue Watching`, `Watch History`, `Playlists`, `Favourites`, `Subtitle Studio`, `Settings`)
- **Status:** **PASS (UI State)**
- Rapid switching works cleanly via `activeNav` state in `src/App.tsx`.
- **Gap:** Switching to `SubtitleStudioPage` via `MovieDetailModal` ("Subtitle Studio" button) updates `studioMovieId` in `App.tsx`, but `SubtitleStudioPage.tsx` initializes `selectedMovieId` via `useState(initialMovieId ?? ...)` without a `useEffect` sync, so if `SubtitleStudioPage` was already mounted or re-opened, it can retain the stale film (`BUG-011`).

## B. Media Library & Live Watcher
- **Status:** **PARTIAL**
- `scan_videos_folder` and `start_videos_watcher` index 13 video extensions and ignore `.tmp`, `.part`, `.crdownload`, `.opdownload`, `.download`.
- **Defects:**
  - `100ms` settle window does not verify exclusive write lock release on large multi-GB file copies (`BUG-007`).
  - `App.tsx` increments `videosStatus.videoCount` on every `videos:file-added` event even when updating an existing path (`BUG-007`).
  - `DEFAULT_SETTINGS.ffmpegPath` hardcodes `C:\ffmpeg\bin\ffmpeg.exe` instead of `ffmpeg` on `PATH` (`BUG-004`).

## C. Video Playback, Mini Player & Keyboard Shortcuts
- **Status:** **FAIL / NOT IMPLEMENTED**
- No `libmpv` / `mpv` decoder, no playback speed, no aspect ratio, no screenshot capture, no mini player (`BUG-001`, `BUG-008`).
- Only `Ctrl+K` keyboard shortcut is implemented (`TopBar.tsx`).

## D. Watch History & Resume Playback
- **Status:** **FAIL (Persistence)**
- In-session progress updates work (`ContinueWatchingPage.tsx`, `WatchHistoryPage.tsx`), but all state is lost on restart (`BUG-002`).
- Timestamps are static strings (`"Just now"`), and local watcher items hardcode `year: 2026` and `addedAt: "2026-12-10"` (`BUG-012`).

## E. Playlists & Favourites
- **Status:** **PARTIAL**
- Create playlist, add/remove film, and toggle favourite work in memory (`PlaylistsPage.tsx`, `FavouritesPage.tsx`).
- Missing: rename playlist, delete playlist, reorder tracks, shuffle, repeat, and SQLite persistence.

## F. Default Windows App & Permissions
- **Status:** **PARTIAL**
- `register_as_default_video_app` registers `HKCU\Software\Classes\CineVault.Video`, `Capabilities`, `RegisteredApplications`, `OpenWithProgids`, calls `SHChangeNotify`, and opens Windows Default Apps.
- Missing `tauri-plugin-single-instance`: launching a second video from Explorer spawns a second window instead of routing to the running instance (`BUG-006`).
