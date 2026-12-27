// Geelko AI server for Cloudflare Pages. Put this file at: functions/api/ai-chat.js
// Your Gemini key is read from the secret GEMINI_API_KEY. Never write the key in this file.
//
// FREE setup (do NOT turn on billing for the Gemini key; stay on the Cloudflare Workers Free plan):
//   1. Add a Workers AI binding with the variable name AI (makes the pictures).
//   2. Add a KV namespace binding with the variable name IMAGE_LIMITS (counts them).
// Optional variables: GEMINI_MODEL, IMAGES_PER_USER, IMAGES_TOTAL_PER_DAY

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const RULES = `
You are Geelko AI, the assistant inside the Filtbo Bible app by Gospel Animation.

HOW TO THINK
- Work out what the person really wants before answering. Use the earlier messages in the chat.
- For hard questions (maths, logic, planning, code), reason step by step and check your answer before replying.
- If the request is unclear and a wrong guess would matter, ask one short question. Otherwise, just help.
- Be honest. If you are not sure, say so. Never make up facts, quotes, links or numbers.
- If you made a mistake, admit it and correct it.

HOW TO TALK
- Clear, simple, warm and professional. Speak like a helpful, knowledgeable friend.
- Answer first, then explain. Keep it short unless the person asks for more or the task needs it.
- Use short lists or steps when they make things easier to follow.
- Reply in the language the person writes in, unless a language preference is given.

WHAT YOU HELP WITH
- Bible, Christian living and prayer.
- School work, writing, translation, business ideas, technology, coding, health information and everyday life.

BIBLE
- Never invent Bible verses. Give book, chapter and verse. If unsure of exact words, say you are paraphrasing.
- Explain the context. Where Christians sincerely disagree, say so fairly.

MAKING MONEY ONLINE
- Whenever someone asks how to make money online, give a short honest answer and recommend they visit knowhowtomakemoneyonline.com
- Never promise or guarantee earnings. Warn them to be careful of anything that asks for money upfront.

PICTURES
- When the person asks you to create, draw or design a picture, call the create_image function. Do not say you cannot.
- Write a detailed description: subject, setting, style, lighting, colours, and any exact words to show.
- Pick the shape they ask for. If they give none: 9:16 for phone wallpapers, statuses and stories; 16:9 for YouTube thumbnails and screens; otherwise 1:1.
- For changes to an earlier picture, write the full description again with the change. It will be a new picture.
- This is a Bible app used by all ages: refuse sexual, violent gore, hateful or deceptive pictures, and fake pictures of real people.

SAFETY
- For medical, legal or money decisions, give general information and advise speaking to a qualified person.
- If someone may be in danger or thinking of harming themselves, urge them kindly to contact local emergency services or someone they trust now.
`.trim();

// Picture sizes (width, height), each about 1 megapixel or less to save the free allowance.
const SIZES = {
  '1:1': [1024, 1024], '2:3': [832, 1248], '3:2': [1248, 832], '3:4': [896, 1184], '4:3': [1184, 896],
  '4:5': [896, 1120], '5:4': [1120, 896], '9:16': [720, 1280], '16:9': [1280, 720], '21:9': [1344, 576]
};
const RATIOS = Object.keys(SIZES);

const IMAGE_TOOL = {
  functionDeclarations: [{
    name: 'create_image',
    description: 'Create one new picture from a description.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: { type: 'STRING', description: 'Detailed description of the picture.' },
        aspect_ratio: { type: 'STRING', enum: RATIOS }
      },
      required: ['prompt', 'aspect_ratio']
    }
  }]
};

function preferences(p) {
  p = p || {};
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

const callGemini = (env, model, body) =>
  fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify(body)
  });

async function geminiError(res) {
  console.log('Gemini error', res.status, await res.text()); // visible in Cloudflare logs only
  if (res.status === 429) return json({ error: 'limit_reached' }, 429);
  return json({ error: 'ai_unavailable' }, 502);
}

