// Express + Socket.IO server. Exported as a factory so tests can start isolated servers.
import { trialOf } from '../shared/trials';
import express from 'express';
import { createServer } from 'node:http';
import { createServer as createTlsServer, type ServerOptions as TlsOptions } from 'node:https';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { Server, type Socket } from 'socket.io';
import { GameError } from './framework/game';
import { MAX_PLAYERS, Room, type PlayerRec } from './framework/room';
import { playtestFactory } from './framework/playtest';
import { seen } from './seen';
import { AccountStore } from './accounts';
import { lanAddresses } from './lan';
import { GAME_BY_ID } from '../shared/games';
import { packSeektopiaSnapshot } from '../shared/seektopia-wire';
import type { Snapshot } from '../shared/types';
import { searchPlaces } from './places';
import { profileForEditing } from './games/whoknew-profile';
import type { HostCommand } from '../shared/types';
import { StoryStore } from './stories';

export interface ServerOptions {
  initialGame?: Snapshot['gameId'];
  port: number;
  allowedOrigins: string[];
  maxRooms: number;
  roomIdleMinutes: number;
  /** Where to save rooms across a restart. Unset = never written to disk. */
  saveFile?: string;
  /** Where to save group profiles (host passwords and everyone's stats). Unset = profiles are off and phones save locally. */
  accountsFile?: string;
  /** Where to keep the hosts' place in their stories. Unset = only until the server stops. */
  storiesFile?: string;
  tls?: TlsOptions;
  /** Local directory for anonymous playtest journals. */
  playtestDir?: string;
  /** Which questions have been asked on this computer, so other groups get different ones first. */
  askedFile?: string;
  devTools: boolean;
  /** Lets any host add bots (ALLOW_BOTS=1) without the rest of the developer tools. */
  allowBots?: boolean;
  seed?: number;
  staticDir?: string | null;
  localAtlas?: boolean;
  /** Started as the Super Pack: rooms open like any other, not on Seektopia. */
  wholePack?: boolean;
  lanHost?: string;
  quiet?: boolean;
}

const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels: codes never spell words

interface SocketState {
  room?: Room;
  player?: PlayerRec;
  screen?: boolean;
  bucket: number;
  last: number;
}

