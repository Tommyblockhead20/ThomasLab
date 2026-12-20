// Stand-in for src/net.ts in the offline showcase: no server, the replay feeds snapshots in.
// Same exports as src/net.ts so the real screens run unchanged.
import { useSyncExternalStore } from 'react';
import type { NarrationEvent, SfxName, Snapshot } from '../shared/types';

type Listener = () => void;
interface State {
  connected: boolean;
  snap: Snapshot | null;
  skew: number;
  kicked: boolean;
  error: string | null;
}

/** Commands the host bar sends; the replay decides what they mean. */
export const hostCommands = { on: (_cmd: string, _data?: unknown) => {} };
/** Final version of every recorded drawing, by id. */
export const drawingStore = new Map<string, unknown>();

class MockNet {
  socket = { connected: true };
  state: State = { connected: true, snap: null, skew: 0, kicked: false, error: null };
  private listeners = new Set<Listener>();
  onNarrate: (e: NarrationEvent) => void = () => {};
  onSfx: (name: SfxName) => void = () => {};
  onReconnect: () => void = () => {};

  set(p: Partial<State>) {
    this.state = { ...this.state, ...p };
    for (const l of this.listeners) l();
  }
  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  async request<T = any>(event: string, data: any = {}): Promise<T> {
    if (event === 'room:create' || event === 'room:host-resume') return { code: 'SHOW', hostToken: 'showcase' } as T;
    if (event === 'drawing:get') {
      const out: Record<string, unknown> = {};
      for (const id of data.ids ?? []) out[id] = drawingStore.get(id) ?? null;
      return { drawings: out } as T;
    }
    if (event === 'host') {
      hostCommands.on(data.cmd, data.data);
      return {} as T;
    }
    return {} as T;
  }
  act<T = any>(_type: string, _data?: unknown) {
    return Promise.resolve({} as T);
  }
  host(cmd: string, data?: unknown) {
    hostCommands.on(cmd, data);
    return Promise.resolve({});
  }
}

let net: MockNet | null = null;
export function getNet() {
  return (net ??= new MockNet());
}
export function useNet() {
  const n = getNet();
  return useSyncExternalStore(n.subscribe, () => n.state);
}
export function serverNow() {
  return Date.now() + getNet().state.skew;
}
export function serverUrl() {
  return location.origin;
}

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
export const loadSession = (): PlayerSession | null => null;
export const saveSession = (_s: PlayerSession) => {};
export const clearSession = () => {};
export const loadHost = (): HostSession | null => null;
export const saveHost = (_s: HostSession) => {};
export const clearHost = () => {};
export const lastName = () => '';
export const saveName = (_n: string) => {};
