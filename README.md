# Conversational Influence Guard

A Chrome extension that detects, scores, and explains persuasive signals within AI-generated responses. It protects users in two directions:

- **Forward Shield** — Warns before you send exploitable personal information
- **Backward Trace** — Links detected influence in AI responses back to what you shared

## Quick Start (Local Development)

### Prerequisites

- **Node.js** 20+ ([download](https://nodejs.org/))
- **Google Chrome** 116+ (for Side Panel API support)

### 1. Install Dependencies

```bash
npm install
```

### 2. Build the Extension

```bash
# Production build (minified)
npm run build

# Development build (watch mode — rebuilds on file changes)
npm run dev
```

This compiles TypeScript, bundles everything, and outputs to the `dist/` folder.

### 3. Load in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in the top-right corner)
3. Click **Load unpacked**
4. Select the `dist/` folder inside this project
5. The extension icon (blue shield) appears in your toolbar

### 4. Test It

1. Navigate to [ChatGPT](https://chatgpt.com), [Claude](https://claude.ai), or [Gemini](https://gemini.google.com)
2. Start a conversation — the extension automatically monitors responses
3. Click the extension icon to see the popup with status and scores
4. Right-click the extension icon → **Open side panel** for detailed analysis

### 5. Development Workflow

```bash
# Start watch mode (rebuilds on save)
npm run dev
```

After each rebuild:
- Go to `chrome://extensions/`
- Click the **reload** button (circular arrow) on the extension card
- Refresh the AI chat tab

**Type checking** (without building):
```bash
npm run typecheck
```

**Run tests**:
```bash
npm test
```

## Project Structure

```
src/
├── analysis/          # Core analysis engine (no Chrome deps, fully testable)
│   ├── pipeline.ts              # 7-stage analysis orchestrator
│   ├── persuasionDetector.ts    # Brand mentions, CTAs, urgency, authority
│   ├── commercialEstimator.ts   # Recommendation concentration & diversity
│   ├── alignmentModel.ts        # Prompt-response relevance scoring
│   ├── vulnerabilityClassifier.ts # Sensitive context detection
│   ├── disclosureTracker.ts     # Tracks personal info shared by user
│   ├── influenceLinker.ts       # Links disclosures → influence in responses
│   ├── privacyShield.ts         # Pre-send privacy risk analysis
│   ├── llmJudge.ts              # Optional LLM-as-judge (OpenAI/Anthropic)
│   ├── scoring.ts               # Weighted scoring formula
│   ├── transparencyGenerator.ts # Human-readable explanations
│   └── types.ts                 # All analysis types
├── content/           # Injected into AI chat pages
│   ├── index.ts                 # Entry point (platform detection, wiring)
│   ├── observer.ts              # DOM MutationObserver for AI responses
│   ├── inputInterceptor.ts      # Watches user input for privacy shield
│   ├── overlay.ts               # In-page influence badges
│   └── platforms/               # Per-platform DOM extractors
│       ├── chatgpt.ts
│       ├── claude.ts
│       ├── gemini.ts
│       └── platformDetector.ts
├── background/        # Service worker (orchestration hub)
│   └── serviceWorker.ts
├── popup/             # Extension popup UI
├── sidepanel/         # Detailed analysis side panel
├── options/           # Settings page
└── shared/            # Cross-component types, messaging, storage
```

## Configuration

Click the extension icon → **Settings**, or right-click → **Options**.

| Setting | Default | Description |
|---------|---------|-------------|
| Analysis Mode | Advisory | Passive (indicators only), Advisory (explanations), Strict (rewrite) |
| Sensitivity | 0.3 | Lower = flags more responses. Range: 0.1–0.8 |
| Platforms | All enabled | Toggle per-platform monitoring |
| API Key | None | Optional. Enables LLM-as-judge for deeper semantic analysis |

## Publishing to Chrome Web Store

### 1. Prepare the Build

```bash
npm run clean
npm run build
```

### 2. Create the ZIP

```bash
cd dist
zip -r ../conversational-influence-guard.zip . -x "*.DS_Store"
cd ..
```

### 3. Submit to Chrome Web Store

1. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Sign in with a Google account (one-time $5 registration fee)
3. Click **New Item**
4. Upload `conversational-influence-guard.zip`
5. Fill in the listing details:
   - **Description**: Use the content from `MD.md`
   - **Category**: Productivity
   - **Screenshots**: Capture the popup, side panel, and shield banner in action
   - **Icons**: Already included in the build (16, 48, 128px)
6. Set **Visibility** to Public (or Unlisted for beta testing)
7. Submit for review

**Review timeline**: Typically 1–3 business days. Extensions requesting `host_permissions` may take longer.

### Permissions Justification (for review)

Chrome reviewers will ask why each permission is needed:

| Permission | Justification |
|------------|---------------|
| `storage` | Stores user settings and session analysis stats locally |
| `activeTab` | Reads the current tab URL to detect supported AI platforms |
| `sidePanel` | Displays detailed analysis results in a side panel |
| `host_permissions` (5 domains) | Content scripts must run on AI chat pages to read responses and intercept input |

## Distributing Without the Web Store

For internal testing or side-loading:

### Option A: Share the `dist/` Folder

1. Build: `npm run build`
2. Share the `dist/` folder (zip or repo)
3. Recipients load it via `chrome://extensions/` → Load unpacked

### Option B: Create a `.crx` File

1. Go to `chrome://extensions/`
2. Click **Pack extension**
3. Set **Extension root directory** to the `dist/` folder
4. Click **Pack Extension** — produces a `.crx` file and a `.pem` private key
5. Keep the `.pem` key safe (needed for updates)
6. Share the `.crx` file — recipients drag it into `chrome://extensions/`

**Note**: `.crx` files from outside the Web Store trigger Chrome warnings. For wider distribution, the Web Store is the recommended path.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full technical architecture, data flow diagrams, and design decisions.

## License

TBD
