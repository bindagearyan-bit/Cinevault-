import React from "react";
import { Clock, Heart, Info, Play } from "lucide-react";
import { MovieItem } from "../../types/media";
import { ArtworkImage } from "./ArtworkImage";

interface MovieCardProps {
  movie: MovieItem;
  variant?: "poster" | "continue";
  subtitleMeta?: string;
  onPlay: (movie: MovieItem) => void;
  onSelect: (movie: MovieItem) => void;
  onToggleFavourite: (movieId: string) => void;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function getRemainingLabel(movie: MovieItem): string {
  const progress = movie.progressPercent ?? 0;
  const remaining = Math.max(
    1,
    Math.round(movie.runtimeMinutes * (1 - progress / 100)),
  );
  return `${formatDuration(remaining)} left`;
}

export const MovieCard: React.FC<MovieCardProps> = ({
  movie,
  variant = "poster",
  subtitleMeta,
  onPlay,
  onSelect,
  onToggleFavourite,
}) => {
  if (variant === "continue") {
    const progress = movie.progressPercent ?? 0;

    return (
      <article className="cv-continue-card">
        <div
          className="cv-continue-thumb"
          onClick={() => onPlay(movie)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onPlay(movie);
            }
          }}
        >
          <ArtworkImage
            src={movie.backdropUrl ?? movie.posterUrl}
            alt={movie.title}
            className="cv-continue-img"
            placeholderLabel={movie.videoSpec.container}
            subtitle={movie.ffmpegThumbnailPending ? "FFmpeg thumbnail pending" : "Local frame"}
          />
          <div className="cv-continue-overlay">
            <span className="cv-play-chip">
              <Play size={14} strokeWidth={2.2} fill="currentColor" />
              <span>Resume</span>
            </span>
          </div>
          <span className="cv-res-badge">{movie.videoSpec.resolution}</span>
        </div>

        <div className="cv-continue-body">
          <div className="cv-continue-title-row">
            <h3
              className="cv-card-title"
              title={movie.title}
              onClick={() => onSelect(movie)}
            >
              {movie.title}
            </h3>
            <button
              type="button"
              className={`cv-icon-action ${movie.isFavourite ? "is-fav" : ""}`}
              onClick={() => onToggleFavourite(movie.id)}
              title={movie.isFavourite ? "Remove from Favourites" : "Add to Favourites"}
              aria-label={movie.isFavourite ? "Remove from Favourites" : "Add to Favourites"}
            >
              <Heart
                size={15}
                strokeWidth={1.9}
                fill={movie.isFavourite ? "currentColor" : "none"}
              />
            </button>
          </div>

          <div className="cv-progress-meta">
            <span className="cv-progress-pct">{progress}% watched</span>
            <span className="cv-progress-rem">
              <Clock size={12} strokeWidth={1.8} />
              <span>{getRemainingLabel(movie)}</span>
            </span>
          </div>

          <div className="cv-progress-track" aria-label={`${progress}% watched`}>
            <div
              className="cv-progress-fill"
              style={{ width: `${Math.min(100, Math.max(2, progress))}%` }}
            />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="cv-poster-card">
      <div
        className="cv-poster-media"
        onClick={() => onSelect(movie)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(movie);
          }
        }}
      >
        <ArtworkImage
          src={movie.posterUrl}
          alt={`${movie.title} poster`}
          className="cv-poster-img"
          placeholderLabel={movie.videoSpec.resolution}
          subtitle={movie.ffmpegThumbnailPending ? "Pending FFmpeg scan" : "Local archive"}
        />

        <span className="cv-res-badge">{movie.videoSpec.resolution}</span>

        <button
          type="button"
          className={`cv-fav-float ${movie.isFavourite ? "is-fav" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavourite(movie.id);
          }}
          title={movie.isFavourite ? "Remove from Favourites" : "Add to Favourites"}
          aria-label={movie.isFavourite ? "Remove from Favourites" : "Add to Favourites"}
        >
          <Heart
            size={15}
            strokeWidth={1.9}
            fill={movie.isFavourite ? "currentColor" : "none"}
          />
        </button>

        <div className="cv-poster-hover-actions">
          <button
            type="button"
            className="cv-btn-primary cv-btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              onPlay(movie);
            }}
          >
            <Play size={14} strokeWidth={2.2} fill="currentColor" />
            <span>Play</span>
          </button>
          <button
            type="button"
            className="cv-btn-glass cv-btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(movie);
            }}
            aria-label={`Details for ${movie.title}`}
          >
            <Info size={14} strokeWidth={1.9} />
          </button>
        </div>
      </div>

      <div className="cv-poster-info">
        <h3 className="cv-card-title" title={movie.title} onClick={() => onSelect(movie)}>
          {movie.title}
        </h3>
        <p className="cv-card-meta">
          {subtitleMeta ??
            `${movie.year > 0 ? movie.year : movie.videoSpec.container} · ${
              movie.runtimeMinutes > 0
                ? formatDuration(movie.runtimeMinutes)
                : movie.videoSpec.fileSize
            }`}
        </p>
      </div>
    </article>
  );
};
