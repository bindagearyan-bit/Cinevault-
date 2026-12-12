# CineVault v0.1.0 — Clean Installation Test Report

**Installer Tested:** `RELEASE/CineVault_0.1.0_x64-setup.exe` (`8,577,834` bytes)  
**SHA-256:** `B4ADE054D82E0522694BEBDC4CF370DD1AF16EADF908D1C29D4199C6B913F068`  
**Test Method:** NSIS silent install to disposable directory (`%TEMP%\CineVault_QA_Install`), live launch verification, SQLite DB creation check, and silent uninstallation.

| Test Step | Result | Observed Evidence |
|---|---|---|
| NSIS silent installation (`/S /D=...`) | **PASS** | Exit code `0`; installed `cinevault.exe`, `uninstall.exe`, and `_up_\python\transcribe_worker.py`. |
| Installed application launch | **PASS** | `cinevault.exe` launched and remained running (`Installed app running: True`). |
| SQLite database creation on launch | **PASS** | `%APPDATA%\com.cinevault.app\cinevault.db` created automatically (`SQLite DB created on launch: True`). |
| Silent uninstallation (`uninstall.exe /S`) | **PASS** | Exit code `0`; `cinevault.exe` removed (`Exe removed after uninstall: True`). |
| User data preservation on uninstall | **PASS** | `%APPDATA%\com.cinevault.app\cinevault.db` preserved (`User DB preserved after uninstall: True`). |
| Clean Windows 10 VM / non-dev host | **NOT EXECUTED** | Tested on host Windows 11 (`10.0.26300.0`); separate Windows 10 VM unavailable. |
