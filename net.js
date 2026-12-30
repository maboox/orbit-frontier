/* Orbit Frontier — serverless live multiplayer
 * ------------------------------------------------------------
 * GitHub Pages only serves static files, so there is no game server.
 * Players connect to each other directly with WebRTC (peer-to-peer).
 * PeerJS's free public broker (0.peerjs.com) is used ONLY for the first
 * handshake; after that every message goes straight between browsers.
 *
 * Topology: star. The room creator is the host; guests send their state to
 * the host, the host relays it to everybody. Max 8 pilots per room.
 *
 * Optional: if some friends sit behind strict corporate/mobile networks,
 * add a TURN server to ICE_SERVERS below (e.g. a free Metered/OpenRelay key).
 */
window.Net = (() => {
  'use strict';
  const PREFIX = 'orbitfrontier-v1-';
  const ICE_SERVERS = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' }
    // { urls: 'turn:YOUR_TURN_HOST:3478', username: 'USER', credential: 'PASS' },
  ];
  const OPTS = { debug: 1, config: { iceServers: ICE_SERVERS } };
  const MAX_PLAYERS = 8;

  let peer = null, isHost = false, myId = null, code = null, hostConn = null, inGame = false;
  const conns = new Map();   // host only: peerId -> DataConnection
  const lobby = new Map();   // id -> {id,name,rk,host}
  const H = {};

  const on = (e, f) => { H[e] = f; };
  const emit = (e, d) => { try { H[e] && H[e](d); } catch (err) { console.error(err); } };
  const available = () => typeof window.Peer === 'function';
  const lobbyList = () => [...lobby.values()];

  function genCode() {
    const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += c[(Math.random() * c.length) | 0];
    return s;
  }
  function errMsg(e) {
    if (!e) return 'Unknown error';
    switch (e.type) {
      case 'peer-unavailable': return 'Room not found. Check the code.';
      case 'unavailable-id': return 'That room code is taken, try again.';
      case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
        return 'Could not reach the matchmaking broker. Check your internet.';
      case 'browser-incompatible': return 'This browser does not support WebRTC.';
      default: return e.message || String(e);
    }
  }
  function broadcast(msg, except) {
    for (const [id, c] of conns) {
      if (id !== except && c.open) { try { c.send(msg); } catch (e) { /* ignore */ } }
    }
  }
  function pushLobby() {
    const m = { t: 'lobby', players: lobbyList(), inGame };
    broadcast(m);
    emit('lobby', m);
  }

  // ---------------- HOST ----------------
  function host(name, rk, fixedCode) {
    leave();
    return new Promise((res, rej) => {
      if (!available()) return rej(new Error('Multiplayer library failed to load. Check your internet.'));
      code = fixedCode || genCode();
      isHost = true;
      let opened = false;
      peer = new Peer(PREFIX + code, OPTS);
      peer.on('open', id => {
        opened = true; myId = id;
        lobby.clear();
        lobby.set(id, { id, name, rk, host: true });
        res(code);
        pushLobby();
      });
      peer.on('connection', c => hostHandle(c));
      peer.on('error', e => { if (!opened) { const er = new Error(errMsg(e)); er.type = e.type; rej(er); } else emit('error', { message: errMsg(e) }); });
      peer.on('disconnected', () => { try { if (peer && !peer.destroyed) peer.reconnect(); } catch (e) { /* ignore */ } });
    });
  }

  function hostHandle(c) {
    c.on('open', () => {
      if (conns.size >= MAX_PLAYERS - 1) {
        try { c.send({ t: 'full' }); } catch (e) { /* ignore */ }
        setTimeout(() => c.close(), 400);
        return;
      }
      conns.set(c.peer, c);
    });
    c.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'hello') {
        lobby.set(c.peer, { id: c.peer, name: String(m.name || 'Pilot').slice(0, 14), rk: String(m.rk || 'pioneer'), host: false });
        pushLobby();
      } else if (m.t === 'state') {
        m.id = c.peer;
        broadcast(m, c.peer);
        emit('state', m);
      }
    });
    const gone = () => {
      if (!conns.has(c.peer)) return;
      conns.delete(c.peer);
      lobby.delete(c.peer);
      broadcast({ t: 'leave', id: c.peer });
      emit('leave', { id: c.peer });
      pushLobby();
    };
    c.on('close', gone);
    c.on('error', gone);
  }

  // ---------------- GUEST ----------------
  function join(roomCode, name, rk) {
    leave();
    return new Promise((res, rej) => {
      if (!available()) return rej(new Error('Multiplayer library failed to load. Check your internet.'));
      code = String(roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!code) return rej(new Error('Enter a room code.'));
      isHost = false;
      let done = false;
      const fail = (e) => { if (done) return; done = true; clearTimeout(to); const er = new Error(errMsg(e)); er.type = e && e.type; rej(er); };
      const to = setTimeout(() => fail({ message: 'Connection timed out. The room may be closed, or your network blocks peer-to-peer.' }), 15000);
      peer = new Peer(OPTS);
      peer.on('open', id => {
        myId = id;
        const c = peer.connect(PREFIX + code, { reliable: true });
        hostConn = c;
        c.on('open', () => {
          if (done) return;
          done = true; clearTimeout(to);
          c.send({ t: 'hello', name, rk });
          res(code);
        });
        c.on('data', m => {
          if (!m || typeof m !== 'object') return;
          switch (m.t) {
            case 'lobby':
              lobby.clear();
              (m.players || []).forEach(p => lobby.set(p.id, p));
              inGame = !!m.inGame;
              emit('lobby', m);
              break;
            case 'start': inGame = true; emit('start', m); break;
            case 'state': emit('state', m); break;
            case 'leave': emit('leave', m); break;
            case 'full': emit('error', { message: 'Room is full (8 pilots max).' }); break;
          }
        });
        c.on('close', () => { if (hostConn === c) { hostConn = null; emit('closed'); } });
        c.on('error', e => fail(e));
      });
      peer.on('error', e => { if (!done) fail(e); else emit('error', { message: errMsg(e) }); });
    });
  }

  // Quick public room: join "PUBLIC" if somebody hosts it, otherwise become its host.
  async function quick(name, rk) {
    const PUB = 'PUBLIC';
    try {
      await join(PUB, name, rk);
      return PUB;
    } catch (e) {
      if (e.type === 'peer-unavailable') {
        try { return await host(name, rk, PUB); }
        catch (e2) {
          if (e2.type === 'unavailable-id') { await join(PUB, name, rk); return PUB; }
          throw e2;
        }
      }
      throw e;
    }
  }

  function start(seed) {
    if (!isHost) return;
    inGame = true;
    const m = { t: 'start', seed };
    broadcast(m);
    emit('start', m);
    pushLobby();
  }
  function endGame() { if (isHost && inGame) { inGame = false; pushLobby(); } }
  function updateMe(name, rk) {
    if (!peer) return;
    if (isHost) { const me = lobby.get(myId); if (me) { me.name = name; me.rk = rk; pushLobby(); } }
    else if (hostConn && hostConn.open) { try { hostConn.send({ t: 'hello', name, rk }); } catch (e) { /* ignore */ } }
  }
  function sendState(s) {
    if (!peer) return;
    if (isHost) broadcast(Object.assign({ t: 'state', id: myId }, s));
    else if (hostConn && hostConn.open) { try { hostConn.send(Object.assign({ t: 'state' }, s)); } catch (e) { /* ignore */ } }
  }
  function leave() {
    const p = peer;
    hostConn = null; peer = null;
    for (const c of conns.values()) { try { c.close(); } catch (e) { /* ignore */ } }
    conns.clear(); lobby.clear();
    isHost = false; inGame = false; code = null; myId = null;
    if (p) { try { p.destroy(); } catch (e) { /* ignore */ } }
  }

  return {
    on, host, join, quick, start, endGame, sendState, leave, updateMe, available,
    lobby: lobbyList,
    get isHost() { return isHost; },
    get myId() { return myId; },
    get code() { return code; },
    get inGame() { return inGame; },
    get active() { return !!peer; }
  };
})();
