# CineVault — Post-Fix Verification

- **New Video Start Position:** Fixed hardcoded `8%` initial progress in `App.tsx`; new videos start at `0:00`.
- **Videos Folder Sync (`\\?\`):** Fixed `validate_directory_path` in `lib.rs` so Windows extended-length local paths are not rejected as UNC paths.
- **Full-Viewport Player:** Updated `App.css` so `.cv-player-modal:not(.is-mini)` fills `100vw × 100vh`.
- **Audio Language Switching:** Added `audioTracks` sync + `prepare_audio_track_video` (`-vn -c:a copy`) + synced `<audio>` element in `PlayerPreviewModal.tsx`.
- **One-Time Permissions:** `ONBOARDING_STORAGE_KEY` is persisted immediately on first display.
- **MPV & DB Hardening:** Added `mpv_child` tracking in `lib.rs`, `db_backup_database` / `db_restore_database` in `db.rs`, and `gc.collect()` in `transcribe_worker.py`.
