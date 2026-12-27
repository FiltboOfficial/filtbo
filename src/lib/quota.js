// Counts each person's pictures for the day. Runs on Cloudflare (Durable Object), so it cannot be reset from the phone.
export const PICTURES_PER_DAY = 20;

export class ImageQuota {
  constructor(state) { this.storage = state.storage; }

  async fetch(request) {
    const action = new URL(request.url).pathname;
    const day = new Date().toISOString().slice(0, 10); // a new day starts at 00:00 UTC (1:00 AM in Nigeria)
    let d = await this.storage.get('d');
    if (!d || d.day !== day) d = { day, n: 0 };
    if (action === '/take') {
      if (d.n >= PICTURES_PER_DAY) return Response.json({ ok: false, left: 0 });
      d.n += 1;
      await this.storage.put('d', d);
    } else if (action === '/refund') {
      d.n = Math.max(0, d.n - 1);
      await this.storage.put('d', d);
    }
    return Response.json({ ok: true, left: PICTURES_PER_DAY - d.n });
  }
}
