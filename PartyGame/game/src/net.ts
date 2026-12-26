// Socket connection, snapshot store and saved sessions.
import { io, type Socket } from 'socket.io-client';
import { useSyncExternalStore } from 'react';
import type { NarrationEvent, Reply, SfxName, Snapshot } from '../shared/types';
import { createSeektopiaDecoder } from '../shared/seektopia-wire';

export function serverUrl(): string {
  if (import.meta.env.VITE_SEEKTOPIA_LOCAL === '1') return location.origin;
  const configured = (import.meta.env.VITE_PARTY_SERVER_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const q = new URLSearchParams(location.search).get('server');
  if (q && /^https?:\/\/[\w.:-]+$/.test(q)) return q;
  // Local development: Vite on 5175, server on 3002 of the same host.
  if (location.port === '5175') return `${location.protocol}//${location.hostname}:3002`;
  return location.origin;
}

type Listener = () => void;

export class TemporaryNetworkError extends Error {}

interface State {
  connected: boolean;
  snap: Snapshot | null;
  /** Server clock minus local clock. */
  skew: number;
  kicked: boolean;
  /** Why we were sent away: 'newCode', 'idle', or null for a host kick. */
  kickReason: string | null;
  error: string | null;
}

class Net {
  socket: Socket;
  state: State = { connected: false, snap: null, skew: 0, kicked: false, kickReason: null, error: null };
  private listeners = new Set<Listener>();
  private decodeSnapshot = createSeektopiaDecoder();
  onNarrate: (e: NarrationEvent) => void = () => {};
  onSfx: (name: SfxName) => void = () => {};
  /** Called after reconnecting so the app can resume its seat. */
  onReconnect: () => void = () => {};

  /** In our seat: connected, and the room has sent us something since. */
  private seated = false;
  private waiting = new Set<() => void>();
  /** Resolves once we are back in our seat, or rejects after `ms`. */
  private back(ms: number) {
    if (this.seated) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const done = () => { clearTimeout(t); this.waiting.delete(done); resolve(); };
      const t = setTimeout(() => { this.waiting.delete(done); reject(new TemporaryNetworkError('Not connected. Reconnecting…')); }, ms);
      this.waiting.add(done);
    });
  }

  constructor() {
    this.socket = io(serverUrl(), { transports: ['websocket', 'polling'], reconnectionDelay: 500, reconnectionDelayMax: 3000 });
    this.socket.on('connect', () => {
      this.set({ connected: true, error: null });
      this.onReconnect();
    });
    this.socket.on('disconnect', () => { this.seated = false; this.set({ connected: false }); });
    // A phone waking up shouldn't sit out the rest of the retry delay.
    const wake = () => { if (document.visibilityState === 'visible' && !this.socket.connected && !this.state.kicked) this.socket.connect(); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    this.socket.on('connect_error', () => this.set({ connected: false, error: 'Cannot reach the game server.' }));
    this.socket.on('snapshot', (incoming: Snapshot) => {
      const snap = this.decodeSnapshot(incoming);
      // The host can swap the room code; keep saved sessions and the URL pointing at the live one.
      const saved = snap.role === 'screen' ? loadHost() : loadSession();
      if (saved && saved.code !== snap.code && this.state.snap?.code === saved.code) {
        if (snap.role === 'screen') saveHost({ ...(saved as HostSession), code: snap.code });
        else saveSession({ ...(saved as PlayerSession), code: snap.code });
        if (location.search.includes('room=')) history.replaceState(null, '', location.href.replace(/room=[A-Z]+/, `room=${snap.code}`));
      }
      this.set({ snap, skew: snap.serverNow - Date.now() });
      this.seated = true;
      for (const go of [...this.waiting]) go();
    });
    this.socket.on('narrate', (e: NarrationEvent) => this.onNarrate(e));
    this.socket.on('sfx', (e: { name: SfxName }) => this.onSfx(e.name));
    this.socket.on('kicked', (e: { reason?: string; screen?: boolean } | undefined) => {
        if (e?.screen) clearHost();
        else if (e?.reason !== 'replaced') clearSession();
      this.set({ kicked: true, kickReason: e?.reason ?? null, snap: null });
    });
  }

  set(p: Partial<State>) {
    this.state = { ...this.state, ...p };
    for (const l of this.listeners) l();
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  request<T = any>(event: string, data: unknown = {}, timeout = 8000): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.socket.connected) return reject(new TemporaryNetworkError('Not connected. Reconnecting…'));
      this.socket.timeout(timeout).emit(event, data, (err: Error | null, r: Reply<T>) => {
        if (err) return reject(new TemporaryNetworkError('The server did not answer. Try again.'));
        if (!r?.ok) {
          const message = r?.error ?? 'That didn’t go through. Try again.';
          return reject(message === 'Slow down a little!' || message === 'Join a room first.' ? new TemporaryNetworkError(message) : new Error(message));
        }
        resolve(r.data as T);
      });
    });
  }

  /** Something a player did. Tapped during a dropout, it waits for the connection and goes out then, instead of being lost. */
  async act<T = any>(type: string, data?: unknown): Promise<T> {
    if (!this.seated) await this.back(8000);
    try {
      return await this.request<T>('act', { type, data });
    } catch (e) {
      // Only when it certainly never reached the game: a repeat could undo a tap that did.
      if (!(e instanceof TemporaryNetworkError) || !/^(Not connected|Join a room first)/.test(e.message)) throw e;
      await this.back(8000);
      return this.request<T>('act', { type, data });
    }
  }

  host(cmd: string, data?: unknown) {
    return this.request('host', { cmd, data });
  }
}

