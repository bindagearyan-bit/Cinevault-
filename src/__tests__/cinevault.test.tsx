import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { SubtitleStudioPage } from "../pages/SubtitleStudioPage";
import { MovieItem } from "../types/media";
import { formatCuesToSrt, parseSrtOrVtt } from "../services/systemBridge";

const TEST_MOVIES: MovieItem[] = [
  {
    id: "test-1",
    title: "Test Video One",
    year: 2024,
    runtimeMinutes: 12,
    genres: ["Local Media"],
    director: "Local",
    rating: "LOCAL",
    synopsis: "Test item",
    artworkSource: "ffmpeg-local",
    artworkAttribution: "Local",
    videoSpec: {
      resolution: "1080p",
      codec: "H264",
      audio: "AAC",
      container: "MP4",
      fileSize: "100 MB",
      filePath: "C:\\Videos\\Test1.mp4",
    },
    subtitles: [
      {
        id: "t1-en",
        language: "English",
        code: "en",
        format: "SRT",
        offsetMs: 0,
        cues: [{ id: "c1", startTime: "00:00:01,000", endTime: "00:00:02,000", text: "Hi" }],
      },
    ],
    addedAt: "2026-12-10",
    isFavourite: false,
  },
  {
    id: "test-2",
    title: "Test Video Two",
    year: 2025,
    runtimeMinutes: 20,
    genres: ["Local Media"],
    director: "Local",
    rating: "LOCAL",
    synopsis: "Test item 2",
    artworkSource: "ffmpeg-local",
    artworkAttribution: "Local",
    videoSpec: {
      resolution: "4K UHD",
      codec: "HEVC",
      audio: "AAC",
      container: "MKV",
      fileSize: "400 MB",
      filePath: "C:\\Videos\\Test2.mkv",
    },
    subtitles: [],
    addedAt: "2026-12-11",
    isFavourite: false,
  },
];

async function renderAppSettled() {
  localStorage.setItem("cinevault.permissionsOnboarded.v1", "true");
  await act(async () => {
    render(<App />);
    await Promise.resolve();
  });
}

describe("CineVault Frontend Smoke & Regression Suite", () => {
  it("renders Home dashboard and navigates across all 8 sections", async () => {
    await renderAppSettled();

    expect(screen.getByText("Welcome to CineVault.")).toBeInTheDocument();

    const sidebar = screen.getByLabelText("Main navigation");
    const navLabels = [
      "My Library",
      "Continue Watching",
      "Watch History",
      "Playlists",
      "Favourites",
      "Subtitle Studio",
      "Settings",
      "Home",
    ];

    for (const label of navLabels) {
      const btn = within(sidebar).getByRole("button", {
        name: new RegExp(`^${label}`, "i"),
      });
      fireEvent.click(btn);
    }

    expect(screen.getByText("Welcome to CineVault.")).toBeInTheDocument();
  });

  it("filters movies via top search input and clears cleanly", async () => {
    await renderAppSettled();

    const search = screen.getByLabelText("Search CineVault collection");
    fireEvent.change(search, { target: { value: "Dune" } });

    expect(screen.getByText(/Search results for "Dune"/i)).toBeInTheDocument();
    expect(screen.getByText("0 matches")).toBeInTheDocument();

    const clearBtn = screen.getByLabelText("Clear search");
    fireEvent.click(clearBtn);

    expect(screen.getByText("Welcome to CineVault.")).toBeInTheDocument();
  });

  it("creates, renames, and deletes playlists in Playlists view", async () => {
    await renderAppSettled();

    const sidebar = screen.getByLabelText("Main navigation");
    fireEvent.click(within(sidebar).getByRole("button", { name: /^Playlists/i }));
    fireEvent.click(screen.getByRole("button", { name: /New Playlist/i }));

    fireEvent.change(screen.getByPlaceholderText(/Playlist title/i), {
      target: { value: "QA Test Reel" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Create$/i }));

    expect(screen.getAllByText("QA Test Reel").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Rename playlist" }));
    const renameInput = screen.getByRole("textbox", { name: "Rename playlist" });
    fireEvent.change(renameInput, { target: { value: "QA Renamed Reel" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(screen.getAllByText("QA Renamed Reel").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Delete playlist" }));
    expect(screen.queryByText("QA Renamed Reel")).not.toBeInTheDocument();
  });

  it("syncs SubtitleStudioPage when initialMovieId prop updates (BUG-011 regression)", () => {
    const noop = vi.fn();
    const { rerender } = render(
      <SubtitleStudioPage
        movies={TEST_MOVIES}
        initialMovieId="test-1"
        onUpdateCueText={noop}
        onAdjustOffset={noop}
        onResetOffset={noop}
        onAddCue={noop}
        onImportOrReplaceTrack={noop}
      />,
    );

    const movieSelect = screen.getByLabelText(
      "Select film for subtitle editing",
    ) as HTMLSelectElement;
    expect(movieSelect.value).toBe("test-1");

    rerender(
      <SubtitleStudioPage
        movies={TEST_MOVIES}
        initialMovieId="test-2"
        onUpdateCueText={noop}
        onAdjustOffset={noop}
        onResetOffset={noop}
        onAddCue={noop}
        onImportOrReplaceTrack={noop}
      />,
    );

    expect(movieSelect.value).toBe("test-2");
  });

  it("parses and exports SRT/VTT subtitles accurately", () => {
    const sampleSrt = `1\n00:00:01,000 --> 00:00:03,500\nFirst dialogue line.\n\n2\n00:00:04,000 --> 00:00:06,200\nSecond dialogue line.`;
    const cues = parseSrtOrVtt(sampleSrt);
    expect(cues).toHaveLength(2);
    expect(cues[0].text).toBe("First dialogue line.");
    expect(cues[1].startTime).toBe("00:00:04,000");

    const exported = formatCuesToSrt(cues);
    expect(exported).toContain("00:00:01,000 --> 00:00:03,500");
    expect(exported).toContain("Second dialogue line.");
  });
});
