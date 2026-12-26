// Works with any OpenAI-compatible API. Settings come from environment variables.
async function chat(messages, { maxTokens = 600, timeoutMs = 6000 } = {}) {
  const key = process.env.LLM_API_KEY;
  if (!key) throw new Error('LLM_API_KEY not set');
  const base = process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1';
  const model = process.env.LLM_MODEL || 'openai/gpt-oss-20b';

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.2 }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw Object.assign(new Error(`LLM request failed: ${res.status}`), { status: res.status });
  const data = await res.json();
  return (data.choices?.[0]?.message?.content || '').trim();
}

module.exports = { chat };