let net: Net | null = null;
const reported = new Set<string>();
/** Tells the server something broke on this screen, once per kind, so it ends up in the playtest log. */
export function report(kind: string, detail: unknown) {
  if (reported.has(kind) || reported.size > 20) return;
  reported.add(kind);
  const text = detail instanceof Error ? `${detail.message} | ${(detail.stack ?? '').split('\n').slice(1, 4).join(' | ')}` : String(detail);
  void getNet().request('screen:problem', { kind, detail: text.slice(0, 600), device: navigator.userAgent.slice(0, 200) }).catch(() => reported.delete(kind));
}
window.addEventListener('error', (e) => { if (e.error) report('page error: ' + String(e.message).slice(0, 80), e.error); });
window.addEventListener('unhandledrejection', (e) => { if (e.reason instanceof Error && !(e.reason instanceof TemporaryNetworkError)) report('page error: ' + e.reason.message.slice(0, 80), e.reason); });
export function getNet() {
  return (net ??= new Net());
}

export function useNet() {
  const n = getNet();
  return useSyncExternalStore(n.subscribe, () => n.state);
}

/** Server time now, corrected for clock skew. */
export function serverNow() {
  return Date.now() + getNet().state.skew;
}

// ---------- saved sessions ----------
export interface PlayerSession {
  code: string;
  id: string;
  token: string;
  name: string;
}
export interface HostSession {
  code: string;
  hostToken: string;
}
const PKEY = 'rumpus:session';
const HKEY = 'rumpus:host';
const store = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
export function loadSession(): PlayerSession | null {
  try {
    return JSON.parse(store()?.getItem(PKEY) ?? 'null');
  } catch {
    return null;
  }
}
export function saveSession(s: PlayerSession) {
  store()?.setItem(PKEY, JSON.stringify(s));
}
export function clearSession() {
  store()?.removeItem(PKEY);
}
export function loadHost(): HostSession | null {
  try {
    return JSON.parse(store()?.getItem(HKEY) ?? 'null');
  } catch {
    return null;
  }
}
export function saveHost(s: HostSession) {
  store()?.setItem(HKEY, JSON.stringify(s));
}
export function clearHost() {
  store()?.removeItem(HKEY);
}
export function lastName() {
  return store()?.getItem('rumpus:name') ?? '';
}
export function saveName(n: string) {
  store()?.setItem('rumpus:name', n);
}
