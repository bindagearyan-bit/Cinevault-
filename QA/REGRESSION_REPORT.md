# CineVault — Regression Test Report (Post-Fix)

## Automated Regression Suites

### 1. Rust Backend (`cargo test` in `src-tauri/`)
- **Command:** `cargo test -- --nocapture`
- **Result:** **5 passed, 0 failed, 0 ignored** (`0.90s`)
  1. `db::tests::sqlite_persistence_and_cascade_work` — **PASS**
  2. `tests::ffmpeg_generates_real_thumbnail_from_test_video` — **PASS**
  3. `tests::validates_and_blocks_unsafe_system_paths` — **PASS**
  4. `tests::parses_filename_title_resolution_and_year` — **PASS**
  5. `tests::formats_epoch_date_accurately` — **PASS**

### 2. Frontend React & TypeScript (`npm test`)
- **Command:** `npm test` (`vitest run`)
- **Result:** **5 passed, 0 failed** (`316ms` tests, `2.46s` total)
  1. `renders Home dashboard and navigates across all 8 sections` — **PASS**
  2. `filters movies via top search input and clears cleanly` — **PASS**
  3. `creates, renames, and deletes playlists in Playlists view` — **PASS**
  4. `syncs SubtitleStudioPage when initialMovieId prop updates (BUG-011 regression)` — **PASS**
  5. `parses and exports SRT/VTT subtitles accurately` — **PASS**

### 3. Production TypeScript & Vite Bundle (`npm run build`)
- **Command:** `npm run build` (`tsc && vite build`)
- **Result:** **PASS** (`0` TypeScript errors, built in `888ms`)
