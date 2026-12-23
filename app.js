// Bespoke inline SVG illustrations so every card looks crisp offline with zero broken images.
const ART = {
  kheeraChor: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="kc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3b4d7c"/>
          <stop offset="58%" stop-color="#e79a5f"/>
          <stop offset="100%" stop-color="#f6c278"/>
        </linearGradient>
        <radialGradient id="kc-lantern" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffd166" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffd166" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill="url(#kc-sky)"/>
      <circle cx="315" cy="70" r="34" fill="#ffe5a3" opacity="0.9"/>
      <path d="M0 155 Q120 135 240 152 T400 148 L400 250 L0 250Z" fill="#6b4b32"/>
      <path d="M0 175 L400 175 L400 250 L0 250Z" fill="#9c6f44"/>
      <rect x="0" y="132" width="400" height="26" fill="#d9ab7c"/>
      <rect x="0" y="128" width="400" height="7" fill="#9c4221"/>
      <ellipse cx="268" cy="186" rx="76" ry="30" fill="url(#kc-lantern)"/>
      <!-- Mustard bush -->
      <circle cx="62" cy="188" r="28" fill="#2f6f33"/>
      <circle cx="88" cy="192" r="24" fill="#3f8f3b"/>
      <circle cx="58" cy="170" r="5" fill="#ffd60a"/>
      <circle cx="78" cy="174" r="4" fill="#ffd60a"/>
      <!-- Giant glowing Shahi Kheera + colorful Sabji harvest! -->
      <g transform="translate(154,178) rotate(-22)">
        <ellipse cx="0" cy="0" rx="44" ry="15" fill="#fbbf24" stroke="#92400e" stroke-width="3"/>
        <ellipse cx="-8" cy="-4" rx="22" ry="4" fill="#fef08a" opacity="0.7"/>
        <circle cx="14" cy="4" r="2.2" fill="#b45309"/>
        <circle cx="-12" cy="5" r="2.2" fill="#b45309"/>
      </g>
      <!-- Carrot (Gajar) -->
      <g transform="translate(212,196) rotate(-18)">
        <polygon points="-24,0 20,-8 20,8" fill="#f97316"/>
        <path d="M20 -4 L30 -10 M20 0 L32 0 M20 4 L30 9" stroke="#22c55e" stroke-width="3.5" stroke-linecap="round"/>
      </g>
      <!-- Radish (Muli) -->
      <g transform="translate(92,212) rotate(14)">
        <polygon points="-20,0 16,-7 16,7" fill="#f8fafc"/>
        <path d="M16 -3 L25 -8 M16 2 L27 3" stroke="#16a34a" stroke-width="3.5" stroke-linecap="round"/>
      </g>
      <!-- Eggplant (Baingan) + Tomato + Chili -->
      <ellipse cx="242" cy="212" rx="14" ry="10" transform="rotate(-15 242 212)" fill="#6b21a8"/>
      <circle cx="196" cy="216" r="10" fill="#e63946"/>
      <path d="M136 212 Q150 228 166 216" stroke="#e11d48" stroke-width="5.5" fill="none" stroke-linecap="round"/>
      <!-- Sneaky Kheera Chor silhouette -->
      <g transform="translate(120,136)">
        <ellipse cx="0" cy="60" rx="18" ry="6" fill="#1e140c" opacity="0.35"/>
        <circle cx="-12" cy="24" r="14" fill="#c19660"/>
        <rect x="-12" y="16" width="24" height="34" rx="10" fill="#1d3557"/>
        <circle cx="0" cy="6" r="13" fill="#c68642"/>
        <path d="M-13 5 C-13 -9 13 -9 13 5Z" fill="#e63946"/>
        <path d="M-12 4 L-26 10 L-22 15 L-11 8Z" fill="#e63946"/>
        <circle cx="5" cy="6" r="3" fill="#fff"/>
        <circle cx="6" cy="6" r="1.4" fill="#111"/>
      </g>
      <!-- Chacha with lantern & mustache -->
      <g transform="translate(290,118)">
        <ellipse cx="0" cy="76" rx="22" ry="7" fill="#1e140c" opacity="0.35"/>
        <rect x="-16" y="42" width="32" height="28" rx="6" fill="#1e5f74"/>
        <ellipse cx="0" cy="30" rx="21" ry="20" fill="#f8f3e6"/>
        <circle cx="0" cy="4" r="13" fill="#b97a45"/>
        <ellipse cx="0" cy="-6" rx="16" ry="7" fill="#f77f00"/>
        <path d="M-9 9 Q-3 6 0 10 Q3 6 9 9" stroke="#f1f5f9" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <rect x="-32" y="34" width="12" height="16" rx="3" fill="#ffd166" stroke="#b45309" stroke-width="2"/>
        <circle cx="-26" cy="42" r="24" fill="url(#kc-lantern)"/>
      </g>
      <!-- Marigold string lights -->
      <path d="M0 32 Q200 72 400 32" stroke="#2b201a" stroke-width="2" fill="none"/>
      <circle cx="60" cy="44" r="5" fill="#ffd166"/>
      <circle cx="130" cy="54" r="5" fill="#ff9f1c"/>
      <circle cx="200" cy="58" r="5" fill="#ffe5b4"/>
      <circle cx="270" cy="54" r="5" fill="#ff9f1c"/>
      <circle cx="340" cy="44" r="5" fill="#ffd166"/>
    </svg>
  `,
  chappalDrift: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cd-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0b112b"/>
          <stop offset="65%" stop-color="#1e1b4b"/>
          <stop offset="100%" stop-color="#312e81"/>
        </linearGradient>
        <linearGradient id="cd-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.52"/>
          <stop offset="100%" stop-color="#fde68a" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="400" height="250" fill="url(#cd-bg)"/>
      <!-- Glowing neon bazaar buildings -->
      <rect x="0" y="54" width="84" height="196" fill="#172554"/>
      <rect x="316" y="42" width="84" height="208" fill="#172554"/>
      <rect x="0" y="138" width="84" height="8" fill="#ec4899" opacity="0.85"/>
      <rect x="316" y="126" width="84" height="8" fill="#06b6d4" opacity="0.85"/>
      <path d="M-20 250 L150 90 L250 90 L420 250Z" fill="#0f172a"/>
      <line x1="200" y1="95" x2="200" y2="250" stroke="#fbbf24" stroke-width="4" stroke-dasharray="16 14"/>
      <!-- Scooter headlight beam & drift spray -->
      <polygon points="180,175 215,175 268,96 140,96" fill="url(#cd-beam)"/>
      <path d="M74 226 Q138 190 192 198" stroke="#38bdf8" stroke-width="6" fill="none" opacity="0.85" stroke-linecap="round"/>
      <path d="M96 236 Q152 204 202 212" stroke="#fbbf24" stroke-width="3.5" fill="none" opacity="0.7" stroke-linecap="round"/>
      <!-- Tricked-out scooter + rider + scarf -->
      <g transform="translate(204,174) rotate(-11)">
        <rect x="-34" y="-12" width="68" height="24" rx="12" fill="#f97316"/>
        <circle cx="-22" cy="14" r="10" fill="#09090b"/>
        <circle cx="22" cy="14" r="10" fill="#09090b"/>
        <circle cx="0" cy="-26" r="12" fill="#facc15"/>
        <path d="M-8 -18 L-40 -14 L-36 -6 L-6 -12Z" fill="#e11d48"/>
      </g>
      <!-- Flying blue Hawai chappal + red danger ring -->
      <ellipse cx="122" cy="162" rx="22" ry="7" fill="none" stroke="#f43f5e" stroke-width="2.5" opacity="0.8"/>
      <g transform="translate(122,94) rotate(-28)">
        <ellipse cx="0" cy="0" rx="24" ry="10" fill="#f8fafc"/>
        <path d="M-10 -2 Q0 -12 12 -2" stroke="#2563eb" stroke-width="4" fill="none"/>
      </g>
      <!-- Slanted rain streaks -->
      <g stroke="#bae6fd" stroke-width="1.6" opacity="0.45">
        <line x1="40" y1="20" x2="28" y2="54"/>
        <line x1="110" y1="10" x2="98" y2="44"/>
        <line x1="250" y1="24" x2="238" y2="58"/>
        <line x1="340" y1="16" x2="328" y2="50"/>
        <line x1="290" y1="88" x2="278" y2="122"/>
      </g>
    </svg>
  `,
  chaiWala: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <linearGradient id="cw-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#451a03"/>
        <stop offset="100%" stop-color="#92400e"/>
      </linearGradient>
      <rect width="400" height="250" fill="url(#cw-bg)"/>
      <rect x="0" y="185" width="400" height="65" fill="#291206"/>
      <g transform="translate(200,145)">
        <path d="M-38 -36 L38 -36 L28 40 L-28 40Z" fill="#fde68a" opacity="0.22" stroke="#fef3c7" stroke-width="3"/>
        <path d="M-33 -8 L33 -8 L26 37 L-26 37Z" fill="#d97706"/>
        <path d="M-12 -52 Q-22 -74 -10 -92" stroke="#fff7ed" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>
        <path d="M12 -52 Q24 -76 10 -94" stroke="#fff7ed" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.65"/>
      </g>
      <circle cx="96" cy="150" r="24" fill="#fbbf24" opacity="0.25"/>
      <circle cx="304" cy="120" r="34" fill="#fdba74" opacity="0.18"/>
    </svg>
  `,
  autoParkour: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <linearGradient id="ap-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0f766e"/>
        <stop offset="100%" stop-color="#134e4a"/>
      </linearGradient>
      <rect width="400" height="250" fill="url(#ap-bg)"/>
      <rect x="30" y="170" width="90" height="80" fill="#1e293b"/>
      <rect x="165" y="140" width="110" height="110" fill="#0f172a"/>
      <rect x="310" y="160" width="70" height="90" fill="#1e293b"/>
      <rect x="205" y="114" width="38" height="26" rx="4" fill="#38bdf8"/>
      <g transform="translate(152,96) rotate(-18)">
        <path d="M-36 16 L-36 -10 Q-20 -26 16 -22 L38 0 L38 16Z" fill="#22c55e"/>
        <rect x="-36" y="-22" width="52" height="18" rx="6" fill="#fbbf24"/>
        <circle cx="-20" cy="18" r="10" fill="#09090b"/>
        <circle cx="24" cy="18" r="10" fill="#09090b"/>
      </g>
    </svg>
  `,
  bhelBuilder: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="250" fill="#3b0764"/>
      <circle cx="200" cy="128" r="88" fill="#581c87"/>
      <path d="M110 132 Q200 220 290 132Z" fill="#f8fafc"/>
      <ellipse cx="200" cy="132" rx="90" ry="26" fill="#fde68a"/>
      <circle cx="170" cy="126" r="7" fill="#ef4444"/>
      <circle cx="216" cy="120" r="8" fill="#22c55e"/>
      <circle cx="244" cy="134" r="6" fill="#f97316"/>
      <circle cx="148" cy="136" r="5" fill="#d97706"/>
      <line x1="180" y1="118" x2="210" y2="140" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
    </svg>
  `,
  gullyCricket: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <linearGradient id="gc-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1e3a5f"/>
        <stop offset="100%" stop-color="#2c5282"/>
      </linearGradient>
      <rect width="400" height="250" fill="url(#gc-bg)"/>
      <rect x="0" y="182" width="400" height="68" fill="#7c5c3e"/>
      <rect x="275" y="42" width="76" height="66" rx="4" fill="#bfdbfe" opacity="0.7" stroke="#f8fafc" stroke-width="4"/>
      <path d="M292 46 L316 74 L298 102" stroke="#1e293b" stroke-width="2.5" fill="none"/>
      <g transform="translate(106,120)">
        <rect x="0" y="0" width="8" height="66" rx="3" fill="#fbbf24"/>
        <rect x="18" y="0" width="8" height="66" rx="3" fill="#fbbf24"/>
        <rect x="36" y="0" width="8" height="66" rx="3" fill="#fbbf24"/>
      </g>
      <circle cx="222" cy="96" r="14" fill="#ef4444"/>
      <path d="M168 134 L212 102" stroke="#fca5a5" stroke-width="3" stroke-dasharray="6 5"/>
    </svg>
  `,
  kiteDuelist: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <linearGradient id="kd-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0284c7"/>
        <stop offset="100%" stop-color="#f97316"/>
      </linearGradient>
      <rect width="400" height="250" fill="url(#kd-bg)"/>
      <g transform="translate(148,96) rotate(-18)">
        <polygon points="0,-42 36,0 0,42 -36,0" fill="#ec4899"/>
        <line x1="0" y1="-42" x2="0" y2="42" stroke="#fff" stroke-width="2"/>
        <line x1="-36" y1="0" x2="36" y2="0" stroke="#fff" stroke-width="2"/>
      </g>
      <g transform="translate(274,118) rotate(22)">
        <polygon points="0,-32 28,0 0,32 -28,0" fill="#fbbf24"/>
        <line x1="0" y1="-32" x2="0" y2="32" stroke="#78350f" stroke-width="2"/>
      </g>
      <path d="M168 124 Q200 180 120 250" stroke="#fff" stroke-width="2" fill="none" opacity="0.7"/>
    </svg>
  `,
  tablaPulse: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#13163b"/>
          <stop offset="56%" stop-color="#6b2152"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
        <radialGradient id="tp-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill="url(#tp-sky)"/>
      <!-- Stars & sunset glow -->
      <circle cx="62" cy="34" r="1.4" fill="#fef9c3" opacity="0.8"/>
      <circle cx="118" cy="22" r="1.2" fill="#fef9c3" opacity="0.7"/>
      <circle cx="290" cy="28" r="1.5" fill="#fef9c3" opacity="0.85"/>
      <circle cx="348" cy="44" r="1.2" fill="#fef9c3" opacity="0.7"/>
      <circle cx="200" cy="108" r="68" fill="url(#tp-sun)"/>
      <circle cx="200" cy="108" r="24" fill="#fef3c7" opacity="0.9"/>
      <!-- Rooftop dome skyline -->
      <path d="M0 144 L44 144 L44 126 L94 126 L94 138 L142 138 A22 22 0 0 1 186 138 L224 138 L224 124 L276 124 L276 140 L330 140 L330 128 L400 128 L400 250 L0 250Z" fill="#231229"/>
      <!-- Fairy string lights -->
      <path d="M0 24 Q200 68 400 24" stroke="#180d1e" stroke-width="2" fill="none"/>
      <circle cx="68" cy="38" r="4" fill="#fde68a"/>
      <circle cx="134" cy="47" r="4" fill="#fb923c"/>
      <circle cx="200" cy="50" r="4.5" fill="#fef08a"/>
      <circle cx="266" cy="47" r="4" fill="#fb923c"/>
      <circle cx="332" cy="38" r="4" fill="#fde68a"/>
      <!-- Terrace carpet -->
      <path d="M36 148 L364 148 L400 250 L0 250Z" fill="#471323"/>
      <path d="M54 154 L346 154 L384 246 L16 246Z" fill="none" stroke="#d97706" stroke-width="1.5" opacity="0.45"/>
      <!-- Approach arcs -->
      <path d="M168 108 Q128 134 114 176" stroke="#fb7185" stroke-width="2.2" fill="none" opacity="0.72"/>
      <path d="M188 108 Q166 136 152 178" stroke="#c084fc" stroke-width="2.2" fill="none" opacity="0.72"/>
      <path d="M212 108 Q234 136 254 180" stroke="#22d3ee" stroke-width="2.2" fill="none" opacity="0.72"/>
      <path d="M232 108 Q272 134 294 176" stroke="#fbbf24" stroke-width="2.2" fill="none" opacity="0.72"/>
      <!-- Golden chord arc + incoming glowing beat orbs -->
      <path d="M132 138 Q200 118 272 138" stroke="#fde047" stroke-width="2.5" stroke-dasharray="5 4" fill="none"/>
      <circle cx="132" cy="138" r="9" fill="#fb7185" stroke="#fffbeb" stroke-width="2"/>
      <circle cx="272" cy="138" r="9" fill="#fbbf24" stroke="#fffbeb" stroke-width="2"/>
      <!-- Bayan (clay/brass bass) -->
      <ellipse cx="144" cy="190" rx="56" ry="44" fill="#7f1d1d" opacity="0.8"/>
      <ellipse cx="144" cy="184" rx="52" ry="40" fill="#c26b36" stroke="#fde68a" stroke-width="4.5"/>
      <ellipse cx="144" cy="184" rx="44" ry="34" fill="#f3dfc0"/>
      <ellipse cx="151" cy="185" rx="19" ry="15" fill="#18181b" stroke="#c084fc" stroke-width="2.5"/>
      <circle cx="109" cy="176" r="10" fill="rgba(251,113,133,0.28)" stroke="#fb7185" stroke-width="2.4"/>
      <!-- Dayan (wood/brass treble) -->
      <ellipse cx="262" cy="192" rx="48" ry="38" fill="#4c1d95" opacity="0.78"/>
      <ellipse cx="262" cy="186" rx="45" ry="35" fill="#a16207" stroke="#fef08a" stroke-width="4.5"/>
      <ellipse cx="262" cy="186" rx="38" ry="29" fill="#f6e6ca"/>
      <ellipse cx="262" cy="186" rx="16" ry="12.5" fill="#18181b" stroke="#22d3ee" stroke-width="2.5"/>
      <circle cx="294" cy="178" r="9.5" fill="rgba(251,191,36,0.3)" stroke="#fbbf24" stroke-width="2.4"/>
      <!-- Floating glowing ripples -->
      <ellipse cx="144" cy="184" rx="64" ry="49" fill="none" stroke="#fb7185" stroke-width="2" opacity="0.45"/>
      <ellipse cx="262" cy="186" rx="56" ry="43" fill="none" stroke="#22d3ee" stroke-width="2" opacity="0.48"/>
    </svg>
  `,
  jugaadTower: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <linearGradient id="jt-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#172554"/>
        <stop offset="100%" stop-color="#334155"/>
      </linearGradient>
      <rect width="400" height="250" fill="url(#jt-bg)"/>
      <rect x="160" y="182" width="80" height="40" rx="4" fill="#b45309"/>
      <rect x="172" y="146" width="58" height="36" rx="4" fill="#0284c7"/>
      <rect x="166" y="114" width="68" height="32" rx="4" fill="#f59e0b"/>
      <rect x="182" y="84" width="36" height="30" rx="4" fill="#10b981"/>
      <path d="M182 60 Q200 44 218 60" stroke="#4ade80" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M172 48 Q200 24 228 48" stroke="#4ade80" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>
      <circle cx="200" cy="69" r="5" fill="#4ade80"/>
    </svg>
  `,
};

const GAMES = [
  {
    id: 'kheera-chor',
    title: 'Sabji Chor',
    subtitle: '3D Stealth Comedy',
    genre: 'Stealth',
    mode: 'Single-player · 3D',
    description:
      "Swipe kheera, gajar, muli, baingan, spicy mirchi & golden Shahi Kheeras across 3 Indian farmsteads while dodging Chacha and Sheru.",
    dots: ['#f87171', '#4ade80', '#fb923c', '#f1f5f9', '#c084fc', '#fb7185', '#fbbf24'],
    dotsLabel: '7 Sabjis · +80 to +400 pts',
    playable: true,
    launchUrl: 'games/kheera-chor/',
    art: ART.kheeraChor,
  },
  {
    id: 'chappal-drift',
    title: 'Chappal Drift',
    subtitle: 'Monsoon Scooter Arcade',
    genre: 'Arcade',
    mode: 'Single-player · 3D TS',
    description:
      'Power-slide a tricked-out scooter through slick monsoon lanes while dodging chai stalls, potholes, auto-rickshaws, and flying slippers.',
    dots: ['#38bdf8', '#fbbf24', '#f97316', '#ec4899', '#f43f5e'],
    dotsLabel: '3 Zones · Turbo · Close Calls',
    playable: true,
    launchUrl: 'games/chappal-drift/',
    art: ART.chappalDrift,
  },
  {
    id: 'chai-wala-rush',
    title: 'Chai Wala Rush',
    subtitle: 'Express Train Kitchen',
    genre: 'Strategy',
    mode: 'Single-player · 2D TS',
    description:
      'Boil, froth, and sling steaming cutting chai to impatient commuters before the local pulls out of the platform.',
    dots: ['#d97706', '#16a34a', '#dc2626', '#eab308', '#c2410c'],
    dotsLabel: '4 Stations · Froth · Kulhad',
    playable: true,
    launchUrl: 'games/chai-wala-rush/',
    art: ART.chaiWala,
  },
  {
    id: 'auto-parkour',
    title: 'Auto Parkour',
    subtitle: 'Rooftop Rickshaw Physics',
    genre: 'Arcade',
    mode: 'Single-player · 3D',
    description:
      'Launch a three-wheeled auto across rooftop water tanks, clotheslines, and ramps to beat rush-hour traffic.',
    playable: false,
    art: ART.autoParkour,
  },
  {
    id: 'bhel-builder',
    title: 'Bhel Builder',
    subtitle: 'Cozy Snack Puzzle',
    genre: 'Puzzle',
    mode: 'Single-player · 2D',
    description:
      'Layer puffed rice, tangy chutneys, and crunchy sev to satisfy bizarre midnight orders without spilling the cone.',
    playable: false,
    art: ART.bhelBuilder,
  },
  {
    id: 'gully-cricket',
    title: "Gully Cricket '99",
    subtitle: 'One-Tip One-Hand Classic',
    genre: 'Sports',
    mode: '1–2 Players · 3D',
    description:
      "Smash tape-ball sixes through narrow neighborhood streets while dodging Sharma Uncle's fragile windowpane.",
    playable: false,
    art: ART.gullyCricket,
  },
  {
    id: 'kite-duelist',
    title: 'Kite Duelist',
    subtitle: 'Terrace Wind Combat',
    genre: 'Action',
    mode: 'Single-player · 3D',
    description:
      'Ride swirling Makar Sankranti thermals, time your reel snaps, and rule the golden sunset skyline.',
    playable: false,
    art: ART.kiteDuelist,
  },
  {
    id: 'tabla-pulse',
    title: 'Tabla Pulse',
    subtitle: 'Rooftop Rhythm Jam',
    genre: 'Rhythm',
    mode: 'Single-player · 2D TS',
    description:
      'Tap glowing beats across brass rims and clay drums as tempos climb from chill dusk grooves to lightning finales.',
    dots: ['#fb7185', '#c084fc', '#22d3ee', '#fbbf24', '#38bdf8'],
    dotsLabel: '4 Talas · 82→196 BPM · Web Audio',
    playable: true,
    launchUrl: 'games/tabla-pulse/',
    art: ART.tablaPulse,
  },
  {
    id: 'jugaad-tower',
    title: 'Jugaad Tower',
    subtitle: 'Signal-Hunting Physics',
    genre: 'Puzzle',
    mode: 'Single-player · 2D',
    description:
      'Stack mismatched crates, desert coolers, and charpais just high enough to catch one precious bar of Wi-Fi.',
    playable: false,
    art: ART.jugaadTower,
  },
];

const GENRES = ['All', 'Stealth', 'Arcade', 'Puzzle', 'Action', 'Strategy', 'Sports', 'Rhythm'];

let activeGenre = 'All';
let playableOnly = false;
let searchTerm = '';

const FEATURED = [
  {
    gameId: 'tabla-pulse',
    tabLabel: 'Tabla Pulse',
    tabBadge: 'NEW',
    themeClass: 'theme-tabla',
    eyebrow: 'FEATURED · NEW RELEASE',
    titleHtml: 'Tap the brass.<br /><span>Ride the lightning.</span>',
    descHtml:
      'Lock into <strong>Tabla Pulse</strong> — a rooftop rhythm jam with synthesized Web Audio Bayan &amp; Dayan drums. Climb from chill dusk Dadra (82 BPM) to a storm-lit lightning finale (196 BPM).',
    meta: ['2D Rhythm TS', 'Web Audio Tabla', '4 Escalating Talas', '2× Sam Pulse Fever', 'Keyboard & Touch'],
    pills: [
      { color: '#fb7185', label: 'D · Bayan Rim', value: 'GHE' },
      { color: '#c084fc', label: 'F · Clay Bass', value: 'KA' },
      { color: '#22d3ee', label: 'J · Syahi Ring', value: 'TIN' },
      { color: '#fbbf24', label: 'K · Brass Rim', value: 'NA', gold: true },
      { color: '#38bdf8', label: 'Lightning Finale', value: '196 BPM', gold: true },
    ],
    ctaLabel: 'Play Tabla Pulse',
  },
  {
    gameId: 'kheera-chor',
    tabLabel: 'Sabji Chor',
    tabBadge: 'CLASSIC',
    themeClass: '',
    eyebrow: 'FEATURED · LIVE NOW',
    titleHtml: 'Swipe the sabzi.<br /><span>Dodge the chappal.</span>',
    descHtml:
      'Jump straight into <strong>Sabji Chor</strong> — a 3D stealth-comedy heist across three lantern-lit Indian farmsteads. Swipe kheera, gajar, muli, baingan, spicy mirchi, and golden Shahi Kheeras while outsmarting Chacha and Sheru.',
    meta: ['3D WebGL', '7 Sabji Types', '3 Nights', 'Comic Voices & Bubbles', 'Keyboard & Touch'],
    pills: [
      { color: '#f87171', label: 'Tamatar', value: '+80' },
      { color: '#4ade80', label: 'Kheera', value: '+100' },
      { color: '#fb923c', label: 'Gajar', value: '+140' },
      { color: '#f1f5f9', label: 'Muli', value: '+160' },
      { color: '#c084fc', label: 'Baingan', value: '+200' },
      { color: '#fb7185', label: 'Mirchi', value: '+250' },
      { color: '#fbbf24', label: 'Shahi Kheera', value: '+400', gold: true },
    ],
    ctaLabel: 'Play Sabji Chor',
  },
];

let activeFeaturedId = 'tabla-pulse';

const heroCard = document.getElementById('hero-card');
const heroEyebrow = document.getElementById('hero-eyebrow');
const heroTitle = document.getElementById('hero-title');
const heroDesc = document.getElementById('hero-desc');
const heroMeta = document.getElementById('hero-meta');
const heroShowcase = document.getElementById('hero-showcase');
const heroPlayLabel = document.getElementById('hero-play-label');
const heroTabLink = document.getElementById('hero-tab-link');
const featuredSwitcher = document.getElementById('featured-switcher');
const heroArt = document.getElementById('hero-art');
const filterPills = document.getElementById('filter-pills');
const gamesGrid = document.getElementById('games-grid');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const toggleAvailable = document.getElementById('toggle-available');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

const playerModal = document.getElementById('player-modal');
const gameIframe = document.getElementById('game-iframe');
const playerGameTitle = document.getElementById('player-game-title');
const playerGameSub = document.getElementById('player-game-sub');
const newtabPlayerLink = document.getElementById('newtab-player-link');
const closePlayerBtn = document.getElementById('close-player-btn');
const fullscreenPlayerBtn = document.getElementById('fullscreen-player-btn');
const playerFrameWrap = document.getElementById('player-frame-wrap');

function getActiveFeaturedGame() {
  return GAMES.find((g) => g.id === activeFeaturedId) || GAMES[0];
}

function renderFeatured() {
  const item = FEATURED.find((f) => f.gameId === activeFeaturedId) || FEATURED[0];
  const game = GAMES.find((g) => g.id === item.gameId);
  if (!game) return;

  featuredSwitcher.innerHTML = '';
  FEATURED.forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    const isActive = f.gameId === item.gameId;
    btn.ariaSelected = isActive ? 'true' : 'false';
    btn.className = `featured-tab${isActive ? ' active' : ''}${f.themeClass ? ` ${f.themeClass}` : ''}`;
    btn.innerHTML = `<span>${f.tabLabel}</span><span class="tab-badge">${f.tabBadge}</span>`;
    btn.addEventListener('click', () => {
      activeFeaturedId = f.gameId;
      renderFeatured();
    });
    featuredSwitcher.appendChild(btn);
  });

  heroCard.className = `hero-card${item.themeClass ? ` ${item.themeClass}` : ''}`;
  heroEyebrow.innerHTML = `<span class="live-dot"></span><span>${item.eyebrow}</span>`;
  heroTitle.innerHTML = item.titleHtml;
  heroDesc.innerHTML = item.descHtml;
  heroMeta.innerHTML = item.meta.map((m) => `<span class="meta-chip">${m}</span>`).join('');
  heroShowcase.innerHTML = item.pills
    .map(
      (p) =>
        `<span class="veggie-pill${p.gold ? ' gold' : ''}"><i style="background:${p.color}"></i>${p.label} <b>${p.value}</b></span>`,
    )
    .join('');
  heroPlayLabel.textContent = item.ctaLabel;
  heroTabLink.href = game.launchUrl;
  heroArt.innerHTML = game.art;
}

renderFeatured();

function openPlayer(game) {
  if (!game || !game.playable) return;
  playerGameTitle.textContent = game.title;
  playerGameSub.textContent = game.subtitle;
  newtabPlayerLink.href = game.launchUrl;
  gameIframe.src = game.launchUrl;
  playerModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePlayer() {
  playerModal.classList.add('hidden');
  gameIframe.src = 'about:blank';
  document.body.style.overflow = '';
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

document.getElementById('hero-play-btn').addEventListener('click', () => {
  openPlayer(getActiveFeaturedGame());
});

closePlayerBtn.addEventListener('click', closePlayer);
fullscreenPlayerBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    playerFrameWrap.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !playerModal.classList.contains('hidden')) {
    closePlayer();
  }
});

function renderFilters() {
  filterPills.innerHTML = '';
  GENRES.forEach((g) => {
    const btn = document.createElement('button');
    btn.className = `filter-pill${g === activeGenre ? ' active' : ''}`;
    btn.type = 'button';
    btn.role = 'tab';
    btn.ariaSelected = g === activeGenre ? 'true' : 'false';
    btn.textContent = g;
    btn.addEventListener('click', () => {
      activeGenre = g;
      renderFilters();
      renderGames();
    });
    filterPills.appendChild(btn);
  });
}

function renderGames() {
  const q = searchTerm.trim().toLowerCase();
  const filtered = GAMES.filter((game) => {
    if (activeGenre !== 'All' && game.genre !== activeGenre) return false;
    if (playableOnly && !game.playable) return false;
    if (q) {
      const hay = `${game.title} ${game.subtitle} ${game.genre} ${game.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  gamesGrid.innerHTML = '';
  emptyState.classList.toggle('hidden', filtered.length > 0);

  filtered.forEach((game) => {
    const card = document.createElement('article');
    card.className = `game-card ${game.playable ? 'playable' : 'disabled'}`;
    if (!game.playable) {
      card.setAttribute('aria-disabled', 'true');
    }

    const badgeHtml = game.playable
      ? `<span class="card-badge live"><span class="live-dot"></span>Live</span>`
      : `<span class="card-badge soon">Coming Soon</span>`;

    const lockOverlay = game.playable
      ? ''
      : `
        <div class="lock-veil" aria-hidden="true">
          <span class="lock-pill">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
              <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Z"/>
            </svg>
            NOT BUILT YET
          </span>
        </div>
      `;

    const actionsHtml = game.playable
      ? `
        <button class="play-btn live" type="button" data-play="${game.id}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
            <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z"/>
          </svg>
          Play Now
        </button>
        <a class="tab-icon-btn" href="${game.launchUrl}" target="_blank" rel="noopener" title="Open in new tab" aria-label="Open ${game.title} in new tab">↗</a>
      `
      : `
        <button class="play-btn" type="button" disabled aria-disabled="true">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
            <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Z"/>
          </svg>
          Coming Soon
        </button>
      `;

    card.innerHTML = `
      <div class="card-art">
        ${badgeHtml}
        ${game.art}
        ${lockOverlay}
      </div>
      <div class="card-body">
        <div class="card-top-row">
          <span class="genre-tag">${game.genre}</span>
          <span class="mode-tag">${game.mode}</span>
        </div>
        <h3 class="card-title">${game.title}</h3>
        <p class="card-desc">${game.description}</p>
        ${
          game.dots
            ? `<div class="card-dots">${game.dots
                .map((c) => `<i style="background:${c}"></i>`)
                .join('')}<small>${game.dotsLabel}</small></div>`
            : ''
        }
        <div class="card-actions">${actionsHtml}</div>
      </div>
    `;

    if (game.playable) {
      card.querySelector(`[data-play="${game.id}"]`).addEventListener('click', () => {
        openPlayer(game);
      });
    }

    gamesGrid.appendChild(card);
  });
}

searchInput.addEventListener('input', (e) => {
  searchTerm = e.target.value;
  renderGames();
});

toggleAvailable.addEventListener('change', (e) => {
  playableOnly = e.target.checked;
  renderGames();
});

resetFiltersBtn.addEventListener('click', () => {
  activeGenre = 'All';
  playableOnly = false;
  searchTerm = '';
  searchInput.value = '';
  toggleAvailable.checked = false;
  renderFilters();
  renderGames();
});

renderFilters();
renderGames();
