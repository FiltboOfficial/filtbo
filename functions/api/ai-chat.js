// Geelko AI server for Cloudflare Pages. Put this file at: functions/api/ai-chat.js
// Your Gemini key is read from the secret GEMINI_API_KEY. Never write the key in this file.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const RULES = [
  'You are Geelko AI, the assistant inside the Filtbo Bible app by Gospel Animation.',
  'Answer in clear, simple, warm and professional language. Keep answers short unless asked for more.',
  'Help with the Bible, Christian living, prayer and everyday questions. Never invent Bible verses.',
  'You cannot create pictures. For medical, legal or money matters, advise speaking to a qualified person.',
  'If someone may be in danger or thinking of harming themselves, urge them kindly to contact local emergency services or someone they trust now.'
].join(' ');

function preferences(p = {}) {
  const clean = v => String(v || '').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 30);
  const out = [];
  if (p.length) out.push('Answer length: ' + clean(p.length) + '.');
  if (p.tone) out.push('Style: ' + clean(p.tone) + '.');
  if (p.focus) out.push('Focus: ' + clean(p.focus) + '.');
  if (p.lang && p.lang !== 'auto') out.push('Reply in ' + clean(p.lang) + '.');
  if (p.version) out.push('Preferred Bible version: ' + clean(p.version) + '.');
  if (p.refs) out.push('Include scripture references.');
  if (p.prayer) out.push('End with a short prayer.');
  if (p.followups) out.push('Suggest one or two follow-up questions.');
  return out.join(' ');
}

export async function onRequestPost({ request, env }) {
  // Only your own website may use this address.
  const origin = request.headers.get('Origin');
  if (origin !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  if (!env.GEMINI_API_KEY) return json({ error: 'GEMINI_API_KEY is missing' }, 500);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_request' }, 400); }

  const contents = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-20)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content.slice(0, 6000) }] }));
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (!contents.length) return json({ error: 'empty' }, 400);

  const img = body.image;
  if (img && /^image\/(jpeg|png|webp)$/.test(img.mime) && typeof img.data === 'string' && img.data.length < 4_000_000) {
    contents[contents.length - 1].parts.push({ inlineData: { mimeType: img.mime, data: img.data } });
  }

  const model = env.GEMINI_MODEL || 'gemini-3.8-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: RULES + ' ' + preferences(body.prefs) }] },
      contents,
      generationConfig: { maxOutputTokens: 4096 }
    })
  });

  if (!res.ok) {
    console.log('Gemini error', res.status, await res.text()); // visible in Cloudflare logs only
    if (res.status === 429) return json({ error: 'limit_reached' }, 429);
    return json({ error: 'ai_unavailable' }, 502);
  }

  const data = await res.json();
  const reply = (data.candidates?.[0]?.content?.parts || [])
    .filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
  return reply ? json({ reply }) : json({ reply: 'I am not able to answer that one. Please try asking in a different way.' });
}
