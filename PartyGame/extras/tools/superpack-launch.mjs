// Starts the party server for SuperPack.bat. With ONLINE=1 it first opens a free Cloudflare quick tunnel
// (https://<random>.trycloudflare.com, no account) so players off your wifi can join, lets that address through
// the server's origin check, and opens the TV screen through it so the QR code works for everyone.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'node:net';

const port = Number(process.env.PARTY_PORT) || 3002;
const online = process.env.ONLINE === '1';
const children = [];
const stopAll = () => { for (const c of children) try { c.kill(); } catch {} };
process.on('exit', stopAll);
process.on('SIGINT', () => { stopAll(); process.exit(0); });

function findCloudflared() {
  const where = spawnSync('where', ['cloudflared'], { encoding: 'utf8' });
  if (where.status === 0 && where.stdout.trim()) return where.stdout.trim().split(/\r?\n/)[0];
  const spots = [
    join(process.env.LOCALAPPDATA ?? '', 'cloudflared', 'cloudflared.exe'),
    join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'cloudflared', 'cloudflared.exe'),
    join(process.env.ProgramFiles ?? 'C:\\Program Files', 'cloudflared', 'cloudflared.exe'),
    join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'),
  ];
  return spots.find(p => existsSync(p)) ?? null;
}

/** Starts the tunnel and resolves with its public address, or null if it doesn't come up. */
function openTunnel() {
  let exe = findCloudflared();
  if (!exe) {
    console.log('\nInstalling Cloudflare\'s tunnel tool (one time only)...');
    spawnSync('winget', ['install', '--id', 'Cloudflare.cloudflared', '-e'], { stdio: 'inherit', shell: true });
    exe = findCloudflared();
  }
  if (!exe) {
    // winget can be blocked by another install in progress; Cloudflare's standalone exe needs no installer.
    const dest = join(process.env.LOCALAPPDATA ?? '.', 'cloudflared', 'cloudflared.exe');
    console.log('Downloading Cloudflare\'s standalone tunnel tool instead...');
    spawnSync('powershell', ['-NoProfile', '-Command', `New-Item -ItemType Directory -Force '${join(dest, '..')}' | Out-Null; Invoke-WebRequest 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile '${dest}' -UseBasicParsing`], { stdio: 'inherit' });
    exe = findCloudflared();
  }
  if (!exe) {
    console.log('Could not find cloudflared, so this is wifi only. Install it with: winget install --id Cloudflare.cloudflared');
    return Promise.resolve(null);
  }
  const tunnel = spawn(exe, ['tunnel', '--no-autoupdate', '--url', 'http://localhost:' + port], { stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(tunnel);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), 45_000);
    const read = chunk => {
      const m = String(chunk).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m) { clearTimeout(timer); resolve(m[0]); }
    };
    tunnel.stdout.on('data', read);
    tunnel.stderr.on('data', read);
    tunnel.on('exit', () => { clearTimeout(timer); resolve(null); });
  });
}

async function until(test, seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    try { if (await test()) return true; } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  return false;
}

// The server can't start if something else (usually a Seektopia.bat window left open) already has the port.
const portBusy = await new Promise(resolve => {
  const probe = createServer().once('error', () => resolve(true)).once('listening', () => probe.close(() => resolve(false)));
  probe.listen(port);
});
if (portBusy) {
  console.log('\nPort ' + port + ' is already in use, most likely by a Seektopia.bat or SuperPack.bat window that is still open.');
  console.log('Close that window (or press Ctrl+C in it), then run SuperPack.bat again.\n');
  process.exit(1);
}

if (online) console.log('\nStarting the online link (takes up to a minute)...');
const publicUrl = online ? await openTunnel() : null;
const env = { ...process.env };
if (publicUrl) {
  const base = env.ALLOWED_ORIGINS ?? 'http://localhost:5175,http://127.0.0.1:5175,http://localhost:3002';
  env.ALLOWED_ORIGINS = base + ',' + publicUrl;
}
const server = spawn(process.execPath, [join('node_modules', 'tsx', 'dist', 'cli.mjs'), join('game', 'server', 'index.ts')], { stdio: 'inherit', env });
children.push(server);
server.on('exit', code => { stopAll(); process.exit(code ?? 0); });

if (online && !publicUrl) console.log('\nThe online link did not start, so only people on your wifi can join this time.\n');
if (publicUrl) {
  await until(async () => (await fetch('http://localhost:' + port + '/health')).ok, 60);
  // A brand-new tunnel address can take a few seconds to reach the internet.
  const reachable = await until(async () => (await fetch(publicUrl + '/health')).ok, 60);
  const tv = publicUrl + '/party/#host';
  console.log('\n==============================================================');
  console.log('  ONLINE: anyone, anywhere can join at');
  console.log('  ' + publicUrl + '/party/');
  console.log('  TV screen (its QR code works on and off your wifi):');
  console.log('  ' + tv);
  console.log('  The link changes every time you start. Close this window to stop.');
  console.log('==============================================================\n');
  if (!reachable) console.log('(The link is still warming up. If it won\'t load, wait a minute and refresh.)\n');
  // Edge has natural narrator voices; other browsers on Windows only get the old robotic ones.
  const hasEdge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].some(d => d && existsSync(join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')));
  const page = hasEdge && process.env.SUPERPACK_EDGE !== '0' ? 'microsoft-edge:' + tv : tv;
  if (process.env.SUPERPACK_NO_OPEN !== '1') spawn('cmd', ['/c', 'start', '', page], { stdio: 'ignore', detached: true }).unref();
}
