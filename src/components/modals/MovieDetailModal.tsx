import React, { useState } from "react";
import {
  Captions,
  Check,
  Clock,
  FileVideo,
  Globe,
  HardDrive,
  Heart,
  ListPlus,
  Play,
  X,
} from "lucide-react";
import { MovieItem, Playlist } from "../../types/media";
import { ArtworkImage } from "../common/ArtworkImage";
import { formatDuration } from "../common/MovieCard";
import { enrichMovieFromTmdb, isTmdbConfigured } from "../../services/tmdb";

interface MovieDetailModalProps {
  movie: MovieItem | null;
  playlists: Playlist[];
  tmdbApiKey: string;
  tmdbLanguage: string;
  onUpdateMovie: (updated: MovieItem) => void;
  onClose: () => void;
  onPlay: (movie: MovieItem) => void;
  onToggleFavourite: (movieId: string) => void;
  onAddToPlaylist: (playlistId: string, movieId: string) => void;
  onOpenSubtitles: (movieId: string) => void;
}

export const MovieDetailModal: React.FC<MovieDetailModalProps> = ({
  movie,
  playlists,
  tmdbApiKey,
  tmdbLanguage,
  onUpdateMovie,
  onClose,
  onPlay,
  onToggleFavourite,
  onAddToPlaylist,
  onOpenSubtitles,
}) => {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(
    playlists[0]?.id ?? "",
  );
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [tmdbBusy, setTmdbBusy] = useState(false);
  const [tmdbStatus, setTmdbStatus] = useState<string | null>(null);

  if (!movie) return null;

  const handleAddPlaylist = () => {
    if (!selectedPlaylistId) return;
    onAddToPlaylist(selectedPlaylistId, movie.id);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1400);
  };

  const handleTmdbEnrich = async () => {
    if (!isTmdbConfigured({ apiKey: tmdbApiKey })) {
      setTmdbStatus("Add your TMDB API key in Settings first.");
      return;
    }
    setTmdbBusy(true);
    setTmdbStatus(null);
    try {
      const enriched = await enrichMovieFromTmdb(movie.title, movie.year, {
        apiKey: tmdbApiKey,
        language: tmdbLanguage,
        includeAdult: false,
      });
      onUpdateMovie({
        ...movie,
        title: enriched.title,
        year: enriched.year || movie.year,
        runtimeMinutes: enriched.runtimeMinutes || movie.runtimeMinutes,
        synopsis: enriched.synopsis || movie.synopsis,
        director: enriched.director || movie.director,
        genres: enriched.genres.length > 0 ? enriched.genres : movie.genres,
        posterUrl: enriched.posterUrl ?? movie.posterUrl,
        backdropUrl: enriched.backdropUrl ?? movie.backdropUrl,
        artworkSource: "tmdb",
        artworkAttribution: "Metadata & artwork via TMDB API",
        ffmpegThumbnailPending: false,
        tmdbId: enriched.tmdbId,
      });
      setTmdbStatus("Updated metadata & artwork from TMDB.");
    } catch (err) {
      setTmdbStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setTmdbBusy(false);
    }
  };

  return (
    <div
      className="cv-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${movie.title} details`}
      onClick={onClose}
    >
      <div className="cv-modal-panel cv-detail-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="cv-modal-close"
          onClick={onClose}
          aria-label="Close details"
        >
          <X size={18} strokeWidth={1.9} />
        </button>

        <div className="cv-detail-hero">
          <ArtworkImage
            src={movie.backdropUrl ?? movie.posterUrl}
            alt={movie.title}
            className="cv-detail-hero-img"
            placeholderLabel={movie.videoSpec.resolution}
            subtitle={movie.artworkAttribution}
          />
          <div className="cv-detail-hero-scrim" />
          <div className="cv-detail-hero-content">
            <div className="cv-chip-row">
              <span className="cv-chip is-accent">{movie.videoSpec.resolution}</span>
              <span className="cv-chip">{movie.year}</span>
              <span className="cv-chip">
                <Clock size={12} strokeWidth={1.8} />
                {formatDuration(movie.runtimeMinutes)}
              </span>
              <span className="cv-chip">{movie.rating}</span>
            </div>
            <h2 className="cv-detail-title">{movie.title}</h2>
            <p className="cv-detail-director">
              Directed by <strong>{movie.director}</strong> · {movie.genres.join(" / ")}
            </p>
          </div>
        </div>

        <div className="cv-detail-body">
          <div className="cv-detail-actions">
            <button
              type="button"
              className="cv-btn-primary"
              onClick={() => onPlay(movie)}
            >
              <Play size={16} strokeWidth={2.1} fill="currentColor" />
              <span>{movie.progressPercent ? "Resume Playback" : "Play Now"}</span>
            </button>

            <button
              type="button"
              className={`cv-btn-secondary ${movie.isFavourite ? "is-fav-active" : ""}`}
              onClick={() => onToggleFavourite(movie.id)}
            >
              <Heart
                size={16}
                strokeWidth={1.8}
                fill={movie.isFavourite ? "currentColor" : "none"}
              />
              <span>{movie.isFavourite ? "Favourited" : "Add to Favourites"}</span>
            </button>

            <button
              type="button"
              className="cv-btn-secondary"
              onClick={() => {
                onClose();
                onOpenSubtitles(movie.id);
              }}
            >
              <Captions size={16} strokeWidth={1.8} />
              <span>Subtitle Studio</span>
            </button>

            <button
              type="button"
              className="cv-btn-secondary"
              disabled={tmdbBusy}
              onClick={() => void handleTmdbEnrich()}
            >
              <Globe size={16} strokeWidth={1.8} />
              <span>{tmdbBusy ? "Fetching TMDB..." : "Enrich via TMDB"}</span>
            </button>
          </div>

          {tmdbStatus && <div className="cv-inline-banner">{tmdbStatus}</div>}

          <p className="cv-detail-synopsis">{movie.synopsis}</p>

          <div className="cv-detail-grid">
            <div className="cv-spec-card">
              <div className="cv-spec-header">
                <FileVideo size={15} strokeWidth={1.8} />
                <span>Media Stream Specifications</span>
              </div>
              <dl className="cv-spec-list">
                <div>
                  <dt>Video</dt>
                  <dd>
                    {movie.videoSpec.resolution} · {movie.videoSpec.codec}
                  </dd>
                </div>
                <div>
                  <dt>Audio</dt>
                  <dd>{movie.videoSpec.audio}</dd>
                </div>
                <div>
                  <dt>Container</dt>
                  <dd>
                    {movie.videoSpec.container} ({movie.videoSpec.fileSize})
                  </dd>
                </div>
                <div>
                  <dt>Subtitles</dt>
                  <dd>
                    {movie.subtitles.length > 0
                      ? movie.subtitles.map((s) => `${s.language} (${s.format})`).join(", ")
                      : "No embedded tracks"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="cv-spec-card">
              <div className="cv-spec-header">
                <HardDrive size={15} strokeWidth={1.8} />
                <span>Source & Collection</span>
              </div>
              <p className="cv-file-path" title={movie.videoSpec.filePath}>
                {movie.videoSpec.filePath}
              </p>
              <p className="cv-attribution-note">
                Artwork: {movie.artworkAttribution}
              </p>

              {playlists.length > 0 && (
                <div className="cv-playlist-adder">
                  <select
                    className="cv-select"
                    value={selectedPlaylistId}
                    onChange={(e) => setSelectedPlaylistId(e.target.value)}
                    aria-label="Select playlist"
                  >
                    {playlists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={handleAddPlaylist}
                  >
                    {addedFeedback ? (
                      <>
                        <Check size={15} strokeWidth={2} />
                        <span>Added</span>
                      </>
                    ) : (
                      <>
                        <ListPlus size={15} strokeWidth={1.8} />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
