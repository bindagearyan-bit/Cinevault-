import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Heart,
  Info,
  Play,
  Sparkles,
} from "lucide-react";
import { MovieItem, NavSection } from "../types/media";
import { ArtworkImage } from "../components/common/ArtworkImage";
import { MovieCard, formatDuration } from "../components/common/MovieCard";
import { SectionHeader } from "../components/common/SectionHeader";

interface HomePageProps {
  movies: MovieItem[];
  searchQuery: string;
  onPlay: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onToggleFavourite: (movieId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  movies,
  searchQuery,
  onPlay,
  onSelectMovie,
  onToggleFavourite,
  onNavigate,
}) => {
  const featuredCandidates = useMemo(
    () => movies.filter((m) => Boolean(m.backdropUrl)),
    [movies],
  );
  const [featuredIndex, setFeaturedIndex] = useState(0);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredMovies = useMemo(() => {
    if (!isSearching) return movies;
    return movies.filter(
      (m) =>
        m.title.toLowerCase().includes(normalizedQuery) ||
        m.director.toLowerCase().includes(normalizedQuery) ||
        m.genres.some((g) => g.toLowerCase().includes(normalizedQuery)) ||
        m.videoSpec.codec.toLowerCase().includes(normalizedQuery) ||
        String(m.year).includes(normalizedQuery),
    );
  }, [movies, isSearching, normalizedQuery]);

  const featuredMovie =
    featuredCandidates[featuredIndex % Math.max(1, featuredCandidates.length)] ??
    movies[0];

  const continueWatching = useMemo(
    () =>
      filteredMovies
        .filter(
          (m) => typeof m.progressPercent === "number" && m.progressPercent > 0 && m.progressPercent < 100,
        )
        .sort((a, b) => (b.lastWatchedAt ?? "").localeCompare(a.lastWatchedAt ?? "")),
    [filteredMovies],
  );

  const recentlyWatched = useMemo(
    () =>
      filteredMovies
        .filter((m) => Boolean(m.lastWatchedAt))
        .sort((a, b) => (b.lastWatchedAt ?? "").localeCompare(a.lastWatchedAt ?? ""))
        .slice(0, 5),
    [filteredMovies],
  );

  const recentlyAdded = useMemo(
    () =>
      [...filteredMovies]
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
        .slice(0, 5),
    [filteredMovies],
  );

  const favourites = useMemo(
    () => filteredMovies.filter((m) => m.isFavourite),
    [filteredMovies],
  );

  const totalHours = useMemo(() => {
    const mins = movies.reduce((acc, m) => acc + m.runtimeMinutes, 0);
    return (mins / 60).toFixed(1);
  }, [movies]);

  if (isSearching) {
    return (
      <div className="cv-page">
        <section className="cv-section">
          <SectionHeader
            title={`Search results for "${searchQuery.trim()}"`}
            subtitle={`${filteredMovies.length} ${filteredMovies.length === 1 ? "title" : "titles"} matched in your collection`}
          />
          {filteredMovies.length === 0 ? (
            <div className="cv-empty-state">
              <Film size={28} strokeWidth={1.6} />
              <h3>No matching titles found</h3>
              <p>Try searching by title, director, genre, year, or video codec.</p>
            </div>
          ) : (
            <div className="cv-poster-grid">
              {filteredMovies.map((movie) => (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  onPlay={onPlay}
                  onSelect={onSelectMovie}
                  onToggleFavourite={onToggleFavourite}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="cv-page">
      {/* Section 1: Welcome Banner */}
      <section className="cv-welcome-banner">
        <div className="cv-welcome-copy">
          <span className="cv-eyebrow">
            <Sparkles size={13} strokeWidth={2} />
            <span>Personal Cinema Workspace</span>
          </span>
          <h1 className="cv-welcome-title">Welcome to CineVault.</h1>
          <p className="cv-welcome-subtitle">
            Your personal collection. Your own cinema.
          </p>
        </div>

        <div className="cv-welcome-stats">
          <button
            type="button"
            className="cv-stat-pill"
            onClick={() => onNavigate("library")}
          >
            <span className="cv-stat-value">{movies.length}</span>
            <span className="cv-stat-label">Titles</span>
          </button>
          <button
            type="button"
            className="cv-stat-pill"
            onClick={() => onNavigate("continue-watching")}
          >
            <span className="cv-stat-value">{continueWatching.length}</span>
            <span className="cv-stat-label">In Progress</span>
          </button>
          <button
            type="button"
            className="cv-stat-pill"
            onClick={() => onNavigate("favourites")}
          >
            <span className="cv-stat-value">{favourites.length}</span>
            <span className="cv-stat-label">Favourites</span>
          </button>
          <div className="cv-stat-pill is-static">
            <span className="cv-stat-value">{totalHours}h</span>
            <span className="cv-stat-label">Catalog</span>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Movie */}
      {featuredMovie && (
        <section className="cv-featured-card" aria-label="Featured film">
          <ArtworkImage
            src={featuredMovie.backdropUrl ?? featuredMovie.posterUrl}
            alt={`${featuredMovie.title} backdrop`}
            className="cv-featured-bg"
            placeholderLabel={featuredMovie.videoSpec.resolution}
          />
          <div className="cv-featured-scrim" />

          <div className="cv-featured-content">
            <div className="cv-featured-badges">
              <span className="cv-chip is-accent">Featured Selection</span>
              <span className="cv-chip">{featuredMovie.videoSpec.resolution}</span>
              <span className="cv-chip">{featuredMovie.year}</span>
              <span className="cv-chip">
                <Clock size={12} strokeWidth={1.8} />
                {formatDuration(featuredMovie.runtimeMinutes)}
              </span>
            </div>

            <h2 className="cv-featured-title">{featuredMovie.title}</h2>
            <p className="cv-featured-desc">{featuredMovie.synopsis}</p>

            <div className="cv-featured-actions">
              <button
                type="button"
                className="cv-btn-primary"
                onClick={() => onPlay(featuredMovie)}
              >
                <Play size={16} strokeWidth={2.2} fill="currentColor" />
                <span>Play Now</span>
              </button>
              <button
                type="button"
                className="cv-btn-glass"
                onClick={() => onSelectMovie(featuredMovie)}
              >
                <Info size={16} strokeWidth={1.9} />
                <span>More Details</span>
              </button>
              <button
                type="button"
                className={`cv-icon-btn-glass ${featuredMovie.isFavourite ? "is-fav" : ""}`}
                onClick={() => onToggleFavourite(featuredMovie.id)}
                title={
                  featuredMovie.isFavourite
                    ? "Remove from Favourites"
                    : "Add to Favourites"
                }
                aria-label="Toggle favourite"
              >
                <Heart
                  size={16}
                  strokeWidth={1.9}
                  fill={featuredMovie.isFavourite ? "currentColor" : "none"}
                />
              </button>
            </div>
          </div>

          {featuredCandidates.length > 1 && (
            <div className="cv-featured-pager" aria-label="Switch featured movie">
              <button
                type="button"
                className="cv-icon-btn-glass"
                onClick={() =>
                  setFeaturedIndex(
                    (i) => (i - 1 + featuredCandidates.length) % featuredCandidates.length,
                  )
                }
                aria-label="Previous featured movie"
              >
                <ChevronLeft size={16} strokeWidth={1.9} />
              </button>
              <div className="cv-pager-dots">
                {featuredCandidates.map((candidate, idx) => (
                  <button
                    key={candidate.id}
                    type="button"
                    className={`cv-pager-dot ${
                      idx === featuredIndex % featuredCandidates.length ? "is-active" : ""
                    }`}
                    onClick={() => setFeaturedIndex(idx)}
                    aria-label={`Show ${candidate.title}`}
                  />
                ))}
              </div>
              <button
                type="button"
                className="cv-icon-btn-glass"
                onClick={() =>
                  setFeaturedIndex((i) => (i + 1) % featuredCandidates.length)
                }
                aria-label="Next featured movie"
              >
                <ChevronRight size={16} strokeWidth={1.9} />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Section 3: Continue Watching */}
      {continueWatching.length > 0 && (
        <section className="cv-section">
          <SectionHeader
            title="Continue Watching"
            subtitle="Pick up right where you paused"
            actionLabel="View all"
            onAction={() => onNavigate("continue-watching")}
          />
          <div className="cv-continue-row">
            {continueWatching.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                variant="continue"
                onPlay={onPlay}
                onSelect={onSelectMovie}
                onToggleFavourite={onToggleFavourite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Section 4: Recently Watched */}
      {recentlyWatched.length > 0 && (
        <section className="cv-section">
          <SectionHeader
            title="Recently Watched"
            subtitle="Latest playback activity in your vault"
            actionLabel="Watch history"
            onAction={() => onNavigate("watch-history")}
          />
          <div className="cv-poster-grid">
            {recentlyWatched.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                subtitleMeta={formatDuration(movie.runtimeMinutes)}
                onPlay={onPlay}
                onSelect={onSelectMovie}
                onToggleFavourite={onToggleFavourite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Section 5: Recently Added */}
      <section className="cv-section">
        <SectionHeader
          title="Recently Added"
          subtitle="Newly indexed films and local media files"
          actionLabel="Open library"
          onAction={() => onNavigate("library")}
        />
        <div className="cv-poster-grid">
          {recentlyAdded.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              onPlay={onPlay}
              onSelect={onSelectMovie}
              onToggleFavourite={onToggleFavourite}
            />
          ))}
        </div>
      </section>

      {/* Section 6: Favourites */}
      {favourites.length > 0 && (
        <section className="cv-section">
          <SectionHeader
            title="Favourites"
            subtitle="Pinned classics and reference films"
            actionLabel="Manage favourites"
            onAction={() => onNavigate("favourites")}
          />
          <div className="cv-poster-grid">
            {favourites.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                onPlay={onPlay}
                onSelect={onSelectMovie}
                onToggleFavourite={onToggleFavourite}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
