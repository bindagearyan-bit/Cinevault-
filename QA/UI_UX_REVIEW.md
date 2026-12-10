# CineVault — UI/UX Review

- **Brand & Iconography:** Original geometric SVG vault-gate mark (`branding/assets/`) and Lucide React icons (`strokeWidth={1.75}`) are consistent across Splash, Sidebar, Player, Subtitle Studio, Settings, and Windows `.ico`.
- **Palette & Typography:** `#09090D` background, `#111116` sidebar, `#191922` cards, `#8B5CF6`/`#A78BFA` purple/lavender accents, and bundled offline `@fontsource/inter` weights (`400`–`700`).
- **Accessibility & Responsive Windows:** Supports `800×600` minimum window size with automatic compact icon-rail collapse below `880px`, `Ctrl+K` search shortcut, keyboard playback shortcuts, and `:focus-visible` outlines.
- **Note:** Automated headless Chrome inspection could not run (`DevToolsActivePort` ENOENT); UI behavior was verified via Vitest + React Testing Library and production Vite build.
