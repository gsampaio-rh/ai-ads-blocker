# Project Checklist — Conversational Influence Guard

## Sprint 0: Foundation (Current)

- [x] Project scaffolding (manifest.json, package.json, tsconfig, webpack)
- [x] Architecture documentation
- [x] Core type definitions and interfaces
- [x] Analysis pipeline skeleton (all 7 stages)
- [x] Disclosure Tracker with 7 category classifiers
- [x] Influence Linker (disclosure → response exploitation chains)
- [x] Privacy Shield (pre-send prompt screening)
- [x] LLM Judge module (OpenAI + Anthropic support)
- [x] Content script with platform extractors (ChatGPT, Claude, Gemini)
- [x] Input interceptor for pre-send privacy warnings
- [x] DOM MutationObserver for response detection
- [x] Background service worker with per-tab disclosure memory
- [x] Popup UI shell (status + mode toggle)
- [x] Side panel UI shell (analysis details)
- [x] In-page overlay for influence badges
- [ ] Placeholder icons for extension
- [ ] Build and load extension in Chrome
- [ ] End-to-end smoke test on ChatGPT

## Sprint 1: Persuasion Detection MVP

- [ ] Tune persuasion signal detector patterns (reduce false positives)
- [ ] Tune privacy shield patterns (reduce false positives)
- [ ] Test exploitation chain quality with real ChatGPT conversations
- [ ] Wire analysis results to popup summary stats
- [ ] Wire exploitation chains to side panel cards
- [ ] Add unit tests for persuasion detector
- [ ] Add unit tests for disclosure tracker
- [ ] Add unit tests for influence linker
- [ ] Manual QA on ChatGPT: health, financial, emotional scenarios

## Sprint 2: Full Pipeline Hardening

- [ ] Harden commercial likelihood estimator
- [ ] Harden relevance alignment model
- [ ] Improve vulnerability classifier (combine prompt + disclosure memory)
- [ ] Improve transparency report with exploitation-specific language
- [ ] Side panel shows exploitation chains with visual disclosure→response links
- [ ] Unit tests for all analysis stages
- [ ] Integration tests for full pipeline

## Sprint 3: LLM Judge & Multi-Platform

- [ ] Test LLM judge with OpenAI API
- [ ] Test LLM judge with Anthropic API
- [ ] Merge LLM judgment into side panel UI
- [ ] Claude.ai extractor + input interceptor QA
- [ ] Gemini extractor + input interceptor QA
- [ ] Copilot extractor + input interceptor
- [ ] Platform detection and auto-switching
- [ ] Cross-platform integration tests

## Sprint 4: Polish & Settings

- [ ] Options page with full settings UI
- [ ] Strict mode (rewrite/filter responses)
- [ ] Analysis history and session stats (per tab)
- [ ] Extension icon badge (green/yellow/red)
- [ ] Privacy shield banner polish (animation, dismiss behavior)
- [ ] Disclosure memory viewer in side panel
- [ ] Export/clear disclosure memory
- [ ] Chrome Web Store listing preparation

## Definition of Done (per item)

- Code compiles with zero TypeScript errors
- Unit tests pass for new logic
- Extension loads in Chrome without errors
- Feature works on target platform(s)
