import React, { useMemo } from "react";
import { CheckCircle2, PlayCircle, RotateCcw } from "lucide-react";
import { MovieItem, NavSection } from "../types/media";
import { MovieCard } from "../components/common/MovieCard";

interface ContinueWatchingPageProps {
  movies: MovieItem[];
  searchQuery: string;
  onPlay: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onToggleFavourite: (movieId: string) => void;
  onUpdateProgress: (movieId: string, progressPercent: number) => void;
  onNavigate: (section: NavSection) => void;
}

export const ContinueWatchingPage: React.FC<ContinueWatchingPageProps> = ({
  movies,
  searchQuery,
  onPlay,
  onSelectMovie,
  onToggleFavourite,
  onUpdateProgress,
  onNavigate,
}) => {
  const inProgress = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies
      .filter((m) => {
        const hasProgress =
          typeof m.progressPercent === "number" &&
          m.progressPercent > 0 &&
          m.progressPercent < 100;
        if (!hasProgress) return false;
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.genres.some((g) => g.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.lastWatchedAt ?? "").localeCompare(a.lastWatchedAt ?? ""));
  }, [movies, searchQuery]);

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div>
          <h1 className="cv-page-title">Continue Watching</h1>
          <p className="cv-page-subtitle">
            Resume partially watched films or manage your active playback queue
          </p>
        </div>
      </div>

      {inProgress.length === 0 ? (
        <div className="cv-empty-state">
          <PlayCircle size={28} strokeWidth={1.6} />
          <h3>Nothing currently in progress</h3>
          <p>Start a movie from your library to track resume timestamps here.</p>
          <button
            type="button"
            className="cv-btn-primary"
            onClick={() => onNavigate("library")}
          >
            Browse My Library
          </button>
        </div>
      ) : (
        <div className="cv-continue-grid">
          {inProgress.map((movie) => (
            <div key={movie.id} className="cv-continue-stack">
              <MovieCard
                movie={movie}
                variant="continue"
                onPlay={onPlay}
                onSelect={onSelectMovie}
                onToggleFavourite={onToggleFavourite}
              />
              <div className="cv-continue-controls">
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-xs"
                  onClick={() => onUpdateProgress(movie.id, 100)}
                >
                  <CheckCircle2 size={13} strokeWidth={1.8} />
                  <span>Mark Finished</span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-xs"
                  onClick={() => onUpdateProgress(movie.id, 0)}
                >
                  <RotateCcw size={13} strokeWidth={1.8} />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
