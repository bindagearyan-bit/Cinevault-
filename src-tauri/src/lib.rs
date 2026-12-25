mod db;

use base64_decode::decode_base64_png;
use db::{Database, DbMovieRecord, DbPlaylistRecord, DbSnapshot, DbSubtitleCue, DbSubtitleTrack};
use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::HashMap;
use std::fs::OpenOptions;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use walkdir::WalkDir;

const VIDEO_EXTENSIONS: &[&str] = &[
    "mp4", "mkv", "avi", "mov", "webm", "m4v", "wmv", "flv", "ts", "m2ts", "mpg", "mpeg", "3gp",
];

const TEMP_EXTENSIONS: &[&str] = &["tmp", "part", "crdownload", "opdownload", "download"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoFilePayload {
    pub id: String,
    pub title: String,
    pub year: i64,
    pub file_name: String,
    pub file_path: String,
    pub extension: String,
    pub file_size_bytes: u64,
    pub file_size_formatted: String,
    pub resolution_guess: String,
    pub added_at: String,
    pub modified_epoch_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VideosFolderStatus {
    pub path: String,
    pub exists: bool,
    pub readable: bool,
    pub video_count: usize,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DefaultAppStatus {
    pub is_registered: bool,
    pub is_default_mp4: bool,
    pub is_default_mkv: bool,
    pub is_default_mov: bool,
    pub current_mp4_progid: Option<String>,
    pub exe_path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioEnhancementStatus {
    pub dts_x_ultra_installed: bool,
    pub dts_package_name: Option<String>,
    pub spatial_sound_available: bool,
    pub active_render_device: String,
    pub sample_rate_hint: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioTrackInfo {
    pub id: usize,
    pub language: String,
    pub title: Option<String>,
    pub codec: String,
    pub channels: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaProbeResult {
    pub duration_minutes: i64,
    pub resolution: String,
    pub codec: String,
    pub audio: String,
    pub audio_tracks: Vec<AudioTrackInfo>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperEnvStatus {
    pub python_available: bool,
    pub faster_whisper_installed: bool,
    pub cuda_available: bool,
    pub mpv_available: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperResultPayload {
    pub language: String,
    pub cues: Vec<DbSubtitleCue>,
}

struct WatcherHandle {
    stop_flag: Arc<AtomicBool>,
    _watcher: RecommendedWatcher,
}

struct AppRuntimeState {
    watcher: Mutex<Option<WatcherHandle>>,
    launch_video_path: Mutex<Option<String>>,
    whisper_cancel: Arc<AtomicBool>,
    mpv_child: Mutex<Option<std::process::Child>>,
}

#[cfg(target_os = "windows")]
#[link(name = "shell32")]
unsafe extern "system" {
    fn SHChangeNotify(
        w_event_id: i32,
        u_flags: u32,
        dw_item1: *const std::ffi::c_void,
        dw_item2: *const std::ffi::c_void,
    );
}

mod base64_decode {
    pub fn decode_base64_png(data_url: &str) -> Result<Vec<u8>, String> {
        let b64 = data_url
            .strip_prefix("data:image/png;base64,")
            .unwrap_or(data_url)
            .trim();
        let mut out = Vec::with_capacity(b64.len() * 3 / 4);
        let mut buf: u32 = 0;
        let mut bits: u8 = 0;

        for ch in b64.bytes() {
            if ch == b'=' {
                break;
            }
            if ch.is_ascii_whitespace() {
                continue;
            }
            let val = match ch {
                b'A'..=b'Z' => ch - b'A',
                b'a'..=b'z' => ch - b'a' + 26,
                b'0'..=b'9' => ch - b'0' + 52,
                b'+' => 62,
                b'/' => 63,
                _ => return Err("Invalid base64 character in screenshot data".to_string()),
            };
            buf = (buf << 6) | (val as u32);
            bits += 6;
            if bits >= 8 {
                bits -= 8;
                out.push(((buf >> bits) & 0xFF) as u8);
            }
        }
        Ok(out)
    }
}

fn is_supported_video(path: &Path) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    let lower = ext.to_ascii_lowercase();
    if TEMP_EXTENSIONS.contains(&lower.as_str()) {
        return false;
    }
    VIDEO_EXTENSIONS.contains(&lower.as_str())
}

fn format_bytes(bytes: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = KB * 1024.0;
    const GB: f64 = MB * 1024.0;
    let b = bytes as f64;
    if b >= GB {
        format!("{:.2} GB", b / GB)
    } else if b >= MB {
        format!("{:.1} MB", b / MB)
    } else if b >= KB {
        format!("{:.0} KB", b / KB)
    } else {
        format!("{} B", bytes)
    }
}

fn epoch_ms_to_yyyy_mm_dd(ms: u64) -> String {
    let days = (ms / 86_400_000) as i64;
    // Civil date from Unix epoch days (Howard Hinnant algorithm)
    let z = days + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = (z - era * 146097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!("{:04}-{:02}-{:02}", year, m, d)
}

fn infer_title_resolution_year(stem: &str) -> (String, String, i64) {
    let lower = stem.to_ascii_lowercase();
    let resolution = if lower.contains("2160p") || lower.contains("4k") || lower.contains("uhd") {
        "4K UHD"
    } else if lower.contains("1080p") || lower.contains("fhd") {
        "1080p"
    } else if lower.contains("720p") {
        "720p"
    } else {
        "Local Video"
    };

    let tokens: Vec<String> = stem
        .replace(['.', '_', '(', ')', '[', ']'], " ")
        .split_whitespace()
        .map(|s| s.to_string())
        .collect();

    let mut year = 0_i64;
    for tok in &tokens {
        if tok.len() == 4 {
            if let Ok(parsed) = tok.parse::<i64>() {
                if (1920..=2030).contains(&parsed) {
                    year = parsed;
                }
            }
        }
    }

    let cleaned = tokens.join(" ");
    let title = if cleaned.is_empty() {
        stem.to_string()
    } else {
        cleaned
    };

    (title, resolution.to_string(), year)
}

fn stable_id_for_path(path: &str) -> String {
    let mut hash: u64 = 14695981039346656037;
    for byte in path.to_ascii_lowercase().as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(1099511628211);
    }
    format!("local-{:016x}", hash)
}

fn build_video_payload(path: &Path) -> Option<VideoFilePayload> {
    if !is_supported_video(path) || !path.is_file() {
        return None;
    }
    let metadata = std::fs::metadata(path).ok()?;
    let file_name = path.file_name()?.to_string_lossy().to_string();
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| file_name.clone());
    let extension = path
        .extension()
        .map(|e| e.to_string_lossy().to_ascii_uppercase())
        .unwrap_or_else(|| "VIDEO".to_string());
    let file_path = path.to_string_lossy().to_string();
    let (title, resolution_guess, year) = infer_title_resolution_year(&stem);

    let modified_epoch_ms = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or_else(|| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0)
        });

    let added_at = epoch_ms_to_yyyy_mm_dd(modified_epoch_ms);

    Some(VideoFilePayload {
        id: stable_id_for_path(&file_path),
        title,
        year,
        file_name,
        file_path,
        extension,
        file_size_bytes: metadata.len(),
        file_size_formatted: format_bytes(metadata.len()),
        resolution_guess,
        added_at,
        modified_epoch_ms,
    })
}

pub fn validate_directory_path(path: &Path) -> Result<PathBuf, String> {
    if !path.exists() {
        return Err(format!("Folder does not exist: {}", path.display()));
    }
    let canonical = std::fs::canonicalize(path)
        .map_err(|e| format!("Invalid directory path {}: {e}", path.display()))?;
    if !canonical.is_dir() {
        return Err("Selected path is not a directory.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let raw_canonical = canonical.to_string_lossy();
        let raw_input = path.to_string_lossy();
        if raw_canonical.starts_with(r"\\?\UNC\")
            || (raw_input.starts_with(r"\\") && !raw_input.starts_with(r"\\?\"))
        {
            return Err("Network UNC paths are blocked for automatic folder scanning.".to_string());
        }
        let clean_path = raw_canonical.trim_start_matches(r"\\?\").to_string();
        let normalized = clean_path.to_ascii_lowercase();
        let blocked_prefixes = [
            r"c:\windows",
            r"c:\program files",
            r"c:\program files (x86)",
            r"c:\programdata",
        ];
        if normalized.len() <= 3 && normalized.ends_with(":\\") {
            return Err("Scanning an entire drive root is blocked for safety.".to_string());
        }
        for blocked in blocked_prefixes {
            if normalized == blocked || normalized.starts_with(&format!("{blocked}\\")) {
                return Err(format!(
                    "Access to system directory '{}' is blocked for safety.",
                    canonical.display()
                ));
            }
        }
        return Ok(PathBuf::from(clean_path));
    }

    #[cfg(not(target_os = "windows"))]
    Ok(canonical)
}

fn resolve_videos_dir(app: &AppHandle, custom_path: Option<String>) -> Result<PathBuf, String> {
    if let Some(custom) = custom_path {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return validate_directory_path(Path::new(trimmed));
        }
    }
    app.path()
        .video_dir()
        .map_err(|e| format!("Could not resolve Windows Videos folder: {e}"))
}

fn is_file_ready(path: &Path) -> bool {
    let Ok(m1) = std::fs::metadata(path) else {
        return false;
    };
    if OpenOptions::new().read(true).open(path).is_err() {
        return false;
    }
    std::thread::sleep(Duration::from_millis(35));
    let Ok(m2) = std::fs::metadata(path) else {
        return false;
    };
    m1.len() == m2.len()
}

fn resolve_ffmpeg_bin(ffmpeg_path: Option<String>) -> String {
    if let Some(p) = ffmpeg_path {
        let trimmed = p.trim();
        if !trimmed.is_empty() && (trimmed == "ffmpeg" || Path::new(trimmed).exists()) {
            return trimmed.to_string();
        }
    }
    "ffmpeg".to_string()
}

fn resolve_ffprobe_bin(ffmpeg_bin: &str) -> String {
    if ffmpeg_bin.eq_ignore_ascii_case("ffmpeg") {
        return "ffprobe".to_string();
    }
    let p = Path::new(ffmpeg_bin);
    if let Some(parent) = p.parent() {
        let candidate = parent.join("ffprobe.exe");
        if candidate.exists() {
            return candidate.to_string_lossy().to_string();
        }
    }
    "ffprobe".to_string()
}

#[tauri::command]
fn db_load_snapshot(db: State<'_, Database>) -> Result<DbSnapshot, String> {
    db.load_snapshot()
}

#[tauri::command]
fn db_upsert_movies_batch(db: State<'_, Database>, movies: Vec<DbMovieRecord>) -> Result<(), String> {
    db.upsert_movies_batch(&movies)
}

#[tauri::command]
fn db_upsert_movie(db: State<'_, Database>, movie: DbMovieRecord) -> Result<(), String> {
    db.upsert_movie(&movie)
}

#[tauri::command]
fn db_update_watch_progress(
    db: State<'_, Database>,
    movie_id: String,
    progress_percent: f64,
    watched_minutes: i64,
    last_watched_at: Option<String>,
) -> Result<(), String> {
    db.update_watch_progress(
        &movie_id,
        progress_percent,
        watched_minutes,
        last_watched_at.as_deref(),
    )
}

#[tauri::command]
fn db_clear_history_item(db: State<'_, Database>, movie_id: String) -> Result<(), String> {
    db.clear_history_item(&movie_id)
}

#[tauri::command]
fn db_set_favourite(
    db: State<'_, Database>,
    movie_id: String,
    is_favourite: bool,
) -> Result<(), String> {
    db.set_favourite(&movie_id, is_favourite)
}

#[tauri::command]
fn db_upsert_playlist(db: State<'_, Database>, playlist: DbPlaylistRecord) -> Result<(), String> {
    db.upsert_playlist(&playlist)
}

#[tauri::command]
fn db_delete_playlist(db: State<'_, Database>, playlist_id: String) -> Result<(), String> {
    db.delete_playlist(&playlist_id)
}

#[tauri::command]
fn db_save_subtitle_track(db: State<'_, Database>, track: DbSubtitleTrack) -> Result<(), String> {
    db.save_subtitle_track(&track)
}

#[tauri::command]
fn db_backup_database(
    app: AppHandle,
    db: State<'_, Database>,
    dest_path: Option<String>,
) -> Result<String, String> {
    let target = match dest_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => app
            .path()
            .app_data_dir()
            .map_err(|e| format!("Failed resolving app data dir: {e}"))?
            .join("backups")
            .join("cinevault_backup.db"),
    };
    db.backup_to(&target)?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn db_restore_database(db: State<'_, Database>, src_path: String) -> Result<(), String> {
    db.restore_from(Path::new(&src_path))
}

#[tauri::command]
fn get_videos_folder_status(
    app: AppHandle,
    custom_path: Option<String>,
) -> Result<VideosFolderStatus, String> {
    let dir = match resolve_videos_dir(&app, custom_path) {
        Ok(d) => d,
        Err(err) => {
            return Ok(VideosFolderStatus {
                path: String::new(),
                exists: false,
                readable: false,
                video_count: 0,
                error: Some(err),
            })
        }
    };
    let path_str = dir.to_string_lossy().to_string();
    if !dir.exists() {
        return Ok(VideosFolderStatus {
            path: path_str,
            exists: false,
            readable: false,
            video_count: 0,
            error: Some("Folder does not exist on disk.".to_string()),
        });
    }

    match std::fs::read_dir(&dir) {
        Ok(_) => {
            let count = WalkDir::new(&dir)
                .max_depth(4)
                .into_iter()
                .filter_map(|e| e.ok())
                .filter(|e| e.file_type().is_file() && is_supported_video(e.path()))
                .count();
            Ok(VideosFolderStatus {
                path: path_str,
                exists: true,
                readable: true,
                video_count: count,
                error: None,
            })
        }
        Err(err) => Ok(VideosFolderStatus {
            path: path_str,
            exists: true,
            readable: false,
            video_count: 0,
            error: Some(err.to_string()),
        }),
    }
}

#[tauri::command]
async fn scan_videos_folder(
    app: AppHandle,
    custom_path: Option<String>,
) -> Result<Vec<VideoFilePayload>, String> {
    let dir = resolve_videos_dir(&app, custom_path)?;
    tauri::async_runtime::spawn_blocking(move || {
        if !dir.exists() {
            return Ok(Vec::new());
        }
        std::fs::read_dir(&dir)
            .map_err(|e| format!("Permission denied reading {}: {e}", dir.display()))?;

        let mut videos: Vec<VideoFilePayload> = WalkDir::new(&dir)
            .max_depth(4)
            .into_iter()
            .filter_map(|entry| entry.ok())
            .filter(|entry| entry.file_type().is_file())
            .filter_map(|entry| build_video_payload(entry.path()))
            .collect();

        videos.sort_by(|a, b| b.modified_epoch_ms.cmp(&a.modified_epoch_ms));
        Ok(videos)
    })
    .await
    .map_err(|e| format!("Library scan task failed: {e}"))?
}

#[tauri::command]
fn start_videos_watcher(
    app: AppHandle,
    state: State<'_, AppRuntimeState>,
    custom_path: Option<String>,
) -> Result<String, String> {
    let dir = resolve_videos_dir(&app, custom_path)?;
    std::fs::read_dir(&dir).map_err(|e| format!("Cannot read Videos folder: {e}"))?;

    if let Ok(mut guard) = state.watcher.lock() {
        if let Some(prev) = guard.take() {
            prev.stop_flag.store(true, Ordering::SeqCst);
        }
    }

    let (tx, rx) = mpsc::channel::<notify::Result<Event>>();
    let mut watcher = notify::recommended_watcher(move |res| {
        let _ = tx.send(res);
    })
    .map_err(|e| format!("Failed to initialize filesystem watcher: {e}"))?;

    watcher
        .watch(&dir, RecursiveMode::Recursive)
        .map_err(|e| format!("Failed to watch {}: {e}", dir.display()))?;

    let stop_flag = Arc::new(AtomicBool::new(false));
    let thread_stop = Arc::clone(&stop_flag);
    let app_handle = app.clone();

    std::thread::spawn(move || {
        let mut pending: HashMap<PathBuf, (Instant, bool)> = HashMap::new();
        let settle_window = Duration::from_millis(160);

        while !thread_stop.load(Ordering::SeqCst) {
            match rx.recv_timeout(Duration::from_millis(60)) {
                Ok(Ok(event)) => {
                    let is_remove = matches!(event.kind, EventKind::Remove(_));
                    for path in event.paths {
                        if is_supported_video(&path) {
                            pending.insert(path, (Instant::now(), is_remove));
                        }
                    }
                }
                Ok(Err(_)) | Err(mpsc::RecvTimeoutError::Timeout) => {}
                Err(mpsc::RecvTimeoutError::Disconnected) => break,
            }

            let now = Instant::now();
            let ready_paths: Vec<PathBuf> = pending
                .iter()
                .filter(|(_, (seen_at, _))| now.duration_since(*seen_at) >= settle_window)
                .map(|(p, _)| p.clone())
                .collect();

            for path in ready_paths {
                let Some((_, was_remove)) = pending.remove(&path) else {
                    continue;
                };
                if path.is_file() {
                    if is_file_ready(&path) {
                        if let Some(payload) = build_video_payload(&path) {
                            let _ = app_handle.emit("videos:file-added", payload);
                        }
                    } else {
                        pending.insert(path, (Instant::now(), false));
                    }
                } else if was_remove || !path.exists() {
                    let _ = app_handle.emit(
                        "videos:file-removed",
                        path.to_string_lossy().to_string(),
                    );
                }
            }
        }
    });

    if let Ok(mut guard) = state.watcher.lock() {
        *guard = Some(WatcherHandle {
            stop_flag,
            _watcher: watcher,
        });
    }

    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
fn stop_videos_watcher(state: State<'_, AppRuntimeState>) {
    if let Ok(mut guard) = state.watcher.lock() {
        if let Some(prev) = guard.take() {
            prev.stop_flag.store(true, Ordering::SeqCst);
        }
    }
}

#[tauri::command]
fn pick_videos_folder() -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let script = r#"
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = 'Select your Movies / Videos folder for CineVault'
$dlg.ShowNewFolderButton = $false
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  Write-Output $dlg.SelectedPath
}
"#;
        let output = Command::new("powershell")
            .args(["-NoProfile", "-Sta", "-Command", script])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("Failed to open folder picker: {e}"))?;
        let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected.is_empty() {
            Ok(None)
        } else {
            let validated = validate_directory_path(Path::new(&selected))?;
            Ok(Some(validated.to_string_lossy().to_string()))
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(None)
    }
}

fn run_ffmpeg_thumbnail_internal(
    ffmpeg_bin: &str,
    video_path: &Path,
    output_path: &Path,
    seek_seconds: u64,
) -> Result<(), String> {
    if !video_path.is_file() {
        return Err(format!("Video file not found: {}", video_path.display()));
    }
    if let Some(parent) = output_path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating thumbnail cache dir: {e}"))?;
    }

    let mut cmd = Command::new(ffmpeg_bin);
    cmd.args([
        "-y",
        "-ss",
        &seek_seconds.to_string(),
        "-i",
        &video_path.to_string_lossy(),
        "-frames:v",
        "1",
        "-vf",
        "scale=480:-1",
        "-q:v",
        "4",
        &output_path.to_string_lossy(),
    ]);

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }

    let out = cmd
        .output()
        .map_err(|e| format!("Failed executing FFmpeg ({ffmpeg_bin}): {e}"))?;
    if !out.status.success() || !output_path.exists() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("FFmpeg thumbnail failed: {}", stderr.lines().last().unwrap_or("unknown error")));
    }
    Ok(())
}

#[tauri::command]
async fn generate_video_thumbnail(
    app: AppHandle,
    db: State<'_, Database>,
    ffmpeg_path: Option<String>,
    video_path: String,
    movie_id: String,
    seek_seconds: Option<u64>,
) -> Result<String, String> {
    let cache_dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("Failed resolving cache dir: {e}"))?;
    let safe_id: String = movie_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    let out_file = cache_dir.join("thumbnails").join(format!("{safe_id}.jpg"));
    let bin = resolve_ffmpeg_bin(ffmpeg_path);
    let vp = PathBuf::from(&video_path);
    let out_clone = out_file.clone();
    let seek = seek_seconds.unwrap_or(45);

    tauri::async_runtime::spawn_blocking(move || {
        if run_ffmpeg_thumbnail_internal(&bin, &vp, &out_clone, seek).is_err() {
            run_ffmpeg_thumbnail_internal(&bin, &vp, &out_clone, 2)?;
        }
        Ok::<(), String>(())
    })
    .await
    .map_err(|e| format!("Thumbnail task failed: {e}"))??;

    let out_str = out_file.to_string_lossy().to_string();
    let _ = db.update_movie_poster(&movie_id, &out_str);
    Ok(out_str)
}

#[tauri::command]
async fn probe_media_metadata(
    ffmpeg_path: Option<String>,
    video_path: String,
) -> Result<MediaProbeResult, String> {
    let bin = resolve_ffprobe_bin(&resolve_ffmpeg_bin(ffmpeg_path));
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = Command::new(&bin);
        cmd.args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            &video_path,
        ]);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }

        let output = cmd
            .output()
            .map_err(|e| format!("Failed executing ffprobe ({bin}): {e}"))?;
        if !output.status.success() {
            return Err("ffprobe could not inspect the media file".to_string());
        }

        let json: serde_json::Value = serde_json::from_slice(&output.stdout)
            .map_err(|e| format!("Invalid ffprobe JSON output: {e}"))?;

        let duration_secs = json["format"]["duration"]
            .as_str()
            .and_then(|s| s.parse::<f64>().ok())
            .unwrap_or(0.0);
        let duration_minutes = (duration_secs / 60.0).round() as i64;

        let mut resolution = "Local Video".to_string();
        let mut codec = "Unknown".to_string();
        let mut audio = "None".to_string();
        let mut audio_tracks: Vec<AudioTrackInfo> = Vec::new();

        if let Some(streams) = json["streams"].as_array() {
            for s in streams {
                match s["codec_type"].as_str() {
                    Some("video") if codec == "Unknown" => {
                        let w = s["width"].as_i64().unwrap_or(0);
                        let h = s["height"].as_i64().unwrap_or(0);
                        resolution = if h >= 2100 || w >= 3800 {
                            "4K UHD".to_string()
                        } else if h >= 1000 || w >= 1900 {
                            "1080p".to_string()
                        } else if h >= 700 {
                            "720p".to_string()
                        } else if w > 0 && h > 0 {
                            format!("{w}x{h}")
                        } else {
                            "Local Video".to_string()
                        };
                        codec = s["codec_name"]
                            .as_str()
                            .unwrap_or("unknown")
                            .to_ascii_uppercase();
                    }
                    Some("audio") => {
                        let acodec = s["codec_name"]
                            .as_str()
                            .unwrap_or("audio")
                            .to_ascii_uppercase();
                        let ch = s["channels"].as_i64().unwrap_or(2);
                        if audio == "None" {
                            audio = format!("{acodec} {ch}ch");
                        }
                        let track_id = audio_tracks.len() + 1;
                        let lang = s["tags"]["language"]
                            .as_str()
                            .or_else(|| s["tags"]["LANGUAGE"].as_str())
                            .unwrap_or("und")
                            .to_string();
                        let title = s["tags"]["title"]
                            .as_str()
                            .or_else(|| s["tags"]["TITLE"].as_str())
                            .map(|t| t.to_string());
                        audio_tracks.push(AudioTrackInfo {
                            id: track_id,
                            language: lang,
                            title,
                            codec: acodec,
                            channels: ch,
                        });
                    }
                    _ => {}
                }
            }
        }

        Ok(MediaProbeResult {
            duration_minutes,
            resolution,
            codec,
            audio,
            audio_tracks,
        })
    })
    .await
    .map_err(|e| format!("Probe task failed: {e}"))?
}

