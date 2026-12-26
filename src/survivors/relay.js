// The way around when two browsers can not reach each other directly: everything goes through the Realtime Database
// of our Firebase project, in a room with a long secret name. relay.rules.json says what the database accepts.
export const base = { url: 'https://survivors-7574e-default-rtdb.europe-west1.firebasedatabase.app' };
const SLOTS = 200; // so many important messages are kept, for a reader who was away for a moment
export const newRoom = () =>
  [...crypto.getRandomValues(new Uint8Array(24))].map((n) => 'abcdefghijklmnopqrstuvwxyz234567'[n % 32]).join('');
export const goodRoom = (s) => /^[a-z2-7]{24}$/.test(s);
export class Relay {
  // got(kind, text): kind is message (all of them, in order) or quick (only the newest)
  constructor(room, host, got) {
    this.room = `${base.url}/rooms/${room}`;
    this.me = host ? 'h' : 'g';
    this.busy = this.sent = this.next = 0;
    this.early = new Map();
    this.got = got;
    this.ears = new EventSource(`${this.room}/${host ? 'g' : 'h'}.json`);
    this.ears.addEventListener('put', (e) => {
      const { path, data } = JSON.parse(e.data);
      if (!data) return;
      // the first one has everything that is there already
      if (path === '/') {
        for (const v of Object.values(data.s || {})) this.take(v);
        if (data.q) got('quick', data.q);
      } else if (path === '/q') got('quick', data);
      else this.take(data);
    });
  }
  // messages can overtake each other on the way
  take(v) {
    const i = parseInt(v);
    if (!(i >= this.next)) return;
    this.early.set(i, v.slice(v.indexOf(' ') + 1));
    while (this.early.has(this.next)) {
      const text = this.early.get(this.next);
      this.early.delete(this.next++);
      this.got('message', text);
    }
  }
  // a POST with plain text, because browsers ask for permission before every PUT and that takes twice as long
  put(where, value) {
    return fetch(`${this.room}/${this.me}/${where}.json?x-http-method-override=PUT&print=silent`, {
      method: 'POST',
      body: JSON.stringify(value),
      signal: AbortSignal.timeout(9000),
    }).then((r) => {
      if (!r.ok) throw new Error('relay ' + r.status);
    });
  }
  async send(text) {
    const i = this.sent++;
    for (let tries = 0; tries < 4; tries++)
      try {
        return await this.put('s/k' + (i % SLOTS), i + ' ' + text);
      } catch {
        /* once more */
      }
  }
  // not when the last ones are still on the way: newer ones are better
  quick(text) {
    if (this.busy > 2) return;
    this.busy++;
    this.put('q', text)
      .catch(() => {})
      .finally(() => this.busy--);
  }
  close(empty) {
    this.ears.close();
    if (empty)
      fetch(`${this.room}.json?x-http-method-override=DELETE&print=silent`, { method: 'POST', keepalive: true }).catch(
        () => {},
      );
  }
}
