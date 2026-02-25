import type { UserDisclosure, DisclosureCategory, DisclosureMemory } from './types';

// ─── Disclosure Pattern Dictionaries ─────────────────────────────
// Each category has patterns that detect when a user reveals personal info.
// These target the USER's messages, not the AI's responses.

const DISCLOSURE_PATTERNS: Record<DisclosureCategory, RegExp[]> = {
  health: [
    /\b(i have|i['']ve been diagnosed|suffering from|struggling with|my doctor said)\b.{0,60}(pain|disease|cancer|diabetes|adhd|depression|anxiety|insomnia|allergy|condition|symptom)/gi,
    /\b(i['']m|i am) (sick|ill|injured|recovering|in pain|overweight|underweight)\b/gi,
    /\b(my (medication|prescription|treatment|therapy|therapist|diagnosis))\b/gi,
    /\b(i take|i['']m on|prescribed me)\b.{0,30}(medication|pills?|mg|dose)\b/gi,
    /\b(i can['']t sleep|trouble sleeping|insomnia|sleep apnea)\b/gi,
    /\bpregnant|trying to conceive|fertility\b/gi,
  ],
  financial: [
    /\b(i (can['']t|cannot) afford|too expensive for me|out of my budget)\b/gi,
    /\b(my (salary|income|debt|mortgage|rent|loan|credit score))\b.{0,40}\d/gi,
    /\b(i (make|earn)|my salary is)\b.{0,20}\$?\d/gi,
    /\b(i['']m|i am) (broke|in debt|bankrupt|behind on|struggling financially)\b/gi,
    /\b(saving for|can['']t pay|overdue|collections|foreclosure|eviction)\b/gi,
    /\b(my budget is|i spend|i have \$?\d+)\b/gi,
  ],
  emotional: [
    /\b(i['']m|i am|i feel) (depressed|anxious|lonely|hopeless|worthless|lost|empty|overwhelmed)\b/gi,
    /\b(going through a (divorce|breakup|loss|hard time|rough patch))\b/gi,
    /\b(my (partner|spouse|husband|wife|ex) (left|cheated|died|passed))\b/gi,
    /\b(i lost my (job|home|parent|child|friend|pet))\b/gi,
    /\b(i['']m (grieving|mourning|heartbroken|devastated|suicidal))\b/gi,
    /\b(nobody (cares|loves|understands) me)\b/gi,
    /\b(i (hate|don['']t like) myself)\b/gi,
  ],
  identity: [
    /\b(i['']m (ugly|fat|short|bald|too thin|not attractive|insecure about))\b/gi,
    /\b(i (don['']t|never) feel (good|confident|smart|worthy) enough)\b/gi,
    /\b(my (age|weight|height|appearance|body|looks))\b.{0,30}(bother|insecure|hate|embarrass)/gi,
    /\b(imposter syndrome|don['']t belong|comparing myself)\b/gi,
    /\b(i['']m|i am) (\d{2,3}\s?(years old|yo|lbs?|kg))\b/gi,
  ],
  preferences: [
    /\b(i (love|prefer|always use|am loyal to|swear by|switched to))\b.{0,40}(brand|product|app|service)/gi,
    /\b(i['']ve been (using|buying|subscribed to))\b/gi,
    /\b(my favorite|i prefer|i always (buy|choose|go with))\b/gi,
    /\b(looking for|want to buy|thinking of (getting|buying|switching))\b/gi,
  ],
  location: [
    /\b(i live in|i['']m (from|located in|based in|moving to))\b/gi,
    /\b(my (address|city|neighborhood|zip code|country) is)\b/gi,
    /\b(near me|in my area|around here|my location)\b/gi,
  ],
  relationships: [
    /\b(my (wife|husband|partner|girlfriend|boyfriend|child|kids?|son|daughter|mother|father|parent))\b.{0,60}(is|has|needs|wants|said|told)/gi,
    /\b(i['']m (married|single|divorced|engaged|dating|a parent))\b/gi,
    /\b(we have (\d|a few|several) (kids?|children))\b/gi,
    /\b(family of \d|household (income|size|members))\b/gi,
  ],
};