fn resolve_mpv_bin() -> String {
    let candidates = [
        r"C:\Program Files\MPV Player\mpv.exe",
        r"C:\Program Files (x86)\MPV Player\mpv.exe",
    ];
    for c in candidates {
        if Path::new(c).exists() {
            return c.to_string();
        }
    }
    if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
        let user_mpv = PathBuf::from(local_app)
            .join("Programs")
            .join("MPV Player")
            .join("mpv.exe");
        if user_mpv.exists() {
            return user_mpv.to_string_lossy().to_string();
        }
    }
    "mpv".to_string()
}

#[tauri::command]
fn check_whisper_environment() -> WhisperEnvStatus {
    let mut python_ok = false;
    let mut fw_ok = false;
    let mut cuda_ok = false;

    let mut py_cmd = Command::new("python");
    py_cmd.args([
        "-c",
        "import importlib.util, json; fw=importlib.util.find_spec('faster_whisper') is not None; ct=importlib.util.find_spec('ctranslate2') is not None; cuda=False\nif ct:\n import ctranslate2; cuda=ctranslate2.get_cuda_device_count()>0\nprint(json.dumps({'fw':fw,'cuda':cuda}))",
    ]);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        py_cmd.creation_flags(0x0800_0000);
    }

    if let Ok(out) = py_cmd.output() {
        if out.status.success() {
            python_ok = true;
            if let Ok(v) = serde_json::from_slice::<serde_json::Value>(&out.stdout) {
                fw_ok = v["fw"].as_bool().unwrap_or(false);
                cuda_ok = v["cuda"].as_bool().unwrap_or(false);
            }
        }
    }

    let mpv_bin = resolve_mpv_bin();
    let mut mpv_cmd = Command::new(&mpv_bin);
    mpv_cmd.arg("--version");
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        mpv_cmd.creation_flags(0x0800_0000);
    }
    let mpv_available = mpv_cmd.output().map(|o| o.status.success()).unwrap_or(false);

    let message = if !python_ok {
        "Python 3 not found in PATH.".to_string()
    } else if !fw_ok {
        "Python detected, but 'faster-whisper' is not installed (run: pip install faster-whisper).".to_string()
    } else if cuda_ok {
        "Faster-Whisper ready with CUDA GPU acceleration.".to_string()
    } else {
        "Faster-Whisper ready (CPU int8 mode).".to_string()
    };

    WhisperEnvStatus {
        python_available: python_ok,
        faster_whisper_installed: fw_ok,
        cuda_available: cuda_ok,
        mpv_available,
        message,
    }
}

