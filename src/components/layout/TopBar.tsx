import React, { useEffect, useRef } from "react";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { NavSection } from "../../types/media";

interface TopBarProps {
  activeNav: NavSection;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  compactSidebar: boolean;
  onToggleCompactSidebar: () => void;
  onOpenSettings: () => void;
  onOpenPermissions: () => void;
  videosSyncActive: boolean;
  matchingCount: number;
}

const SECTION_LABELS: Record<NavSection, string> = {
  home: "Home",
  library: "My Library",
  "continue-watching": "Continue Watching",
  "watch-history": "Watch History",
  playlists: "Playlists",
  favourites: "Favourites",
  "subtitle-studio": "Subtitle Studio",
  settings: "Settings",
};

export const TopBar: React.FC<TopBarProps> = ({
  activeNav,
  searchQuery,
  onSearchChange,
  compactSidebar,
  onToggleCompactSidebar,
  onOpenSettings,
  onOpenPermissions,
  videosSyncActive,
  matchingCount,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="cv-topbar">
      <div className="cv-topbar-left">
        <button
          type="button"
          className="cv-icon-btn"
          onClick={onToggleCompactSidebar}
          title={compactSidebar ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={compactSidebar ? "Expand sidebar" : "Collapse sidebar"}
        >
          {compactSidebar ? (
            <PanelLeftOpen size={17} strokeWidth={1.75} />
          ) : (
            <PanelLeftClose size={17} strokeWidth={1.75} />
          )}
        </button>

        <div className="cv-breadcrumb">
          <span className="cv-breadcrumb-root">CineVault</span>
          <span className="cv-breadcrumb-sep">/</span>
          <span className="cv-breadcrumb-current">{SECTION_LABELS[activeNav]}</span>
        </div>
      </div>

      <div className="cv-search-wrap">
        <Search size={16} strokeWidth={1.75} className="cv-search-icon" />
        <input
          ref={inputRef}
          type="text"
          className="cv-search-input"
          placeholder="Search titles, directors, genres, or codecs..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search CineVault collection"
        />
        {searchQuery ? (
          <button
            type="button"
            className="cv-search-clear"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
          >
            <X size={14} strokeWidth={2} />
          </button>
        ) : (
          <kbd className="cv-kbd">Ctrl K</kbd>
        )}
      </div>

      <div className="cv-topbar-right">
        {searchQuery.trim().length > 0 && (
          <span className="cv-status-pill">
            {matchingCount} {matchingCount === 1 ? "match" : "matches"}
          </span>
        )}
        {videosSyncActive && (
          <span
            className="cv-sync-pill"
            title="Real-time Videos folder watcher active (silent auto-import)"
          >
            <span className="cv-sync-dot" />
            <span>Live Sync</span>
          </span>
        )}
        <button
          type="button"
          className="cv-icon-btn"
          onClick={onOpenPermissions}
          title="Permissions, Audio & Default App"
          aria-label="System Permissions and Default App"
        >
          <ShieldCheck size={17} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className={`cv-icon-btn ${activeNav === "settings" ? "is-active" : ""}`}
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Open Settings"
        >
          <Settings size={17} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
};
