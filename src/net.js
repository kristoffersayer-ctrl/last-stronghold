// Online rooms. The players' browsers talk straight to each other (WebRTC);
// the host's browser is the middle of the star. A free public service (the
// PeerJS cloud, through its own library in src/vendor) introduces them: the
// host registers under the room code and a guest asks for that code.
//
// A Net gives you: onjoin(id), onleave(id), onmessage(id, msg), onerror(why).
// For the host an id is one guest's; for a guest the only id is 'host'.
const conf = globalThis.LS_NET; // tests point this at a local server
const PREFIX = 'last-stronghold-room-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: too easy to mix up with 1 and 0
export const CODE_LEN = 4;
export const newCode = () => Array.from({ length: CODE_LEN }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const JOIN_TIME = 15000;
const FAST = 100; // channel number for positions
// The library is only loaded when somebody opens a room.
async function newPeer(id) {
  await import('./vendor/peerjs.js');
  const { Peer } = globalThis;
  return id ? new Peer(id, conf) : new Peer(conf);
}

export class Net {
  constructor() {
    this.links = new Map(); // id -> { conn (always arrives, in order), fast (may get lost) }
    this.onjoin = this.onleave = this.onmessage = this.onerror = () => {};
  }

  async open(id, ready, taken) {
    let peer;
    try { peer = await newPeer(id); } catch { return this.onerror('blocked'); }
    if (this.closed) return peer.destroy();
    this.peer = peer;
    let known = false;
    peer.on('open', () => { if (!known) { known = true; ready(peer); } });
    peer.on('error', (e) => {
      if (this.closed) return;
      if (e.type === 'unavailable-id' && taken) { peer.destroy(); return taken(); }
      if (e.type === 'peer-unavailable') return this.onerror('noroom');
      if (!known) return this.onerror('blocked');
      if (!this.hosting && !this.links.get('host')?.up) this.onerror('failed');
    });
    // the service dropped us: the game goes on, but a host needs it for late guests
    peer.on('disconnected', () => { if (known && !this.closed && this.hosting) setTimeout(() => !this.closed && !peer.destroyed && peer.disconnected && peer.reconnect(), 3000); });
    return peer;
  }

  host(ready) {
    this.hosting = true;
    const code = newCode();
    this.open(PREFIX + code, (peer) => {
      peer.on('connection', (conn) => this.wire(conn.peer + conn.connectionId, conn));
      ready(code);
    }, () => this.host(ready));
  }

  join(code) {
    this.hosting = false;
    this.open(null, (peer) => {
      this.wire('host', peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }));
      this.late = setTimeout(() => { if (!this.links.get('host')?.up) this.onerror('timeout'); }, JOIN_TIME);
    });
  }

  wire(id, conn) {
    const l = { conn, up: false, fast: null };
    this.links.set(id, l);
    conn.on('open', () => {
      if (l.up || this.closed) return;
      l.up = true;
      clearTimeout(this.late);
      // a second channel where old positions are dropped instead of waited for
      l.fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: FAST, ordered: false, maxRetransmits: 0 });
      l.fast.onmessage = (e) => { try { this.got(id, JSON.parse(e.data)); } catch { /* not ours */ } };
      this.onjoin(id);
    });
    conn.on('data', (m) => this.got(id, m));
    conn.on('close', () => this.drop(id));
    conn.on('error', () => this.drop(id));
  }

  got(id, m) { if (this.links.has(id) && m && typeof m === 'object') this.onmessage(id, m); }

  // fast: fine to lose (positions); otherwise it always arrives, in order.
  send(id, msg, fast = false) {
    const l = this.links.get(id);
    if (!l?.up) return;
    try {
      if (!fast) l.conn.send(msg);
      else if (l.fast.readyState === 'open' && l.fast.bufferedAmount < 20000) l.fast.send(JSON.stringify(msg));
    } catch { /* closing */ }
  }
  all(msg, fast = false, except = null) { for (const id of this.links.keys()) if (id !== except) this.send(id, msg, fast); }

  drop(id) {
    const l = this.links.get(id);
    if (!l) return;
    this.links.delete(id);
    try { l.conn.close(); } catch { /* already closed */ }
    if (this.closed) return;
    if (l.up) this.onleave(id);
    else if (id === 'host') this.onerror('failed');
  }

  close() {
    this.closed = true;
    clearTimeout(this.late);
    for (const id of [...this.links.keys()]) this.drop(id);
    try { this.peer?.destroy(); } catch { /* fine */ }
  }
}
