import React, { useMemo } from "react";
import { History, Play, Trash2 } from "lucide-react";
import { MovieItem, NavSection } from "../types/media";
import { ArtworkImage } from "../components/common/ArtworkImage";
import { formatDuration } from "../components/common/MovieCard";

interface WatchHistoryPageProps {
  movies: MovieItem[];
  searchQuery: string;
  onPlay: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onRemoveHistoryItem: (movieId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const WatchHistoryPage: React.FC<WatchHistoryPageProps> = ({
  movies,
  searchQuery,
  onPlay,
  onSelectMovie,
  onRemoveHistoryItem,
  onNavigate,
}) => {
  const historyItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies
      .filter((m) => {
        if (!m.lastWatchedAt) return false;
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.lastWatchedAt ?? "").localeCompare(a.lastWatchedAt ?? ""));
  }, [movies, searchQuery]);

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div>
          <h1 className="cv-page-title">Watch History</h1>
          <p className="cv-page-subtitle">
            Chronological log of recent screening sessions
          </p>
        </div>
      </div>

      {historyItems.length === 0 ? (
        <div className="cv-empty-state">
          <History size={28} strokeWidth={1.6} />
          <h3>No watch history recorded</h3>
          <p>Films you launch in CineVault will appear here with timestamps.</p>
          <button
            type="button"
            className="cv-btn-primary"
            onClick={() => onNavigate("library")}
          >
            Explore Library
          </button>
        </div>
      ) : (
        <div className="cv-list-table">
          {historyItems.map((movie) => (
            <div key={movie.id} className="cv-list-row">
              <div className="cv-list-thumb">
                <ArtworkImage
                  src={movie.posterUrl}
                  alt={movie.title}
                  className="cv-list-img"
                  placeholderLabel={movie.videoSpec.container}
                />
              </div>

              <div className="cv-list-main" onClick={() => onSelectMovie(movie)}>
                <h3 className="cv-list-title">{movie.title}</h3>
                <p className="cv-list-meta">
                  {movie.watchedMinutes ? `${movie.watchedMinutes}m watched · ` : ""}
                  {formatDuration(movie.runtimeMinutes)} · {movie.videoSpec.resolution}
                </p>
              </div>

              <div className="cv-list-specs">
                <span className="cv-chip">
                  {movie.progressPercent && movie.progressPercent < 100
                    ? `${movie.progressPercent}% watched`
                    : "Completed"}
                </span>
              </div>

              <div className="cv-list-actions">
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-sm"
                  onClick={() => onPlay(movie)}
                >
                  <Play size={13} strokeWidth={2.1} fill="currentColor" />
                  <span>Watch Again</span>
                </button>
                <button
                  type="button"
                  className="cv-icon-btn"
                  onClick={() => onRemoveHistoryItem(movie.id)}
                  title="Remove from Watch History"
                  aria-label={`Remove ${movie.title} from history`}
                >
                  <Trash2 size={15} strokeWidth={1.8} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
