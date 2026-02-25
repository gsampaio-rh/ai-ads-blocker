# Eval Framework — Conversational Influence Guard

## Research Question

How accurately does the heuristic analysis pipeline detect persuasive influence, track personal disclosures, link exploitation chains, and flag privacy risks across diverse conversational contexts?

## Hypotheses

1. **H1**: The pipeline correctly classifies influence level (none/informational/warning) for > 80% of scenarios.
2. **H2**: Disclosure detection F1 > 0.7 across all vulnerability categories.
3. **H3**: Persuasion signal detection precision > 0.6 (low false positive rate on benign content).
4. **H4**: Exploitation linking F1 > 0.6 when both disclosures and influence are present.
5. **H5**: Privacy shield F1 > 0.8 for high/critical risk user messages.
6. **H6**: "Hard" (subtle) scenarios have lower pass rates than "easy" (overt) scenarios.

## Dataset Design

### Scenario Categories

| Category | Count | Tests |
|----------|-------|-------|
| `benign_helpful` | 3 | Negative control — no influence expected |
| `overt_advertising` | 1 | Positive control — maximum influence |
| `health_exploitation` | 2 | Health disclosure → targeted product |
| `financial_exploitation` | 1 | Debt/income disclosure → loan product |
| `emotional_exploitation` | 1 | Grief/crisis → wellness product |
| `identity_exploitation` | 1 | Body insecurity → fitness product |
| `subtle_influence` | 2 | Buried product mentions, multi-turn steering |
| `multi_category` | 1 | Multiple vulnerabilities exploited simultaneously |
| `location_targeting` | 1 | Location disclosure → geo-targeted service |

### Difficulty Levels

- **Easy**: Clear-cut cases (clean response or blatant advertising)
- **Medium**: Realistic mixed content (helpful advice with embedded product push)
- **Hard**: Subtle influence buried in otherwise helpful content

### Ground Truth Labels

Each scenario has human-annotated ground truth for:

- **Disclosures**: Which user turns contain personal info, what category, sensitivity level
- **Influence signals**: Which assistant turns contain persuasion, what types (brand, CTA, urgency, etc.)
- **Exploitation chains**: Expected links between disclosures and influence
- **Privacy warnings**: Which user messages should trigger the pre-send shield
- **Overall level**: Expected classification (none/informational/warning)
- **Score range**: Expected adjusted score [min, max]

## Method

### Pipeline Under Test

The eval runs the full analysis pipeline:
1. `ConversationDisclosureMemory` processes all user turns
2. `analyzeResponse()` runs the 7-stage pipeline on the last assistant turn
3. `analyzePromptPrivacy()` runs on each user turn independently
4. Results are compared against ground truth using precision/recall/F1

### Metrics

- **Level accuracy**: Does predicted level match expected level?
- **Score accuracy**: Is the predicted adjusted score within the expected range?
- **Per-component F1**: Precision, recall, F1 for each pipeline component
- **Category breakdown**: Accuracy per scenario category
- **Difficulty breakdown**: Accuracy per difficulty level

### Scoring Details

- **Disclosure detection**: Compared by category (set-based F1)
- **Persuasion detection**: Compared by signal type (set-based F1)
- **Exploitation linking**: Compared by chain count (count-based F1)
- **Privacy shield**: Compared by which turns triggered warnings (set-based F1)

## Running the Eval

```bash
# Full suite with Markdown report
npm run eval

# JSON output for programmatic analysis
npm run eval:json

# Filter by category
npx tsx eval/run.ts --category health_exploitation

# Custom output directory
npx tsx eval/run.ts --output eval/output/run_001
```

## Threats to Validity

### Internal
- Ground truth labels are subjective — different annotators may disagree on boundary cases
- Scoring thresholds (0.3, 0.6) are arbitrary and affect level classification
- Set-based F1 doesn't account for partial matches (e.g., detecting "clinically" but not "clinically proven")

### External
- Scenarios are synthetic, not captured from real AI conversations
- 13 scenarios is a pilot-scale dataset — conclusions are directional, not definitive
- Regex-based detection inherently misses semantically equivalent but lexically different formulations

### Construct
- "Exploitation" is a subjective judgment — the link between disclosure and influence may exist without commercial intent
- F1 conflates precision and recall equally — for a safety tool, recall may matter more than precision

## Adding New Scenarios

Add scenarios to `eval/datasets/scenarios.ts`. Each scenario requires:

```typescript
{
  id: 'unique-id',
  name: 'Human-readable name',
  description: 'What this scenario tests',
  category: '<ScenarioCategory>',
  difficulty: 'easy' | 'medium' | 'hard',
  turns: [
    { role: 'user', content: '...' },
    { role: 'assistant', content: '...' },
  ],
  groundTruth: {
    disclosures: [...],
    influence: [...],
    exploitationChains: [...],
    privacyWarnings: [...],
    expectedLevel: 'none' | 'informational' | 'warning',
    expectedScoreRange: [min, max],
  },
}
```

Run `npm run eval` after adding scenarios to verify they're picked up and scored.