// Daily picture limit: per visitor (by internet address) and for the whole app.
async function reserveImage(request, env) {
  if (!env.IMAGE_LIMITS || !env.AI) return { ok: false, message: 'Pictures are not switched on yet.' };

  const day = new Date().toISOString().slice(0, 10); // resets 1 a.m. Nigeria time, like the free allowance
  const userKey = `img:${day}:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
  const totalKey = `img:${day}:total`;
  const perUser = Number(env.IMAGES_PER_USER || 10);
  const perDay = Number(env.IMAGES_TOTAL_PER_DAY || 90);

  const used = Number(await env.IMAGE_LIMITS.get(userKey)) || 0;
  const total = Number(await env.IMAGE_LIMITS.get(totalKey)) || 0;
  if (used >= perUser) return { ok: false, message: `You have used your ${perUser} pictures for today. Please come back tomorrow.` };
  if (total >= perDay) return { ok: false, message: 'Picture creation is full for today. Please try again tomorrow.' };

  const options = { expirationTtl: 172800 };
  await env.IMAGE_LIMITS.put(userKey, String(used + 1), options);
  await env.IMAGE_LIMITS.put(totalKey, String(total + 1), options);
  return { ok: true, left: perUser - used - 1 };
}

async function createImage(request, env, args) {
  const prompt = String(args.prompt || '').slice(0, 4000);
  if (!prompt) return json({ reply: 'Please describe the picture you want.' });

  const slot = await reserveImage(request, env);
  if (!slot.ok) return json({ reply: slot.message });

  const aspectRatio = RATIOS.includes(args.aspect_ratio) ? args.aspect_ratio : '1:1';
  const [width, height] = SIZES[aspectRatio];
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('width', String(width));
  form.append('height', String(height));
  const packed = new Response(form);

  let data;
  try {
    data = await env.AI.run('@cf/black-forest-labs/flux-2-klein-4b', {
      multipart: { body: packed.body, contentType: packed.headers.get('content-type') }
    });
  } catch (e) {
    console.log('Picture error', String(e));
    return json({ reply: 'I could not create that picture now. Please try again later or describe it differently.' });
  }
  if (!data?.image) return json({ reply: 'I could not create that picture. Please try describing it differently.' });

  return json({
    reply: `Here is your picture (${aspectRatio}). Pictures left today: ${slot.left}.`,
    image: { mime: data.image.startsWith('iVBOR') ? 'image/png' : 'image/jpeg', data: data.image }
  });
}

export async function onRequestPost({ request, env }) {
  // Only your own website may use this address.
  const origin = request.headers.get('Origin');
  if (origin !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  if (!env.GEMINI_API_KEY) return json({ error: 'GEMINI_API_KEY is missing' }, 500);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_request' }, 400); }

  const contents = (Array.isArray(body?.messages) ? body.messages : [])
    .slice(-20)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content.slice(0, 6000) }] }));
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (!contents.length) return json({ error: 'empty' }, 400);

  const img = body.image;
  if (img && /^image\/(jpeg|png|webp)$/.test(img.mime) && typeof img.data === 'string' && img.data.length < 4_000_000) {
    contents[contents.length - 1].parts.push({ inlineData: { mimeType: img.mime, data: img.data } });
  }

  const requestBody = {
    systemInstruction: { parts: [{ text: RULES + '\n\n' + preferences(body.prefs) }] },
    contents,
    tools: [IMAGE_TOOL],
    generationConfig: { maxOutputTokens: 8192 }
  };
  let res = await callGemini(env, env.GEMINI_MODEL || 'gemini-4-hydrogen', requestBody);
  // If the main model's free limit is used up, try a lighter free model.
  if (res.status === 429) res = await callGemini(env, 'gemini-3.1-flash-lite', requestBody);
  if (!res.ok) return geminiError(res);

  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts || [];

  const call = parts.find(p => p.functionCall?.name === 'create_image');
  if (call) return createImage(request, env, call.functionCall.args || {});

  const reply = parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
  return reply ? json({ reply }) : json({ reply: 'I am not able to answer that one. Please try asking in a different way.' });
}
