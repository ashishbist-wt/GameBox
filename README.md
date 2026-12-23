# GameBox (KhelBox · खेलबॉक्स)

A browser games hub featuring one main arcade webpage at the repository root and each game in its own self-contained folder under `games/`.

## Live Deployments
- **Game Hub Webpage (KhelBox):** https://khelbox-taupe.vercel.app
- **Sabji Chor (3D Stealth Game):** https://kheera-chor.vercel.app
- **Chappal Drift (3D Arcade Racer):** https://chappal-drift.vercel.app
- **Chai Wala Rush (2D Train Kitchen):** https://chai-wala-rush.vercel.app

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
| Tabla Pulse | — | Coming Soon |
| Jugaad Tower | — | Coming Soon |

## Local Development

### Run the Game Hub Page
```bash
python3 -m http.server 4173 --bind 127.0.0.1
```
Open `http://127.0.0.1:4173/`.

### Run Kheera Chor
```bash
cd games/kheera-chor
npm install
npm run dev
```

## Vercel Setup (Two Projects from One Repo)
1. **Hub Webpage (`khelbox`):** Set Root Directory to `.` (static site, no build step).
2. **Each Game (`kheera-chor`, etc.):** Set Root Directory to `games/<game-name>` (auto-detects Vite/framework).

## Adding a New Game
1. Create a folder at `games/<new-game>/` with its own code and config.
2. Deploy that folder as its own Vercel project.
3. Update its entry in `app.js` with `playable: true` and its live `launchUrl`.
