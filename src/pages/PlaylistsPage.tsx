import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  FolderPlus,
  ListVideo,
  Pencil,
  Play,
  Plus,
  Repeat,
  Shuffle,
  Trash2,
} from "lucide-react";
import { MovieItem, Playlist } from "../types/media";
import { ArtworkImage } from "../components/common/ArtworkImage";
import { formatDuration } from "../components/common/MovieCard";

interface PlaylistsPageProps {
  playlists: Playlist[];
  movies: MovieItem[];
  searchQuery: string;
  onCreatePlaylist: (name: string, description: string) => void;
  onRenamePlaylist: (playlistId: string, name: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddMovieToPlaylist: (playlistId: string, movieId: string) => void;
  onRemoveMovieFromPlaylist: (playlistId: string, movieId: string) => void;
  onReorderPlaylistMovie: (
    playlistId: string,
    movieId: string,
    direction: "up" | "down",
  ) => void;
  onPlay: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem) => void;
}

export const PlaylistsPage: React.FC<PlaylistsPageProps> = ({
  playlists,
  movies,
  searchQuery,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddMovieToPlaylist,
  onRemoveMovieFromPlaylist,
  onReorderPlaylistMovie,
  onPlay,
  onSelectMovie,
}) => {
  const [selectedId, setSelectedId] = useState<string>(playlists[0]?.id ?? "");
  const [isCreating, setIsCreating] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameText, setRenameText] = useState("");
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [movieToAdd, setMovieToAdd] = useState<string>(movies[0]?.id ?? "");
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatOn, setRepeatOn] = useState(false);

  const visiblePlaylists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return playlists;
    return playlists.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }, [playlists, searchQuery]);

  const activePlaylist =
    visiblePlaylists.find((p) => p.id === selectedId) ?? visiblePlaylists[0] ?? null;

  const playlistMovies = useMemo(() => {
    if (!activePlaylist) return [];
    return activePlaylist.movieIds
      .map((id) => movies.find((m) => m.id === id))
      .filter((m): m is MovieItem => Boolean(m));
  }, [activePlaylist, movies]);

  const availableToAdd = useMemo(() => {
    if (!activePlaylist) return movies;
    return movies.filter((m) => !activePlaylist.movieIds.includes(m.id));
  }, [activePlaylist, movies]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName.trim(), newDesc.trim() || "Custom personal collection");
    setNewName("");
    setNewDesc("");
    setIsCreating(false);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlaylist || !renameText.trim()) return;
    onRenamePlaylist(activePlaylist.id, renameText.trim());
    setIsRenaming(false);
  };

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div>
          <h1 className="cv-page-title">Playlists</h1>
          <p className="cv-page-subtitle">
            Organize double features, reference reels, and curated marathons
          </p>
        </div>

        <button
          type="button"
          className="cv-btn-primary"
          onClick={() => setIsCreating((v) => !v)}
        >
          <FolderPlus size={16} strokeWidth={1.9} />
          <span>New Playlist</span>
        </button>
      </div>

      {isCreating && (
        <form className="cv-inline-form" onSubmit={handleCreate}>
          <input
            type="text"
            className="cv-input"
            placeholder="Playlist title (e.g. Late Night Noir)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <input
            type="text"
            className="cv-input"
            placeholder="Short description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <button type="submit" className="cv-btn-primary">
            Create
          </button>
          <button
            type="button"
            className="cv-btn-secondary"
            onClick={() => setIsCreating(false)}
          >
            Cancel
          </button>
        </form>
      )}

      <div className="cv-split-layout">
        <div className="cv-playlist-sidebar">
          {visiblePlaylists.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              className={`cv-playlist-tab ${
                activePlaylist?.id === playlist.id ? "is-active" : ""
              }`}
              onClick={() => {
                setSelectedId(playlist.id);
                setIsRenaming(false);
              }}
            >
              <div className="cv-playlist-tab-top">
                <ListVideo size={16} strokeWidth={1.8} />
                <span className="cv-playlist-tab-name">{playlist.name}</span>
              </div>
              <span className="cv-playlist-tab-meta">
                {playlist.movieIds.length}{" "}
                {playlist.movieIds.length === 1 ? "film" : "films"} · {playlist.updatedAt}
              </span>
            </button>
          ))}
        </div>

        <div className="cv-playlist-detail">
          {activePlaylist ? (
            <>
              <div className="cv-playlist-detail-header">
                <div>
                  {isRenaming ? (
                    <form className="cv-playlist-adder" onSubmit={handleRenameSubmit}>
                      <input
                        type="text"
                        className="cv-input"
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        aria-label="Rename playlist"
                        required
                      />
                      <button type="submit" className="cv-btn-primary cv-btn-sm">
                        Save
                      </button>
                      <button
                        type="button"
                        className="cv-btn-secondary cv-btn-sm"
                        onClick={() => setIsRenaming(false)}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <>
                      <h2 className="cv-section-title">{activePlaylist.name}</h2>
                      <p className="cv-section-subtitle">{activePlaylist.description}</p>
                    </>
                  )}
                </div>

                <div className="cv-toolbar-actions">
                  <button
                    type="button"
                    className={`cv-icon-btn ${shuffleOn ? "is-active" : ""}`}
                    onClick={() => setShuffleOn((s) => !s)}
                    title="Shuffle playback"
                    aria-label="Toggle shuffle"
                  >
                    <Shuffle size={15} strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    className={`cv-icon-btn ${repeatOn ? "is-active" : ""}`}
                    onClick={() => setRepeatOn((r) => !r)}
                    title="Repeat playlist"
                    aria-label="Toggle repeat"
                  >
                    <Repeat size={15} strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    className="cv-icon-btn"
                    onClick={() => {
                      setRenameText(activePlaylist.name);
                      setIsRenaming(true);
                    }}
                    title="Rename playlist"
                    aria-label="Rename playlist"
                  >
                    <Pencil size={15} strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    className="cv-icon-btn"
                    onClick={() => onDeletePlaylist(activePlaylist.id)}
                    title="Delete playlist"
                    aria-label="Delete playlist"
                  >
                    <Trash2 size={15} strokeWidth={1.8} />
                  </button>
                </div>
              </div>

              {availableToAdd.length > 0 && (
                <div className="cv-playlist-adder">
                  <select
                    className="cv-select"
                    value={
                      availableToAdd.some((m) => m.id === movieToAdd)
                        ? movieToAdd
                        : availableToAdd[0].id
                    }
                    onChange={(e) => setMovieToAdd(e.target.value)}
                    aria-label="Choose movie to add"
                  >
                    {availableToAdd.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.year > 0 ? m.year : "Local"})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => {
                      const targetId = availableToAdd.some((m) => m.id === movieToAdd)
                        ? movieToAdd
                        : availableToAdd[0].id;
                      onAddMovieToPlaylist(activePlaylist.id, targetId);
                    }}
                  >
                    <Plus size={15} strokeWidth={2} />
                    <span>Add Film</span>
                  </button>
                </div>
              )}

              {playlistMovies.length === 0 ? (
                <div className="cv-empty-state">
                  <ListVideo size={26} strokeWidth={1.6} />
                  <h3>This playlist is empty</h3>
                  <p>Select a film above to add it to {activePlaylist.name}.</p>
                </div>
              ) : (
                <div className="cv-list-table">
                  {playlistMovies.map((movie, index) => (
                    <div key={movie.id} className="cv-list-row">
                      <span className="cv-track-num">{index + 1}</span>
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
                          {movie.year > 0 ? movie.year : "Local"} · {movie.director} ·{" "}
                          {formatDuration(movie.runtimeMinutes)}
                        </p>
                      </div>
                      <div className="cv-list-actions">
                        <button
                          type="button"
                          className="cv-icon-btn"
                          disabled={index === 0}
                          onClick={() =>
                            onReorderPlaylistMovie(activePlaylist.id, movie.id, "up")
                          }
                          aria-label={`Move ${movie.title} up`}
                        >
                          <ArrowUp size={14} strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          className="cv-icon-btn"
                          disabled={index === playlistMovies.length - 1}
                          onClick={() =>
                            onReorderPlaylistMovie(activePlaylist.id, movie.id, "down")
                          }
                          aria-label={`Move ${movie.title} down`}
                        >
                          <ArrowDown size={14} strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          className="cv-btn-primary cv-btn-sm"
                          onClick={() => onPlay(movie)}
                        >
                          <Play size={13} strokeWidth={2.2} fill="currentColor" />
                          <span>Play</span>
                        </button>
                        <button
                          type="button"
                          className="cv-icon-btn"
                          onClick={() =>
                            onRemoveMovieFromPlaylist(activePlaylist.id, movie.id)
                          }
                          title="Remove from playlist"
                          aria-label={`Remove ${movie.title} from playlist`}
                        >
                          <Trash2 size={15} strokeWidth={1.8} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="cv-empty-state">
              <ListVideo size={26} strokeWidth={1.6} />
              <h3>No playlists matched</h3>
              <p>Create a new playlist or adjust your search query.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
