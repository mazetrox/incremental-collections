// Perks, shared by new games: the player picks one of three, and what they pick is kept for good.
// A perk is { id, name, max, text: (level) => 'what it does at that level', needs: { otherId: level } }
// There is no way to take perks away here, on purpose. Give the same Perks to every run, map and level.
const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export class Perks {
  constructor(list, saved = {}, rand = Math.random) {
    this.list = list;
    this.rand = rand;
    this.levels = {};
    // perks that no longer exist stay in the save, in case they come back
    for (const [id, v] of Object.entries(saved?.levels || {})) this.levels[id] = whole(v);
    this.picks = whole(saved?.picks);
    const offer = Array.isArray(saved?.offer) ? saved.offer : [];
    this.offer =
      offer.length && offer.every((id) => list.some((q) => q.id === id && this.open(q))) ? [...new Set(offer)] : null;
  }
  find(id) {
    const q = this.list.find((q) => q.id === id);
    if (!q) throw new Error('There is no perk called ' + id);
    return q;
  }
  level(id) {
    return Math.min(this.find(id).max, this.levels[id] || 0);
  }
  // can it be offered now
  open(q) {
    return this.level(q.id) < q.max && Object.entries(q.needs || {}).every(([id, v]) => this.level(id) >= v);
  }
  // all levels together
  get total() {
    return this.list.reduce((a, q) => a + this.level(q.id), 0);
  }
  // how many picks are waiting. None once everything is full
  get owed() {
    return this.list.some((q) => this.open(q)) ? this.picks : 0;
  }
  give(n = 1) {
    this.picks += n;
  }
  // three to choose from. The same three until one is taken, so loading the page again does not change them
  deal(n = 3) {
    if (!this.owed) return [];
    if (!this.offer) {
      const a = this.list.filter((q) => this.open(q));
      this.offer = [];
      while (a.length && this.offer.length < n) this.offer.push(a.splice(Math.floor(this.rand() * a.length), 1)[0].id);
    }
    return this.offer.map((id) => this.find(id));
  }
  take(id) {
    if (!this.owed || !this.offer?.includes(id)) return false;
    this.levels[id] = this.level(id) + 1;
    this.picks--;
    this.offer = null;
    return true;
  }
  save() {
    return { levels: { ...this.levels }, picks: this.picks, offer: this.offer && [...this.offer] };
  }
}
