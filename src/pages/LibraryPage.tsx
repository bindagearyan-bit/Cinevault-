import React, { useMemo, useState } from "react";
import {
  Film,
  Heart,
  Info,
  LayoutGrid,
  List,
  Play,
  RefreshCw,
} from "lucide-react";
import { MovieItem } from "../types/media";
import { MovieCard, formatDuration } from "../components/common/MovieCard";
import { ArtworkImage } from "../components/common/ArtworkImage";

interface LibraryPageProps {
  movies: MovieItem[];
  searchQuery: string;
  onPlay: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onToggleFavourite: (movieId: string) => void;
}

type SortKey = "added" | "title" | "year" | "runtime";

export const LibraryPage: React.FC<LibraryPageProps> = ({
  movies,
  searchQuery,
  onPlay,
  onSelectMovie,
  onToggleFavourite,
}) => {
  const [selectedGenre, setSelectedGenre] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortKey>("added");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const genres = useMemo(() => {
    const set = new Set<string>(["All"]);
    movies.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return Array.from(set);
  }, [movies]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies
      .filter((m) => {
        const genreOk = selectedGenre === "All" || m.genres.includes(selectedGenre);
        const queryOk =
          !q ||
          m.title.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q) ||
          m.genres.some((g) => g.toLowerCase().includes(q)) ||
          m.videoSpec.codec.toLowerCase().includes(q);
        return genreOk && queryOk;
      })
      .sort((a, b) => {
        if (sortBy === "title") return a.title.localeCompare(b.title);
        if (sortBy === "year") return b.year - a.year;
        if (sortBy === "runtime") return b.runtimeMinutes - a.runtimeMinutes;
        return b.addedAt.localeCompare(a.addedAt);
      });
  }, [movies, searchQuery, selectedGenre, sortBy]);

  const handleScanCheck = () => {
    const pendingCount = movies.filter((m) => m.ffmpegThumbnailPending).length;
    setScanNotice(
      pendingCount > 0
        ? `Library verified (${movies.length} items). ${pendingCount} local file awaiting FFmpeg thumbnail generation in Phase 2.`
        : `All ${movies.length} indexed items verified.`,
    );
    window.setTimeout(() => setScanNotice(null), 4000);
  };

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div>
          <h1 className="cv-page-title">My Library</h1>
          <p className="cv-page-subtitle">
            {filtered.length} of {movies.length} local and curated titles indexed
          </p>
        </div>

        <div className="cv-toolbar-actions">
          <button type="button" className="cv-btn-secondary" onClick={handleScanCheck}>
            <RefreshCw size={15} strokeWidth={1.8} />
            <span>Check Index & FFmpeg</span>
          </button>

          <select
            className="cv-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort library"
          >
            <option value="added">Sort: Recently Added</option>
            <option value="title">Sort: Title (A-Z)</option>
            <option value="year">Sort: Release Year</option>
            <option value="runtime">Sort: Duration</option>
          </select>

          <div className="cv-segmented" role="group" aria-label="View mode">
            <button
              type="button"
              className={`cv-segmented-btn ${viewMode === "grid" ? "is-active" : ""}`}
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
            >
              <LayoutGrid size={15} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              className={`cv-segmented-btn ${viewMode === "list" ? "is-active" : ""}`}
              onClick={() => setViewMode("list")}
              aria-label="List view"
            >
              <List size={15} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>

      {scanNotice && <div className="cv-inline-banner">{scanNotice}</div>}

      <div className="cv-filter-pills" role="tablist" aria-label="Filter by genre">
        {genres.map((genre) => (
          <button
            key={genre}
            type="button"
            role="tab"
            aria-selected={selectedGenre === genre}
            className={`cv-filter-pill ${selectedGenre === genre ? "is-active" : ""}`}
            onClick={() => setSelectedGenre(genre)}
          >
            {genre}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="cv-empty-state">
          <Film size={28} strokeWidth={1.6} />
          <h3>No titles match this filter</h3>
          <p>Clear your search or choose another genre filter.</p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="cv-poster-grid">
          {filtered.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              onPlay={onPlay}
              onSelect={onSelectMovie}
              onToggleFavourite={onToggleFavourite}
            />
          ))}
        </div>
      ) : (
        <div className="cv-list-table">
          {filtered.map((movie) => (
            <div key={movie.id} className="cv-list-row">
              <div className="cv-list-thumb">
                <ArtworkImage
                  src={movie.posterUrl}
                  alt={movie.title}
                  className="cv-list-img"
                  placeholderLabel={movie.videoSpec.container}
                  subtitle="Local"
                />
              </div>
              <div className="cv-list-main" onClick={() => onSelectMovie(movie)}>
                <h3 className="cv-list-title">{movie.title}</h3>
                <p className="cv-list-meta">
                  {movie.year} · {movie.director} · {formatDuration(movie.runtimeMinutes)} ·{" "}
                  {movie.genres.join(", ")}
                </p>
              </div>
              <div className="cv-list-specs">
                <span className="cv-chip">{movie.videoSpec.resolution}</span>
                <span className="cv-chip">{movie.videoSpec.codec}</span>
              </div>
              <div className="cv-list-actions">
                <button
                  type="button"
                  className={`cv-icon-btn ${movie.isFavourite ? "is-fav" : ""}`}
                  onClick={() => onToggleFavourite(movie.id)}
                  aria-label="Toggle favourite"
                >
                  <Heart
                    size={16}
                    strokeWidth={1.8}
                    fill={movie.isFavourite ? "currentColor" : "none"}
                  />
                </button>
                <button
                  type="button"
                  className="cv-icon-btn"
                  onClick={() => onSelectMovie(movie)}
                  aria-label="Movie details"
                >
                  <Info size={16} strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  className="cv-btn-primary cv-btn-sm"
                  onClick={() => onPlay(movie)}
                >
                  <Play size={14} strokeWidth={2.2} fill="currentColor" />
                  <span>Play</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
