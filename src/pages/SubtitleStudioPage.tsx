import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Captions,
  Download,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { MovieItem, SubtitleCue, SubtitleTrack } from "../types/media";
import { CineVaultSymbol } from "../components/brand/CineVaultLogo";
import {
  cancelSubtitleGeneration,
  checkWhisperEnvironment,
  formatCuesToSrt,
  generateSubtitlesWhisper,
  parseSrtOrVtt,
  subscribeToWhisperProgress,
} from "../services/systemBridge";

interface SubtitleStudioPageProps {
  movies: MovieItem[];
  initialMovieId?: string | null;
  onUpdateCueText: (
    movieId: string,
    trackId: string,
    cueId: string,
    nextText: string,
  ) => void;
  onAdjustOffset: (movieId: string, trackId: string, deltaMs: number) => void;
  onResetOffset: (movieId: string, trackId: string) => void;
  onAddCue: (movieId: string, trackId: string, cue: SubtitleCue) => void;
  onImportOrReplaceTrack: (movieId: string, track: SubtitleTrack) => void;
}

export const SubtitleStudioPage: React.FC<SubtitleStudioPageProps> = ({
  movies,
  initialMovieId,
  onUpdateCueText,
  onAdjustOffset,
  onResetOffset,
  onAddCue,
  onImportOrReplaceTrack,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedMovieId, setSelectedMovieId] = useState<string>(
    initialMovieId ?? movies[0]?.id ?? "",
  );
  const selectedMovie =
    movies.find((m) => m.id === selectedMovieId) ?? movies[0] ?? null;

  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    selectedMovie?.subtitles[0]?.id ?? "",
  );
  const [activeCueId, setActiveCueId] = useState<string | null>(null);
  const [fontSizePx, setFontSizePx] = useState<number>(14);
  const [fontColor, setFontColor] = useState<string>("#FFFFFF");
  const [whisperBusy, setWhisperBusy] = useState<boolean>(false);
  const [whisperProgress, setWhisperProgress] = useState<number>(0);
  const [studioStatus, setStudioStatus] = useState<string | null>(null);

  // Fix BUG-011: Sync selection whenever initialMovieId changes
  useEffect(() => {
    if (!initialMovieId) return;
    const target = movies.find((m) => m.id === initialMovieId);
    if (target) {
      setSelectedMovieId(target.id);
      setSelectedTrackId(target.subtitles[0]?.id ?? "");
      setActiveCueId(null);
    }
  }, [initialMovieId, movies]);

  const activeTrack = useMemo(() => {
    if (!selectedMovie) return null;
    return (
      selectedMovie.subtitles.find((t) => t.id === selectedTrackId) ??
      selectedMovie.subtitles[0] ??
      null
    );
  }, [selectedMovie, selectedTrackId]);

  const activeCue = useMemo(() => {
    if (!activeTrack) return null;
    return (
      activeTrack.cues.find((c) => c.id === activeCueId) ??
      activeTrack.cues[0] ??
      null
    );
  }, [activeTrack, activeCueId]);

  const handleAddCue = () => {
    if (!selectedMovie || !activeTrack) return;
    const nextIndex = activeTrack.cues.length + 1;
    const newCue: SubtitleCue = {
      id: `cue-${Date.now()}`,
      startTime: `00:03:${String(10 + nextIndex * 4).padStart(2, "0")},000`,
      endTime: `00:03:${String(13 + nextIndex * 4).padStart(2, "0")},500`,
      text: "New subtitle cue line...",
    };
    onAddCue(selectedMovie.id, activeTrack.id, newCue);
    setActiveCueId(newCue.id);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMovie) return;
    const raw = await file.text();
    const cues = parseSrtOrVtt(raw);
    if (cues.length === 0) {
      setStudioStatus("Could not parse any valid SRT/VTT cues from that file.");
      return;
    }
    const format = file.name.toLowerCase().endsWith(".vtt") ? "VTT" : "SRT";
    const newTrack: SubtitleTrack = {
      id: `${selectedMovie.id}-imp-${Date.now()}`,
      movieId: selectedMovie.id,
      language: "Imported",
      code: "en",
      format,
      offsetMs: 0,
      cues,
    };
    onImportOrReplaceTrack(selectedMovie.id, newTrack);
    setSelectedTrackId(newTrack.id);
    setStudioStatus(`Imported ${cues.length} cues from ${file.name}.`);
    e.target.value = "";
  };

  const handleExportSrt = () => {
    if (!selectedMovie || !activeTrack) return;
    const srtText = formatCuesToSrt(activeTrack.cues);
    const blob = new Blob([srtText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedMovie.title.replace(/\s+/g, "_")}.${activeTrack.code}.srt`;
    a.click();
    URL.revokeObjectURL(url);
    setStudioStatus(`Exported ${activeTrack.cues.length} cues as SRT.`);
  };

  const handleGenerateWhisper = async () => {
    if (!selectedMovie) return;
    setStudioStatus(null);
    const env = await checkWhisperEnvironment();
    if (!env.fasterWhisperInstalled) {
      setStudioStatus(env.message);
      return;
    }
    setWhisperBusy(true);
    setWhisperProgress(0);
    const unlisten = await subscribeToWhisperProgress((pct) => setWhisperProgress(pct));
    try {
      const result = await generateSubtitlesWhisper(
        selectedMovie.videoSpec.filePath,
        "auto",
        "tiny",
      );
      const track: SubtitleTrack = {
        id: `${selectedMovie.id}-fw-${Date.now()}`,
        movieId: selectedMovie.id,
        language: `Whisper (${result.language})`,
        code: result.language,
        format: "SRT",
        offsetMs: 0,
        cues: result.cues,
      };
      onImportOrReplaceTrack(selectedMovie.id, track);
      setSelectedTrackId(track.id);
      setStudioStatus(
        `Generated ${result.cues.length} cues (${result.language}) via Faster-Whisper.`,
      );
    } catch (err) {
      setStudioStatus(err instanceof Error ? err.message : String(err));
    } finally {
      unlisten();
      setWhisperBusy(false);
    }
  };

  return (
    <div className="cv-page">
      <div className="cv-page-header">
        <div className="cv-studio-heading">
          <div className="cv-studio-badge">
            <CineVaultSymbol size={20} />
          </div>
          <div>
            <h1 className="cv-page-title">Subtitle Studio</h1>
            <p className="cv-page-subtitle">
              Import/export SRT & VTT, generate dialogue with Faster-Whisper, and sync
              timing
            </p>
          </div>
        </div>

        <div className="cv-toolbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".srt,.vtt"
            style={{ display: "none" }}
            onChange={(e) => void handleImportFile(e)}
          />

          <button
            type="button"
            className="cv-btn-secondary cv-btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} strokeWidth={1.8} />
            <span>Import SRT/VTT</span>
          </button>

          {activeTrack && (
            <button
              type="button"
              className="cv-btn-secondary cv-btn-sm"
              onClick={handleExportSrt}
            >
              <Download size={14} strokeWidth={1.8} />
              <span>Export SRT</span>
            </button>
          )}

          <button
            type="button"
            className="cv-btn-primary cv-btn-sm"
            onClick={() =>
              whisperBusy ? void cancelSubtitleGeneration() : void handleGenerateWhisper()
            }
          >
            <Sparkles size={14} strokeWidth={1.8} />
            <span>
              {whisperBusy
                ? `Cancel (${whisperProgress}%)`
                : "Generate (Faster-Whisper)"}
            </span>
          </button>

          <select
            className="cv-select"
            value={selectedMovie?.id ?? ""}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedMovieId(nextId);
              const nextMovie = movies.find((m) => m.id === nextId);
              setSelectedTrackId(nextMovie?.subtitles[0]?.id ?? "");
              setActiveCueId(null);
            }}
            aria-label="Select film for subtitle editing"
          >
            {movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.subtitles.length} tracks)
              </option>
            ))}
          </select>

          {selectedMovie && selectedMovie.subtitles.length > 0 && (
            <select
              className="cv-select"
              value={activeTrack?.id ?? ""}
              onChange={(e) => {
                setSelectedTrackId(e.target.value);
                setActiveCueId(null);
              }}
              aria-label="Select subtitle track"
            >
              {selectedMovie.subtitles.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.language} ({track.format})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {studioStatus && <div className="cv-inline-banner">{studioStatus}</div>}

      {!selectedMovie || !activeTrack ? (
        <div className="cv-empty-state">
          <Captions size={28} strokeWidth={1.6} />
          <h3>No subtitle tracks loaded for {selectedMovie?.title ?? "this film"}</h3>
          <p>
            Import an `.srt`/`.vtt` file or run Faster-Whisper generation above to create
            a synced subtitle track.
          </p>
        </div>
      ) : (
        <div className="cv-studio-grid">
          <div className="cv-studio-panel">
            <div className="cv-studio-toolbar">
              <div className="cv-offset-group">
                <span className="cv-offset-label">Timing Offset:</span>
                <strong className="cv-offset-val">
                  {activeTrack.offsetMs > 0
                    ? `+${activeTrack.offsetMs}`
                    : activeTrack.offsetMs}{" "}
                  ms
                </strong>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-xs"
                  onClick={() => onAdjustOffset(selectedMovie.id, activeTrack.id, -250)}
                >
                  <Minus size={12} strokeWidth={2} />
                  <span>250ms</span>
                </button>
                <button
                  type="button"
                  className="cv-btn-secondary cv-btn-xs"
                  onClick={() => onAdjustOffset(selectedMovie.id, activeTrack.id, 250)}
                >
                  <Plus size={12} strokeWidth={2} />
                  <span>250ms</span>
                </button>
                <button
                  type="button"
                  className="cv-icon-btn"
                  onClick={() => onResetOffset(selectedMovie.id, activeTrack.id)}
                  title="Reset offset to 0ms"
                  aria-label="Reset timing offset"
                >
                  <RotateCcw size={14} strokeWidth={1.8} />
                </button>
              </div>

              <button
                type="button"
                className="cv-btn-primary cv-btn-sm"
                onClick={handleAddCue}
              >
                <Plus size={14} strokeWidth={2} />
                <span>Add Cue</span>
              </button>
            </div>

            <div className="cv-cue-list">
              {activeTrack.cues.map((cue, idx) => (
                <div
                  key={cue.id}
                  className={`cv-cue-row ${activeCue?.id === cue.id ? "is-selected" : ""}`}
                  onClick={() => setActiveCueId(cue.id)}
                >
                  <span className="cv-cue-index">#{idx + 1}</span>
                  <div className="cv-cue-timing">
                    <span>{cue.startTime}</span>
                    <span className="cv-cue-arrow">→</span>
                    <span>{cue.endTime}</span>
                  </div>
                  <input
                    type="text"
                    className="cv-cue-input"
                    value={cue.text}
                    onChange={(e) =>
                      onUpdateCueText(
                        selectedMovie.id,
                        activeTrack.id,
                        cue.id,
                        e.target.value,
                      )
                    }
                    aria-label={`Subtitle line ${idx + 1}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <aside className="cv-studio-preview">
            <h3 className="cv-studio-preview-title">Live Safe-Area Preview</h3>
            <div className="cv-studio-stage">
              <div className="cv-studio-stage-meta">
                <span>{selectedMovie.title}</span>
                <span>
                  {activeTrack.language} · {activeTrack.format}
                </span>
              </div>
              <div
                className="cv-studio-subtitle-box"
                style={{ fontSize: `${fontSizePx}px`, color: fontColor }}
              >
                {activeCue ? activeCue.text : "Select a cue line to preview"}
              </div>
            </div>

            <div className="cv-studio-info-list">
              <div>
                <span>Font Size ({fontSizePx}px)</span>
                <input
                  type="range"
                  min={12}
                  max={22}
                  value={fontSizePx}
                  onChange={(e) => setFontSizePx(Number(e.target.value))}
                  aria-label="Subtitle font size"
                />
              </div>
              <div>
                <span>Colour</span>
                <select
                  className="cv-select cv-select-xs"
                  value={fontColor}
                  onChange={(e) => setFontColor(e.target.value)}
                  aria-label="Subtitle colour"
                >
                  <option value="#FFFFFF">White</option>
                  <option value="#FDE047">Cinema Yellow</option>
                  <option value="#A78BFA">Lavender</option>
                </select>
              </div>
              <div>
                <span>Cue Count</span>
                <strong>{activeTrack.cues.length} lines</strong>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