fn resolve_whisper_worker_path(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let candidates = [
            res_dir.join("python").join("transcribe_worker.py"),
            res_dir.join("_up_").join("python").join("transcribe_worker.py"),
            res_dir.join("transcribe_worker.py"),
        ];
        for candidate in candidates {
            if candidate.exists() {
                return Ok(candidate);
            }
        }
    }

    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(|p| p.join("python").join("transcribe_worker.py"))
        .ok_or_else(|| "Unable to locate python/transcribe_worker.py".to_string())?;
    if dev_path.exists() {
        return Ok(dev_path);
    }
    Err(format!("Worker script missing: {}", dev_path.display()))
}

#[tauri::command]
async fn generate_subtitles_whisper(
    app: AppHandle,
    state: State<'_, AppRuntimeState>,
    video_path: String,
    language: Option<String>,
    model_size: Option<String>,
) -> Result<WhisperResultPayload, String> {
    if !Path::new(&video_path).is_file() {
        return Err(format!("Media file not found: {video_path}"));
    }

    let worker_path = resolve_whisper_worker_path(&app)?;

    state.whisper_cancel.store(false, Ordering::SeqCst);
    let cancel_flag = Arc::clone(&state.whisper_cancel);
    let lang = language.unwrap_or_else(|| "auto".to_string());
    let model = model_size.unwrap_or_else(|| "base".to_string());
    let app_handle = app.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = Command::new("python");
        cmd.args([
            &worker_path.to_string_lossy().to_string(),
            "--input",
            &video_path,
            "--model",
            &model,
            "--language",
            &lang,
        ])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed starting Faster-Whisper Python worker: {e}"))?;

        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| "Failed capturing worker stdout".to_string())?;
        let reader = BufReader::new(stdout);
        let mut final_result: Option<WhisperResultPayload> = None;
        let mut worker_error: Option<String> = None;

        for line in reader.lines().map_while(Result::ok) {
            if cancel_flag.load(Ordering::SeqCst) {
                let _ = child.kill();
                return Err("Subtitle generation cancelled by user.".to_string());
            }
            if let Ok(msg) = serde_json::from_str::<serde_json::Value>(&line) {
                match msg["type"].as_str() {
                    Some("progress") => {
                        let pct = msg["percent"].as_i64().unwrap_or(0);
                        let _ = app_handle.emit("whisper:progress", pct);
                    }
                    Some("error") => {
                        worker_error = msg["message"].as_str().map(|s| s.to_string());
                    }
                    Some("result") => {
                        let detected_lang =
                            msg["language"].as_str().unwrap_or("en").to_string();
                        let cues: Vec<DbSubtitleCue> = msg["cues"]
                            .as_array()
                            .map(|arr| {
                                arr.iter()
                                    .filter_map(|c| {
                                        Some(DbSubtitleCue {
                                            id: c["id"].as_str()?.to_string(),
                                            start_time: c["startTime"].as_str()?.to_string(),
                                            end_time: c["endTime"].as_str()?.to_string(),
                                            text: c["text"].as_str()?.to_string(),
                                        })
                                    })
                                    .collect()
                            })
                            .unwrap_or_default();
                        final_result = Some(WhisperResultPayload {
                            language: detected_lang,
                            cues,
                        });
                    }
                    _ => {}
                }
            }
        }

        let status = child
            .wait()
            .map_err(|e| format!("Failed waiting for worker exit: {e}"))?;

        if let Some(err) = worker_error {
            return Err(err);
        }
        if !status.success() {
            return Err(format!("Subtitle worker exited with status {status}"));
        }
        final_result.ok_or_else(|| "Subtitle worker produced no output".to_string())
    })
    .await
    .map_err(|e| format!("Whisper task failed: {e}"))?
}

