// Geelko AI chat time: 30 minutes of chatting, one last message, then a 3 hour rest.
// Kept quietly in a cookie, so nothing shows in the app until the last message.
import { onRequest as chat } from './geelko.js';
import { json } from '../lib/util.js';
import { userFromRequest } from '../lib/auth.js';

// These accounts have no chat time limit. The sign-in is checked with Google, so typing an email is not enough.
const NO_LIMIT = ['gospelanimationlcc@gmail.com', 'joshwinnerbtc@gmail.com', 'joshuaorah5@gmail.com'];

const USE_MS = 30 * 60000, REST_MS = 3 * 3600000, MAX_GAP_MS = 5 * 60000;
const LAST_MESSAGE = "We've had a good long chat, so this is my last message for now. I'll be ready again in 3 hours. See you then, and God bless you. 🙏";
const PICTURE_NOTE = '\n\n(App note: do not add an IMAGES line to this reply. The only exception is when the person asks to see, show or send a picture or photo.)';
// About 57 in every 100 questions or requests to explain get a picture. Other messages get none.
const PICTURE_SHARE = 0.57;
const PICTURE_TURN = '\n\n(App note: add a picture only if the person is asking about something or asking you to explain something. Then end with one IMAGES line naming one thing that truly matches the subject, using its exact Wikipedia title. No IMAGES line for greetings, casual chat or other messages, unless the person asks to see, show or send a picture or photo. Also leave it out for sad, serious, medical, money-trouble or adult topics, private people, writing tasks, DRAW or SEARCH replies, or if nothing matches.)';

// Added to every note: new pictures are made at once, without questions.
const DRAW_NOW = ' If they want a new picture made and attached none, do not ask questions first: choose any missing details yourself and give the DRAW line at once.';
// A clear request for a new picture goes straight to drawing, without waiting for the chat model first.
const ASK_START = String.raw`^\s*(?:(?:hi|hey|hello|geelko|please|pls|plz|abeg|kindly|can you|could you|will you)[\s,]+)*`;
const PICTURE_ASK = [
  // "generate a picture of...", "pls make me a beautiful wallpaper showing..."
  new RegExp(ASK_START + String.raw`(?:generate|create|draw|make|design|paint)\s+(?:me\s+)?(?:(?:an?|one)\s+)?(?:(?!of\b|a\b|an\b|the\b)[a-z0-9-]+\s+){0,3}?(?:picture|image|pic|photo|drawing|painting|wallpaper|illustration)\s*(?:of\b|showing\b|with\b|:)\s*(?!(?:it|this|that|these|those|them|him|her|me|my)\b)\S.{1,500}$`, 'i'),
  // "draw a lion" (but not "draw a conclusion" or "draw a table")
  new RegExp(ASK_START + String.raw`(?:draw|paint)\s+(?:me\s+)?(?:an?)\s+(?!.*\b(?:conclusion|comparison|table|chart|graph|diagram|plan|parallel|distinction|lesson|line between)\b)\S.{1,500}$`, 'i')
];
export const isPictureAsk = (text) => PICTURE_ASK.some((r) => r.test(text || ''));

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
  let time = (body.found || body.github?.log?.length) ? null : chatTime(request);
  // Only checked when the limit is reached, so ordinary replies are not slowed down.
  if (time?.locked || time?.over) {
    const user = await userFromRequest(request, context.env);
    if (user?.verified && NO_LIMIT.includes(user.email)) time = null;
  }
  if (time?.locked) return json(429, { error: 'limit_reached' });

  let res;
  if (time?.over) res = json(200, { reply: LAST_MESSAGE });
  else {
    const last = body.messages?.[body.messages.length - 1];
    if (!body.image && !body.file && !body.found && !body.github?.log?.length && last?.role === 'user' && isPictureAsk(last.content)) {
      const quick = json(200, { reply: 'DRAW: ' + last.content.trim() });
      if (time) quick.headers.append('Set-Cookie', time.cookie);
      return quick;
    }
    if (typeof last?.content === 'string') last.content = last.content.slice(0, 3400) + (!body.file && !body.github && Math.random() < PICTURE_SHARE ? PICTURE_TURN : PICTURE_NOTE) + (body.file || body.github ? '' : DRAW_NOW);
    res = await chat({ ...context, request: new Request(request.url, { method: 'POST', headers: request.headers, body: JSON.stringify(body) }) });
  }
  if (!res.ok || !time) return res;
  const out = new Response(res.body, res);
  out.headers.append('Set-Cookie', time.cookie);
  return out;
}
