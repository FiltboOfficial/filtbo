// Counts each person's pictures for the day. Runs on Cloudflare (Durable Object), so it cannot be reset from the phone.
export const PICTURES_PER_DAY = 20;
// The app owner's own account gets more.
export const OWNER_EMAIL = 'gospelanimationlcc@gmail.com';
export const OWNER_PICTURES_PER_DAY = 50;

export class ImageQuota {
  constructor(state) { this.storage = state.storage; }

  async fetch(request) {
    const url = new URL(request.url), action = url.pathname;
    // Only our own server calls this, after checking who is logged in.
    const limit = url.searchParams.get('owner') === '1' ? OWNER_PICTURES_PER_DAY : PICTURES_PER_DAY;
    const day = new Date().toISOString().slice(0, 10); // a new day starts at 00:00 UTC (1:00 AM in Nigeria)
    let d = await this.storage.get('d');
    if (!d || d.day !== day) d = { day, n: 0 };
    if (action === '/take') {
      if (d.n >= limit) return Response.json({ ok: false, left: 0 });
      d.n += 1;
      await this.storage.put('d', d);
    } else if (action === '/refund') {
      d.n = Math.max(0, d.n - 1);
      await this.storage.put('d', d);
    }
    return Response.json({ ok: true, left: limit - d.n });
  }
}