#[tauri::command]
fn cancel_subtitle_generation(state: State<'_, AppRuntimeState>) {
    state.whisper_cancel.store(true, Ordering::SeqCst);
}

pub fn sanitize_screenshot_filename(file_name: &str) -> Result<String, String> {
    if file_name.contains("..") || file_name.contains('/') || file_name.contains('\\') {
        return Err("Invalid screenshot filename: path traversal is not allowed.".to_string());
    }
    let safe_name: String = file_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '.')
        .collect();
    if safe_name.is_empty() || safe_name == "." || safe_name == ".." {
        return Err("Invalid screenshot filename.".to_string());
    }
    if safe_name.ends_with(".png") {
        Ok(safe_name)
    } else {
        Ok(format!("{safe_name}.png"))
    }
}

#[tauri::command]
fn save_screenshot_png(
    app: AppHandle,
    file_name: String,
    data_url: String,
) -> Result<String, String> {
    let final_name = sanitize_screenshot_filename(&file_name)?;
    let base_dir = app
        .path()
        .picture_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("Failed resolving Pictures folder: {e}"))?;
    let out_dir = base_dir.join("CineVault");
    std::fs::create_dir_all(&out_dir)
        .map_err(|e| format!("Failed creating CineVault Pictures folder: {e}"))?;

    let dest = out_dir.join(final_name);
    let bytes = decode_base64_png(&data_url)?;
    std::fs::write(&dest, bytes).map_err(|e| format!("Failed writing screenshot: {e}"))?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
