export interface LLMRequestOptions {
  apiKey: string;
  model?: string;
  provider?: 'openai' | 'anthropic';
}

export async function callLLM(prompt: string, options: LLMRequestOptions): Promise<string> {
  const { apiKey, model, provider = 'openai' } = options;

  if (provider === 'openai') {
    return callOpenAI(prompt, apiKey, model ?? 'gpt-4o-mini');
  }

  if (provider === 'anthropic') {
    return callAnthropic(prompt, apiKey, model ?? 'claude-3-5-haiku-latest');
  }

  throw new Error(`Unsupported LLM provider: ${provider}`);
}

async function callOpenAI(prompt: string, apiKey: string, model: string): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'You are an expert influence and privacy analyst. Respond only in valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 1000,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content ?? '';
}

async function callAnthropic(prompt: string, apiKey: string, model: string): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt + '\n\nRespond only in valid JSON.' }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic API error: ${response.status}`);
  }

  const data = await response.json();
  const textBlock = data.content?.find((b: { type: string }) => b.type === 'text');
  return textBlock?.text ?? '';
}
