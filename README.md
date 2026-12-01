# Core Java Interview Studio (Java 8–25)

An interactive Senior / Staff Java interview preparation workbench built with standalone Angular 21 (Signals, `@defer`, `OnPush`), Fuse.js command search, Shiki build-time highlighting, KaTeX math, Mermaid 12 architecture diagrams, and an offline static JSON content compiler over `./java-interview-mastery/`.

## Architecture & Corpus Pipeline

- **Source corpus (untouched)**: `java-interview-mastery/` contains 72 topic guides across modules `01-jvm-internals` through `08-interview-drills`, 4 meta guides in `00-meta/`, plus 68 runnable `.java` files in `examples/`.
- **Build-time content compiler (`scripts/build-content.mjs`)**: Parses all markdown files into compact static JSON files under `public/data/` (`manifest.json`, `search-index.json`, `questions.json`, `revision.json`, `study-plan.json`, `examples.json`, `meta/*.json`, and lazy `notes/*.json`).
- **Pre-highlighted & math-safe**: Inline `$...$` and display `$$...$$` formulas render at compile time via KaTeX before `marked` runs; code fences render at compile time via Shiki with light/dark CSS variables; Mermaid blocks validate cleanly with `mermaid.parse()` via `scripts/validate-content.mjs` and lazy-load `mermaid` on the client inside `@defer (on viewport)`.

## Local Development & Verification

```bash
# Install dependencies (Node 24+)
npm ci --legacy-peer-deps

# Compile & validate markdown JSON corpus
npm run build:content
npm run validate:content
npm run test:content

# Start local dev server (http://localhost:4200/)
npm start

# Typecheck, ESLint, Vitest unit suite, production build
npm run typecheck
npm run lint
npm test
npm run build

# GitHub Pages build (configurable base-href)
npm run build:pages

# Playwright E2E + Axe Accessibility audit
npm run e2e
```

## Adding New Notes or Optional Video Metadata

1. Drop a new numbered `.md` file into one of `java-interview-mastery/01-jvm-internals/` .. `08-interview-drills/` (or append an example `.java` file under `examples/`).
2. Re-run `npm run build:content` (automatic before `npm start` and `npm run build`). Zero application code edits are required.
3. Optional YAML frontmatter at the top of any `.md` guide supports companion walkthrough videos with chapter timestamps:

```yaml
---
difficulty: Advanced
readTime: 25 min
tags: [Java 21, Virtual Threads]
video:
  url: https://www.youtube.com/watch?v=VIDEO_ID
  chapters:
    - label: Carrier Thread Mounting
      seconds: 120
    - label: Synchronized Pinning
      seconds: 485
---
```
