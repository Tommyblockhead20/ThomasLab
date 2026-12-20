# Deploying Rumpus Room

There are two parts:

1. **The page.** It is static and built into `../party/`. The site's GitHub Pages workflow publishes it at `thomaslab.me/party/`.
2. **The game server.** It is Node, Express and Socket.IO, and needs a small always-on host such as a VPS, a home server or a container service.

## 1. Run the server

On a machine with Docker, from the repository root:

```
cp PartyGame/extras/.env.example PartyGame/.env      # then edit ALLOWED_ORIGINS
docker compose -f PartyGame/extras/compose.yml up -d --build
```

The container listens on `127.0.0.1:3002`. Put HTTPS in front of it:

- `extras/deploy/Caddyfile.example` proxies a hostname such as `party.example.com` to it and gets a certificate automatically.
- WebSockets must be allowed through. Caddy allows them by default.

Check that `https://party.example.com/health` returns `{"ok":true,...}`.

The server also serves the built page itself, at `/party/`, so `https://party.example.com/party/` works on its own if you'd rather not use GitHub Pages.

## 2. Point the published page at it

In the GitHub repository settings, add an Actions **variable** (not a secret):

- `PARTY_SERVER_URL=https://party.example.com`

The Pages workflow builds the client with it as `VITE_PARTY_SERVER_URL`. If the variable is missing, the page tries to reach a server on its own origin, which GitHub Pages does not provide.

Make sure `ALLOWED_ORIGINS` in the server's `.env` includes `https://thomaslab.me`.

## Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `PARTY_PORT` / `PORT` | 3002 | `PARTY_PORT` wins. |
| `ALLOWED_ORIGINS` | localhost dev origins | Comma-separated. Sockets from other origins are refused. |
| `MAX_ROOMS` | 200 | New rooms are refused beyond this. |
| `ROOM_IDLE_MINUTES` | 30 | Idle rooms and all their data are deleted. |
| `ALLOW_DEV_TOOLS` | off | `1` enables bots, autoplay and state inspection. Development only. |
| `SAVE_ROOMS` | `.rooms-save.json` (compose: `/data/rooms.json` on a volume) | Where open rooms are saved so a restart doesn't end the party. `off` keeps everything in memory only. |
| `MATCH_SEED` | random | Fixes the RNG for reproducible test games. |

## Updating

- **Server:** `git pull`, then `docker compose -f PartyGame/extras/compose.yml up -d --build`. Open rooms are saved and come back after the restart: players and the TV rejoin on their own and keep their answers and room history. A game in progress is not saved; the room returns to the lobby with a note saying so, and the host starts it again.
- **Page:** it updates on every push to `main`.