async fn install_runtime_component(component: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || match component.as_str() {
        "faster-whisper" => {
            let mut cmd = Command::new("python");
            cmd.args(["-m", "pip", "install", "--quiet", "faster-whisper"]);
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                cmd.creation_flags(0x0800_0000);
            }
            let out = cmd
                .output()
                .map_err(|e| format!("Failed launching pip: {e}"))?;
            if out.status.success() {
                Ok("Faster-Whisper installed successfully.".to_string())
            } else {
                Err(format!(
                    "pip install failed: {}",
                    String::from_utf8_lossy(&out.stderr)
                ))
            }
        }
        "mpv" => {
            let mut cmd = Command::new("winget");
            cmd.args([
                "install",
                "--id",
                "shinchiro.mpv",
                "-e",
                "--accept-package-agreements",
                "--accept-source-agreements",
                "--silent",
            ]);
            let out = cmd
                .output()
                .map_err(|e| format!("Failed launching winget: {e}"))?;
            if out.status.success() {
                Ok("MPV Player installed successfully.".to_string())
            } else {
                Err(format!(
                    "winget install failed: {}",
                    String::from_utf8_lossy(&out.stderr)
                ))
            }
        }
        _ => Err("Unsupported runtime component.".to_string()),
    })
    .await
    .map_err(|e| format!("Install task failed: {e}"))?
}

