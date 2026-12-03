import React from "react";
import {
  Captions,
  Heart,
  History,
  Home,
  Library,
  ListVideo,
  PlayCircle,
  Settings,
} from "lucide-react";
import { NavSection } from "../../types/media";
import { CineVaultLogo } from "../brand/CineVaultLogo";

interface SidebarProps {
  activeNav: NavSection;
  compact: boolean;
  counts: {
    library: number;
    continueWatching: number;
    favourites: number;
    playlists: number;
  };
  onNavigate: (section: NavSection) => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  group: "primary" | "tools";
  badge?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  compact,
  counts,
  onNavigate,
}) => {
  const navItems: NavItemConfig[] = [
    { id: "home", label: "Home", icon: Home, group: "primary" },
    {
      id: "library",
      label: "My Library",
      icon: Library,
      group: "primary",
      badge: counts.library,
    },
    {
      id: "continue-watching",
      label: "Continue Watching",
      icon: PlayCircle,
      group: "primary",
      badge: counts.continueWatching,
    },
    { id: "watch-history", label: "Watch History", icon: History, group: "primary" },
    {
      id: "playlists",
      label: "Playlists",
      icon: ListVideo,
      group: "primary",
      badge: counts.playlists,
    },
    {
      id: "favourites",
      label: "Favourites",
      icon: Heart,
      group: "primary",
      badge: counts.favourites,
    },
    { id: "subtitle-studio", label: "Subtitle Studio", icon: Captions, group: "tools" },
    { id: "settings", label: "Settings", icon: Settings, group: "tools" },
  ];

  const primaryItems = navItems.filter((item) => item.group === "primary");
  const toolItems = navItems.filter((item) => item.group === "tools");

  return (
    <aside className={`cv-sidebar ${compact ? "is-compact" : ""}`} aria-label="Main navigation">
      <div className="cv-sidebar-brand">
        <button
          type="button"
          className="cv-brand-btn"
          onClick={() => onNavigate("home")}
          title="CineVault — Your Personal Cinema"
        >
          <CineVaultLogo
            variant={compact ? "symbol" : "horizontal"}
            size={30}
            showTagline={!compact}
          />
        </button>
      </div>

      <nav className="cv-sidebar-nav">
        <div className="cv-nav-group">
          {!compact && <span className="cv-nav-group-label">Collection</span>}
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`cv-nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => onNavigate(item.id)}
                title={item.label}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={18} strokeWidth={1.75} />
                {!compact && <span className="cv-nav-label">{item.label}</span>}
                {!compact && typeof item.badge === "number" && item.badge > 0 && (
                  <span className="cv-nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="cv-nav-group cv-nav-group-bottom">
          {!compact && <span className="cv-nav-group-label">Workspace</span>}
          {toolItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`cv-nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => onNavigate(item.id)}
                title={item.label}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={18} strokeWidth={1.75} />
                {!compact && <span className="cv-nav-label">{item.label}</span>}
              </button>
            );
          })}
        </div>
      </nav>
    </aside>
  );
};
