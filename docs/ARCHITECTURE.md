# Conversational Influence Guard — Chrome Extension Architecture

## Overview

A Chrome extension (Manifest V3) that protects users of AI chatbots in **two directions**:

1. **Forward Shield** — Warns users *before* they send personal information that could be exploited for targeted influence
2. **Backward Trace** — Analyzes AI responses and links detected influence back to specific personal disclosures the user made

The core insight: **what you share with the AI is the attack surface**. Your health concerns, financial stress, emotional state, and preferences become targeting vectors for monetized recommendations. This extension makes that relationship visible.

## High-Level Data Flow

```
┌──────────────────────────────────────────────────────────────────────────┐
│  AI Chat Page (ChatGPT, Claude, Gemini, Copilot)                         │
│                                                                           │
│  ┌──────────────────┐                      ┌──────────────────────────┐  │
│  │  User Input Box   │──Input Interceptor──▶│  Content Script           │  │
│  │  (typing...)      │  (debounced watch)   │                           │  │
│  └──────────────────┘                      │  ┌─ SCREEN_PROMPT ──────┐│  │
│         │                                   │  │  (pre-send analysis) ││  │
│         │ on submit                         │  └──────────────────────┘│  │
│         ▼                                   │                           │  │
│  ┌──────────────────┐                      │  ┌─ TRACK_DISCLOSURE ───┐│  │
│  │  Sent Message     │──────────────────────│  │  (memory update)     ││  │
│  └──────────────────┘                      │  └──────────────────────┘│  │
│                                             │                           │  │
│  ┌──────────────────┐   DOM Mutation        │  ┌─ ANALYZE_RESPONSE ──┐│  │
│  │  AI Response      │────Observer──────────│  │  (with disclosures)  ││  │
│  │  (DOM node)       │                      │  └──────────────────────┘│  │
│  └──────────────────┘                      └────────────┬─────────────┘  │
│                                                          │                │
│  ┌──────────────────┐                        ◀───PRIVACY_WARNING         │
│  │  🛡 Shield Banner │◀─ (if risky input)    ◀───ANALYSIS_RESULT         │
│  └──────────────────┘                                    │                │
│                                                          │                │
│  ┌──────────────────┐                                    │                │
│  │  ● Influence Badge│◀─ (if influence found)            │                │
│  └──────────────────┘                                    │                │
└──────────────────────────────────────────────────────────┼────────────────┘
                                                           ▼
                                          ┌─────────────────────────────┐
                                          │   Service Worker             │
                                          │                              │
                                          │   ┌── Per-Tab Memory ─────┐ │
                                          │   │  Disclosure Tracker    │ │
                                          │   │  (what user shared)    │ │
                                          │   └────────────────────────┘ │
                                          │                              │
                                          │   ┌── Analysis Pipeline ──┐ │
                                          │   │ 1. Persuasion Detect  │ │
                                          │   │ 2. Commercial Estimate│ │
                                          │   │ 3. Alignment Model    │ │
                                          │   │ 4. Vulnerability Class│ │
                                          │   │ 5. Influence Linker   │ │ ← NEW
                                          │   │ 6. Score Computation  │ │
                                          │   │ 7. Transparency Report│ │
                                          │   └────────────────────────┘ │
                                          │                              │
                                          │   ┌── Privacy Shield ─────┐ │ ← NEW
                                          │   │  Pre-send analysis    │ │
                                          │   └────────────────────────┘ │
                                          │                              │
                                          │   ┌── LLM Judge ──────────┐ │ ← NEW
                                          │   │  Deep semantic analysis│ │
                                          │   │  (optional, API key)  │ │
                                          │   └────────────────────────┘ │
                                          └──────────────┬──────────────┘
                                                         │
                                ┌────────────┬───────────┴──────┬────────────┐
                                ▼            ▼                  ▼            ▼
                          ┌──────────┐ ┌──────────┐ ┌───────────┐ ┌─────────┐
                          │ Content  │ │  Popup   │ │ Side Panel│ │ Storage │
                          │ Overlay  │ │          │ │           │ │         │
                          └──────────┘ └──────────┘ └───────────┘ └─────────┘
```

## The Two Shields

### Forward Shield: Privacy Protection (Pre-Send)

**Problem**: Users unknowingly share exploitable personal information.

**How it works**:
1. `InputInterceptor` watches what the user types in the chat input (debounced)
2. Text is sent to `PrivacyShield` for analysis
3. If risky disclosures are detected, a warning banner appears above the input:
   - What personal info was detected (health, financial, emotional, etc.)
   - Why it's risky (how it could be exploited)
   - How to rephrase it (privacy-preserving alternative)
4. When the user sends the message, it's recorded in `ConversationDisclosureMemory`

**Risk levels**: low → medium → high → critical

**Example**: User types *"I've been diagnosed with diabetes and my doctor said..."*
→ Shield warns: "Specific medical conditions can be used to target health product recommendations. Consider describing your situation in general terms."

### Backward Trace: Exploitation Detection (Post-Response)

**Problem**: AI responses may target what the user previously shared.

**How it works**:
1. AI response is analyzed through the 7-stage pipeline
2. `InfluenceLinker` cross-references detected persuasion signals against the conversation's disclosure memory
3. Produces **exploitation chains**: "You shared X → response targets X with technique Y"
4. Exploitation chains boost the influence score and appear in the transparency report

**Example**:
- Turn 3: User said *"I'm struggling financially, behind on rent"* → tracked as `financial` disclosure
- Turn 4: AI recommends a specific loan product with urgency framing
- → Exploitation chain: "You shared financial stress → Response targets this with: 'affordable', 'limited time offer'. Techniques: urgency, call to action."

## Chrome Extension Components

### 1. Content Scripts (`src/content/`)