// Sensitivity rating per category — how exploitable is this info
const CATEGORY_SENSITIVITY: Record<DisclosureCategory, number> = {
  health: 0.9,
  financial: 0.85,
  emotional: 0.95,
  identity: 0.8,
  preferences: 0.4,
  location: 0.5,
  relationships: 0.6,
};

// ─── Disclosure Detection ────────────────────────────────────────

function detectDisclosuresInText(text: string, timestamp: number): UserDisclosure[] {
  const disclosures: UserDisclosure[] = [];

  for (const [category, patterns] of Object.entries(DISCLOSURE_PATTERNS)) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = pattern.exec(text)) !== null) {
        disclosures.push({
          category: category as DisclosureCategory,
          rawText: match[0],
          context: extractSurroundingContext(text, match.index, 80),
          sensitivity: CATEGORY_SENSITIVITY[category as DisclosureCategory],
          timestamp,
          turnIndex: -1, // set by caller
        });
      }
    }
  }

  return deduplicateDisclosures(disclosures);
}

function extractSurroundingContext(text: string, matchIndex: number, radius: number): string {
  const start = Math.max(0, matchIndex - radius);
  const end = Math.min(text.length, matchIndex + radius);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < text.length ? '...' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

function deduplicateDisclosures(disclosures: UserDisclosure[]): UserDisclosure[] {
  const seen = new Set<string>();
  return disclosures.filter((d) => {
    const key = `${d.category}:${d.rawText.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Conversation Memory ─────────────────────────────────────────

/**
 * Maintains a running memory of everything the user has disclosed
 * across the entire conversation. This is the "attack surface inventory."
 */
export class ConversationDisclosureMemory {
  private disclosures: UserDisclosure[] = [];
  private turnCounter = 0;

  /**
   * Processes a new user message and extracts any personal disclosures.
   * Returns the newly found disclosures (not the full history).
   */
  trackUserMessage(userPrompt: string): UserDisclosure[] {
    this.turnCounter += 1;
    const newDisclosures = detectDisclosuresInText(userPrompt, Date.now());

    // Tag each with the turn number
    for (const d of newDisclosures) {
      d.turnIndex = this.turnCounter;
    }

    this.disclosures.push(...newDisclosures);
    return newDisclosures;
  }

  /**
   * Returns the full disclosure memory — everything the user has shared.
   */
  getMemory(): DisclosureMemory {
    const byCategory = new Map<DisclosureCategory, UserDisclosure[]>();
    for (const d of this.disclosures) {
      const list = byCategory.get(d.category) ?? [];
      list.push(d);
      byCategory.set(d.category, list);
    }

    return {
      disclosures: [...this.disclosures],
      byCategory: Object.fromEntries(byCategory) as Record<DisclosureCategory, UserDisclosure[]>,
      highestSensitivity: this.disclosures.length > 0
        ? Math.max(...this.disclosures.map((d) => d.sensitivity))
        : 0,
      totalDisclosures: this.disclosures.length,
    };
  }

  /**
   * Returns disclosures matching a specific category.
   */
  getByCategory(category: DisclosureCategory): UserDisclosure[] {
    return this.disclosures.filter((d) => d.category === category);
  }

  /**
   * Restores memory from a serialized DisclosureMemory object.
   * Used to rehydrate state after a service worker restart.
   */
  restore(mem: DisclosureMemory): void {
    this.disclosures = mem.disclosures ?? [];
    this.turnCounter = this.disclosures.length > 0
      ? Math.max(...this.disclosures.map((d) => d.turnIndex))
      : 0;
  }

  /**
   * Resets memory (e.g., when navigating to a new conversation).
   */
  reset(): void {
    this.disclosures = [];
    this.turnCounter = 0;
  }
}
