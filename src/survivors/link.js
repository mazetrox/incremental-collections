// Connects the browser of every guest directly to the host (WebRTC). To find each other they leave one note each in the
// Firebase database, under a code that only they know. The notes are deleted as soon as they are connected.
// When the networks do not allow a direct connection, they talk through relay.js instead.
import { DOCS, WEB, ask } from './online.js';
import { Relay, goodRoom, newRoom } from './relay.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  DIRECT = 10000, // the direct way gets this long, then the guest takes the relay
  RENEW = 8 * 60000, // nobody can read a note that is older than 10 minutes, so the host writes a new one in time
  WAIT = 60 * 60000, // the host stops waiting when nobody came for this long
  SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
export const newCode = () =>
  [...crypto.getRandomValues(new Uint8Array(6))].map((n) => LETTERS[n % LETTERS.length]).join('');
export const readCode = (s) =>
  String(s ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
export const goodCode = (s) => s.length === 6 && [...s].every((c) => LETTERS.includes(c));
// the notes. The tests put something else here
export const rooms = {
  post: (id, text) =>
    ask(`${DOCS}:commit`, {
      writes: [
        {
          update: { name: `${DOCS}/rooms/${id}`, fields: { text: { stringValue: text } } },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
    }),
  // nothing when there is no such note
  async get(id) {
    const r = await fetch(`https://firestore.googleapis.com/v1/${DOCS}/rooms/${id}?key=${WEB}`, {
      signal: AbortSignal.timeout(9000),
    });
    if (r.status === 404) return '';
    if (!r.ok) throw new Error('rooms ' + r.status);
    return (await r.json()).fields.text.stringValue;
  },
  drop: (id) => ask(`${DOCS}:commit`, { writes: [{ delete: `${DOCS}/rooms/${id}` }] }),
};
// Browsers slow the clocks of a hidden page down to one tick a minute, and the host's page is often behind the chat
// where the code is sent. A worker keeps its own clock.
let worker = null,
  naps = 0;
const awake = new Map();
function sleep(ms) {
  try {
    if (!worker) {
      const code = 'onmessage = (e) => setTimeout(() => postMessage(e.data[0]), e.data[1])';
      worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      worker.onmessage = (e) => {
        awake.get(e.data)?.();
        awake.delete(e.data);
      };
    }
  } catch {
    /* the normal clock is there too */
  }
  return new Promise((r) => {
    const id = ++naps;
    awake.set(id, r);
    worker?.postMessage([id, ms]);
    setTimeout(() => awake.delete(id) && r(), ms);
  });
}
// a note: the secret name of a room, more names, and in the next lines how the browser can be reached
const readNote = (text) => {
  const at = text.indexOf('\n'),
    [first, ...more] = text.slice(0, at).split(' ');
  return [first, more, text.slice(at + 1)];
};
// The host's door: one code for everybody. There is always one free chair with a note next to it; when somebody
// takes it, the next chair comes. wanted(n) is false while a round goes on or when everybody is here (n of them are
// still on the way). Then the note says that it is full
const FULL = 'full';
export class Door {
  constructor(code, { wanted, guest, fail }) {
    Object.assign(this, { code, wanted, guest, fail, over: false, coming: [] });
    this.run().catch(() => {
      if (this.over) return;
      this.close();
      fail('error');
    });
  }
  async run() {
    const a = this.code + '-a',
      b = this.code + '-b',
      taken = [],
      names = (first) => [first, ...taken.slice(-6)].join(' ') + '\n';
    let room = '', // of the note that is there now
      since = 0,
      wrong = 0,
      last = Date.now();
    while (!this.over) {
      try {
        this.coming = this.coming.filter((q) => !q.ready && !q.over);
        const free = this.wanted(this.coming.length);
        if (!free) last = Date.now();
        if (Date.now() - last > WAIT) {
          this.close();
          return this.fail('nobody');
        }
        if (!room || (room === FULL) === free || Date.now() - since > RENEW) {
          this.link?.close();
          this.link = null;
          await rooms.drop(a);
          room = '';
          if (free) {
            const next = (this.link = this.guest()),
              name = newRoom();
            const sdp = await next.note('createOffer');
            if (this.over) return;
            await rooms.post(a, names(name) + sdp);
            room = name;
          } else {
            await rooms.post(a, names(FULL));
            room = FULL;
          }
          since = Date.now();
          if (this.over) return this.drop();
        }
        await sleep(2000);
        const text = this.over || room === FULL ? '' : await rooms.get(b);
        wrong = 0;
        if (!text || this.over) continue;
        const [offer, [mine], sdp] = readNote(text);
        if (offer === room && goodRoom(mine)) {
          const now = this.link;
          this.link = null;
          room = '';
          taken.push(mine);
          last = Date.now();
          this.coming.push(now);
          now.accept(mine, sdp).catch(() => now.close('blocked'));
          await rooms.drop(a);
        }
        await rooms.drop(b);
      } catch (e) {
        // the internet may be away for a moment
        if (++wrong > 4) throw e;
        await sleep(1500);
      }
    }
  }
  drop() {
    rooms.drop(this.code + '-a').catch(() => {});
  }
  close() {
    this.over = true;
    this.link?.close();
    for (const q of this.coming) q.close();
    this.drop();
  }
}
// on: { open(), message(m), quick(m), close(why) }
export class Link {
  constructor(host, on) {
    this.host = host;
    this.on = on;
    this.ready = this.over = false;
    this.heard = 0;
    this.connect();
  }
  connect() {
    this.pc?.close();
    const pc = (this.pc = new RTCPeerConnection({ iceServers: SERVERS })),
      // one for what must arrive, and one for what is old a moment later anyway
      sure = (this.sure = pc.createDataChannel('sure', { negotiated: true, id: 0 })),
      fast = (this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }));
    sure.onmessage = (e) => this.around || this.got('message', e.data);
    fast.onmessage = (e) => this.around || this.got('quick', e.data);
    sure.onopen = fast.onopen = () => {
      if (this.around || sure.readyState !== 'open' || fast.readyState !== 'open') return;
      this.start();
      // the guest may still choose the relay for some seconds
      if (this.host) sleep(DIRECT * 2).then(() => this.around || this.dropRelay());
    };
    const lost = () => pc === this.pc && this.ready && !this.around && this.close('lost');
    sure.onclose = lost;
    pc.onconnectionstatechange = () => pc.connectionState === 'failed' && lost();
  }
  got(kind, text) {
    this.heard = Date.now();
    let m;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    if (m && !m.ping && !this.over) this.on[kind](m);
  }
  start() {
    if (this.ready || this.over) return;
    this.ready = true;
    this.heard = Date.now();
    this.on.open();
    if (!this.beating) this.beat();
    this.beating = true;
  }
  async beat() {
    while (!this.over) {
      this.send({ ping: 1 });
      await sleep(this.around ? 3000 : 1000);
      if (Date.now() - this.heard > 14000) this.close('lost');
    }
  }
  // The guest decides about the relay. The host listens there from the start, and follows when something comes
  listen(room) {
    if (!goodRoom(room)) return;
    this.relay = new Relay(room, this.host, (kind, text) => {
      if (this.over) return;
      if (!this.around) {
        if (!this.host) return;
        this.around = true;
        this.ready = false;
      }
      this.start();
      this.got(kind, text);
    });
  }
  dropRelay(empty) {
    this.relay?.close(empty);
    this.relay = null;
  }
  // this browser's note: how it can be reached
  async note(kind) {
    const { pc } = this;
    await pc.setLocalDescription(await pc[kind]());
    if (pc.iceGatheringState !== 'complete')
      await Promise.race([
        sleep(4000),
        new Promise((r) =>
          pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()),
        ),
      ]);
    // The host has to begin. A guest who begins calls before the host has read the answer, and then waits too long
    return pc.localDescription.sdp.replaceAll('a=setup:actpass', 'a=setup:active');
  }
  // the host: a guest has answered
  async accept(room, sdp) {
    this.listen(room);
    await this.pc.setRemoteDescription({ type: 'answer', sdp });
    await sleep(40000);
    if (!this.ready) this.close('blocked');
  }
  // the guest. More than one may answer at the same moment: only the first one gets the place, the others try again
  async join(code) {
    for (let tries = 0, empty = 0; tries < 12 && !this.over; tries++) {
      const text = await rooms.get(code + '-a');
      if (!text) {
        if (++empty > 3) return this.close('nocode');
        await sleep(2000);
        continue;
      }
      const [offer] = readNote(text),
        room = newRoom();
      if (offer === FULL) return this.close('full');
      if (!goodRoom(offer)) return this.close('version');
      if (tries) this.connect();
      await this.pc.setRemoteDescription({ type: 'offer', sdp: readNote(text)[2] });
      const sdp = await this.note('createAnswer');
      if (this.over) return;
      try {
        await rooms.post(code + '-b', `${offer} ${room}\n${sdp}`);
        this.left = code + '-b';
      } catch {
        await sleep(1500 + Math.random() * 2500);
        continue;
      }
      const seen = await this.answered(code, offer, room);
      if (seen === 'again') continue;
      if (this.ready || this.over) return;
      if (seen === 'asleep') return this.close('asleep');
      this.around = true;
      this.listen(room);
      this.send({ ping: 1 });
      for (let i = 0; i < 20 && !this.ready && !this.over; i++) await sleep(1000);
      if (!this.ready) this.close('blocked');
      return;
    }
    this.close('nocode');
  }
  // waits for the host. The next note of the host says whose answers were taken
  async answered(code, offer, room) {
    const end = Date.now() + DIRECT;
    let seen = false;
    for (let i = 0; !this.ready && !this.over && (Date.now() < end || (!seen && i < 14)); i++) {
      await sleep(1500);
      if (this.ready || seen) continue;
      const text = await rooms.get(code + '-a').catch(() => '');
      // nothing: the host has taken an answer and is writing the next note
      if (!text) continue;
      const [now, taken] = readNote(text);
      if (now === offer) continue;
      this.left = '';
      if (!taken.includes(room)) return 'again';
      seen = true;
    }
    return this.ready || seen ? '' : 'asleep';
  }
  send(m) {
    if (this.around) this.relay?.send(JSON.stringify(m));
    else if (this.sure.readyState === 'open') this.sure.send(JSON.stringify(m));
  }
  // not when the last ones are still waiting: newer ones are better
  quick(m) {
    if (this.around) this.relay?.quick(JSON.stringify(m));
    else if (this.fast.readyState === 'open' && this.fast.bufferedAmount < 60000) this.fast.send(JSON.stringify(m));
  }
  close(why = '') {
    if (this.over) return;
    this.over = true;
    // nobody has read our note
    if (this.left && !this.ready) rooms.drop(this.left).catch(() => {});
    // a moment for the last message. The host cleans the room up
    setTimeout(() => {
      this.pc.close();
      this.dropRelay(this.host && this.around);
    }, 300);
    if (why) this.on.close(why);
  }
}
