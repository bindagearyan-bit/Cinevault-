import React, { useEffect, useState } from "react";
import {
  AudioLines,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  FolderPlus,
  Globe,
  Mic,
  Monitor,
  Palette,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  AppSettings,
  AudioEnhancementStatus,
  DefaultAppStatus,
  PermissionState,
  VideosFolderStatus,
  WhisperEnvStatus,
} from "../types/media";
import { CineVaultLogo, CineVaultSymbol } from "../components/brand/CineVaultLogo";
import { TMDB_ATTRIBUTION_TEXT, isTmdbConfigured } from "../services/tmdb";
import {
  checkWhisperEnvironment,
  installRuntimeComponent,
} from "../services/systemBridge";

interface SettingsPageProps {
  settings: AppSettings;
  videosStatus: VideosFolderStatus | null;
  micState: PermissionState;
  micDeviceLabel?: string;
  audioStatus: AudioEnhancementStatus | null;
  defaultAppStatus: DefaultAppStatus | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onPreviewSplash: () => void;
  onOpenPermissionsModal: () => void;
  onGrantVideosAccess: () => void;
  onChangeVideosFolder: () => void;
  onRequestMicrophone: () => void;
  onRegisterDefaultPlayer: () => void;
  onOpenWindowsSettings: (target: "videos" | "microphone" | "sound" | "defaultapps") => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  videosStatus,
  micState,
  micDeviceLabel,
  audioStatus,
  defaultAppStatus,
  onUpdateSettings,
  onPreviewSplash,
  onOpenPermissionsModal,
  onGrantVideosAccess,
  onChangeVideosFolder,
  onRequestMicrophone,
  onRegisterDefaultPlayer,
  onOpenWindowsSettings,
}) => {
  const [newFolder, setNewFolder] = useState("");
  const [runtimeEnv, setRuntimeEnv] = useState<WhisperEnvStatus | null>(null);
  const [installingComponent, setInstallingComponent] = useState<string | null>(null);
  const [runtimeMessage, setRuntimeMessage] = useState<string | null>(null);
  const tmdbReady = isTmdbConfigured({ apiKey: settings.tmdbApiKey });

  const refreshRuntimeEnv = async () => {
    const status = await checkWhisperEnvironment();
    setRuntimeEnv(status);
  };

  useEffect(() => {
    void refreshRuntimeEnv();
  }, []);

  const handleInstallRuntime = async (component: "faster-whisper" | "mpv") => {
    setInstallingComponent(component);
    setRuntimeMessage(null);
    try {
      const msg = await installRuntimeComponent(component);
      setRuntimeMessage(msg);
      await refreshRuntimeEnv();
    } catch (err) {
      setRuntimeMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setInstallingComponent(null);
    }
  };

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolder.trim();
    if (!cleaned || settings.libraryFolders.includes(cleaned)) return;
    onUpdateSettings({
      libraryFolders: [...settings.libraryFolders, cleaned],
    });
    setNewFolder("");
  };

  const handleRemoveFolder = (folder: string) => {
    onUpdateSettings({
      libraryFolders: settings.libraryFolders.filter((f) => f !== folder),
    });
  };

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div>
          <h1 className="cv-page-title">Settings</h1>
          <p className="cv-page-subtitle">
            Configure Windows permissions, live Videos sync, DTS:X Ultra audio, default
            player association, and TMDB readiness
          </p>
        </div>

        <button
          type="button"
          className="cv-btn-primary"
          onClick={onOpenPermissionsModal}
        >
          <ShieldCheck size={16} strokeWidth={1.9} />
          <span>Permissions Setup</span>
        </button>
      </div>

      <div className="cv-settings-grid">
        {/* Windows Permissions, Videos Watcher & Default Player */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <ShieldCheck size={17} strokeWidth={1.8} />
            <h2>Windows Permissions & Default Player</h2>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Videos Folder Live Sync</h3>
              <p>
                {videosStatus?.path ?? "C:\\Users\\...\\Videos"} ·{" "}
                {settings.videosAccessGranted && videosStatus?.readable
                  ? `Watching silently (${videosStatus.videoCount} videos)`
                  : "Access not yet granted"}
              </p>
            </div>
            <div className="cv-setting-actions">
              <button
                type="button"
                className="cv-btn-secondary cv-btn-sm"
                onClick={onChangeVideosFolder}
              >
                <FolderOpen size={14} strokeWidth={1.8} />
                <span>Folder</span>
              </button>
              <button
                type="button"
                className="cv-btn-primary cv-btn-sm"
                onClick={onGrantVideosAccess}
              >
                <span>{settings.videosAccessGranted ? "Re-scan" : "Grant Access"}</span>
              </button>
            </div>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Microphone Access</h3>
              <p>
                Status: {micState}
                {micDeviceLabel ? ` (${micDeviceLabel})` : ""}
              </p>
            </div>
            <div className="cv-setting-actions">
              <button
                type="button"
                className="cv-btn-secondary cv-btn-sm"
                onClick={onRequestMicrophone}
              >
                <Mic size={14} strokeWidth={1.8} />
                <span>{micState === "granted" ? "Verified" : "Allow"}</span>
              </button>
              <button
                type="button"
                className="cv-icon-btn"
                onClick={() => onOpenWindowsSettings("microphone")}
                title="Open Windows Microphone Privacy Settings"
                aria-label="Open Windows Microphone Privacy Settings"
              >
                <ExternalLink size={14} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Default Windows Video App</h3>
              <p>
                {defaultAppStatus?.isDefaultMp4 || defaultAppStatus?.isDefaultMkv
                  ? "CineVault is set as default for video playback"
                  : defaultAppStatus?.isRegistered
                    ? "Registered in Windows — confirm in Default Apps"
                    : "Register CineVault for MP4, MKV, MOV, AVI, WEBM"}
              </p>
            </div>
            <button
              type="button"
              className="cv-btn-primary cv-btn-sm"
              onClick={onRegisterDefaultPlayer}
            >
              <span>Set as Default</span>
            </button>
          </div>
        </section>

        {/* DTS:X Ultra & Audio Pipeline */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <AudioLines size={17} strokeWidth={1.8} />
            <h2>DTS:X Ultra & Spatial Sound</h2>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>DTS:X Ultra Sound Enhancement</h3>
              <p>
                Route audio through CineVault spatial enhancement & Windows DTS:X Ultra
                pipeline.
              </p>
            </div>
            <label className="cv-switch">
              <input
                type="checkbox"
                checked={settings.dtsXUltraEnabled}
                onChange={(e) =>
                  onUpdateSettings({ dtsXUltraEnabled: e.target.checked })
                }
              />
              <span className="cv-switch-track" />
            </label>
          </div>

          <div className="cv-attribution-box">
            <AudioLines size={16} strokeWidth={1.8} />
            <p>
              <strong>Active Output:</strong>{" "}
              {audioStatus?.activeRenderDevice ?? "System Default Audio Output"} ·{" "}
              {audioStatus?.dtsXUltraInstalled
                ? `DTS:X Ultra APO detected (${audioStatus.dtsPackageName})`
                : "DTS:X Ultra OEM package not detected on host — Windows Spatial Sound fallback ready."}
            </p>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Windows Spatial Sound Settings</h3>
              <p>Verify device format, DTS:X Ultra, or Windows Sonic in Sound settings.</p>
            </div>
            <button
              type="button"
              className="cv-btn-secondary cv-btn-sm"
              onClick={() => onOpenWindowsSettings("sound")}
            >
              <ExternalLink size={14} strokeWidth={1.8} />
              <span>Open Sound Settings</span>
            </button>
          </div>
        </section>

        {/* Appearance & Startup */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <Monitor size={17} strokeWidth={1.8} />
            <h2>Appearance & Desktop Startup</h2>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Startup Splash Screen</h3>
              <p>Show the CineVault launch screen briefly when opening the desktop app.</p>
            </div>
            <div className="cv-setting-actions">
              <button
                type="button"
                className="cv-btn-secondary cv-btn-sm"
                onClick={onPreviewSplash}
              >
                Preview Splash
              </button>
              <label className="cv-switch">
                <input
                  type="checkbox"
                  checked={settings.showSplashOnLaunch}
                  onChange={(e) =>
                    onUpdateSettings({ showSplashOnLaunch: e.target.checked })
                  }
                />
                <span className="cv-switch-track" />
              </label>
            </div>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Compact Navigation Rail</h3>
              <p>Collapse the permanent sidebar to icon-only mode for smaller windows.</p>
            </div>
            <label className="cv-switch">
              <input
                type="checkbox"
                checked={settings.compactSidebar}
                onChange={(e) => onUpdateSettings({ compactSidebar: e.target.checked })}
              />
              <span className="cv-switch-track" />
            </label>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Hardware Video Acceleration</h3>
              <p>Prefer Direct3D11 / DXVA2 decoding when playback engine is enabled.</p>
            </div>
            <label className="cv-switch">
              <input
                type="checkbox"
                checked={settings.hardwareAcceleration}
                onChange={(e) =>
                  onUpdateSettings({ hardwareAcceleration: e.target.checked })
                }
              />
              <span className="cv-switch-track" />
            </label>
          </div>
        </section>

        {/* FFmpeg & Local Library */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <Film size={17} strokeWidth={1.8} />
            <h2>Library & FFmpeg Thumbnails</h2>
          </div>

          <div className="cv-field-stack">
            <label className="cv-field-label" htmlFor="ffmpeg-path">
              FFmpeg Executable Path (for local video thumbnail generation)
            </label>
            <input
              id="ffmpeg-path"
              type="text"
              className="cv-input"
              value={settings.ffmpegPath}
              onChange={(e) => onUpdateSettings({ ffmpegPath: e.target.value })}
            />
          </div>

          <div className="cv-field-stack">
            <div className="cv-field-row">
              <label className="cv-field-label" htmlFor="ffmpeg-offset">
                Keyframe Extraction Offset
              </label>
              <span className="cv-chip">{settings.ffmpegThumbnailOffsetPercent}%</span>
            </div>
            <input
              id="ffmpeg-offset"
              type="range"
              min={5}
              max={50}
              value={settings.ffmpegThumbnailOffsetPercent}
              onChange={(e) =>
                onUpdateSettings({
                  ffmpegThumbnailOffsetPercent: Number(e.target.value),
                })
              }
              className="cv-range-slider"
            />
          </div>

          <div className="cv-field-stack">
            <span className="cv-field-label">Indexed Media Folders</span>
            <div className="cv-folder-list">
              {settings.libraryFolders.map((folder) => (
                <div key={folder} className="cv-folder-item">
                  <span>{folder}</span>
                  <button
                    type="button"
                    className="cv-icon-btn"
                    onClick={() => handleRemoveFolder(folder)}
                    aria-label={`Remove ${folder}`}
                  >
                    <Trash2 size={14} strokeWidth={1.8} />
                  </button>
                </div>
              ))}
            </div>
            <form className="cv-folder-form" onSubmit={handleAddFolder}>
              <input
                type="text"
                className="cv-input"
                placeholder="Add folder path (e.g. E:\Movies)"
                value={newFolder}
                onChange={(e) => setNewFolder(e.target.value)}
              />
              <button type="submit" className="cv-btn-secondary">
                <FolderPlus size={15} strokeWidth={1.8} />
                <span>Add</span>
              </button>
            </form>
          </div>
        </section>

        {/* TMDB Integration Readiness */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <Globe size={17} strokeWidth={1.8} />
            <h2>TMDB Metadata Integration</h2>
          </div>

          <div className="cv-field-stack">
            <div className="cv-field-row">
              <label className="cv-field-label" htmlFor="tmdb-key">
                TMDB API Read Key (v3 / v4)
              </label>
              <span className={`cv-chip ${tmdbReady ? "is-accent" : ""}`}>
                {tmdbReady ? "Configured" : "Not configured"}
              </span>
            </div>
            <input
              id="tmdb-key"
              type="password"
              className="cv-input"
              placeholder="Enter TMDB API key for Phase 2 metadata enrichment"
              value={settings.tmdbApiKey}
              onChange={(e) => onUpdateSettings({ tmdbApiKey: e.target.value })}
            />
          </div>

          <div className="cv-field-stack">
            <label className="cv-field-label" htmlFor="tmdb-lang">
              Metadata Language
            </label>
            <select
              id="tmdb-lang"
              className="cv-select"
              value={settings.tmdbLanguage}
              onChange={(e) => onUpdateSettings({ tmdbLanguage: e.target.value })}
            >
              <option value="en-US">English (en-US)</option>
              <option value="en-GB">English UK (en-GB)</option>
              <option value="ja-JP">Japanese (ja-JP)</option>
              <option value="fr-FR">French (fr-FR)</option>
              <option value="de-DE">German (de-DE)</option>
            </select>
          </div>

          <div className="cv-attribution-box">
            <CheckCircle2 size={16} strokeWidth={1.8} />
            <p>{TMDB_ATTRIBUTION_TEXT}</p>
          </div>
        </section>

        {/* Brand Identity & System */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <Palette size={17} strokeWidth={1.8} />
            <h2>CineVault Brand Identity System</h2>
          </div>

          <p className="cv-brand-desc">
            Original geometric vector identity applied consistently across the splash
            screen, sidebar, player, Subtitle Studio, Windows taskbar, and installer.
          </p>

          <div className="cv-brand-showcase">
            <div className="cv-brand-swatch is-dark">
              <span className="cv-swatch-label">Primary Dark</span>
              <CineVaultLogo variant="horizontal" size={26} />
            </div>

            <div className="cv-brand-swatch is-light">
              <span className="cv-swatch-label">Light Surface</span>
              <CineVaultLogo variant="horizontal-light" size={26} />
            </div>

            <div className="cv-brand-swatch is-dark">
              <span className="cv-swatch-label">Standalone Symbol</span>
              <CineVaultSymbol size={34} />
            </div>

            <div className="cv-brand-swatch is-dark">
              <span className="cv-swatch-label">Monochrome</span>
              <CineVaultLogo variant="monochrome" size={24} />
            </div>
          </div>

          <div className="cv-runtime-footer">
            <Cpu size={14} strokeWidth={1.8} />
            <span>CineVault Desktop v0.1.0 · Tauri 2 + React + TypeScript</span>
          </div>
        </section>

        {/* Runtime Health & Optional Components */}
        <section className="cv-settings-card">
          <div className="cv-settings-card-head">
            <Cpu size={17} strokeWidth={1.8} />
            <h2>Runtime Engines & Acceleration</h2>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>MPV Player (MKV / HEVC / 5.1)</h3>
              <p>
                {runtimeEnv?.mpvAvailable
                  ? "Detected and ready for external high-bitrate playback"
                  : "Not detected on host — install via Winget"}
              </p>
            </div>
            <div className="cv-setting-actions">
              {!runtimeEnv?.mpvAvailable && (
                <button
                  type="button"
                  className="cv-btn-primary cv-btn-sm"
                  disabled={installingComponent !== null}
                  onClick={() => void handleInstallRuntime("mpv")}
                >
                  <Download size={13} strokeWidth={1.8} />
                  <span>{installingComponent === "mpv" ? "Installing..." : "Install"}</span>
                </button>
              )}
              <span className={`cv-chip ${runtimeEnv?.mpvAvailable ? "is-accent" : ""}`}>
                {runtimeEnv?.mpvAvailable ? "Ready" : "Missing"}
              </span>
            </div>
          </div>

          <div className="cv-setting-row">
            <div>
              <h3>Faster-Whisper AI Subtitles</h3>
              <p>
                {runtimeEnv?.fasterWhisperInstalled
                  ? runtimeEnv.cudaAvailable
                    ? "Installed · CUDA GPU Acceleration Active"
                    : "Installed · CPU int8 Mode"
                  : runtimeEnv?.message ?? "Checking Python environment..."}
              </p>
            </div>
            <div className="cv-setting-actions">
              {!runtimeEnv?.fasterWhisperInstalled && (
                <button
                  type="button"
                  className="cv-btn-primary cv-btn-sm"
                  disabled={installingComponent !== null}
                  onClick={() => void handleInstallRuntime("faster-whisper")}
                >
                  <Download size={13} strokeWidth={1.8} />
                  <span>
                    {installingComponent === "faster-whisper" ? "Installing..." : "Install"}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="cv-icon-btn"
                onClick={() => void refreshRuntimeEnv()}
                title="Refresh Runtime Status"
                aria-label="Refresh Runtime Status"
              >
                <RefreshCw size={14} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {runtimeMessage && <div className="cv-inline-banner">{runtimeMessage}</div>}
        </section>
      </div>
    </div>
  );
};
