use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbSubtitleCue {
    pub id: String,
    pub start_time: String,
    pub end_time: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbSubtitleTrack {
    pub id: String,
    pub movie_id: String,
    pub language: String,
    pub code: String,
    pub format: String,
    pub is_default: bool,
    pub offset_ms: i64,
    pub cues: Vec<DbSubtitleCue>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbVideoSpec {
    pub resolution: String,
    pub codec: String,
    pub audio: String,
    pub container: String,
    pub file_size: String,
    pub file_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbMovieRecord {
    pub id: String,
    pub title: String,
    pub year: i64,
    pub runtime_minutes: i64,
    pub genres: Vec<String>,
    pub director: String,
    pub rating: String,
    pub synopsis: String,
    pub poster_url: Option<String>,
    pub backdrop_url: Option<String>,
    pub artwork_source: String,
    pub artwork_attribution: String,
    pub ffmpeg_thumbnail_pending: bool,
    pub is_local_watcher_item: bool,
    pub video_spec: DbVideoSpec,
    pub subtitles: Vec<DbSubtitleTrack>,
    pub progress_percent: Option<f64>,
    pub watched_minutes: Option<i64>,
    pub last_watched_at: Option<String>,
    pub added_at: String,
    pub is_favourite: bool,
    pub is_featured: bool,
    pub tmdb_id: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbPlaylistRecord {
    pub id: String,
    pub name: String,
    pub description: String,
    pub movie_ids: Vec<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbSnapshot {
    pub movies: Vec<DbMovieRecord>,
    pub playlists: Vec<DbPlaylistRecord>,
}

pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    pub fn open(db_path: &Path) -> Result<Self, String> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create database directory: {e}"))?;
        }
        let conn = Connection::open(db_path)
            .map_err(|e| format!("Failed to open SQLite database: {e}"))?;

        conn.execute_batch(
            "PRAGMA foreign_keys = ON;
             PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;",
        )
        .map_err(|e| format!("Failed to configure SQLite PRAGMAs: {e}"))?;

        Self::run_migrations(&conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    fn run_migrations(conn: &Connection) -> Result<(), String> {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS schema_version (
                version INTEGER PRIMARY KEY,
                applied_at TEXT NOT NULL DEFAULT (datetime('now'))
            );",
        )
        .map_err(|e| format!("Failed to create schema_version table: {e}"))?;

        let current_version: i64 = conn
            .query_row(
                "SELECT COALESCE(MAX(version), 0) FROM schema_version",
                [],
                |row| row.get(0),
            )
            .unwrap_or(0);

        if current_version < 1 {
            conn.execute_batch(
                "BEGIN IMMEDIATE;
                CREATE TABLE IF NOT EXISTS movies (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    year INTEGER NOT NULL,
                    runtime_minutes INTEGER NOT NULL,
                    genres_json TEXT NOT NULL,
                    director TEXT NOT NULL,
                    rating TEXT NOT NULL,
                    synopsis TEXT NOT NULL,
                    poster_url TEXT,
                    backdrop_url TEXT,
                    artwork_source TEXT NOT NULL,
                    artwork_attribution TEXT NOT NULL,
                    ffmpeg_thumbnail_pending INTEGER NOT NULL DEFAULT 0,
                    is_local_watcher_item INTEGER NOT NULL DEFAULT 0,
                    video_spec_json TEXT NOT NULL,
                    progress_percent REAL,
                    watched_minutes INTEGER,
                    last_watched_at TEXT,
                    added_at TEXT NOT NULL,
                    is_favourite INTEGER NOT NULL DEFAULT 0,
                    is_featured INTEGER NOT NULL DEFAULT 0,
                    tmdb_id INTEGER
                );
                CREATE INDEX IF NOT EXISTS idx_movies_added_at ON movies(added_at DESC);
                CREATE INDEX IF NOT EXISTS idx_movies_last_watched ON movies(last_watched_at);

                CREATE TABLE IF NOT EXISTS subtitle_tracks (
                    id TEXT PRIMARY KEY,
                    movie_id TEXT NOT NULL,
                    language TEXT NOT NULL,
                    code TEXT NOT NULL,
                    format TEXT NOT NULL,
                    is_default INTEGER NOT NULL DEFAULT 0,
                    offset_ms INTEGER NOT NULL DEFAULT 0,
                    cues_json TEXT NOT NULL,
                    FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS idx_subtitles_movie ON subtitle_tracks(movie_id);

                CREATE TABLE IF NOT EXISTS playlists (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    description TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS playlist_items (
                    playlist_id TEXT NOT NULL,
                    movie_id TEXT NOT NULL,
                    position INTEGER NOT NULL,
                    PRIMARY KEY (playlist_id, movie_id),
                    FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
                    FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS idx_playlist_items_pos ON playlist_items(playlist_id, position);

                CREATE TABLE IF NOT EXISTS app_settings (
                    key TEXT PRIMARY KEY,
                    value_json TEXT NOT NULL
                );

                INSERT INTO schema_version (version) VALUES (1);
                COMMIT;",
            )
            .map_err(|e| format!("Failed running SQLite v1 migration: {e}"))?;
        }

        if current_version < 2 {
            conn.execute_batch(
                "BEGIN IMMEDIATE;
                 DELETE FROM movies WHERE is_local_watcher_item = 0;
                 INSERT INTO schema_version (version) VALUES (2);
                 COMMIT;",
            )
            .map_err(|e| format!("Failed running SQLite v2 migration: {e}"))?;
        }

        if current_version < 3 {
            conn.execute_batch(
                "BEGIN IMMEDIATE;
                 DELETE FROM movies WHERE is_local_watcher_item = 0;
                 DELETE FROM playlists WHERE id IN ('scifi-vault', 'sunday-matinee', 'reference-4k');
                 INSERT INTO schema_version (version) VALUES (3);
                 COMMIT;",
            )
            .map_err(|e| format!("Failed running SQLite v3 migration: {e}"))?;
        }

        Ok(())
    }

    pub fn load_snapshot(&self) -> Result<DbSnapshot, String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;

        let mut movie_stmt = conn
            .prepare(
                "SELECT id, title, year, runtime_minutes, genres_json, director, rating, synopsis,
                        poster_url, backdrop_url, artwork_source, artwork_attribution,
                        ffmpeg_thumbnail_pending, is_local_watcher_item, video_spec_json,
                        progress_percent, watched_minutes, last_watched_at, added_at,
                        is_favourite, is_featured, tmdb_id
                 FROM movies
                 ORDER BY is_local_watcher_item DESC, added_at DESC",
            )
            .map_err(|e| format!("Query movies failed: {e}"))?;

        let mut sub_stmt = conn
            .prepare(
                "SELECT id, movie_id, language, code, format, is_default, offset_ms, cues_json
                 FROM subtitle_tracks WHERE movie_id = ?1",
            )
            .map_err(|e| format!("Prepare subtitle query failed: {e}"))?;

        let rows = movie_stmt
            .query_map([], |row| {
                let id: String = row.get(0)?;
                let genres_json: String = row.get(4)?;
                let video_spec_json: String = row.get(14)?;
                let genres: Vec<String> = serde_json::from_str(&genres_json).unwrap_or_default();
                let video_spec: DbVideoSpec = serde_json::from_str(&video_spec_json).unwrap_or(DbVideoSpec {
                    resolution: "Local".to_string(),
                    codec: "Unknown".to_string(),
                    audio: "Stereo".to_string(),
                    container: "MP4".to_string(),
                    file_size: "0 B".to_string(),
                    file_path: String::new(),
                });

                Ok(DbMovieRecord {
                    id,
                    title: row.get(1)?,
                    year: row.get(2)?,
                    runtime_minutes: row.get(3)?,
                    genres,
                    director: row.get(5)?,
                    rating: row.get(6)?,
                    synopsis: row.get(7)?,
                    poster_url: row.get(8)?,
                    backdrop_url: row.get(9)?,
                    artwork_source: row.get(10)?,
                    artwork_attribution: row.get(11)?,
                    ffmpeg_thumbnail_pending: row.get::<_, i64>(12)? != 0,
                    is_local_watcher_item: row.get::<_, i64>(13)? != 0,
                    video_spec,
                    subtitles: Vec::new(),
                    progress_percent: row.get(15)?,
                    watched_minutes: row.get(16)?,
                    last_watched_at: row.get(17)?,
                    added_at: row.get(18)?,
                    is_favourite: row.get::<_, i64>(19)? != 0,
                    is_featured: row.get::<_, i64>(20)? != 0,
                    tmdb_id: row.get(21)?,
                })
            })
            .map_err(|e| format!("Failed mapping movies: {e}"))?;

        let mut movies = Vec::new();
        for item in rows {
            let mut movie = item.map_err(|e| format!("Movie row decode error: {e}"))?;
            let sub_rows = sub_stmt
                .query_map([&movie.id], |srow| {
                    let cues_json: String = srow.get(7)?;
                    let cues: Vec<DbSubtitleCue> =
                        serde_json::from_str(&cues_json).unwrap_or_default();
                    Ok(DbSubtitleTrack {
                        id: srow.get(0)?,
                        movie_id: srow.get(1)?,
                        language: srow.get(2)?,
                        code: srow.get(3)?,
                        format: srow.get(4)?,
                        is_default: srow.get::<_, i64>(5)? != 0,
                        offset_ms: srow.get(6)?,
                        cues,
                    })
                })
                .map_err(|e| format!("Failed querying subtitles: {e}"))?;
            for s in sub_rows {
                if let Ok(track) = s {
                    movie.subtitles.push(track);
                }
            }
            movies.push(movie);
        }

        let mut pl_stmt = conn
            .prepare("SELECT id, name, description, updated_at FROM playlists")
            .map_err(|e| format!("Query playlists failed: {e}"))?;
        let mut pl_item_stmt = conn
            .prepare("SELECT movie_id FROM playlist_items WHERE playlist_id = ?1 ORDER BY position ASC")
            .map_err(|e| format!("Prepare playlist_items failed: {e}"))?;

        let pl_rows = pl_stmt
            .query_map([], |row| {
                Ok(DbPlaylistRecord {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    description: row.get(2)?,
                    movie_ids: Vec::new(),
                    updated_at: row.get(3)?,
                })
            })
            .map_err(|e| format!("Mapping playlists failed: {e}"))?;

        let mut playlists = Vec::new();
        for pl in pl_rows {
            let mut record = pl.map_err(|e| format!("Playlist decode error: {e}"))?;
            let item_rows = pl_item_stmt
                .query_map([&record.id], |r| r.get::<_, String>(0))
                .map_err(|e| format!("Query playlist items failed: {e}"))?;
            for m_id in item_rows {
                if let Ok(id) = m_id {
                    record.movie_ids.push(id);
                }
            }
            playlists.push(record);
        }

        Ok(DbSnapshot { movies, playlists })
    }

    pub fn backup_to(&self, dest: &Path) -> Result<(), String> {
        if let Some(parent) = dest.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed creating backup directory: {e}"))?;
        }
        if dest.exists() {
            let _ = std::fs::remove_file(dest);
        }
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let dest_str = dest.to_string_lossy().replace('\'', "''");
        conn.execute(&format!("VACUUM INTO '{dest_str}'"), [])
            .map_err(|e| format!("SQLite backup failed: {e}"))?;
        Ok(())
    }

    pub fn restore_from(&self, src: &Path) -> Result<(), String> {
        if !src.is_file() {
            return Err(format!("Backup file not found: {}", src.display()));
        }
        let probe = Connection::open(src)
            .map_err(|e| format!("Invalid SQLite backup file: {e}"))?;
        let has_movies: i64 = probe
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='movies'",
                [],
                |row| row.get(0),
            )
            .unwrap_or(0);
        if has_movies == 0 {
            return Err("Backup file is missing required CineVault schema.".to_string());
        }
        drop(probe);

        let mut conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let src_str = src.to_string_lossy().replace('\'', "''");
        conn.execute_batch(&format!(
            "ATTACH DATABASE '{src_str}' AS restore_db;
             BEGIN IMMEDIATE;
             DELETE FROM subtitle_tracks;
             DELETE FROM playlist_items;
             DELETE FROM playlists;
             DELETE FROM movies;
             INSERT INTO movies SELECT * FROM restore_db.movies;
             INSERT INTO subtitle_tracks SELECT * FROM restore_db.subtitle_tracks;
             INSERT INTO playlists SELECT * FROM restore_db.playlists;
             INSERT INTO playlist_items SELECT * FROM restore_db.playlist_items;
             COMMIT;
             DETACH DATABASE restore_db;"
        ))
        .map_err(|e| format!("SQLite restore failed: {e}"))?;
        Ok(())
    }

    pub fn upsert_movies_batch(&self, movies: &[DbMovieRecord]) -> Result<(), String> {
        let mut conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .transaction()
            .map_err(|e| format!("Begin movie batch transaction failed: {e}"))?;

        for movie in movies {
            Self::upsert_movie_in_tx(&tx, movie)?;
        }

        tx.commit()
            .map_err(|e| format!("Commit movie batch failed: {e}"))
    }

    pub fn upsert_movie(&self, movie: &DbMovieRecord) -> Result<(), String> {
        let mut conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .transaction()
            .map_err(|e| format!("Begin movie transaction failed: {e}"))?;
        Self::upsert_movie_in_tx(&tx, movie)?;
        tx.commit().map_err(|e| format!("Commit movie failed: {e}"))
    }

    fn upsert_movie_in_tx(tx: &rusqlite::Transaction<'_>, movie: &DbMovieRecord) -> Result<(), String> {
        let genres_json =
            serde_json::to_string(&movie.genres).map_err(|e| format!("Serialize genres: {e}"))?;
        let spec_json = serde_json::to_string(&movie.video_spec)
            .map_err(|e| format!("Serialize video_spec: {e}"))?;

        tx.execute(
            "INSERT INTO movies (
                id, title, year, runtime_minutes, genres_json, director, rating, synopsis,
                poster_url, backdrop_url, artwork_source, artwork_attribution,
                ffmpeg_thumbnail_pending, is_local_watcher_item, video_spec_json,
                progress_percent, watched_minutes, last_watched_at, added_at,
                is_favourite, is_featured, tmdb_id
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)
             ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                year = excluded.year,
                runtime_minutes = excluded.runtime_minutes,
                genres_json = excluded.genres_json,
                director = excluded.director,
                rating = excluded.rating,
                synopsis = excluded.synopsis,
                poster_url = COALESCE(excluded.poster_url, movies.poster_url),
                backdrop_url = COALESCE(excluded.backdrop_url, movies.backdrop_url),
                artwork_source = excluded.artwork_source,
                artwork_attribution = excluded.artwork_attribution,
                ffmpeg_thumbnail_pending = excluded.ffmpeg_thumbnail_pending,
                video_spec_json = excluded.video_spec_json",
            params![
                movie.id,
                movie.title,
                movie.year,
                movie.runtime_minutes,
                genres_json,
                movie.director,
                movie.rating,
                movie.synopsis,
                movie.poster_url,
                movie.backdrop_url,
                movie.artwork_source,
                movie.artwork_attribution,
                if movie.ffmpeg_thumbnail_pending { 1 } else { 0 },
                if movie.is_local_watcher_item { 1 } else { 0 },
                spec_json,
                movie.progress_percent,
                movie.watched_minutes,
                movie.last_watched_at,
                movie.added_at,
                if movie.is_favourite { 1 } else { 0 },
                if movie.is_featured { 1 } else { 0 },
                movie.tmdb_id,
            ],
        )
        .map_err(|e| format!("Upsert movie {} failed: {e}", movie.id))?;

        for track in &movie.subtitles {
            let cues_json = serde_json::to_string(&track.cues)
                .map_err(|e| format!("Serialize cues: {e}"))?;
            tx.execute(
                "INSERT INTO subtitle_tracks (id, movie_id, language, code, format, is_default, offset_ms, cues_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                 ON CONFLICT(id) DO UPDATE SET
                    language = excluded.language,
                    format = excluded.format,
                    offset_ms = excluded.offset_ms,
                    cues_json = excluded.cues_json",
                params![
                    track.id,
                    movie.id,
                    track.language,
                    track.code,
                    track.format,
                    if track.is_default { 1 } else { 0 },
                    track.offset_ms,
                    cues_json,
                ],
            )
            .map_err(|e| format!("Upsert subtitle track {} failed: {e}", track.id))?;
        }

        Ok(())
    }

    pub fn update_watch_progress(
        &self,
        movie_id: &str,
        progress_percent: f64,
        watched_minutes: i64,
        last_watched_at: Option<&str>,
    ) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute(
            "UPDATE movies
             SET progress_percent = ?2,
                 watched_minutes = ?3,
                 last_watched_at = COALESCE(?4, last_watched_at)
             WHERE id = ?1",
            params![movie_id, progress_percent, watched_minutes, last_watched_at],
        )
        .map_err(|e| format!("Failed updating watch progress: {e}"))?;
        Ok(())
    }

    pub fn clear_history_item(&self, movie_id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute(
            "UPDATE movies SET last_watched_at = NULL WHERE id = ?1",
            params![movie_id],
        )
        .map_err(|e| format!("Failed clearing history item: {e}"))?;
        Ok(())
    }

    pub fn set_favourite(&self, movie_id: &str, is_favourite: bool) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute(
            "UPDATE movies SET is_favourite = ?2 WHERE id = ?1",
            params![movie_id, if is_favourite { 1 } else { 0 }],
        )
        .map_err(|e| format!("Failed updating favourite: {e}"))?;
        Ok(())
    }

    pub fn update_movie_poster(&self, movie_id: &str, poster_url: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute(
            "UPDATE movies SET poster_url = ?2, ffmpeg_thumbnail_pending = 0 WHERE id = ?1",
            params![movie_id, poster_url],
        )
        .map_err(|e| format!("Failed updating poster: {e}"))?;
        Ok(())
    }

    pub fn upsert_playlist(&self, playlist: &DbPlaylistRecord) -> Result<(), String> {
        let mut conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .transaction()
            .map_err(|e| format!("Begin playlist transaction failed: {e}"))?;

        tx.execute(
            "INSERT INTO playlists (id, name, description, updated_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                description = excluded.description,
                updated_at = excluded.updated_at",
            params![playlist.id, playlist.name, playlist.description, playlist.updated_at],
        )
        .map_err(|e| format!("Upsert playlist failed: {e}"))?;

        tx.execute(
            "DELETE FROM playlist_items WHERE playlist_id = ?1",
            params![playlist.id],
        )
        .map_err(|e| format!("Clear playlist items failed: {e}"))?;

        for (idx, movie_id) in playlist.movie_ids.iter().enumerate() {
            tx.execute(
                "INSERT OR IGNORE INTO playlist_items (playlist_id, movie_id, position)
                 VALUES (?1, ?2, ?3)",
                params![playlist.id, movie_id, idx as i64],
            )
            .map_err(|e| format!("Insert playlist item failed: {e}"))?;
        }

        tx.commit()
            .map_err(|e| format!("Commit playlist failed: {e}"))
    }

    pub fn delete_playlist(&self, playlist_id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute("DELETE FROM playlists WHERE id = ?1", params![playlist_id])
            .map_err(|e| format!("Delete playlist failed: {e}"))?;
        Ok(())
    }

    pub fn save_subtitle_track(&self, track: &DbSubtitleTrack) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let cues_json = serde_json::to_string(&track.cues)
            .map_err(|e| format!("Serialize cues failed: {e}"))?;
        conn.execute(
            "INSERT INTO subtitle_tracks (id, movie_id, language, code, format, is_default, offset_ms, cues_json)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(id) DO UPDATE SET
                language = excluded.language,
                format = excluded.format,
                offset_ms = excluded.offset_ms,
                cues_json = excluded.cues_json",
            params![
                track.id,
                track.movie_id,
                track.language,
                track.code,
                track.format,
                if track.is_default { 1 } else { 0 },
                track.offset_ms,
                cues_json,
            ],
        )
        .map_err(|e| format!("Save subtitle track failed: {e}"))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_movie(id: &str) -> DbMovieRecord {
        DbMovieRecord {
            id: id.to_string(),
            title: "Test Film".to_string(),
            year: 2024,
            runtime_minutes: 95,
            genres: vec!["Sci-Fi".to_string()],
            director: "Test Director".to_string(),
            rating: "PG-13".to_string(),
            synopsis: "Synopsis".to_string(),
            poster_url: None,
            backdrop_url: None,
            artwork_source: "ffmpeg-local".to_string(),
            artwork_attribution: "Local".to_string(),
            ffmpeg_thumbnail_pending: true,
            is_local_watcher_item: true,
            video_spec: DbVideoSpec {
                resolution: "1080p".to_string(),
                codec: "H.264".to_string(),
                audio: "AAC".to_string(),
                container: "MP4".to_string(),
                file_size: "1.2 GB".to_string(),
                file_path: format!("C:\\Videos\\{id}.mp4"),
            },
            subtitles: vec![DbSubtitleTrack {
                id: format!("{id}-en"),
                movie_id: id.to_string(),
                language: "English".to_string(),
                code: "en".to_string(),
                format: "SRT".to_string(),
                is_default: true,
                offset_ms: 0,
                cues: vec![DbSubtitleCue {
                    id: "c1".to_string(),
                    start_time: "00:00:01,000".to_string(),
                    end_time: "00:00:03,000".to_string(),
                    text: "Hello world".to_string(),
                }],
            }],
            progress_percent: Some(25.0),
            watched_minutes: Some(24),
            last_watched_at: Some("2026-12-11 02:00".to_string()),
            added_at: "2026-12-11".to_string(),
            is_favourite: false,
            is_featured: false,
            tmdb_id: None,
        }
    }

    #[test]
    fn sqlite_persistence_and_cascade_work() {
        let temp_dir = std::env::temp_dir().join(format!(
            "cinevault_db_test_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let db_path = temp_dir.join("cinevault.db");

        {
            let db = Database::open(&db_path).expect("open db");
            let m = sample_movie("m1");
            db.upsert_movie(&m).expect("insert movie");
            db.update_watch_progress("m1", 67.5, 64, Some("2026-12-11 02:10"))
                .expect("update progress");
            db.set_favourite("m1", true).expect("set favourite");

            db.upsert_playlist(&DbPlaylistRecord {
                id: "pl1".to_string(),
                name: "Test List".to_string(),
                description: "Desc".to_string(),
                movie_ids: vec!["m1".to_string()],
                updated_at: "2026-12-11".to_string(),
            })
            .expect("upsert playlist");
        }

        // Re-open DB to verify restart persistence
        {
            let db = Database::open(&db_path).expect("reopen db");
            let snap = db.load_snapshot().expect("load snapshot");
            assert_eq!(snap.movies.len(), 1);
            assert_eq!(snap.movies[0].progress_percent, Some(67.5));
            assert!(snap.movies[0].is_favourite);
            assert_eq!(snap.movies[0].subtitles.len(), 1);
            assert_eq!(snap.playlists.len(), 1);
            assert_eq!(snap.playlists[0].movie_ids, vec!["m1".to_string()]);

            db.delete_playlist("pl1").expect("delete playlist");
            let snap2 = db.load_snapshot().expect("load after delete");
            assert_eq!(snap2.playlists.len(), 0);
        }

        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
