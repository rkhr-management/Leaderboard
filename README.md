# RK HR Management — PointLedger Leaderboard

Real-time monthly recruiter scoreboard, daily score logger, badge showcase, and Carry Forward CV tracker built with **React 19**, **Vite 8**, **Tailwind CSS v4**, **Motion (`motion/react`)**, **Recharts**, and **Firebase Firestore**.

Designed with an **Executive Arcade** feel: restrained corporate clarity anchored on RK HR's palette (`#0F2942` Navy, `#C81E1E` Crimson, `#D97706` Gold, `#059669` Emerald, `#F4F6FA` Canvas) with crisp GPU-composited motion, `tabular-nums` precision, and full `prefers-reduced-motion` support.

> **Live Data & Demo Mode Safety:** When Firebase secrets (`FIREBASE_CONFIG` or individual `VITE_FIREBASE_*` vars) are configured — as in `rkhr-management/Leaderboard`'s GitHub Actions workflow — `isDemoMode` resolves to `false` and the app connects directly to live Firestore with **zero schema or rules changes**. Demo Mode activates **only** when Firebase config is absent or `VITE_DEMO_MODE=true`.

---

## Feature Highlights

- **Executive Arcade Motion System (`src/utils/motion.ts`):** Unified calibrated springs (`snap`, `reorder`, `pop`, `drawer`, `odometer`), delta-time-normalized confetti physics (`CelebrationOverlay`), integer-safe `AnimatedNumber` tweens, `layoutId` sliding pills, zero double-FLIP row collisions, zero blank tab flashes, and live `prefers-reduced-motion` compliance.
- **Leaderboard & Rapid Scoring:** Live podium swap with crown settle & gold sheen, duel bar battlefront marker, `QuickScoreStrip` with SVG ring sweep, clamped card subtotals matching submit totals, viewport-safe floating `+XP` pill, and calm crimson deduction replays (zero confetti on negative scores).
- **Admin Carry Forward — Arcade Speed-Entry:**
  - **Keyboard-first matrix:** `Arrow` keys move across cells skipping holidays · `Enter`/`Space` open editor · `0–9` open editor prefilled · `+`/`-` nudge (with monotonic pending state) · `L` toggle Leave · `H` toggle highlight · `F` open Fill Date · `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` Undo/Redo (bounded stack of 20).
  - **Fill Date batch modal:** `Match Target`, cross-year-safe `Copy Prev Day`, `Fill Blanks → 0`, live `Impact Preview` with lockstep `AnimatedNumber` totals & `%`, and `Enter`/`ArrowDown`/`ArrowUp` row navigation.
  - **Feedback & delight:** Session Combo counter, `Day Complete` emerald toast with `Copy WhatsApp`, floating `AnimatePresence` toast with **Undo**, target-aware presets, `Escape`/`role="dialog"`/`autoFocus` modals, and compressor-limited Web Audio earcons (`Volume2`/`VolumeX`, muted by default).

---

## Animation Demos (Verified with Playwright + `/watch`)

All 15 flows below were recorded from the built app (`dist/` in Demo Mode, `0` console errors, `0` page errors) and visually verified frame-by-frame with `/watch`.

### Hero #8 → #1 Overtake, Confetti & Replay Card
![Hero overtake with confetti and podium swap](docs/animations/04_hero_overtake_confetti.gif)

### Quick Score Expand, Ring Sweep & `+XP` Pill
![Quick Score strip steppers and floating +XP pill](docs/animations/03_quick_score_strip.gif)

### Carry Forward — Quick Log Combo & Undo Toast
![Carry Forward Quick Log combo and Undo toast](docs/animations/10_cf_quick_log_combo.gif)

### Carry Forward — Fill Date, Match Target & Day Complete
![Fill Date smart fill, Impact Preview, and Day Complete banner](docs/animations/12_cf_fill_date_day_complete.gif)

### Carry Forward — Keyboard Grid Nav & `Ctrl+Z` Undo
![Keyboard grid navigation skipping holidays and undo](docs/animations/11_cf_keyboard_grid_undo.gif)

### Carry Forward — Cell Editor, Surplus Glow & Pulse Date Stepper
![Cell Editor surplus glow, Clear + Undo, and Pulse stepper](docs/animations/13_cf_cell_editor_and_pulse.gif)

### Deduction Replay (Calm Drop, Zero Confetti)
![Negative score deduction replay without confetti](docs/animations/05_deduction_replay.gif)

### Full Animation Catalog

<details>
<summary>Expand remaining 8 verified GIFs (tabs, sidebar, drawer, badges, activity, modals, mobile, reduced motion)</summary>

#### Tab Crossfades & `layoutId` Sliding Pills
![Tab transitions and layoutId pills](docs/animations/01_tabs_and_layoutid.gif)

#### Sidebar Collapse & Expand (Zero Recharts Tearing)
![Sidebar collapse and expand over Insights charts](docs/animations/02_sidebar_collapse.gif)

#### Breakdown Drawer, Timeframe & View Mode Controls
![Breakdown drawer and controls](docs/animations/06_drawer_and_controls.gif)

#### Badges Showcase & Hall of Fame Modal
![Badges and Hall of Fame](docs/animations/07_badges_and_hof.gif)

#### Activity Feed Wrapped Pills & Delete Collapse
![Activity feed filter and smooth row delete](docs/animations/08_activity_filter_delete.gif)

#### Score Logger Modal Exit & Insights Accordions
![ScoreLoggerPanel single clean exit and Insights](docs/animations/09_modals_and_insights.gif)

#### Mobile Navigation (`390×844`) & More Sheet
![Mobile bottom bar and More sheet](docs/animations/14a_mobile_nav.gif)

#### Reduced Motion (`prefers-reduced-motion: reduce`)
![Reduced motion instant swaps with zero confetti](docs/animations/14b_reduced_motion.gif)

</details>

---

## Local Development & Verification

```bash
npm install --legacy-peer-deps

# Start local dev server (Demo Mode automatically runs when no Firebase config is present)
npm run build && npx vite preview --host 127.0.0.1 --port 4173

# Run unit & service tests (62/62 passing)
npx tsx --test tests/*.test.ts

# Typecheck & production build
npm run lint
npm run build
```

### Firebase Environment Configuration
Provide **either**:
- `VITE_FIREBASE_CONFIG` (JSON string with `apiKey`, `projectId`, `appId`, `firestoreDatabaseId`), **or**
- Individual vars: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_DATABASE_ID` (plus optional `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`), **or**
- A local `firebase-applet-config.json` in the project root.

`src/firebase.ts` reads literal `import.meta.env.VITE_*` properties so Vite statically inlines them into production builds. Never commit live credentials.

### Deployment
Pushes to `main` / `master` trigger `.github/workflows/deploy.yml` to build and deploy `dist/` to GitHub Pages. Open changes via Pull Request from a feature branch to review before replacing the live site.
