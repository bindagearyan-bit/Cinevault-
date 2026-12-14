import React from "react";
import {
  AudioLines,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  Mic,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  AudioEnhancementStatus,
  DefaultAppStatus,
  PermissionState,
  VideosFolderStatus,
} from "../../types/media";
import { CineVaultSymbol } from "../brand/CineVaultLogo";

interface SystemPermissionsModalProps {
  open: boolean;
  videosStatus: VideosFolderStatus | null;
  videosAccessGranted: boolean;
  micState: PermissionState;
  micDeviceLabel?: string;
  micError?: string | null;
  audioStatus: AudioEnhancementStatus | null;
  dtsXUltraEnabled: boolean;
  defaultAppStatus: DefaultAppStatus | null;
  onGrantVideosAccess: () => void;
  onChangeVideosFolder: () => void;
  onRequestMicrophone: () => void;
  onToggleDtsXUltra: (enabled: boolean) => void;
  onRegisterDefaultPlayer: () => void;
  onOpenWindowsSettings: (target: "videos" | "microphone" | "sound" | "defaultapps") => void;
  onClose: () => void;
}

export const SystemPermissionsModal: React.FC<SystemPermissionsModalProps> = ({
  open,
  videosStatus,
  videosAccessGranted,
  micState,
  micDeviceLabel,
  micError,
  audioStatus,
  dtsXUltraEnabled,
  defaultAppStatus,
  onGrantVideosAccess,
  onChangeVideosFolder,
  onRequestMicrophone,
  onToggleDtsXUltra,
  onRegisterDefaultPlayer,
  onOpenWindowsSettings,
  onClose,
}) => {
  const [micVerifiedMsg, setMicVerifiedMsg] = React.useState<string | null>(null);
  const [micTesting, setMicTesting] = React.useState(false);

  React.useEffect(() => {
    if (!micTesting) return;
    if (micError) {
      setMicVerifiedMsg(null);
      setMicTesting(false);
    } else if (micState === "granted") {
      setMicVerifiedMsg(
        `Verified active: ${micDeviceLabel || "Default Windows Microphone"}`,
      );
      setMicTesting(false);
    }
  }, [micTesting, micState, micDeviceLabel, micError]);
  if (!open) return null;

  const isAnyDefault =
    Boolean(defaultAppStatus?.isDefaultMp4) ||
    Boolean(defaultAppStatus?.isDefaultMkv) ||
    Boolean(defaultAppStatus?.isDefaultMov);

  return (
    <div
      className="cv-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="CineVault System Permissions and Audio Setup"
    >
      <div className="cv-modal-panel cv-perm-modal">
        <button
          type="button"
          className="cv-modal-close"
          onClick={onClose}
          aria-label="Close permissions setup"
        >
          <X size={18} strokeWidth={1.9} />
        </button>

        <div className="cv-perm-header">
          <div className="cv-perm-brand">
            <CineVaultSymbol size={30} />
            <div>
              <h2 className="cv-perm-title">CineVault System Access & Preferences</h2>
              <p className="cv-perm-subtitle">
                Grant folder, audio, and Windows default player permissions to connect your
                personal cinema library.
              </p>
            </div>
          </div>
        </div>

        <div className="cv-perm-list">
          {/* 1. Videos Folder Access */}
          <div className="cv-perm-card">
            <div className="cv-perm-card-icon">
              <FolderOpen size={20} strokeWidth={1.8} />
            </div>
            <div className="cv-perm-card-body">
              <div className="cv-perm-card-top">
                <h3>Videos Folder Access & Live Sync</h3>
                <span
                  className={`cv-chip ${
                    videosAccessGranted && videosStatus?.readable ? "is-accent" : ""
                  }`}
                >
                  {videosAccessGranted && videosStatus?.readable
                    ? "Active · Real-Time Sync"
                    : "Permission Needed"}
                </span>
              </div>
              <p>
                Automatically index movies from your Windows Videos folder and add new
                videos silently in a fraction of a second as soon as they appear.
              </p>
              <div className="cv-perm-meta">
                <code>{videosStatus?.path ?? "C:\\Users\\...\\Videos"}</code>
                {videosStatus?.readable && (
                  <span>{videosStatus.videoCount} video files detected</span>
                )}
              </div>
              {videosStatus?.error && (
                <p className="cv-perm-warn">{videosStatus.error}</p>
              )}
              <div className="cv-perm-actions">
                <button
                  type="button"
                  className="cv-btn-primary cv-btn-sm"
                  onClick={onGrantVideosAccess}
                >
                  <CheckCircle2 size={14} strokeWidth={2} />
                  <span>
                    {videosAccessGranted
                      ? "Re-scan & Keep Syncing"
                      : "Allow Videos Folder Access"}
                  </span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={onChangeVideosFolder}
                >
                  <span>Choose Folder...</span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={() => onOpenWindowsSettings("videos")}
                >
                  <ExternalLink size={13} strokeWidth={1.8} />
                  <span>Windows Privacy</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2. Microphone Permission */}
          <div className="cv-perm-card">
            <div className="cv-perm-card-icon">
              <Mic size={20} strokeWidth={1.8} />
            </div>
            <div className="cv-perm-card-body">
              <div className="cv-perm-card-top">
                <h3>Microphone Access</h3>
                <span className={`cv-chip ${micState === "granted" ? "is-accent" : ""}`}>
                  {micState === "granted"
                    ? "Granted"
                    : micState === "denied"
                      ? "Blocked"
                      : "Prompt Ready"}
                </span>
              </div>
              <p>
                Used for voice title search and room acoustic calibration. CineVault stops
                audio capture immediately when not calibrating.
              </p>
              {micDeviceLabel && (
                <div className="cv-perm-meta">
                  <span>Device: {micDeviceLabel}</span>
                </div>
              )}
              {micError && <p className="cv-perm-warn">{micError}</p>}
              {micVerifiedMsg && !micError && (
                <p className="cv-perm-meta" style={{ color: "#A78BFA" }}>
                  {micVerifiedMsg}
                </p>
              )}
              <div className="cv-perm-actions">
                <button
                  type="button"
                  className="cv-btn-primary cv-btn-sm"
                  onClick={() => {
                    setMicTesting(true);
                    setMicVerifiedMsg("Testing microphone access...");
                    onRequestMicrophone();
                  }}
                >
                  <Mic size={14} strokeWidth={2} />
                  <span>
                    {micState === "granted" ? "Verify Microphone" : "Allow Microphone"}
                  </span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={() => onOpenWindowsSettings("microphone")}
                >
                  <ExternalLink size={13} strokeWidth={1.8} />
                  <span>Windows Privacy</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. DTS:X Ultra Sound Enhancement */}
          <div className="cv-perm-card">
            <div className="cv-perm-card-icon">
              <AudioLines size={20} strokeWidth={1.8} />
            </div>
            <div className="cv-perm-card-body">
              <div className="cv-perm-card-top">
                <h3>DTS:X Ultra Sound Enhancement</h3>
                <span className={`cv-chip ${dtsXUltraEnabled ? "is-accent" : ""}`}>
                  {dtsXUltraEnabled ? "Profile Enabled" : "Standard Stereo"}
                </span>
              </div>
              <p>
                Enable CineVault spatial audio enhancement and route playback through your
                Windows DTS:X Ultra / Spatial Sound audio endpoint when available.
              </p>
              <div className="cv-perm-meta">
                <span>
                  Output: {audioStatus?.activeRenderDevice ?? "System Default Audio Output"}
                </span>
                <span>
                  {audioStatus?.dtsXUltraInstalled
                    ? `DTS Detected (${audioStatus.dtsPackageName})`
                    : "DTS:X Ultra APO not detected on host — using Windows Spatial pipeline"}
                </span>
              </div>
              <div className="cv-perm-actions">
                <button
                  type="button"
                  className={dtsXUltraEnabled ? "cv-btn-secondary cv-btn-sm" : "cv-btn-primary cv-btn-sm"}
                  onClick={() => onToggleDtsXUltra(!dtsXUltraEnabled)}
                >
                  <AudioLines size={14} strokeWidth={2} />
                  <span>
                    {dtsXUltraEnabled
                      ? "DTS:X Ultra Enhancement On"
                      : "Allow DTS:X Ultra Enhancement"}
                  </span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={() => onOpenWindowsSettings("sound")}
                >
                  <ExternalLink size={13} strokeWidth={1.8} />
                  <span>Windows Sound Settings</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4. Default Video Player */}
          <div className="cv-perm-card">
            <div className="cv-perm-card-icon">
              <FileCheck2 size={20} strokeWidth={1.8} />
            </div>
            <div className="cv-perm-card-body">
              <div className="cv-perm-card-top">
                <h3>Default Windows Video Player</h3>
                <span
                  className={`cv-chip ${
                    isAnyDefault || defaultAppStatus?.isRegistered ? "is-accent" : ""
                  }`}
                >
                  {isAnyDefault
                    ? "Default Active"
                    : defaultAppStatus?.isRegistered
                      ? "Registered in Windows"
                      : "Not Registered"}
                </span>
              </div>
              <p>
                Register CineVault in Windows for MP4, MKV, MOV, AVI, WEBM, and WMV files,
                and open Windows Default Apps to confirm CineVault as your default player.
              </p>
              <div className="cv-perm-meta">
                <span>
                  .mp4: {defaultAppStatus?.isDefaultMp4 ? "CineVault" : defaultAppStatus?.currentMp4Progid ?? "Other"}
                </span>
                <span>
                  .mkv: {defaultAppStatus?.isDefaultMkv ? "CineVault" : "Not default"}
                </span>
              </div>
              <div className="cv-perm-actions">
                <button
                  type="button"
                  className="cv-btn-primary cv-btn-sm"
                  onClick={onRegisterDefaultPlayer}
                >
                  <ShieldCheck size={14} strokeWidth={2} />
                  <span>Set as Default Video App</span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={() => onOpenWindowsSettings("defaultapps")}
                >
                  <ExternalLink size={13} strokeWidth={1.8} />
                  <span>Open Default Apps</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="cv-perm-footer">
          <span className="cv-perm-footer-note">
            New videos added to your Videos folder are indexed silently in real time
            without notifications.
          </span>
          <button type="button" className="cv-btn-primary" onClick={onClose}>
            Done & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