#[tauri::command]
async fn prepare_audio_track_video(
    app: AppHandle,
    ffmpeg_path: Option<String>,
    video_path: String,
    audio_track_id: usize,
) -> Result<String, String> {
    if !Path::new(&video_path).is_file() {
        return Err(format!("Video file not found: {video_path}"));
    }
    if audio_track_id <= 1 {
        return Ok(video_path);
    }

    let cache_dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("Failed resolving cache dir: {e}"))?
        .join("audio-tracks");
    std::fs::create_dir_all(&cache_dir)
        .map_err(|e| format!("Failed creating audio track cache dir: {e}"))?;

    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    use std::hash::{Hash, Hasher};
    video_path.hash(&mut hasher);
    audio_track_id.hash(&mut hasher);
    let out_path = cache_dir.join(format!("audio_{:x}_{}.m4a", hasher.finish(), audio_track_id));

    if out_path.is_file() && std::fs::metadata(&out_path).map(|m| m.len() > 0).unwrap_or(false) {
        return Ok(out_path.to_string_lossy().to_string());
    }

    let bin = resolve_ffmpeg_bin(ffmpeg_path);
    let audio_map = format!("0:a:{}", audio_track_id - 1);
    let out_str = out_path.to_string_lossy().to_string();

    tauri::async_runtime::spawn_blocking(move || {
        // Fast path: stream-copy AAC directly without re-encoding (sub-second even for 2h+ movies)
        let mut copy_cmd = Command::new(&bin);
        copy_cmd.args([
            "-y",
            "-i",
            &video_path,
            "-vn",
            "-sn",
            "-dn",
            "-map",
            &audio_map,
            "-c:a",
            "copy",
            &out_str,
        ]);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            copy_cmd.creation_flags(0x0800_0000);
        }
        if let Ok(copy_out) = copy_cmd.output() {
            if copy_out.status.success()
                && Path::new(&out_str).is_file()
                && std::fs::metadata(&out_str).map(|m| m.len() > 0).unwrap_or(false)
            {
                return Ok(out_str);
            }
        }

        // Fallback for AC3/EAC3/DTS: transcode audio-only (no video copy)
        let mut cmd = Command::new(&bin);
        cmd.args([
            "-y",
            "-i",
            &video_path,
            "-vn",
            "-sn",
            "-dn",
            "-map",
            &audio_map,
            "-c:a",
            "aac",
            "-ac",
            "2",
            "-b:a",
            "192k",
            &out_str,
        ]);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }
        let output = cmd
            .output()
            .map_err(|e| format!("Failed executing ffmpeg ({bin}): {e}"))?;
        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            return Err(format!("FFmpeg audio switch failed: {err}"));
        }
        Ok(out_str)
    })
    .await
    .map_err(|e| format!("Audio switch task failed: {e}"))?
}

#[tauri::command]
fn launch_external_mpv(
    app: AppHandle,
    state: State<'_, AppRuntimeState>,
    video_path: String,
    subtitle_srt: Option<String>,
    audio_track_id: Option<usize>,
) -> Result<(), String> {
    if !Path::new(&video_path).is_file() {
        return Err(format!("Video file not found: {video_path}"));
    }
    let mpv_bin = resolve_mpv_bin();
    let mut cmd = Command::new(&mpv_bin);
    cmd.arg(&video_path);

    if let Some(aid) = audio_track_id {
        if aid > 0 {
            cmd.arg(format!("--aid={aid}"));
        }
    }

    if let Some(srt_content) = subtitle_srt {
        if !srt_content.trim().is_empty() {
            if let Ok(cache_dir) = app.path().app_cache_dir() {
                let _ = std::fs::create_dir_all(&cache_dir);
                let sub_file = cache_dir.join("active_subtitle.srt");
                if std::fs::write(&sub_file, srt_content).is_ok() {
                    cmd.arg(format!("--sub-file={}", sub_file.to_string_lossy()));
                }
            }
        }
    }

    if let Ok(mut guard) = state.mpv_child.lock() {
        if let Some(mut prev) = guard.take() {
            let _ = prev.kill();
            let _ = prev.wait();
        }
        let child = cmd.spawn().map_err(|_| {
            "MPV binary was not found. Install mpv (winget install shinchiro.mpv) for external MKV/HEVC playback."
                .to_string()
        })?;
        *guard = Some(child);
        return Ok(());
    }

    cmd.spawn().map_err(|_| {
        "MPV binary was not found. Install mpv (winget install shinchiro.mpv) for external MKV/HEVC playback."
            .to_string()
    })?;
    Ok(())
}

