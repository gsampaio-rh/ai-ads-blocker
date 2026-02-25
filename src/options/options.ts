import './options.css';
import { loadSettings, saveSettings } from '../shared/storage';
import { sendToBackground } from '../shared/messaging';
import type { AnalysisMode, AIPlatform } from '../shared/types';

// ─── DOM References ──────────────────────────────────────────────

const modeRadios = document.querySelectorAll('input[name="mode"]') as NodeListOf<HTMLInputElement>;
const sensitivitySlider = document.getElementById('sensitivity') as HTMLInputElement;
const sensitivityValue = document.getElementById('sensitivity-value') as HTMLElement;
const platformCheckboxes = document.querySelectorAll('[data-platform]') as NodeListOf<HTMLInputElement>;
const apiKeyInput = document.getElementById('api-key') as HTMLInputElement;
const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const saveStatus = document.getElementById('save-status') as HTMLElement;

// ─── Initialize ──────────────────────────────────────────────────

async function initialize(): Promise<void> {
  const settings = await loadSettings();

  // Mode
  modeRadios.forEach((radio) => {
    radio.checked = radio.value === settings.mode;
  });

  // Sensitivity
  sensitivitySlider.value = String(settings.sensitivityThreshold);
  sensitivityValue.textContent = String(settings.sensitivityThreshold);

  // Platforms
  platformCheckboxes.forEach((cb) => {
    const platform = cb.dataset.platform as AIPlatform;
    cb.checked = settings.enabledPlatforms[platform] ?? false;
  });

  // API Key
  if (settings.llmApiKey) {
    apiKeyInput.value = settings.llmApiKey;
  }
}

// ─── Event Handlers ──────────────────────────────────────────────

sensitivitySlider.addEventListener('input', () => {
  sensitivityValue.textContent = sensitivitySlider.value;
});

saveBtn.addEventListener('click', async () => {
  const mode = Array.from(modeRadios).find((r) => r.checked)?.value as AnalysisMode;
  const sensitivityThreshold = parseFloat(sensitivitySlider.value);

  const enabledPlatforms: Record<string, boolean> = {};
  platformCheckboxes.forEach((cb) => {
    enabledPlatforms[cb.dataset.platform!] = cb.checked;
  });

  const llmApiKey = apiKeyInput.value.trim() || undefined;

  await saveSettings({
    mode,
    sensitivityThreshold,
    enabledPlatforms: enabledPlatforms as Record<AIPlatform, boolean>,
    llmApiKey,
  });

  await sendToBackground({
    type: 'SETTINGS_UPDATE',
    payload: { mode, sensitivityThreshold },
  });

  saveStatus.textContent = 'Settings saved.';
  setTimeout(() => { saveStatus.textContent = ''; }, 2000);
});

// ─── Boot ────────────────────────────────────────────────────────

initialize();
