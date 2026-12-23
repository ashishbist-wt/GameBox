# GameBox (KhelBox · खेलबॉक्स)

A browser games hub featuring one main arcade webpage at the repository root and each game in its own self-contained folder under `games/`.

## Live Deployment
One Vercel project serves the hub and every game: https://khelbox-taupe.vercel.app

- **Sabji Chor (3D Stealth Game):** `/games/kheera-chor/`
- **Chappal Drift (3D Arcade Racer):** `/games/chappal-drift/`
- **Chai Wala Rush (2D Train Kitchen):** `/games/chai-wala-rush/`
- **Tabla Pulse (2D Rhythm Jam):** `/games/tabla-pulse/`

## Repository Structure
```text
GameBox/
├── index.html              # Main KhelBox browser games page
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
| Auto Parkour | — | Coming Soon |
| Bhel Builder | — | Coming Soon |
| Gully Cricket '99 | — | Coming Soon |
| Kite Duelist | — | Coming Soon |
| **Tabla Pulse** (2D Rooftop Rhythm Jam) | `games/tabla-pulse/` | Live |
| Jugaad Tower | — | Coming Soon |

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

## Vercel Setup
One project (`khelbox`) with Root Directory `.`. `vercel.json` runs `npm run build` and serves `dist/`.

## Adding a New Game
1. Create a folder at `games/<new-game>/` with its own `package.json`, lockfile and Vite config using `base: './'`.
2. Add its entry in `app.js` with `playable: true` and `launchUrl: 'games/<new-game>/'`.
3. Deploy the `khelbox` project. `build.mjs` picks up the new folder automatically.