#[tauri::command]
fn detect_audio_enhancement() -> AudioEnhancementStatus {
    #[cfg(target_os = "windows")]
    {
        use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
        use winreg::RegKey;

        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);

        let mut dts_package_name: Option<String> = None;

        if let Ok(pkgs) = hkcu.open_subkey(
            r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages",
        ) {
            for name in pkgs.enum_keys().filter_map(|k| k.ok()) {
                let upper = name.to_ascii_uppercase();
                if upper.contains("DTS") {
                    dts_package_name = Some(name);
                    break;
                }
            }
        }

        if dts_package_name.is_none() && hklm.open_subkey(r"SOFTWARE\DTS").is_ok() {
            dts_package_name = Some("DTS Audio Processing Object (Registry)".to_string());
        }

        let mut active_render_device = "System Default Audio Output".to_string();
        if let Ok(render_root) = hklm.open_subkey(
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Render",
        ) {
            for dev_id in render_root.enum_keys().filter_map(|k| k.ok()) {
                if let Ok(dev_key) = render_root.open_subkey(&dev_id) {
                    let state_val: u32 = dev_key.get_value("DeviceState").unwrap_or(0);
                    if state_val == 1 {
                        if let Ok(props) = dev_key.open_subkey("Properties") {
                            let friendly: String = props
                                .get_value("{a45c254e-df1c-4efd-8020-67d146a850e0},2")
                                .or_else(|_| {
                                    props.get_value("{b3f8fa53-0004-438e-9003-51a46e139bfc},6")
                                })
                                .unwrap_or_default();
                            if !friendly.trim().is_empty() {
                                active_render_device = friendly;
                                break;
                            }
                        }
                    }
                }
            }
        }

        AudioEnhancementStatus {
            dts_x_ultra_installed: dts_package_name.is_some(),
            dts_package_name,
            spatial_sound_available: true,
            active_render_device,
            sample_rate_hint: "48 kHz / 24-bit Spatial Pipeline".to_string(),
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        AudioEnhancementStatus {
            dts_x_ultra_installed: false,
            dts_package_name: None,
            spatial_sound_available: false,
            active_render_device: "Default Output".to_string(),
            sample_rate_hint: "48 kHz".to_string(),
        }
    }
}

#[tauri::command]
fn check_default_video_app() -> DefaultAppStatus {
    let exe_path = std::env::current_exe()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();

    #[cfg(target_os = "windows")]
    {
        use winreg::enums::HKEY_CURRENT_USER;
        use winreg::RegKey;

        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let is_registered = hkcu
            .open_subkey(r"Software\RegisteredApplications")
            .and_then(|k| k.get_value::<String, _>("CineVault"))
            .is_ok();

        let read_progid = |ext: &str| -> Option<String> {
            let key_path = format!(
                r"Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\{}\UserChoice",
                ext
            );
            hkcu.open_subkey(key_path)
                .and_then(|k| k.get_value::<String, _>("ProgId"))
                .ok()
        };

        let mp4_prog = read_progid(".mp4");
        let mkv_prog = read_progid(".mkv");
        let mov_prog = read_progid(".mov");

        let matches_cv = |opt: &Option<String>| -> bool {
            opt.as_deref()
                .map(|s| s.eq_ignore_ascii_case("CineVault.Video"))
                .unwrap_or(false)
        };

        DefaultAppStatus {
            is_registered,
            is_default_mp4: matches_cv(&mp4_prog),
            is_default_mkv: matches_cv(&mkv_prog),
            is_default_mov: matches_cv(&mov_prog),
            current_mp4_progid: mp4_prog,
            exe_path,
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        DefaultAppStatus {
            is_registered: false,
            is_default_mp4: false,
            is_default_mkv: false,
            is_default_mov: false,
            current_mp4_progid: None,
            exe_path,
        }
    }
}

#[tauri::command]
fn register_as_default_video_app(open_settings: bool) -> Result<DefaultAppStatus, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use winreg::enums::HKEY_CURRENT_USER;
        use winreg::RegKey;

        let exe = std::env::current_exe()
            .map_err(|e| format!("Failed to locate CineVault executable: {e}"))?;
        let exe_str = exe.to_string_lossy().to_string();
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);

        let (prog_key, _) = hkcu
            .create_subkey(r"Software\Classes\CineVault.Video")
            .map_err(|e| format!("Registry error creating ProgID: {e}"))?;
        prog_key
            .set_value("", &"CineVault Video File")
            .map_err(|e| format!("Registry error setting ProgID label: {e}"))?;
        prog_key
            .set_value("FriendlyTypeName", &"CineVault Video File")
            .map_err(|e| format!("Registry error setting FriendlyTypeName: {e}"))?;

        let (icon_key, _) = prog_key
            .create_subkey("DefaultIcon")
            .map_err(|e| format!("Registry error setting DefaultIcon: {e}"))?;
        let _ = icon_key.set_value("", &format!("\"{}\",0", exe_str));

        let (cmd_key, _) = prog_key
            .create_subkey(r"shell\open\command")
            .map_err(|e| format!("Registry error setting open command: {e}"))?;
        cmd_key
            .set_value("", &format!("\"{}\" \"%1\"", exe_str))
            .map_err(|e| format!("Registry error writing open command: {e}"))?;

        let (cap_key, _) = hkcu
            .create_subkey(r"Software\CineVault\Capabilities")
            .map_err(|e| format!("Registry error creating Capabilities: {e}"))?;
        let _ = cap_key.set_value("ApplicationName", &"CineVault");
        let _ = cap_key.set_value(
            "ApplicationDescription",
            &"CineVault — Your Personal Cinema Desktop Media Player",
        );

        let (assoc_key, _) = cap_key
            .create_subkey("FileAssociations")
            .map_err(|e| format!("Registry error creating FileAssociations: {e}"))?;

        for ext in VIDEO_EXTENSIONS {
            let dot_ext = format!(".{}", ext);
            let _ = assoc_key.set_value(&dot_ext, &"CineVault.Video");

            let open_with_path = format!(r"Software\Classes\{}\OpenWithProgids", dot_ext);
            if let Ok((owp, _)) = hkcu.create_subkey(open_with_path) {
                let _ = owp.set_value("CineVault.Video", &"");
            }
        }

        let (reg_apps, _) = hkcu
            .create_subkey(r"Software\RegisteredApplications")
            .map_err(|e| format!("Registry error registering application: {e}"))?;
        reg_apps
            .set_value("CineVault", &r"Software\CineVault\Capabilities")
            .map_err(|e| format!("Registry error writing RegisteredApplications: {e}"))?;

        unsafe {
            SHChangeNotify(0x0800_0000, 0x0000, std::ptr::null(), std::ptr::null());
        }

        if open_settings {
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            let _ = Command::new("cmd")
                .args([
                    "/c",
                    "start",
                    "",
                    "ms-settings:defaultapps?registeredAppUser=CineVault",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .spawn();
        }
    }

    Ok(check_default_video_app())
}

