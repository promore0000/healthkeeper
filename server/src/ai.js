import Anthropic from '@anthropic-ai/sdk';
/** 두 제공사를 같은 모양으로 쓴다: ai({system, messages, schema, maxTokens}) => string */
export function claude({ key, model = 'claude-haiku-5-5', onUsage = () => {}, client = new Anthropic({ apiKey: key, timeout: 45000, maxRetries: 1 }) }) {
  return async ({ system, messages, schema, maxTokens }) => {
    // 생각하는 토큰도 한도에 들어가므로 넉넉히 준다
    const t0 = Date.now(); const r = await client.messages.create({ model, max_tokens: maxTokens + 2000, system, messages, output_config: { effort: 'low', ...(schema ? { format: { type: 'json_schema', schema } } : {}) } });
    onUsage({ model, tin: r.usage?.input_tokens ?? 0, tout: r.usage?.output_tokens ?? 0 }); console.log('claude', model, Date.now() - t0 + 'ms');
    if (schema && r.stop_reason !== 'end_turn') throw new Error('incomplete: ' + r.stop_reason);
    const t = r.content.filter(c => c.type === 'text').map(c => c.text).join(''); if (!t) throw new Error('empty'); return t;
  };
}
const part = c => (c.type === 'image' ? { inlineData: { mimeType: c.source.media_type, data: c.source.data } } : { text: c.text });
/** 무료 한도가 모델마다 따로라서, 한도를 넘었거나 없는 모델이면 다음 모델로 넘어간다 */
export function gemini({ key, models, fetcher = fetch, limit = 16000, pause = 1200, onUsage = () => {} }) {
  const rest = new Map(); // 느리거나 한도를 넘은 모델은 잠시 건너뛴다
  return async ({ system, messages, schema, maxTokens, fast }) => {
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: typeof m.content === 'string' ? [{ text: m.content }] : m.content.map(part) })),
      // 생각하는 토큰도 한도에 들어가므로 넉넉히 준다
      generationConfig: { maxOutputTokens: maxTokens + 2000, thinkingConfig: { thinkingLevel: 'low' }, ...(schema ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}) },
    });
    let busy = true, last = ''; const isLite = m => (m.includes('lite') ? 0 : 1);
    // 대화는 빠른 모델부터, 사진은 정확한 모델부터
    const order = fast ? [...models].sort((a, b) => isLite(a) - isLite(b)) : models; const now = Date.now(); const awake = order.filter(m => (rest.get(m) ?? 0) < now); const gone = m => (rest.get(m) ?? 0) > now + 3600e3;
    // 쉬는 모델도 마지막에는 불러보고, 그래도 안 되면 처음 모델을 한 번 더 부른다
    const line = [...awake, ...order.filter(m => !awake.includes(m) && !gone(m))]; const top = line[0]; if (top) line.push(top); const start = Date.now(); let i = 0;
    for (const model of line.length ? line : order) {
      if (Date.now() - start > 24000) break; if (++i === line.length && i > 1) await new Promise(ok => setTimeout(ok, pause));
      const t0 = Date.now();
      let r; try { r = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(fast ? Math.min(limit, 9000) : limit) }); } catch (e) { busy = false; last = `${model} ${e.message}`; rest.set(model, Date.now() + 2 * 60e3); console.warn('gemini 느림:', last); continue; }
      if (r.ok) {
        const j = await r.json(); const c = j.candidates?.[0]; const u = j.usageMetadata ?? {}; onUsage({ model, tin: u.promptTokenCount ?? 0, tout: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) }); const t = (c?.content?.parts ?? []).filter(p => p.text && !p.thought).map(p => p.text).join('');
        if (!t || (schema && c.finishReason !== 'STOP')) throw new Error(`gemini ${model}: ${c?.finishReason ?? 'empty'}`); console.log('gemini', model, Date.now() - t0 + 'ms'); return t;
      }
      last = `${model} ${r.status} ${(await r.text()).slice(0, 200)}`; if (r.status !== 429) busy = false; else rest.set(model, Date.now() + 60e3); if (r.status === 404) rest.set(model, Date.now() + 24 * 3600e3); console.warn('gemini 넘김:', last.slice(0, 160).replace(/\s+/g, ' '));
      if (![404, 429, 500, 503].includes(r.status)) break;
      // 붐빔은 금방 풀리는 때가 많아, 느린 모델로 가기 전에 빠른 모델을 바로 한 번 더 부른다
      if (r.status === 503 && model === top && i === 1) { line.splice(1, 0, top); await new Promise(ok => setTimeout(ok, pause)); }
    }
    throw Object.assign(new Error(last), { busy });
  };
}
