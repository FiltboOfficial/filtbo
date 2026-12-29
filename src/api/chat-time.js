// Geelko AI chat time: 30 minutes of chatting, one last message, then a 3 hour rest.
// Kept quietly in a cookie, so nothing shows in the app until the last message.
import { onRequest as chat } from './geelko.js';
import { json } from '../lib/util.js';

const USE_MS = 30 * 60000, REST_MS = 3 * 3600000, MAX_GAP_MS = 5 * 60000;
const LAST_MESSAGE = "We've had a good long chat, so this is my last message for now. I'll be ready again in 3 hours. See you then, and God bless you. 🙏";
const PICTURE_NOTE = '\n\n(App note: if your answer is about something that can be pictured, such as an animal, plant, food, object or place, include the IMAGES line with exact matching Wikipedia titles. Leave it out if unsure, and for DRAW or SEARCH replies.)';
// About 57 in every 100 messages (roughly 3 in 5) get a picture, even in casual chat.
const PICTURE_SHARE = 0.57;
const PICTURE_TURN = '\n\n(App note: add a picture to this reply, even if it is casual chat. End with one IMAGES line naming one thing that truly matches what you are talking about, using its exact Wikipedia title. Leave it out for sad, serious, medical, money-trouble or adult topics, private people, writing tasks, DRAW or SEARCH replies, or if nothing matches.)';

function chatTime(request) {
  const now = Date.now();
  const m = /(?:^|;\s*)gk_time=(\d+)\.(\d+)\.(\d+)/.exec(request.headers.get('cookie') || '');
  let [used, last, until] = m ? m.slice(1).map(Number) : [0, 0, 0];
  if (until > now) return { locked: true };
  // A new round after the rest, or after 3 hours away.
  if (until || now - last >= REST_MS) { used = 0; last = 0; until = 0; }
  // Only time spent chatting counts: a long pause adds at most 5 minutes.
  if (last) used += Math.min(now - last, MAX_GAP_MS);
  const over = used >= USE_MS;
  if (over) until = now + REST_MS;
  return { over, cookie: `gk_time=${used}.${now}.${until}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax` };
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== 'POST') return chat(context);
  let body;
  try { body = JSON.parse(await request.clone().text()); } catch (e) { return chat(context); }
  // Only the chat screen sends canSearch.
  if (body.canSearch === undefined || body.lookup) return chat(context);
  // Search steps belong to a message that is already counted.
  const time = body.found ? null : chatTime(request);
  if (time?.locked) return json(429, { error: 'limit_reached' });

  let res;
  if (time?.over) res = json(200, { reply: LAST_MESSAGE });
  else {
    const last = body.messages?.[body.messages.length - 1];
    if (typeof last?.content === 'string') last.content = last.content.slice(0, 3400) + (Math.random() < PICTURE_SHARE ? PICTURE_TURN : PICTURE_NOTE);
    res = await chat({ ...context, request: new Request(request.url, { method: 'POST', headers: request.headers, body: JSON.stringify(body) }) });
  }
  if (!res.ok || !time) return res;
  const out = new Response(res.body, res);
  out.headers.append('Set-Cookie', time.cookie);
  return out;
}
