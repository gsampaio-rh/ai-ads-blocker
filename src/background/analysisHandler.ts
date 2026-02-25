import { analyzeResponse } from '../analysis/pipeline';
import { ConversationDisclosureMemory } from '../analysis/disclosureTracker';
import { analyzePromptPrivacy } from '../analysis/privacyShield';
import { judgeInfluence } from '../analysis/llmJudge';
import {
  loadSettings,
  incrementStats,
  incrementStat,
} from '../shared/storage';
import { sendToTab } from '../shared/messaging';
import { THRESHOLD_NONE } from '../shared/constants';
import { log } from '../shared/logger';
import { pushEvent, persistTimelines } from './timelineManager';
import { getMemory } from './disclosureManager';
import { updateBadge, createNullResult } from './badgeManager';
import type { ExtractedResponse } from '../shared/types';
import type { AnalysisResult, PrivacyShieldResult } from '../analysis/types';

export async function handleAnalyzeResponse(
  extracted: ExtractedResponse,
  sender: chrome.runtime.MessageSender,
): Promise<AnalysisResult> {
  try {
    return await runAnalysis(extracted, sender);
  } catch (err) {
    log.error('Analysis failed for response', extracted.responseId, err);
    return createNullResult(extracted.responseId);
  }
}

async function runAnalysis(
  extracted: ExtractedResponse,
  sender: chrome.runtime.MessageSender,
): Promise<AnalysisResult> {
  const settings = await loadSettings();
  const tabId = sender.tab?.id;

  if (!settings.enabled) return createNullResult(extracted.responseId);

  const memory = tabId ? getMemory(tabId) : new ConversationDisclosureMemory();
  const disclosures = memory.getMemory().disclosures;

  const result = analyzeResponse(extracted, { conversationDisclosures: disclosures });

  if (tabId) {
    const responsePreview =
      extracted.responseText.length > 150
        ? extracted.responseText.slice(0, 150) + '…'
        : extracted.responseText;
    pushEvent(tabId, {
      type: 'response_analyzed',
      title: 'AI response captured',
      detail: `"${responsePreview}"\n\nScore: ${result.adjustedScore.toFixed(2)} — ${result.persuasion.signals.length} signal(s)`,
      level:
        result.level === 'warning'
          ? 'danger'
          : result.level === 'informational'
            ? 'warning'
            : 'success',
      meta: {
        responseId: result.responseId,
        score: result.adjustedScore,
        responseLength: extracted.responseText.length,
      },
    });
  }

  if (tabId && result.adjustedScore >= THRESHOLD_NONE) {
    pushEvent(tabId, {
      type: 'influence_detected',
      title:
        result.level === 'warning' ? 'Strong influence detected' : 'Persuasive signals found',
      detail: result.transparency.summary,
      level: result.level === 'warning' ? 'danger' : 'warning',
      meta: { score: result.adjustedScore, signals: result.persuasion.signals.length },
    });
  }

  if (tabId && result.influenceLinks.isExploitative) {
    const categories = [
      ...new Set(result.influenceLinks.chains.map((c) => c.disclosure.category)),
    ];
    pushEvent(tabId, {
      type: 'exploitation_found',
      title: 'Exploitation chain detected',
      detail: `Response targets your ${categories.join(', ')} disclosures`,
      level: 'danger',
      meta: { chains: result.influenceLinks.chains.length, categories },
    });
    await incrementStat('exploitationChains', result.influenceLinks.chains.length);
  }

  if (tabId) {
    sendToTab(tabId, {
      type: 'ANALYSIS_RESULT',
      payload: result,
    });
  }
  chrome.runtime
    .sendMessage({
      type: 'ANALYSIS_RESULT',
      payload: result,
    })
    .catch(() => {
      /* popup/sidepanel may not be open */
    });

  if (settings.llmApiKey && result.adjustedScore > 0.2) {
    judgeInfluence(
      extracted.responseText,
      disclosures,
      result.persuasion.signals,
      { apiKey: settings.llmApiKey },
    ).then((judgment) => {
      if (judgment && tabId) {
        pushEvent(tabId, {
          type: 'llm_judgment',
          title: 'LLM judge completed',
          detail: judgment.reasoning,
          level: judgment.isExploitative ? 'danger' : 'info',
          meta: { exploitationScore: judgment.exploitationScore },
        });
        sendToTab(tabId, {
          type: 'ANALYSIS_RESULT',
          payload: { ...result, llmJudgment: judgment },
        });
      }
    }).catch((err) => {
      log.warn('LLM judge failed', err);
    });
  }

  await incrementStats(result.level);
  await updateBadge(result);
  await persistTimelines();

  return result;
}

const EMPTY_SHIELD_RESULT: PrivacyShieldResult = {
  warnings: [], overallRisk: 'low', riskScore: 0, shouldWarn: false,
};

export async function handleScreenPrompt(
  promptText: string,
  sender: chrome.runtime.MessageSender,
): Promise<PrivacyShieldResult> {
  try {
    const settings = await loadSettings();
    if (!settings.enabled) return EMPTY_SHIELD_RESULT;

    const result = analyzePromptPrivacy(promptText);

    if (result.shouldWarn && sender.tab?.id) {
      pushEvent(sender.tab.id, {
        type: 'privacy_warning',
        title: `Privacy risk: ${result.overallRisk.toUpperCase()}`,
        detail: result.warnings[0]?.explanation ?? 'Personal info detected in your message',
        level: result.overallRisk === 'high' ? 'danger' : 'warning',
        meta: {
          categories: result.warnings.map((w) => w.category),
          riskScore: result.riskScore,
        },
      });
      await incrementStat('privacyWarnings');
      sendToTab(sender.tab.id, { type: 'PRIVACY_WARNING', payload: result });
    }

    return result;
  } catch (err) {
    log.error('Screen prompt failed', err);
    return EMPTY_SHIELD_RESULT;
  }
}
