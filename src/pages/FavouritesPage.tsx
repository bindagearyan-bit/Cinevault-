import React, { useMemo } from "react";
import { Heart } from "lucide-react";
import { MovieItem, NavSection } from "../types/media";
import { MovieCard } from "../components/common/MovieCard";

interface FavouritesPageProps {
  movies: MovieItem[];
  searchQuery: string;
  onPlay: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onToggleFavourite: (movieId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const FavouritesPage: React.FC<FavouritesPageProps> = ({
  movies,
  searchQuery,
  onPlay,
  onSelectMovie,
  onToggleFavourite,
  onNavigate,
}) => {
  const favourites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies.filter((m) => {
      if (!m.isFavourite) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.director.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [movies, searchQuery]);

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div>
          <h1 className="cv-page-title">Favourites</h1>
          <p className="cv-page-subtitle">
            {favourites.length} starred {favourites.length === 1 ? "film" : "films"} in
            your personal vault
          </p>
        </div>
      </div>

      {favourites.length === 0 ? (
        <div className="cv-empty-state">
          <Heart size={28} strokeWidth={1.6} />
          <h3>No favourites selected</h3>
          <p>
            Click the heart icon on any film card to pin it to your Favourites
            collection.
          </p>
          <button
            type="button"
            className="cv-btn-primary"
            onClick={() => onNavigate("library")}
          >
            Browse My Library
          </button>
        </div>
      ) : (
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
      )}
    </div>
  );
};
