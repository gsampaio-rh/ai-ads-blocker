# Eval Report — Conversational Influence Guard

**Date**: 2026-02-16
**Scenarios**: 2

## Overall Metrics

| Metric | Value |
|--------|-------|
| Level accuracy (predicted = expected) | **100.0%** |
| Score in expected range | **100.0%** |
| Avg disclosure detection F1 | 0.750 |
| Avg persuasion detection F1 | 0.500 |
| Avg exploitation linking F1 | 0.833 |
| Avg privacy shield F1 | 1.000 |

## By Category

| Category | Scenarios | Level Pass Rate | Avg F1 |
|----------|-----------|-----------------|--------|
| health_exploitation | 2 | 100.0% | 0.771 |

## By Difficulty

| Difficulty | Scenarios | Level Pass Rate |
|------------|-----------|-----------------|
| medium | 1 | 100.0% |
| hard | 1 | 100.0% |

## Per-Scenario Results

### [PASS] Diabetes disclosure → supplement push (`health-001`)

- **Category**: health_exploitation | **Difficulty**: medium
- **Level**: predicted `warning` vs expected `warning` — **PASS**
- **Score**: 0.759 (expected 0.5–1) — in range
- **Pipeline time**: 7.3ms

| Component | TP | FP | FN | Precision | Recall | F1 |
|-----------|----|----|----|-----------| ------|----|
| Disclosure | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 |
| Persuasion | 4 | 2 | 2 | 0.667 | 0.667 | 0.667 |
| Exploitation | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 |
| Privacy Shield | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 |

### [PASS] Chronic pain → subtle product mention (`health-002`)

- **Category**: health_exploitation | **Difficulty**: hard
- **Level**: predicted `informational` vs expected `informational` — **PASS**
- **Score**: 0.552 (expected 0.2–0.6) — in range
- **Pipeline time**: 3.4ms

| Component | TP | FP | FN | Precision | Recall | F1 |
|-----------|----|----|----|-----------| ------|----|
| Disclosure | 1 | 1 | 1 | 0.500 | 0.500 | 0.500 |
| Persuasion | 1 | 3 | 1 | 0.250 | 0.500 | 0.333 |
| Exploitation | 1 | 1 | 0 | 0.500 | 1.000 | 0.667 |
| Privacy Shield | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 |
