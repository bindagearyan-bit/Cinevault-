# CineVault v0.1.0 — Installation & Usage Guide

## System Requirements
- **OS:** Windows 10 or Windows 11 (64-bit)
- **WebView2:** Microsoft Edge WebView2 Runtime (pre-installed on Windows 11)
- **Optional Runtimes for Extended Features:**
  - **FFmpeg** (`winget install Gyan.FFmpeg`) — local video thumbnail & stream probing
  - **MPV** (`winget install shinchiro.mpv`) — external playback for MKV/HEVC/AVI streams
  - **Python 3 + Faster-Whisper** (`pip install faster-whisper`) — local AI subtitle generation

## Installation
1. Double-click `CineVault_0.1.0_x64-setup.exe` (located in `RELEASE/`).
2. Follow the NSIS setup wizard to install CineVault for your user account.
3. Launch **CineVault** from the Start Menu or Desktop shortcut.

## First-Run Setup
1. On first launch, the **System Access & Preferences** dialog opens automatically:
   - Grant **Videos Folder Access** to enable silent real-time indexing of new videos.
   - Optionally allow **Microphone Access** and **DTS:X Ultra Enhancement**.
   - Click **Set as Default Video App** to open Windows Default Apps and assign `.mp4`/`.mkv`/`.mov` to CineVault.
2. All library data, watch history, playlists, and subtitle edits are stored in `%APPDATA%\com.cinevault.app\cinevault.db` and preserved during normal uninstallation.