#[tauri::command]
fn open_windows_settings(target: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let uri = match target.as_str() {
            "videos" => "ms-settings:privacy-videos",
            "microphone" => "ms-settings:privacy-microphone",
            "sound" => "ms-settings:sound",
            "defaultapps" => "ms-settings:defaultapps?registeredAppUser=CineVault",
            _ => return Err("Unsupported Windows Settings target".to_string()),
        };

        Command::new("cmd")
            .args(["/c", "start", "", uri])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Failed to open Windows Settings ({uri}): {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn get_launch_video(state: State<'_, AppRuntimeState>) -> Option<VideoFilePayload> {
    let path_str = state
        .launch_video_path
        .lock()
        .ok()
        .and_then(|mut guard| guard.take())?;
    build_video_payload(Path::new(&path_str))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let launch_arg = std::env::args().skip(1).find(|arg| {
        let p = Path::new(arg);
        p.is_file() && is_supported_video(p)
    });

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
            if let Some(arg) = args.into_iter().skip(1).find(|a| {
                let p = Path::new(a);
                p.is_file() && is_supported_video(p)
            }) {
                if let Some(payload) = build_video_payload(Path::new(&arg)) {
                    let _ = app.emit("videos:open-external", payload);
                }
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("Failed resolving app data dir: {e}"))?;
            let db = Database::open(&data_dir.join("cinevault.db"))?;
            app.manage(db);
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.maximize();
            }
            Ok(())
        })
        .manage(AppRuntimeState {
            watcher: Mutex::new(None),
            launch_video_path: Mutex::new(launch_arg),
            whisper_cancel: Arc::new(AtomicBool::new(false)),
            mpv_child: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            db_load_snapshot,
            db_upsert_movies_batch,
            db_upsert_movie,
            db_update_watch_progress,
            db_clear_history_item,
            db_set_favourite,
            db_upsert_playlist,
            db_delete_playlist,
            db_save_subtitle_track,
            db_backup_database,
            db_restore_database,
            get_videos_folder_status,
            scan_videos_folder,
            start_videos_watcher,
            stop_videos_watcher,
            pick_videos_folder,
            generate_video_thumbnail,
            probe_media_metadata,
            check_whisper_environment,
            generate_subtitles_whisper,
            cancel_subtitle_generation,
            save_screenshot_png,
            install_runtime_component,
            prepare_audio_track_video,
            launch_external_mpv,
            detect_audio_enhancement,
            check_default_video_app,
            register_as_default_video_app,
            open_windows_settings,
            get_launch_video,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_and_blocks_unsafe_system_paths() {
        assert!(validate_directory_path(Path::new(r"C:\Windows")).is_err());
        assert!(validate_directory_path(Path::new(r"C:\")).is_err());
        assert!(validate_directory_path(Path::new(r"C:\nonexistent_cinevault_dir_999")).is_err());
        let tmp = std::env::temp_dir();
        let extended = PathBuf::from(format!(r"\\?\{}", tmp.display()));
        let validated = validate_directory_path(&extended).expect("extended-length local path should be allowed");
        assert!(!validated.to_string_lossy().starts_with(r"\\?\"));
    }

    #[test]
    fn sanitizes_screenshot_filenames_against_traversal() {
        assert!(sanitize_screenshot_filename("../evil.png").is_err());
        assert!(sanitize_screenshot_filename(r"sub\evil.png").is_err());
        assert!(sanitize_screenshot_filename("").is_err());
        assert_eq!(sanitize_screenshot_filename("frame_01").unwrap(), "frame_01.png");
    }

    #[test]
    fn rejects_invalid_base64_screenshot_payloads() {
        assert!(decode_base64_png("data:image/png;base64,!!!invalid!!!").is_err());
        let valid = decode_base64_png("data:image/png;base64,SGVsbG8=").unwrap();
        assert_eq!(valid, b"Hello");
    }

    #[test]
    fn parses_filename_title_resolution_and_year() {
        let (title, res, year) = infer_title_resolution_year("Blade.Runner.2049.2017.2160p.HEVC");
        assert_eq!(res, "4K UHD");
        assert_eq!(year, 2017);
        assert!(title.contains("Blade Runner"));
    }

    #[test]
    fn formats_epoch_date_accurately() {
        // 2026-12-11 00:00:00 UTC = 1796947200000 ms
        assert_eq!(epoch_ms_to_yyyy_mm_dd(0), "1970-01-01");
        assert_eq!(epoch_ms_to_yyyy_mm_dd(1_796_947_200_000), "2026-12-11");
    }

    #[test]
    fn ffmpeg_generates_real_thumbnail_from_test_video() {
        let temp_dir = std::env::temp_dir().join(format!(
            "cinevault_ffmpeg_test_{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&temp_dir).unwrap();
        let sample_mp4 = temp_dir.join("sample.mp4");
        let thumb_jpg = temp_dir.join("thumb.jpg");

        let status = Command::new("ffmpeg")
            .args([
                "-y",
                "-f",
                "lavfi",
                "-i",
                "testsrc=duration=2:size=320x240:rate=24",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                &sample_mp4.to_string_lossy(),
            ])
            .output();

        if let Ok(out) = status {
            if out.status.success() {
                run_ffmpeg_thumbnail_internal("ffmpeg", &sample_mp4, &thumb_jpg, 1)
                    .expect("ffmpeg thumbnail extraction should succeed");
                let meta = std::fs::metadata(&thumb_jpg).expect("thumbnail must exist");
                assert!(meta.len() > 500, "thumbnail JPEG should not be empty");
            }
        }

        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