export function createPartyServer(opts: ServerOptions) {
  const app = express();
  app.disable('x-powered-by');
  const http = opts.tls ? createTlsServer(opts.tls, app) : createServer(app);
  const rooms = new Map<string, Room>();
  let accounts: AccountStore | undefined;
  const stories = new StoryStore(opts.storiesFile);
  seen.load(opts.askedFile);
  if (opts.accountsFile) {
    try {
      if (opts.staticDir) {
        const location = relative(opts.staticDir, opts.accountsFile);
        if (!isAbsolute(location) && location !== '..' && !location.startsWith('..' + sep)) throw new Error('Keep the accounts file outside the web directory.');
      }
      accounts = new AccountStore(opts.accountsFile);
    }
    catch (error) { console.warn('Player accounts could not be loaded. Guest play is available.', error); }
  }
  const log = (...a: unknown[]) => !opts.quiet && console.log(...a);
  let playtest: ReturnType<typeof playtestFactory> | undefined;
  if (opts.playtestDir) {
    try {
      playtest = playtestFactory(opts.playtestDir);
      log('Saving playtest logs to ' + opts.playtestDir);
    } catch (error) {
      console.warn('Could not open the playtest log directory:', opts.playtestDir, error);
    }
  }

  const originOk = (origin: string | undefined) => !origin || opts.allowedOrigins.includes('*') || opts.allowedOrigins.includes(origin);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && originOk(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, accounts: !!accounts });
  });

  if (opts.localAtlas) app.get('/api/lan', (_req, res) => {
    const hosts = lanAddresses();
    res.json({ host: opts.lanHost || hosts[0] || null, hosts });
  });

  const placeHits = new Map<string, { n: number; t: number }>();
  app.get('/api/places', (req, res) => {
    const ip = req.ip ?? 'x';
    const now = Date.now();
    if (placeHits.size > 500) {
      for (const [k, v] of placeHits) if (now - v.t > 10_000) placeHits.delete(k);
    }
    const h = placeHits.get(ip) ?? { n: 0, t: now };
    if (now - h.t > 10_000) Object.assign(h, { n: 0, t: now });
    h.n++;
    placeHits.set(ip, h);
    // Allow up to 16 players on one shared Wi-Fi / reverse-proxy IP to search cities concurrently.
    if (h.n > 300) return void res.status(429).json([]);
    res.json(searchPlaces(req.query.q));
  });

  app.get('/api/room/:code', (req, res) => {
    const room = rooms.get(String(req.params.code).toUpperCase());
    res.json(room ? { exists: true, stage: room.stage, players: room.players.size, locked: room.locked } : { exists: false });
  });

  if (opts.staticDir && existsSync(opts.staticDir)) {
    app.use('/party', express.static(opts.staticDir, { index: 'index.html', maxAge: '1h' }));
    app.get('/', (_req, res) => res.redirect('/party/'));
  }

  const io = new Server(http, {
    cors: { origin: (o, cb) => cb(null, originOk(o)), methods: ['GET', 'POST'] },
    maxHttpBufferSize: 64 * 1024,
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  const emitTo = (socketId: string, event: string, data: unknown) =>
    io.to(socketId).emit(event, event === 'snapshot' ? packSeektopiaSnapshot(data as Snapshot) : data);

  function newCode() {
    for (let i = 0; i < 1000; i++) {
      let c = '';
      for (let k = 0; k < 4; k++) c += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
      if (!rooms.has(c)) return c;
    }
    throw new GameError('Could not make a room code. Try again.');
  }

  function findRoom(code: unknown) {
    const r = rooms.get(String(code ?? '').toUpperCase().trim());
    if (!r) throw new GameError('No room with that code. Check the TV screen.');
    return r;
  }

  io.on('connection', (socket: Socket) => {
    const st: SocketState = { bucket: 40, last: Date.now() };

    // Token bucket: ~25 messages per second sustained, bursts of 40.
    const allow = (cost = 1) => {
      const now = Date.now();
      st.bucket = Math.min(40, st.bucket + ((now - st.last) / 1000) * 25);
      st.last = now;
      if (st.bucket < cost) return false;
      st.bucket -= cost;
      return true;
    };

    const handle = (event: string, fn: (data: any) => unknown, cost = 1) => {
      socket.on(event, (data: any, ack?: (r: unknown) => void) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        if (!allow(cost)) return reply({ ok: false, error: 'Slow down a little!' });
        try {
          const out = fn(data ?? {});
          reply({ ok: true, data: out ?? {} });
        } catch (e) {
          if (e instanceof GameError) reply({ ok: false, error: e.message });
          else {
            console.error(`[${event}]`, e);
            reply({ ok: false, error: 'That didn’t go through. Try again.' });
          }
        }
      });
    };

    const leaveCurrent = () => {
      if (st.room) {
        socket.leave(st.room.code);
        st.room.disconnect(socket.id);
      }
      st.room = undefined;
      st.player = undefined;
      st.screen = false;
    };

    handle('room:create', () => {
      if (rooms.size >= opts.maxRooms) throw new GameError('The server is full right now. Try again in a few minutes.');
      leaveCurrent();
      const code = newCode();
      const room = new Room(code, { emitTo, playtest, accounts, stories }, opts.devTools, opts.seed);
      if (opts.initialGame) {
        room.gameId = opts.initialGame;
        room.maxPlayers = GAME_BY_ID[room.gameId].players[1];
      }
      if (opts.localAtlas && !opts.wholePack) {
        room.gameId = 'seektopia';
        room.maxPlayers = GAME_BY_ID.seektopia.players[1];
      }
      room.allowBots = !!opts.allowBots;
      rooms.set(code, room);
      room.screens.add(socket.id);
      st.room = room;
      st.screen = true;
      room.publish();
      log(`room ${code} created (${rooms.size} open)`);
      return { code, hostToken: room.hostToken };
    }, 5);

    handle('room:host-resume', (d) => {
      const room = findRoom(d.code);
      if (!room.checkHost(d.hostToken)) throw new GameError('This screen is no longer the host.');
      leaveCurrent();
      room.screens.add(socket.id);
      st.room = room;
      st.screen = true;
      room.touch();
      room.publish();
      return { code: room.code };
    });

    // A fresh start under a new code (e.g. the old one leaked): every phone is sent away and has to
    // rejoin with the new code. Bots stay; the host screen keeps its seat; any game in progress ends.
    handle('room:new-code', (d) => {
      const room = st.room;
      if (!room || !st.screen || !room.checkHost(d?.hostToken)) throw new GameError('Only the host screen can do that.');
      const old = room.code;
      const c = newCode();
      rooms.delete(old);
      room.code = c;
      rooms.set(c, room);
      for (const p of [...room.players.values()]) if (!p.bot) room.removePlayer(p.id, 'newCode');
      room.wins.clear();
      if (room.stage !== 'lobby') room.toLobby();
      room.touch();
      room.publish();
      log(`room ${old} -> ${c}`);
      return { code: c };
    }, 5);

    handle('room:join', (d) => {
      const room = findRoom(d.code);
      leaveCurrent();
      const p = room.addPlayer(d.name, socket.id, false, d.password);
      st.room = room;
      st.player = p;
      return { code: room.code, id: p.id, token: p.token };
    }, 3);

    handle('room:resume', (d) => {
      const room = findRoom(d.code);
      const p = room.resume(d.id, d.token, socket.id);
      if (st.room && (st.room !== room || st.screen || st.player !== p)) st.room.disconnect(socket.id, p.id);
      st.room = room;
      st.player = p;
      st.screen = false;
      return { code: room.code, id: p.id };
    });

    handle('room:leave', () => {
      if (st.room && st.player?.socketId === socket.id) st.room.removePlayer(st.player.id);
      st.room = undefined;
      st.player = undefined;
    });

    handle('act', (d) => {
      if (!st.room || !st.player) throw new GameError('Join a room first.');
      if (st.player.socketId !== socket.id) throw new GameError('This seat is open on another device.');
      if (typeof d.type !== 'string' || d.type.length > 40) throw new GameError('Bad action.');
      return st.room.action(st.player, d.type, d.data);
    }, 1);

    // Something broke or stalled on a screen: for the playtest log.
    handle('screen:problem', (d) => {
      const text = (v: unknown, n: number) => String(v ?? '').slice(0, n);
      st.room?.problem({ on: st.screen ? 'TV' : 'phone', kind: text(d.kind, 120), detail: text(d.detail, 600), device: text(d.device, 200) });
    }, 2);
    // The VIP's phone can fix a TV nobody has a mouse for.
    handle('screen:fix', (d) => {
      if (!st.room || !(st.screen || (st.player?.socketId === socket.id && st.player.vip))) throw new GameError('Only the host can do that.');
      if (!['redraw', 'simple', 'full', 'reload'].includes(d.what)) throw new GameError('Unknown fix.');
      st.room.fixScreens(d.what);
    }, 2);
    handle('screen:diagnose', () => {
      if (!st.room || !st.screen) throw new GameError('Only the host screen can do that.');
      return { ...st.room.diagnose(), rooms: rooms.size, node: process.version, upMinutes: Math.round(process.uptime() / 60), memoryMB: Math.round(process.memoryUsage().rss / 1e6) };
    }, 2);
    // Saved next to the playtest logs, so one folder has everything.
    handle('screen:report', (d) => {
      if (!st.room || !st.screen) throw new GameError('Only the host screen can do that.');
      if (!opts.playtestDir) return {};
      const file = join(opts.playtestDir, `report-${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.txt`);
      writeFileSync(file, String(d.text ?? '').slice(0, 45_000), { mode: 0o600 });
      return { file };
    }, 5);
    // A TV that froze for a while while loading a race asks for that time back.
    handle('screen:late', (d) => { if (st.screen) st.room?.screenLate(Number(d.seconds)); });

    handle('profile:get', () => {
      if (!st.room || st.player?.socketId !== socket.id) throw new GameError('Join a room first.');
      return { profile: profileForEditing(st.room.profiles.get(st.player.id)) };
    });

    handle('host', (d) => {
      const room = st.room;
      if (!room) throw new GameError('Join a room first.');
      const cmd = d.cmd as HostCommand;
      if (st.screen) return room.host(cmd, d.data);
      if (st.player?.socketId === socket.id && st.player.vip && Room.VIP_COMMANDS.has(cmd)) return room.host(cmd, d.data);
      throw new GameError('Only the host can do that.');
    });

    handle('drawing:get', (d) => {
      const room = st.room;
      if (!room) throw new GameError('Join a room first.');
      if (!st.screen && st.player?.socketId !== socket.id) throw new GameError('This seat is open on another device.');
      const ids: string[] = Array.isArray(d.ids) ? d.ids.slice(0, 40).filter((x: unknown) => typeof x === 'string') : [];
      const key = st.screen ? 'screen' : st.player!.id;
      const out: Record<string, unknown> = {};
      for (const id of ids) if (room.canSee(key, id)) out[id] = room.pads.get(id);
      return { drawings: out };
    }, 0.25);

    handle('dev', (d) => {
      const room = st.room;
      if (!room || !(room.dev || (d.cmd === 'bots' && room.botsAllowed))) throw new GameError('Developer tools are off on this server.');
      if (!st.screen) throw new GameError('Developer tools are only on the host screen.');
      switch (d.cmd) {
        case 'bots': {
          const n = Math.max(1, Math.min(15, Number(d.n) || 1));
          const names = ['Chrome Chloe', 'Turbo Tim', 'Circuit Cy', 'Data Dee', 'Gizmo Gus', 'Pixel Pat', 'Sprocket Sam', 'Widget Wen', 'Ratchet Ray', 'Bolt Bea', 'Servo Sue', 'Diode Di', 'Gearbox Gil', 'Rivet Rae', 'Volt Vic'];
          let added = 0;
          for (const name of names) {
            if (added >= n || room.players.size >= room.maxPlayers) break;
            if ([...room.players.values()].some((p) => p.name === name)) continue;
            room.addPlayer(name, null, true);
            added++;
          }
          return { added };
        }
        case 'trial': {
          const trial = trialOf(d.game, d.id);
          if (!trial) throw new GameError('Unknown final round.');
          room.startTrial(trial);
          return {};
        }
        case 'autoplay':
          room.autoplayAll = !!d.on;
          room.publish();
          return {};
        case 'pin': {
          // Developer tool: pin one player to a team (team games) and/or a side (hidden-role games).
          const id = typeof d.id === 'string' && room.players.has(d.id) ? d.id : null;
          if (!id) throw new GameError('No such player.');
          if (d.team === null || d.team === undefined || d.team === '') delete room.forcedTeams[id];
          else room.forcedTeams[id] = Math.max(0, Math.min(5, Number(d.team) || 0));
          if (!d.role) delete room.forcedRoles[id];
          else room.forcedRoles[id] = String(d.role).slice(0, 20);
          return { teams: room.forcedTeams, roles: room.forcedRoles };
        }
        case 'forceRole':
          room.forcedRoles = typeof d.roles === 'object' && d.roles ? d.roles : {};
          return {};
        case 'debug':
          return { state: room.game?.debug?.() ?? null, profiles: Object.fromEntries(room.profiles) };
        case 'game':
          if (!room.game?.devAction) throw new GameError('This game has no playtest controls.');
          room.game.devAction(String(d.action ?? ''), d.data);
          room.publish();
          return {};
        default:
          throw new GameError('Unknown developer command.');
      }
    });

    socket.on('disconnect', () => {
      if (st.room) st.room.disconnect(socket.id);
    });
  });

  // Save rooms across a restart (deploys, crashes). Lobby state, players and answers only; a game in
  // progress comes back as the lobby. The file is rewritten every 20 s so expired rooms drop out of it,
  // read once on start and deleted.
  const saveFile = opts.saveFile;
  const saveRooms = () => {
    if (!saveFile) return;
    try {
      const list = [...rooms.values()].filter((r) => !r.isIdle(opts.roomIdleMinutes * 60_000)).map((r) => r.save());
      if (!list.length) return void rmSync(saveFile, { force: true });
      writeFileSync(saveFile + '.tmp', JSON.stringify(list), { mode: 0o600 });
      renameSync(saveFile + '.tmp', saveFile);
    } catch (e) {
      console.error('[save rooms]', e);
    }
  };
  if (saveFile && existsSync(saveFile)) {
    try {
      const list = JSON.parse(readFileSync(saveFile, 'utf8')) as ReturnType<Room['save']>[];
      for (const d of list) {
        if (d.v !== 1 || Date.now() - d.lastActivity > opts.roomIdleMinutes * 60_000 || rooms.has(d.code)) continue;
        const restored = Room.restore(d, { emitTo, playtest, accounts, stories }, opts.devTools, opts.seed);
        restored.allowBots = !!opts.allowBots;
        rooms.set(d.code, restored);
      }
      log(`restored ${rooms.size} room(s) from ${saveFile}`);
    } catch (e) {
      console.error('[restore rooms]', e);
    }
    rmSync(saveFile, { force: true });
  }
  const saver = setInterval(() => {
    saveRooms();
    if (playtest) for (const room of rooms.values()) room.checkpointPlaytest();
  }, 20_000);
  saver.unref();

  // Clean up abandoned rooms (and every personal answer in them).
  const sweep = setInterval(() => {
    for (const [code, room] of rooms)
      if (room.isIdle(opts.roomIdleMinutes * 60_000)) {
        room.closeAll('idle');
        room.dispose('room-idle');
        rooms.delete(code);
        log(`room ${code} closed (idle)`);
      }
  }, 30_000);
  sweep.unref();

  return {
    app,
    http,
    io,
    rooms,
    listen: () => new Promise<number>((resolve, reject) => { http.once('error', reject); http.listen(opts.port, () => resolve((http.address() as { port: number }).port)); }),
    close: async () => {
      clearInterval(sweep);
      clearInterval(saver);
      saveRooms();
      for (const r of rooms.values()) r.dispose('server-stopped');
      rooms.clear();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    },
  };
}

export function defaultStaticDir() {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const p of [join(here, '../../../party'), join(here, '../../party'), join(process.cwd(), '../party')]) if (existsSync(join(p, 'index.html'))) return p;
  return null;
}
