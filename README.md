# TimePass Box (टाइमपास बॉक्स)

A browser games hub featuring one main arcade webpage at the repository root and each game in its own self-contained folder under `games/`.

## Live Deployment
One Vercel project serves the hub and every game: https://khelbox-taupe.vercel.app

- **Sabji Chor (3D Stealth Game):** `/games/kheera-chor/`
- **Chappal Drift (3D Arcade Racer):** `/games/chappal-drift/`
- **Chai Wala Rush (2D Train Kitchen):** `/games/chai-wala-rush/`
- **Tabla Pulse (2D Rhythm Jam):** `/games/tabla-pulse/`
- **Shaadi Crasher (3D Wedding Dash):** `/games/shaadi-crasher/`
- **Space Chowkidar (2D Alien Defence):** `/games/space-chowkidar/`
- **Ludo 3D (3D Royal Board Game):** `/games/ludo-3d/`
- **Saanp Seedhi 3D (3D Snakes & Ladders):** `/games/saanp-seedhi/`
- **Jungle Yatra (2D Saanp Seedhi Adventure):** `/games/jungle-yatra/`
- **Auto Parkour (3D Rooftop Rickshaw Physics):** `/games/auto-parkour/`
- **Bhel Builder (2D Cozy Snack Puzzle):** `/games/bhel-builder/`
- **Kite Duelist (3D Terrace Wind Combat):** `/games/kite-duelist/`
- **Jugaad Tower (2D Signal-Hunting Physics):** `/games/jugaad-tower/`

## Repository Structure
```text
GameBox/
├── index.html              # Main TimePass Box browser games page
├── styles.css              # Arcade hub styling
├── app.js                  # Game catalog, filters, search, and embedded player
└── games/
    ├── kheera-chor/        # Sabji Chor 3D stealth-comedy game (Three.js + Vite)
    │   ├── index.html
    │   ├── package.json
    │   ├── vite.config.js
    │   └── src/
    └── chappal-drift/      # Chappal Drift 3D monsoon scooter arcade (TypeScript + Three.js + Vite)
        ├── index.html
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        └── src/
    └── chai-wala-rush/     # Chai Wala Rush 2D express train kitchen (TypeScript + Canvas + Vite)
        ├── index.html
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        └── src/
    └── tabla-pulse/        # Tabla Pulse 2D rooftop rhythm jam (TypeScript + Canvas + Vite)
        ├── index.html
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        └── src/
```

## Games
| Game | Folder | Status |
| --- | --- | --- |
| **Sabji Chor** (3D Stealth Comedy) | `games/kheera-chor/` | Live |
| **Chappal Drift** (3D Monsoon Arcade) | `games/chappal-drift/` | Live |
| **Chai Wala Rush** (2D Express Kitchen) | `games/chai-wala-rush/` | Live |
| **Auto Parkour** (3D Rooftop Physics) | `games/auto-parkour/` | Live |
| **Bhel Builder** (2D Cozy Snack Puzzle) | `games/bhel-builder/` | Live |
| **Kite Duelist** (3D Terrace Wind Combat) | `games/kite-duelist/` | Live |
| **Tabla Pulse** (2D Rooftop Rhythm Jam) | `games/tabla-pulse/` | Live |
| **Jugaad Tower** (2D Signal-Hunting Physics) | `games/jugaad-tower/` | Live |
| **Shaadi Crasher** | `games/shaadi-crasher/` | Live |
| **Space Chowkidar** | `games/space-chowkidar/` | Live |
| **Ludo 3D** (3D Royal Courtyard Board) | `games/ludo-3d/` | Live |
| **Saanp Seedhi 3D** (3D Snakes & Ladders) | `games/saanp-seedhi/` | Live |
| **Jungle Yatra** (2D Saanp Seedhi Adventure) | `games/jungle-yatra/` | Live |

## Local Development

### Run the whole site
```bash
npm run build     # hub + all games into dist/
npm run preview   # http://127.0.0.1:4173/
```
Game links work only from the built site. To work on one game, run its own dev server.

### Run Kheera Chor
```bash
cd games/kheera-chor
npm install
npm run dev
```

### Online rooms (Ludo 3D, Saanp Seedhi 3D)
Players connect to a WebSocket relay on the same site (`relay/relay.js`, with one
endpoint per game in `api/`), so online play works wherever the page loads.
The relay only passes messages, using Redis (`REDIS_URL`, Upstash free plan); the host's browser runs the match and must stay open.
`npm run preview` includes the relay and needs no Redis. Invite links use the address the host opened, so a link made on
`127.0.0.1` works only on that machine.

## Cloudflare Setup (moving here from Vercel)
`wrangler.jsonc` serves `dist/` as static files. `worker/index.js` runs only for online rooms: each room is a
Durable Object that connects its players, so no Redis is needed. The games use the same addresses on both hosts.
```bash
npm run build        # after changing the hub or a game
npm run dev:cf       # http://127.0.0.1:8787/
npm run test:relay   # checks online rooms while dev:cf is running
npm run deploy:cf    # builds and publishes; needs `npx wrangler login` once
```
Until the move is finished, `relay/`, `api/`, `preview.mjs` and `vercel.json` keep the Vercel site working.

## Vercel Setup
One project (`khelbox`) with Root Directory `.`. `vercel.json` runs `npm run build` and serves `dist/`.

## Adding a New Game
1. Create a folder at `games/<new-game>/` with its own `package.json`, lockfile and Vite config using `base: './'`.
2. Append its entry to the end of `GAMES` in `app.js` with `playable: true` and `launchUrl: 'games/<new-game>/'` (the hub automatically promotes the latest playable game to the hero banner and first card slot; you can also set an ISO `addedAt` date to control ordering explicitly).
3. Deploy the `khelbox` project. `build.mjs` picks up the new folder automatically.
