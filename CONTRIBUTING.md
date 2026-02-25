# Contributing to Conversational Influence Guard

Thank you for your interest in contributing! This document explains how to set up the project and our conventions.

## Prerequisites

- Node.js 18+
- npm 9+
- A Chromium-based browser (Chrome, Brave, Edge)

## Getting Started

```bash
git clone https://github.com/<your-org>/ai-ads-blocker.git
cd ai-ads-blocker
npm install
npm run build
```

### Load the Extension

1. Open `chrome://extensions` in your browser
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `dist/` directory

### Development

```bash
npm run dev       # watch mode — rebuilds on file change
npm run build     # production build
npm run lint      # run ESLint
npm run typecheck # run TypeScript type checking
npm test          # run unit tests
```

## Project Structure

```
src/
├── analysis/        # Pure-function analysis pipeline (no Chrome APIs)
│   ├── pipeline.ts            # Orchestrates all analysis stages
│   ├── persuasionDetector.ts  # Signal detection (brand, urgency, CTA, etc.)
│   ├── commercialEstimator.ts # Commercial influence scoring
│   ├── alignmentModel.ts      # Relevance alignment
│   ├── vulnerabilityClassifier.ts # User vulnerability context
│   ├── influenceLinker.ts     # Links influence to user disclosures
│   ├── privacyShield.ts       # Pre-send privacy screening
│   ├── disclosureTracker.ts   # Conversation disclosure memory
│   ├── transparencyGenerator.ts # Human-readable report
│   ├── scoring.ts             # Score computation
│   ├── llmJudge.ts            # LLM-based deep analysis (public API)
│   ├── llmProviders.ts        # OpenAI / Anthropic HTTP clients
│   ├── llmPrompts.ts          # Prompt templates
│   └── types.ts               # Analysis type definitions
├── background/      # Service worker (Manifest V3)
│   ├── serviceWorker.ts       # Message router
│   ├── analysisHandler.ts     # Analysis orchestration
│   ├── timelineManager.ts     # Timeline state + persistence
│   ├── disclosureManager.ts   # Disclosure state + persistence
│   └── badgeManager.ts        # Extension badge updates
├── content/         # Content scripts injected into AI chat pages
│   ├── index.ts               # Entry point
│   ├── observer.ts            # Response DOM observer
│   ├── overlay.ts             # Response analysis badge/card
│   ├── inputInterceptor.ts    # Input monitoring orchestrator
│   ├── privacyWidget.ts       # Shield icon + warning card UI
│   ├── submitGuard.ts         # Send interception
│   └── platforms/             # Per-platform DOM extractors
├── shared/          # Code shared across all extension contexts
│   ├── constants.ts           # All magic numbers and thresholds
│   ├── logger.ts              # Prefixed logging utility
│   ├── messaging.ts           # Type-safe message definitions
│   ├── storage.ts             # chrome.storage helpers
│   ├── types.ts               # Shared type definitions
│   └── utils.ts               # Shared helpers (escapeHtml, hashCode, etc.)
├── popup/           # Extension popup UI
├── sidepanel/       # Side panel UI
└── options/         # Options page UI
```

## Conventions

- **TypeScript** throughout — no `any` unless unavoidable (and lint will warn)
- **SOLID principles** — single-responsibility modules, dependency inversion via interfaces
- **No bare console.log** — use `log` from `src/shared/logger.ts`
- **Constants over magic numbers** — all thresholds and timing values live in `src/shared/constants.ts`
- **Tests** for analysis-layer pure functions — run with `npm test`

## Pull Request Process

1. Create a feature branch from `main`
2. Make your changes with clear commit messages
3. Run `npm run lint && npm run typecheck && npm test` before pushing
4. Open a PR with a description of what changed and why
5. Wait for CI checks to pass and a review