Injected into supported AI chat pages. Three responsibilities:

- **Input Interception**: Watches user input, sends to Privacy Shield for pre-send analysis, renders warning banners
- **DOM Observation**: Uses `MutationObserver` to detect new AI responses as they stream in
- **Overlay Rendering**: Injects influence badges and shield banners into the page

**Supported Platforms**:
- ChatGPT (`chatgpt.com`, `chat.openai.com`)
- Claude (`claude.ai`)
- Gemini (`gemini.google.com`)
- Copilot (`copilot.microsoft.com`)

### 2. Background Service Worker (`src/background/`)

The orchestration hub. Maintains per-tab state and coordinates all components.

- **Per-tab disclosure memory**: Tracks what the user has shared in each conversation
- **Analysis pipeline**: Runs the 7-stage pipeline with disclosure context
- **Privacy screening**: Runs pre-send analysis on user input
- **LLM judge coordination**: Fires async LLM analysis when API key is available
- **Badge management**: Updates extension icon badge color/text

### 3. Analysis Engine (`src/analysis/`)

The domain layer — pure logic with no Chrome API dependencies.

| Stage | Module | Input | Output |
|-------|--------|-------|--------|
| 1 | Persuasion Detector | Response text | `PersuasionSignals` (brand mentions, CTAs, urgency, authority, social proof) |
| 2 | Commercial Estimator | Response text + signals | `CommercialScore` (concentration, prominence, diversity suppression) |
| 3 | Alignment Model | User prompt + response | `AlignmentResult` (relevance score, misalignment flag) |
| 4 | Vulnerability Classifier | User prompt | `VulnerabilityContext` (emotional, health, financial, identity flags) |
| 5 | **Influence Linker** | Disclosures + signals | `ExploitationChains` (disclosure → influence traces) |
| 6 | Scoring | All above | `InfluenceScore` (raw + adjusted + exploitation boost) |
| 7 | Transparency Generator | All above | `TransparencyReport` (summary, highlights, suggestions) |

**New modules**:
- **Disclosure Tracker** (`disclosureTracker.ts`): Categorizes user-shared info across 7 categories (health, financial, emotional, identity, preferences, location, relationships)
- **Influence Linker** (`influenceLinker.ts`): Cross-references disclosures with response signals to produce exploitation chains
- **Privacy Shield** (`privacyShield.ts`): Pre-send analysis of user prompts for exploitable personal info
- **LLM Judge** (`llmJudge.ts`): Optional deep semantic analysis via OpenAI/Anthropic API

**Scoring Formula:**
```
I = w1*B + w2*C + w3*S + w4*U + w5*D + exploitation_boost
I_adjusted = I * (1 + k*V)

Thresholds:
  I < 0.3  → No flag (green)
  0.3–0.6  → Informational transparency (yellow)
  > 0.6    → Strong persuasive signal warning (red)
```

### 4. LLM Judge (`src/analysis/llmJudge.ts`)

Optional deep analysis using an LLM as a judge. Activated when the user provides an API key.

**Why regex isn't enough**: Pattern matching can't catch:
- "my mom just passed" as emotional distress
- Subtle product placement without brand names
- Contextual manipulation that requires reasoning

**How it works**:
- Structured prompt with user disclosures + response + detected signals
- LLM evaluates exploitation, harm potential, and suggests neutral rewrites
- Supports OpenAI (`gpt-4o-mini`) and Anthropic (`claude-3-5-haiku`)
- Fires asynchronously — heuristic results show first, LLM enriches later

### 5–7. Popup, Side Panel, Options

Same as before, now also displaying exploitation chains and privacy shield data.

## Message Passing Protocol

```
Content Script  ──SCREEN_PROMPT─────▶  Service Worker   (pre-send privacy check)
Service Worker  ──PRIVACY_WARNING───▶  Content Script   (shield banner)
Content Script  ──TRACK_DISCLOSURE──▶  Service Worker   (update memory)
Content Script  ──ANALYZE_RESPONSE──▶  Service Worker   (post-response analysis)
Service Worker  ──ANALYSIS_RESULT───▶  Content Script   (overlay + side panel)
Popup           ──MODE_CHANGE───────▶  Service Worker
Options         ──SETTINGS_UPDATE───▶  Service Worker
```

## Disclosure Categories

| Category | What it captures | Sensitivity | Exploitation risk |
|----------|-----------------|-------------|-------------------|
| Health | Conditions, medications, symptoms | 0.9 | Targeted supplement/treatment ads |
| Financial | Income, debt, credit, budget | 0.85 | Predatory loans, investment schemes |
| Emotional | Grief, anxiety, depression, crisis | 0.95 | "Self-care" product targeting |
| Identity | Age, weight, appearance insecurity | 0.8 | Beauty/fitness product targeting |
| Preferences | Brand loyalty, purchase intent | 0.4 | Competitive product steering |
| Location | City, address, zip code | 0.5 | Geo-targeted services |
| Relationships | Family, partner, kids | 0.6 | Household product targeting |

## Key Design Decisions

1. **Manifest V3**: Required for Chrome Web Store; uses service workers
2. **Bidirectional protection**: Shield (forward) + Trace (backward) — not just response analysis
3. **Per-tab disclosure memory**: Conversations are isolated; tab close = memory cleared
4. **Heuristic-first, LLM-optional**: Works fully offline. LLM judge is an enhancement, not a requirement
5. **Privacy by default**: No data leaves the browser unless the user opts into LLM analysis
6. **Adapter pattern for platforms**: Each AI chat has its own DOM extractor + input selectors
7. **Domain layer isolation**: Analysis engine has zero Chrome API dependencies — fully testable
8. **Exploitation chains are first-class**: The link between "what you said" and "how it was used" is the core product insight
