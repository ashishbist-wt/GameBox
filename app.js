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
      <defs>
        <linearGradient id="ap-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1d3f5e"/>
          <stop offset="56%" stop-color="#c2654e"/>
          <stop offset="100%" stop-color="#f7b96b"/>
        </linearGradient>
        <radialGradient id="ap-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill="url(#ap-sky)"/>
      <circle cx="292" cy="86" r="56" fill="url(#ap-sun)"/>
      <circle cx="292" cy="86" r="22" fill="#fef3c7" opacity="0.95"/>
      <!-- Distant skyline -->
      <path d="M0 148 H36 V112 H76 V154 H116 V98 H158 V146 H224 V108 H266 V140 H314 V102 H356 V150 H400 V250 H0Z" fill="#3b263d" opacity="0.58"/>
      <!-- Foreground rooftops -->
      <rect x="0" y="168" width="128" height="82" fill="#9a5c44"/>
      <rect x="0" y="162" width="132" height="8" fill="#cbd5e1"/>
      <polygon points="86,162 128,162 128,142" fill="#f59e0b"/>
      <rect x="192" y="150" width="118" height="100" fill="#7c6348"/>
      <rect x="188" y="144" width="126" height="8" fill="#cbd5e1"/>
      <rect x="334" y="166" width="66" height="84" fill="#4b7467"/>
      <rect x="330" y="160" width="70" height="8" fill="#cbd5e1"/>
      <!-- Syntex blue water tank -->
      <rect x="218" y="114" width="38" height="30" rx="5" fill="#0284c7"/>
      <line x1="218" y1="124" x2="256" y2="124" stroke="#38bdf8" stroke-width="2.5"/>
      <line x1="218" y1="134" x2="256" y2="134" stroke="#38bdf8" stroke-width="2.5"/>
      <rect x="216" y="109" width="42" height="6" rx="3" fill="#fbbf24"/>
      <!-- Clothesline between roofs -->
      <path d="M126 118 Q162 128 194 114" stroke="#1e293b" stroke-width="2" fill="none"/>
      <rect x="142" y="122" width="12" height="18" rx="2" fill="#f43f5e" transform="rotate(-10 142 122)"/>
      <rect x="160" y="124" width="12" height="20" rx="2" fill="#fbbf24" transform="rotate(8 160 124)"/>
      <rect x="177" y="120" width="11" height="16" rx="2" fill="#38bdf8" transform="rotate(-6 177 120)"/>
      <!-- Jump arc coins -->
      <circle cx="132" cy="86" r="4.5" fill="#fde047"/>
      <circle cx="164" cy="70" r="4.5" fill="#fde047"/>
      <circle cx="198" cy="74" r="4.5" fill="#fde047"/>
      <!-- Flying auto-rickshaw + CNG flame -->
      <g transform="translate(152,96) rotate(-18)">
        <polygon points="-38,2 -68,-6 -68,12" fill="#38bdf8" opacity="0.85"/>
        <polygon points="-38,2 -58,-2 -58,7" fill="#fef08a"/>
        <path d="M-36 16 L-36 -10 Q-20 -26 16 -22 L38 0 L38 16Z" fill="#15803d"/>
        <rect x="-36" y="2" width="74" height="14" rx="4" fill="#facc15"/>
        <rect x="-36" y="-22" width="52" height="16" rx="6" fill="#1e293b"/>
        <rect x="14" y="-12" width="14" height="14" rx="2" fill="#a5f3fc" opacity="0.75"/>
        <circle cx="-20" cy="18" r="9.5" fill="#09090b" stroke="#facc15" stroke-width="2.5"/>
        <circle cx="24" cy="18" r="9.5" fill="#09090b" stroke="#facc15" stroke-width="2.5"/>
        <circle cx="40" cy="6" r="4" fill="#fef08a"/>
      </g>
    </svg>
  `,
  bhelBuilder: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bb-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e1b4b"/>
          <stop offset="65%" stop-color="#4c1d95"/>
          <stop offset="100%" stop-color="#831843"/>
        </linearGradient>
        <radialGradient id="bb-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill="url(#bb-bg)"/>
      <circle cx="200" cy="112" r="110" fill="url(#bb-glow)"/>
      <!-- String lights -->
      <path d="M0 24 Q200 62 400 24" stroke="#1e1b4b" stroke-width="2" fill="none"/>
      <circle cx="72" cy="36" r="5" fill="#fde047"/>
      <circle cx="146" cy="44" r="5" fill="#fb923c"/>
      <circle cx="200" cy="46" r="5.5" fill="#fef08a"/>
      <circle cx="254" cy="44" r="5" fill="#fb923c"/>
      <circle cx="328" cy="36" r="5" fill="#fde047"/>
      <!-- Newspaper cone -->
      <polygon points="200,236 122,126 278,126" fill="#f1e8d4" stroke="#cbd5e1" stroke-width="2"/>
      <line x1="152" y1="156" x2="246" y2="156" stroke="#94a3b8" stroke-width="2" opacity="0.55"/>
      <line x1="168" y1="176" x2="232" y2="176" stroke="#94a3b8" stroke-width="2" opacity="0.55"/>
      <line x1="180" y1="196" x2="220" y2="196" stroke="#94a3b8" stroke-width="2" opacity="0.55"/>
      <!-- Bhel mounds & colorful layers -->
      <ellipse cx="200" cy="126" rx="82" ry="26" fill="#fde68a"/>
      <ellipse cx="200" cy="112" rx="68" ry="20" fill="#fef3c7"/>
      <!-- Tamarind & green mint drizzle -->
      <path d="M142 118 Q168 104 196 118 T252 112" stroke="#78350f" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M148 124 Q176 114 202 126 T256 120" stroke="#22c55e" stroke-width="5.5" fill="none" stroke-linecap="round"/>
      <!-- Crispy golden sev & toppings -->
      <g stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round">
        <line x1="166" y1="100" x2="180" y2="108"/><line x1="196" y1="92" x2="210" y2="102"/>
        <line x1="218" y1="96" x2="234" y2="104"/><line x1="182" y1="104" x2="198" y2="100"/>
      </g>
      <circle cx="164" cy="112" r="6" fill="#ef4444"/>
      <circle cx="232" cy="112" r="6" fill="#ef4444"/>
      <circle cx="200" cy="108" r="5" fill="#f8fafc"/>
      <!-- Fresh lime wedge -->
      <path d="M242 96 A16 16 0 0 1 264 114 L248 112Z" fill="#84cc16" stroke="#ecfccb" stroke-width="2"/>
      <!-- Counter ledge -->
      <rect x="0" y="218" width="400" height="32" fill="#334155"/>
      <rect x="0" y="214" width="400" height="6" fill="#94a3b8"/>
    </svg>
  `,
  kiteDuelist: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="kd-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e1b4b"/>
          <stop offset="50%" stop-color="#be185d"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <rect width="400" height="250" fill="url(#kd-bg)"/>
      <circle cx="204" cy="192" r="46" fill="#fef08a" opacity="0.88"/>
      <!-- Thermal wind swirls -->
      <ellipse cx="200" cy="136" rx="92" ry="18" fill="none" stroke="#fde68a" stroke-width="2" stroke-dasharray="10 8" opacity="0.55"/>
      <!-- Haveli terrace silhouettes -->
      <path d="M0 202 H60 V184 H110 V210 H280 V182 H340 V198 H400 V250 H0Z" fill="#2e1036"/>
      <!-- Crossed manjha strings & sparks -->
      <path d="M148 106 Q190 156 122 250" stroke="#fef3c7" stroke-width="2" fill="none" opacity="0.85"/>
      <path d="M276 118 Q232 166 290 250" stroke="#fed7aa" stroke-width="2" fill="none" opacity="0.85"/>
      <circle cx="212" cy="128" r="7" fill="#fef08a"/>
      <g stroke="#fde047" stroke-width="2.5" stroke-linecap="round">
        <line x1="212" y1="114" x2="212" y2="106"/><line x1="224" y1="126" x2="232" y2="122"/>
        <line x1="202" y1="120" x2="195" y2="114"/>
      </g>
      <!-- Player magenta-gold patang -->
      <g transform="translate(136,88) rotate(-18)">
        <polygon points="0,-46 38,0 0,46 -38,0" fill="#ec4899" stroke="#fef08a" stroke-width="2.5"/>
        <polygon points="0,-46 18,0 0,46 -18,0" fill="#facc15" opacity="0.32"/>
        <line x1="0" y1="-46" x2="0" y2="46" stroke="#fff" stroke-width="2"/>
        <path d="M-38 0 Q0 -16 38 0" stroke="#fff" stroke-width="2" fill="none"/>
        <polygon points="0,44 -10,60 10,60" fill="#facc15"/>
      </g>
      <!-- Rival saffron-blue patang -->
      <g transform="translate(278,108) rotate(22)">
        <polygon points="0,-36 30,0 0,36 -30,0" fill="#fbbf24" stroke="#1e293b" stroke-width="2"/>
        <line x1="0" y1="-36" x2="0" y2="36" stroke="#78350f" stroke-width="2"/>
        <path d="M-30 0 Q0 -12 30 0" stroke="#78350f" stroke-width="2" fill="none"/>
        <polygon points="0,34 -8,48 8,48" fill="#38bdf8"/>
      </g>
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
  shaadiCrasher: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="250" fill="#831843"/>
      <!-- Wedding tent drapes + marigold strings -->
      <path d="M0 0 H400 V34 Q350 78 300 34 Q250 78 200 34 Q150 78 100 34 Q50 78 0 34Z" fill="#be123c"/>
      <g fill="#fbbf24">
        <circle cx="50" cy="66" r="6"/><circle cx="50" cy="82" r="5"/>
        <circle cx="150" cy="66" r="6"/><circle cx="150" cy="82" r="5"/>
        <circle cx="250" cy="66" r="6"/><circle cx="250" cy="82" r="5"/>
        <circle cx="350" cy="66" r="6"/><circle cx="350" cy="82" r="5"/>
      </g>
      <!-- Buffet table -->
      <rect x="54" y="174" width="292" height="16" rx="6" fill="#fde68a"/>
      <path d="M62 190 H338 L326 250 H74Z" fill="#f8fafc"/>
      <!-- Bowl of gulab jamun -->
      <circle cx="176" cy="150" r="17" fill="#7c2d12"/>
      <circle cx="208" cy="146" r="18" fill="#9a3412"/>
      <circle cx="232" cy="154" r="15" fill="#7c2d12"/>
      <path d="M146 154 H258 Q246 184 202 184 Q158 184 146 154Z" fill="#94a3b8"/>
      <circle cx="202" cy="138" r="4" fill="#fed7aa" opacity="0.8"/>
      <!-- A runaway jamun -->
      <circle cx="298" cy="112" r="14" fill="#9a3412"/>
      <path d="M262 132 Q276 112 278 118" stroke="#fde68a" stroke-width="3" stroke-dasharray="5 5" fill="none"/>
    </svg>
  `,
  spaceChowkidar: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="250" fill="#0b1026"/>
      <g fill="#fef9c3">
        <circle cx="46" cy="40" r="2"/><circle cx="128" cy="78" r="1.5"/><circle cx="214" cy="30" r="2"/>
        <circle cx="262" cy="108" r="1.5"/><circle cx="368" cy="34" r="2"/><circle cx="34" cy="116" r="1.5"/>
      </g>
      <!-- Alien saucer -->
      <g transform="translate(300,74) rotate(10)">
        <path d="M-22 -6 Q0 -40 22 -6Z" fill="#67e8f9" opacity="0.85"/>
        <circle cx="0" cy="-16" r="7" fill="#4ade80"/>
        <ellipse cx="0" cy="0" rx="46" ry="13" fill="#a78bfa"/>
        <circle cx="-24" cy="2" r="3.5" fill="#fde047"/><circle cx="0" cy="5" r="3.5" fill="#fde047"/><circle cx="24" cy="2" r="3.5" fill="#fde047"/>
      </g>
      <!-- Rooftop with water tank -->
      <rect x="0" y="194" width="400" height="56" fill="#312e81"/>
      <rect x="0" y="190" width="400" height="8" fill="#6366f1"/>
      <rect x="318" y="152" width="46" height="38" rx="6" fill="#1e293b"/>
      <!-- Pressure-cooker cannon + blast -->
      <g transform="translate(112,166)">
        <rect x="8" y="-34" width="74" height="20" rx="8" fill="#94a3b8" transform="rotate(-24 8 -24)"/>
        <rect x="-32" y="-22" width="62" height="46" rx="12" fill="#cbd5e1"/>
        <rect x="-36" y="-28" width="70" height="10" rx="5" fill="#64748b"/>
        <rect x="-6" y="-40" width="12" height="13" rx="3" fill="#0f172a"/>
        <rect x="-60" y="-12" width="30" height="9" rx="4" fill="#0f172a"/>
      </g>
      <path d="M204 112 L248 92" stroke="#fde047" stroke-width="8" stroke-linecap="round" stroke-dasharray="14 14"/>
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
  saanpSeedhi: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="ss-tiles" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#fbf1da"/>
          <rect width="30" height="30" fill="#f0d9ac"/>
          <rect x="30" y="30" width="30" height="30" fill="#f0d9ac"/>
        </pattern>
      </defs>
      <rect width="400" height="250" fill="#1f9a90"/>
      <g fill="none" stroke="#7fd6c8" stroke-width="2.5" stroke-linecap="round" opacity="0.55">
        <path d="M14 40q18-8 36 0M330 28q18-8 36 0M24 150q16-7 32 0M346 118q16-7 32 0M20 226q18-8 36 0"/>
      </g>
      <g fill="#4d9d45">
        <path d="M44 92l-25-9a26 13 0 1 0 4-8z"/>
        <path d="M362 196l24-9a26 13 0 1 1-5-8z"/>
      </g>
      <g transform="translate(362 186)">
        <path d="M0 0q-22-2-20-15 14 0 20 15 6-15 20-15 2 13-20 15z" fill="#f783ac"/>
        <path d="M0 0q-12-12 0-25 12 13 0 25z" fill="#fcc2d7"/>
      </g>
      <path d="M112 30h176l42 196H70z" fill="#0a4f44" transform="translate(0 9)"/>
      <path d="M112 30h176l42 196H70z" fill="#0f6b5c" stroke="#f0bf4c" stroke-width="4"/>
      <path d="M121 42h158l36 172H85z" fill="url(#ss-tiles)" stroke="#b7925c" stroke-width="2"/>
      <path d="M121 42h32l-3 28h-35z" fill="#ffc93c"/>
      <text x="124" y="63" font-family="Trebuchet MS, sans-serif" font-weight="800" font-size="16" fill="#4a2c10">100</text>
      <g stroke-linecap="round">
        <path d="M250 200L284 66M274 206L304 78" stroke="#b8651b" stroke-width="6"/>
        <path d="M255 184l23 6M261 162l22 6M267 139l21 6M272 117l21 6M278 95l20 6" stroke="#ffe2a0" stroke-width="5"/>
        <path d="M210 62C150 78 246 112 176 134S138 178 116 196" fill="none" stroke="#5f2170" stroke-width="22"/>
        <path d="M210 62C150 78 246 112 176 134S138 178 116 196" fill="none" stroke="#9c36b5" stroke-width="17"/>
        <path d="M210 62C150 78 246 112 176 134S138 178 116 196" fill="none" stroke="#99e9f2" stroke-width="7" stroke-dasharray="9 13"/>
        <path d="M232 57l14-5M232 57l14 4" stroke="#e03131" stroke-width="3"/>
      </g>
      <ellipse cx="216" cy="60" rx="18" ry="13" fill="#9c36b5"/>
      <circle cx="219" cy="50" r="6" fill="#fff"/><circle cx="221" cy="50" r="3" fill="#111"/>
      <g transform="translate(222 190)">
        <ellipse cy="22" rx="17" ry="6" fill="#f0bf4c"/>
        <path d="M-14 20L-7-4H7L14 20z" fill="#f28a1a"/>
        <circle cx="-9" cy="-24" r="5" fill="#f59f2e"/><circle cx="9" cy="-24" r="5" fill="#f59f2e"/>
        <circle cy="-14" r="14" fill="#f59f2e"/>
        <ellipse cy="-9" rx="6" ry="5" fill="#fff1d6"/>
        <circle cx="-5" cy="-17" r="2" fill="#1b1310"/><circle cx="5" cy="-17" r="2" fill="#1b1310"/>
        <path d="M-3-27v5M3-27v5" stroke="#1b1310" stroke-width="2"/>
      </g>
    </svg>`,
  ludo3d: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="l3-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3b190e"/>
          <stop offset="55%" stop-color="#5c2817"/>
          <stop offset="100%" stop-color="#220e08"/>
        </linearGradient>
        <radialGradient id="l3-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#fde68a" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill="url(#l3-bg)"/>
      <circle cx="200" cy="128" r="145" fill="url(#l3-glow)"/>
      <!-- Angled 3D wooden board shadow & rim -->
      <polygon points="84,126 200,56 316,126 200,198" fill="#170904" opacity="0.55" transform="translate(0,14)"/>
      <polygon points="78,126 200,52 322,126 200,202" fill="#4a2613" stroke="#e6b450" stroke-width="4"/>
      <polygon points="90,126 200,60 310,126 200,192" fill="#f5ebd6"/>
      <!-- 4 colored yards in isometric diamond layout -->
      <polygon points="200,64 248,93 200,122 152,93" fill="#eab308"/>
      <polygon points="200,73 233,93 200,113 167,93" fill="#fdf6e3"/>
      <polygon points="256,98 304,126 256,154 208,126" fill="#3b82f6"/>
      <polygon points="256,107 289,126 256,145 223,126" fill="#fdf6e3"/>
      <polygon points="200,130 248,159 200,188 152,159" fill="#ef4444"/>
      <polygon points="200,139 233,159 200,179 167,159" fill="#fdf6e3"/>
      <polygon points="144,98 192,126 144,154 96,126" fill="#22c55e"/>
      <polygon points="144,107 177,126 144,145 111,126" fill="#fdf6e3"/>
      <!-- Center lotus triangles -->
      <polygon points="178,126 200,113 222,126 200,139" fill="#4a2511" stroke="#fde68a" stroke-width="2"/>
      <polygon points="178,126 200,113 200,126" fill="#22c55e"/>
      <polygon points="200,113 222,126 200,126" fill="#eab308"/>
      <polygon points="222,126 200,139 200,126" fill="#3b82f6"/>
      <polygon points="178,126 200,139 200,126" fill="#ef4444"/>
      <circle cx="200" cy="126" r="6" fill="#fef08a"/>
      <!-- 3D turned wooden tokens -->
      <g transform="translate(132,116)">
        <ellipse cx="0" cy="10" rx="8" ry="3.5" fill="#14532d" opacity="0.5"/>
        <path d="M-7 8 Q-4 -2 0 -10 Q4 -2 7 8Z" fill="#22c55e" stroke="#bbf7d0" stroke-width="1"/>
        <circle cx="0" cy="-12" r="5" fill="#4ade80"/>
      </g>
      <g transform="translate(200,152)">
        <ellipse cx="0" cy="10" rx="9" ry="3.5" fill="#7f1d1d" opacity="0.5"/>
        <path d="M-8 8 Q-4 -4 0 -12 Q4 -4 8 8Z" fill="#ef4444" stroke="#fecaca" stroke-width="1"/>
        <circle cx="0" cy="-14" r="5.5" fill="#f87171"/>
      </g>
      <g transform="translate(268,116)">
        <ellipse cx="0" cy="10" rx="8" ry="3.5" fill="#1e3a8a" opacity="0.5"/>
        <path d="M-7 8 Q-4 -2 0 -10 Q4 -2 7 8Z" fill="#3b82f6" stroke="#bfdbfe" stroke-width="1"/>
        <circle cx="0" cy="-12" r="5" fill="#60a5fa"/>
      </g>
      <g transform="translate(200,82)">
        <ellipse cx="0" cy="10" rx="8" ry="3.5" fill="#78350f" opacity="0.5"/>
        <path d="M-7 8 Q-4 -2 0 -10 Q4 -2 7 8Z" fill="#eab308" stroke="#fef08a" stroke-width="1"/>
        <circle cx="0" cy="-12" r="5" fill="#facc15"/>
      </g>
      <!-- Tumbling ivory 3D die -->
      <g transform="translate(322,74) rotate(18)">
        <rect x="-24" y="-24" width="48" height="48" rx="10" fill="#fbf3df" stroke="#d4a348" stroke-width="2.5"/>
        <circle cx="-11" cy="-11" r="3.8" fill="#1f140d"/>
        <circle cx="11" cy="-11" r="3.8" fill="#1f140d"/>
        <circle cx="-11" cy="0" r="3.8" fill="#1f140d"/>
        <circle cx="11" cy="0" r="3.8" fill="#1f140d"/>
        <circle cx="-11" cy="11" r="3.8" fill="#1f140d"/>
        <circle cx="11" cy="11" r="3.8" fill="#1f140d"/>
      </g>
      <!-- Corner diyas glow -->
      <circle cx="48" cy="198" r="16" fill="#fbbf24" opacity="0.26"/>
      <ellipse cx="48" cy="204" rx="10" ry="5" fill="#a44a24"/>
      <path d="M48 188 Q53 196 48 202 Q43 196 48 188Z" fill="#fde047"/>
      <circle cx="352" cy="198" r="16" fill="#fbbf24" opacity="0.26"/>
      <ellipse cx="352" cy="204" rx="10" ry="5" fill="#a44a24"/>
      <path d="M352 188 Q357 196 352 202 Q347 196 352 188Z" fill="#fde047"/>
    </svg>
  `,
  jungleYatra: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="jy-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#164d47"/>
          <stop offset="56%" stop-color="#2d7a64"/>
          <stop offset="100%" stop-color="#f5c97a"/>
        </linearGradient>
        <radialGradient id="jy-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill="url(#jy-sky)"/>
      <circle cx="315" cy="70" r="60" fill="url(#jy-sun)"/>
      <circle cx="315" cy="70" r="24" fill="#fef3c7"/>
      <!-- Rolling jungle hills -->
      <path d="M0 156 Q90 120 190 150 T400 132 L400 250 L0 250Z" fill="#1b5748"/>
      <path d="M0 176 Q110 152 230 178 T400 162 L400 250 L0 250Z" fill="#154434"/>
      <!-- Distant hilltop shrine silhouette at 100 -->
      <g transform="translate(332,126)" fill="#f59e0b" opacity="0.9">
        <path d="M-20 26 L-12 -4 Q0 -26 12 -4 L20 26Z"/>
        <circle cx="0" cy="-18" r="4" fill="#fef08a"/>
      </g>
      <!-- Trail ground -->
      <rect x="0" y="196" width="400" height="54" fill="#6b4226"/>
      <rect x="0" y="190" width="400" height="12" fill="#4c9e47"/>
      <!-- Bamboo shortcut ladder + arc -->
      <path d="M108 188 Q195 62 290 122" stroke="#fde047" stroke-width="3.5" fill="none" stroke-dasharray="10 8" opacity="0.8"/>
      <g stroke="#eab308" stroke-width="4.5" stroke-linecap="round">
        <line x1="92" y1="194" x2="112" y2="122"/>
        <line x1="112" y1="194" x2="132" y2="122"/>
        <line x1="96" y1="176" x2="116" y2="176" stroke="#fde047" stroke-width="3"/>
        <line x1="101" y1="158" x2="121" y2="158" stroke="#fde047" stroke-width="3"/>
        <line x1="106" y1="140" x2="126" y2="140" stroke="#fde047" stroke-width="3"/>
      </g>
      <!-- Milestone stone -->
      <rect x="34" y="160" width="24" height="32" rx="10" fill="#e2e8f0" stroke="#475569" stroke-width="2"/>
      <text x="46" y="182" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="11" fill="#1e293b">1</text>
      <!-- Lucky die glowing above pedestal -->
      <g transform="translate(216,138) rotate(-14)">
        <rect x="-15" y="-15" width="30" height="30" rx="6" fill="#fffbeb" stroke="#d97706" stroke-width="2.5"/>
        <circle cx="-6" cy="-6" r="2.6" fill="#b91c1c"/>
        <circle cx="6" cy="6" r="2.6" fill="#b91c1c"/>
        <circle cx="0" cy="0" r="2.6" fill="#b91c1c"/>
      </g>
      <!-- Traveler with Kavach aura & flowing saffron scarf -->
      <g transform="translate(154,158)">
        <circle cx="0" cy="8" r="28" fill="#fde047" opacity="0.2" stroke="#fde047" stroke-width="2.5"/>
        <path d="M-8 0 Q-28 -2 -38 8" stroke="#f97316" stroke-width="6" fill="none" stroke-linecap="round"/>
        <rect x="-8" y="-2" width="16" height="22" rx="6" fill="#0f766e"/>
        <circle cx="0" cy="-12" r="9.5" fill="#d9915b"/>
        <rect x="-9" y="-17" width="18" height="4" rx="2" fill="#e11d48"/>
      </g>
      <!-- Fierce Bengal Tiger ambush ahead -->
      <g transform="translate(284,174)">
        <ellipse cx="0" cy="0" rx="28" ry="13" fill="#ea580c"/>
        <rect x="-12" y="-12" width="4" height="14" fill="#18181b"/>
        <rect x="-1" y="-12" width="4" height="14" fill="#18181b"/>
        <rect x="10" y="-11" width="4" height="13" fill="#18181b"/>
        <circle cx="-24" cy="-6" r="12" fill="#f97316"/>
        <circle cx="-28" cy="-9" r="2.5" fill="#fef08a"/>
        <path d="M24 -4 Q38 -20 34 -28" stroke="#ea580c" stroke-width="5" fill="none" stroke-linecap="round"/>
      </g>
    </svg>
  `,
  prismDrop: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pd-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#060917"/>
          <stop offset="55%" stop-color="#13193e"/>
          <stop offset="100%" stop-color="#1f1142"/>
        </linearGradient>
        <radialGradient id="pd-glow1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="pd-glow2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#f472b6" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#f472b6" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pd-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22d3ee" stop-opacity="0"/>
          <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.35"/>
        </linearGradient>
      </defs>
      <rect width="400" height="250" fill="url(#pd-bg)"/>
      <circle cx="96" cy="82" r="95" fill="url(#pd-glow1)"/>
      <circle cx="318" cy="176" r="105" fill="url(#pd-glow2)"/>
      <!-- Board frame -->
      <rect x="112" y="18" width="176" height="218" rx="14" fill="#050816" fill-opacity="0.92" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="2"/>
      <!-- Overdrive side energy bars -->
      <rect x="115" y="76" width="3" height="148" rx="2" fill="#fde047"/>
      <rect x="282" y="76" width="3" height="148" rx="2" fill="#fde047"/>
      <!-- Hard drop vertical beam -->
      <rect x="152" y="70" width="88" height="100" fill="url(#pd-beam)"/>
      <!-- Line-clear flash laser -->
      <rect x="118" y="196" width="164" height="12" rx="4" fill="#fde047" opacity="0.88"/>
      <rect x="118" y="200" width="164" height="4" rx="2" fill="#ffffff"/>
      <!-- Stacked prism blocks -->
      <g stroke="rgba(255,255,255,0.45)" stroke-width="1.2">
        <rect x="122" y="170" width="28" height="26" rx="5" fill="#f97316"/>
        <rect x="152" y="170" width="28" height="26" rx="5" fill="#3b82f6"/>
        <rect x="182" y="170" width="28" height="26" rx="5" fill="#10b981"/>
        <rect x="212" y="170" width="28" height="26" rx="5" fill="#f43f5e"/>
        <rect x="242" y="170" width="28" height="26" rx="5" fill="#fbbf24"/>
        <rect x="122" y="142" width="28" height="26" rx="5" fill="#3b82f6"/>
        <rect x="242" y="142" width="28" height="26" rx="5" fill="#a855f7"/>
        <rect x="122" y="114" width="28" height="26" rx="5" fill="#f43f5e"/>
        <rect x="242" y="114" width="28" height="26" rx="5" fill="#22d3ee"/>
      </g>
      <!-- Special Prism Wild Star on stacked gem -->
      <polygon points="256,174 259,181 266,183 259,185 256,192 253,185 246,183 253,181" fill="#ffffff"/>
      <!-- Falling glowing T-piece -->
      <g stroke="#e9d5ff" stroke-width="1.6">
        <rect x="182" y="42" width="28" height="26" rx="5" fill="#a855f7"/>
        <rect x="152" y="70" width="28" height="26" rx="5" fill="#a855f7"/>
        <rect x="182" y="70" width="28" height="26" rx="5" fill="#c084fc"/>
        <rect x="212" y="70" width="28" height="26" rx="5" fill="#a855f7"/>
      </g>
      <!-- Ghost outline tucked cleanly into the stack cavity -->
      <g fill="rgba(168,85,247,0.14)" stroke="#c084fc" stroke-width="1.6" stroke-dasharray="4 3">
        <rect x="182" y="114" width="28" height="26" rx="5"/>
        <rect x="152" y="142" width="28" height="26" rx="5"/>
        <rect x="182" y="142" width="28" height="26" rx="5"/>
        <rect x="212" y="142" width="28" height="26" rx="5"/>
      </g>
      <!-- Floating side mini pieces -->
      <g transform="translate(30,104) rotate(-14)" stroke="rgba(255,255,255,0.4)" stroke-width="1">
        <rect x="0" y="0" width="18" height="18" rx="4" fill="#22d3ee"/>
        <rect x="20" y="0" width="18" height="18" rx="4" fill="#22d3ee"/>
        <rect x="40" y="0" width="18" height="18" rx="4" fill="#22d3ee"/>
        <rect x="60" y="0" width="18" height="18" rx="4" fill="#22d3ee"/>
      </g>
      <g transform="translate(314,76) rotate(16)" stroke="rgba(255,255,255,0.4)" stroke-width="1">
        <rect x="0" y="0" width="18" height="18" rx="4" fill="#fbbf24"/>
        <rect x="20" y="0" width="18" height="18" rx="4" fill="#fbbf24"/>
        <rect x="0" y="20" width="18" height="18" rx="4" fill="#fbbf24"/>
        <rect x="20" y="20" width="18" height="18" rx="4" fill="#fbbf24"/>
      </g>
      <!-- Sparkles -->
      <circle cx="88" cy="184" r="3" fill="#fde047"/>
      <circle cx="332" cy="146" r="3.5" fill="#22d3ee"/>
      <circle cx="302" cy="56" r="2.5" fill="#f472b6"/>
    </svg>
  `,
  rakshakZero: `
    <svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rz-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0d0628"/>
          <stop offset="44%" stop-color="#4c1d95"/>
          <stop offset="78%" stop-color="#be185d"/>
          <stop offset="100%" stop-color="#f97316"/>
        </linearGradient>
        <linearGradient id="rz-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="55%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#ec4899"/>
        </linearGradient>
        <radialGradient id="rz-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e0f2fe"/>
          <stop offset="35%" stop-color="#22d3ee"/>
          <stop offset="70%" stop-color="#f43f5e" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="rz-sun-clip">
          <circle cx="268" cy="96" r="46"/>
        </clipPath>
      </defs>
      <rect width="400" height="250" fill="url(#rz-sky)"/>
      <!-- Striped synthwave sun -->
      <g clip-path="url(#rz-sun-clip)">
        <rect x="218" y="48" width="100" height="98" fill="url(#rz-sun)"/>
        <rect x="218" y="100" width="100" height="3" fill="#6b1d6d"/>
        <rect x="218" y="108" width="100" height="4" fill="#6b1d6d"/>
        <rect x="218" y="117" width="100" height="5" fill="#6b1d6d"/>
        <rect x="218" y="128" width="100" height="6" fill="#6b1d6d"/>
      </g>
      <!-- Cyber skyline -->
      <path d="M0 198 V136 H34 V154 H64 V118 H98 V162 H144 V104 H178 V152 H214 V134 H246 V198 Z" fill="#180a36"/>
      <rect x="192" y="96" width="38" height="154" fill="#22d3ee" opacity="0.24"/>
      <!-- Plasma river & collapsing cyan skybridge -->
      <rect x="0" y="220" width="400" height="30" fill="#581c87"/>
      <rect x="0" y="196" width="232" height="14" fill="#1e1b4b"/>
      <rect x="0" y="194" width="232" height="3.5" fill="#22d3ee"/>
      <!-- Explosion bloom on skybridge -->
      <circle cx="218" cy="186" r="26" fill="#f43f5e" opacity="0.88"/>
      <circle cx="222" cy="182" r="14" fill="#fde047"/>
      <!-- Obsidian Citadel Wall & Quantum Core -->
      <rect x="316" y="46" width="84" height="204" fill="#1e1b4b"/>
      <rect x="316" y="46" width="4" height="204" fill="#f472b6"/>
      <circle cx="328" cy="166" r="36" fill="url(#rz-core)"/>
      <ellipse cx="328" cy="166" rx="16" ry="24" fill="none" stroke="#22d3ee" stroke-width="2.5"/>
      <ellipse cx="328" cy="166" rx="10" ry="17" fill="#f43f5e"/>
      <ellipse cx="326" cy="166" rx="5" ry="9" fill="#e0f2fe"/>
      <!-- Winged S capsule hover-pod -->
      <g transform="translate(242,74)">
        <polygon points="-24,-6 0,2 -20,8" fill="#94a3b8"/>
        <polygon points="24,-6 0,2 20,8" fill="#94a3b8"/>
        <ellipse cx="0" cy="0" rx="15" ry="11" fill="#ec4899" stroke="#22d3ee" stroke-width="2"/>
        <text x="0" y="4" fill="#fef08a" font-family="monospace" font-weight="800" font-size="12" text-anchor="middle">S</text>
      </g>
      <!-- 5-way Spread plasma fan -->
      <g>
        <circle cx="164" cy="128" r="5" fill="#f43f5e"/><circle cx="164" cy="128" r="2.4" fill="#fef08a"/>
        <circle cx="182" cy="138" r="5" fill="#f43f5e"/><circle cx="182" cy="138" r="2.4" fill="#fef08a"/>
        <circle cx="192" cy="150" r="5.5" fill="#f43f5e"/><circle cx="192" cy="150" r="2.7" fill="#fef08a"/>
        <circle cx="182" cy="162" r="5" fill="#f43f5e"/><circle cx="182" cy="162" r="2.4" fill="#fef08a"/>
        <circle cx="164" cy="172" r="5" fill="#f43f5e"/><circle cx="164" cy="172" r="2.4" fill="#fef08a"/>
      </g>
      <!-- Rakshak Zero hero (white/teal cyber jacket, gold visor, magenta scarf!) -->
      <g transform="translate(92,194)">
        <rect x="-12" y="-28" width="10" height="28" fill="#1e293b"/>
        <rect x="2" y="-28" width="10" height="28" fill="#1e293b"/>
        <rect x="-12" y="-5" width="11" height="5" fill="#22d3ee"/>
        <rect x="2" y="-5" width="11" height="5" fill="#22d3ee"/>
        <rect x="-11" y="-50" width="22" height="24" rx="4" fill="#f8fafc"/>
        <rect x="-11" y="-40" width="22" height="9" fill="#0891b2"/>
        <rect x="-8" y="-66" width="18" height="16" rx="4" fill="#e5b890"/>
        <rect x="1" y="-60" width="10" height="5" fill="#fde047"/>
        <rect x="-9" y="-54" width="20" height="5" fill="#f472b6"/>
        <path d="M-9 -52 L-32 -47 L-27 -39 L-9 -47 Z" fill="#f472b6"/>
        <rect x="6" y="-44" width="32" height="7" rx="2" fill="#e2e8f0"/>
        <circle cx="40" cy="-41" r="8" fill="#22d3ee"/>
        <circle cx="40" cy="-41" r="4" fill="#ffffff"/>
      </g>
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
    heroTitleHtml: 'Swipe the sabzi.<br /><span>Dodge the chappal.</span>',
    heroPills: [
      { color: '#f87171', label: 'Tamatar', value: '+80' },
      { color: '#4ade80', label: 'Kheera', value: '+100' },
      { color: '#fb923c', label: 'Gajar', value: '+140' },
      { color: '#f1f5f9', label: 'Muli', value: '+160' },
      { color: '#c084fc', label: 'Baingan', value: '+200' },
      { color: '#fb7185', label: 'Mirchi', value: '+250' },
      { color: '#fbbf24', label: 'Shahi Kheera', value: '+400', gold: true },
    ],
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
    mode: 'Single-player · 3D TS',
    description:
      'Launch a three-wheeled auto across rooftop water tanks, swaying clotheslines, and wooden ramps while pulling mid-air flips high above rush-hour traffic.',
    dots: ['#facc15', '#22c55e', '#38bdf8', '#fb7185'],
    dotsLabel: '3D · Flips · CNG Boost · 3 Zones',
    heroTitleHtml: 'Flip the auto.<br /><span>Skip the traffic.</span>',
    heroPills: [
      { color: '#facc15', label: 'Mid-Air Flips', value: '+250' },
      { color: '#38bdf8', label: 'Tank Bounce', value: 'AIR' },
      { color: '#fb7185', label: 'Laundry Smash', value: '+140' },
      { color: '#4ade80', label: 'CNG Boost', value: 'TURBO', gold: true },
    ],
    playable: true,
    launchUrl: 'games/auto-parkour/',
    art: ART.autoParkour,
  },
  {
    id: 'bhel-builder',
    title: 'Bhel Builder',
    subtitle: 'Cozy Snack Puzzle',
    genre: 'Puzzle',
    mode: 'Single-player · 2D TS',
    description:
      'Layer puffed rice, tangy chutneys, and crispy sev to satisfy bizarre midnight Chaupati orders without tipping the newspaper cone.',
    dots: ['#fde68a', '#78350f', '#22c55e', '#f59e0b', '#ef4444'],
    dotsLabel: '7 Ingredients · Cone Physics · Combos',
    heroTitleHtml: 'Layer the bhel.<br /><span>Balance the cone.</span>',
    heroPills: [
      { color: '#fde68a', label: 'Murmura', value: 'BASE' },
      { color: '#78350f', label: 'Imli', value: 'STICK' },
      { color: '#22c55e', label: 'Teekhi', value: 'SPICE' },
      { color: '#f59e0b', label: 'Golden Sev', value: 'CRUNCH', gold: true },
    ],
    playable: true,
    launchUrl: 'games/bhel-builder/',
    art: ART.bhelBuilder,
  },
  {
    id: 'kite-duelist',
    title: 'Kite Duelist',
    subtitle: 'Terrace Wind Combat',
    genre: 'Action',
    mode: 'Single-player · 3D TS',
    description:
      'Ride swirling Makar Sankranti thermals, master kheench & dheel reel snaps, and shout Kai Po Che across the sunset skyline.',
    dots: ['#ec4899', '#fbbf24', '#38bdf8', '#f97316'],
    dotsLabel: '3D · Manjha Duels · Thermals · Bosses',
    heroTitleHtml: 'Ride the wind.<br /><span>Snap the manjha.</span>',
    heroPills: [
      { color: '#ec4899', label: 'Kheench', value: 'SLICE' },
      { color: '#38bdf8', label: 'Dheel', value: 'DODGE' },
      { color: '#fbbf24', label: 'Thermals', value: 'BOOST' },
      { color: '#f97316', label: 'Kai Po Che!', value: '3D', gold: true },
    ],
    playable: true,
    launchUrl: 'games/kite-duelist/',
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
    mode: 'Single-player · 2D TS',
    description:
      'Stack mismatched crates, desert coolers, charpais, and CRT TVs just high enough to catch one precious bar of 5G Wi-Fi.',
    dots: ['#4ade80', '#0284c7', '#f59e0b', '#fb7185'],
    dotsLabel: 'Physics · 9 Items · Wind · 5G Bars',
    heroTitleHtml: 'Stack the jugaad.<br /><span>Catch the Wi-Fi.</span>',
    heroPills: [
      { color: '#b45309', label: 'Charpai', value: 'WIDE' },
      { color: '#0284c7', label: 'Cooler', value: 'HEAVY' },
      { color: '#f59e0b', label: 'Duct Tape', value: 'PERFECT' },
      { color: '#4ade80', label: 'Signal', value: '5G', gold: true },
    ],
    playable: true,
    launchUrl: 'games/jugaad-tower/',
    art: ART.jugaadTower,
  },
  {
    id: 'shaadi-crasher',
    title: 'Shaadi Crasher',
    subtitle: '3D Buffet Dash & Stealth',
    genre: 'Action',
    mode: 'Single-player · 3D',
    description:
      'Sneak through three lavish 3D wedding functions, swiping gulab jamuns while dodging suspicious uncles and charging waiters.',
    dots: ['#22c55e', '#9a3412', '#fbbf24', '#1d4ed8'],
    dotsLabel: '3D · 3 Functions · Dash · Combo',
    heroTitleHtml: 'Crash the shaadi.<br /><span>Swipe the jamuns.</span>',
    heroPills: [
      { color: '#fde047', label: 'Haldi', value: '1/3' },
      { color: '#e879f9', label: 'Sangeet', value: '2/3' },
      { color: '#fb7185', label: 'Reception', value: '3/3' },
      { color: '#fbbf24', label: 'Shahi Jamun', value: '2.5×', gold: true },
    ],
    playable: true,
    launchUrl: 'games/shaadi-crasher/',
    art: ART.shaadiCrasher,
  },
  {
    id: 'space-chowkidar',
    title: 'Space Chowkidar',
    subtitle: 'Rooftop Alien Defence',
    genre: 'Action',
    mode: 'Single-player · 2D',
    description:
      'Defend your colony from 6 alien types, plasma orbs, and bosses with a pressure-cooker cannon, Mega Seeti blasts, and tiffin power-ups.',
    dots: ['#4ade80', '#a78bfa', '#fde047', '#38bdf8'],
    dotsLabel: '5 Waves · Mega Seeti · Power-ups',
    heroTitleHtml: 'Charge the cooker.<br /><span>Blast the aliens.</span>',
    heroPills: [
      { color: '#38bdf8', label: 'Tarp Shield', value: '+2' },
      { color: '#fbbf24', label: 'Chai Turbo', value: '2×' },
      { color: '#a78bfa', label: 'Triple Nozzle', value: '3×' },
      { color: '#fb7185', label: 'Seeti Wave', value: 'EMP' },
      { color: '#fde047', label: 'Mega Seeti', value: 'PIERCE', gold: true },
    ],
    playable: true,
    launchUrl: 'games/space-chowkidar/',
    art: ART.spaceChowkidar,
  },
  {
    id: 'ludo-3d',
    title: 'Ludo 3D',
    subtitle: 'Royal Courtyard Board',
    genre: 'Board',
    mode: '1–4 Players · 3D TS',
    description:
      'Tumble an ivory 3D die across a carved teak courtyard board. Cut rivals, guard the star squares, and race all four tokens home vs smart AI, Pass & Play, or friends online with an invite link.',
    dots: ['#ef4444', '#22c55e', '#eab308', '#3b82f6'],
    dotsLabel: '1–4P · Online Rooms · Smart AI · Pass & Play',
    heroTitleHtml: 'Roll the six.<br /><span>Rule the courtyard.</span>',
    heroPills: [
      { color: '#ef4444', label: '1P vs 3 AI', value: '3 SKILL' },
      { color: '#22c55e', label: 'Online Rooms', value: '2–4P' },
      { color: '#eab308', label: 'Star Safe', value: '8 TILES' },
      { color: '#3b82f6', label: '3D Ivory Die', value: 'PHYSICS', gold: true },
    ],
    playable: true,
    launchUrl: 'games/ludo-3d/',
    art: ART.ludo3d,
  },
  {
    id: 'saanp-seedhi',
    title: 'Saanp Seedhi 3D',
    subtitle: 'Snakes & Ladders',
    genre: 'Board',
    mode: '1–4 Players · 3D TS',
    description:
      'Snakes and ladders on a stone board in a lotus pond. Climb the ladders, slide down the snakes, and land exactly on 100 against bots, on one device, or with friends online.',
    dots: ['#f28a1a', '#7a5af0', '#e0325c', '#0f97b8'],
    dotsLabel: '1–4P · Online Rooms · Bots · One Device',
    heroTitleHtml: 'Climb the ladder.<br /><span>Mind the snake.</span>',
    heroPills: [
      { color: '#f28a1a', label: 'Online Rooms', value: '2–4P' },
      { color: '#7a5af0', label: 'Ladders', value: '8' },
      { color: '#e0325c', label: 'Snakes', value: '8' },
      { color: '#0f97b8', label: 'Finish on', value: '100', gold: true },
    ],
    playable: true,
    launchUrl: 'games/saanp-seedhi/',
    art: ART.saanpSeedhi,
  },
  {
    id: 'jungle-yatra',
    title: 'Jungle Yatra',
    subtitle: 'Saanp Seedhi Adventure',
    genre: 'Action',
    mode: 'Single-player · 2D TS',
    description:
      'Journey left to right across 100 jungle milestones! Climb bamboo shortcuts, roll lucky dice shrines, dodge cobras, monkeys, bears, crocs & tigers, and unleash Bansuri, Kavach & Vayu Dash powers.',
    dots: ['#34d399', '#fbbf24', '#38bdf8', '#fb7185'],
    dotsLabel: '100 Milestones · 5 Animals · 5 Powers',
    heroTitleHtml: 'Dodge the wild.<br /><span>Reach shrine 100.</span>',
    heroPills: [
      { color: '#34d399', label: 'Shortcuts', value: '7' },
      { color: '#fbbf24', label: 'Dice Shrines', value: '6' },
      { color: '#38bdf8', label: 'Powers', value: '5' },
      { color: '#fb7185', label: 'Finish on', value: '100', gold: true },
    ],
    playable: true,
    launchUrl: 'games/jungle-yatra/',
    art: ART.jungleYatra,
  },
  {
    id: 'prism-drop',
    title: 'Prism Drop',
    subtitle: 'Modern Arcade Tetris',
    genre: 'Puzzle',
    mode: 'Single-player · 2D TS',
    description:
      'A sleek, hyper-juicy modern Tetris with SRS wall-kicks, T-Spins, Overdrive fever saves, Blast/Laser/Wild prism gems, 40L Sprint, and 2-Minute Blitz.',
    dots: ['#22d3ee', '#a855f7', '#fde047', '#f472b6'],
    dotsLabel: '3 Modes · SRS · T-Spins · Overdrive',
    heroTitleHtml: 'Stack the prism.<br /><span>Trigger Overdrive.</span>',
    heroPills: [
      { color: '#22d3ee', label: 'SRS + 180°', value: 'KICKS' },
      { color: '#a855f7', label: 'T-Spins', value: 'B2B' },
      { color: '#f472b6', label: 'Power Gems', value: '3 TYPES' },
      { color: '#fde047', label: 'Overdrive', value: '2× SAVE', gold: true },
    ],
    playable: true,
    launchUrl: 'games/prism-drop/',
    art: ART.prismDrop,
  },
  {
    id: 'rakshak-zero',
    title: 'Rakshak Zero',
    subtitle: 'Neon Run & Gun',
    genre: 'Action',
    mode: 'Single-player · 2D TS',
    description:
      'A sleek neon-synthwave Contra-style run-and-gun shooter! Dash cyber skyways with 8-way aiming, grab the iconic S Spread Blaster & Laser, outrun the exploding plasma bridge, and shatter the Orbital Citadel Core.',
    dots: ['#22d3ee', '#f472b6', '#fde047', '#f43f5e'],
    dotsLabel: '8-Way Aim · Spread · Skybridge · Boss',
    heroTitleHtml: 'Grab the Spread.<br /><span>Breach the citadel.</span>',
    heroPills: [
      { color: '#f43f5e', label: 'Spread', value: '5-WAY' },
      { color: '#22d3ee', label: 'Laser', value: 'PIERCE' },
      { color: '#f472b6', label: 'Skybridge', value: 'BOOM' },
      { color: '#fde047', label: 'Konami Code', value: '30 LIVES', gold: true },
    ],
    playable: true,
    launchUrl: 'games/rakshak-zero/',
    art: ART.rakshakZero,
  },
];

// Always bring the latest playable games to the front:
// sort by optional `addedAt` date descending, falling back to reverse array order
// so appending a new game at the end of GAMES puts it first automatically.
const ORDERED_GAMES = GAMES.map((game, index) => ({
  game,
  index,
  stamp: game.addedAt ? Date.parse(game.addedAt) || 0 : 0,
}))
  .sort((a, b) => {
    if (a.game.playable !== b.game.playable) return a.game.playable ? -1 : 1;
    if (!a.game.playable) return a.index - b.index;
    if (b.stamp !== a.stamp) return b.stamp - a.stamp;
    return b.index - a.index;
  })
  .map((entry) => entry.game);

const GENRES = ['All', 'Board', 'Stealth', 'Arcade', 'Puzzle', 'Action', 'Strategy', 'Rhythm'];

let activeGenre = 'All';
let playableOnly = false;
let searchTerm = '';

const heroCard = document.getElementById('hero-card');
const heroCopy = document.getElementById('hero-copy');
const heroEyebrow = document.getElementById('hero-eyebrow');
const heroTitle = document.getElementById('hero-title');
const heroDesc = document.getElementById('hero-desc');
const heroShowcase = document.getElementById('hero-showcase');
const heroPlayLabel = document.getElementById('hero-play-label');
const heroTabLink = document.getElementById('hero-tab-link');
const heroDeck = document.getElementById('hero-deck');
const deckDots = document.getElementById('deck-dots');
const deckCaption = document.getElementById('deck-caption');
const deckPrevBtn = document.getElementById('deck-prev-btn');
const deckNextBtn = document.getElementById('deck-next-btn');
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

const FEATURED_IDS = ['kheera-chor', 'ludo-3d', 'saanp-seedhi'];
const featuredGames = FEATURED_IDS.map((id) => GAMES.find((g) => g.id === id && g.playable)).filter(Boolean);
const featuredGame = ORDERED_GAMES.find((g) => g.playable);
const AUTO_SCROLL_MS = 4200;
let activeDeckIndex = 0;
let deckBusy = false;
let copySwapTimer = 0;
let autoScrollTimer = 0;
let deckPaused = false;
let deckShuffleTimer = 0;
let deckDoneTimer = 0;

function stopAutoScroll() {
  clearInterval(autoScrollTimer);
  autoScrollTimer = 0;
}

function startAutoScroll() {
  stopAutoScroll();
  if (featuredGames.length < 2) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  autoScrollTimer = setInterval(() => {
    if (deckPaused || deckBusy || document.hidden || !playerModal.classList.contains('hidden')) return;
    advanceDeck(1, -1);
  }, AUTO_SCROLL_MS);
}

function restartAutoScroll() {
  if (!deckPaused) startAutoScroll();
}

function hexToRgba(hex, alpha) {
  const clean = (hex || '').replace('#', '');
  if (clean.length !== 6) return `rgba(34, 197, 94, ${alpha})`;
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function activeFeaturedGame() {
  return featuredGames[activeDeckIndex] || featuredGame;
}

function getDeckDepth(index) {
  const total = featuredGames.length;
  return (index - activeDeckIndex + total) % total;
}

function updateHeroCopy(game, animate = false) {
  if (!game) return;
  const apply = () => {
    const pills =
      game.heroPills ||
      (game.dots ? game.dots.map((color, i) => ({ color, label: i === 0 ? game.genre : game.mode, value: '' })) : []);
    const accentA = game.dots?.[0] || '#22c55e';
    const accentB = game.dots?.[2] || game.dots?.[1] || '#fbbf24';

    heroCard.style.setProperty('--hero-accent-1', hexToRgba(accentA, 0.22));
    heroCard.style.setProperty('--hero-accent-2', hexToRgba(accentB, 0.22));

    const isNewest = featuredGame && game.id === featuredGame.id;
    const rankLabel = isNewest ? 'LATEST' : 'FEATURED';
    heroEyebrow.innerHTML = `<span class="live-dot"></span><span>${rankLabel} · ${activeDeckIndex + 1} / ${featuredGames.length}</span>`;
    heroTitle.innerHTML = game.heroTitleHtml || `${game.title}.<br /><span>${game.subtitle}.</span>`;
    heroDesc.innerHTML = `Jump straight into <strong>${game.title}</strong> — ${game.description}`;
    heroShowcase.innerHTML = pills
      .map(
        (p) =>
          `<span class="veggie-pill${p.gold ? ' gold' : ''}"><i style="background:${p.color}"></i>${p.label}${
            p.value ? ` <b>${p.value}</b>` : ''
          }</span>`,
      )
      .join('');
    heroPlayLabel.textContent = `Play ${game.title}`;
    heroTabLink.href = game.launchUrl;
    deckCaption.textContent = `${activeDeckIndex + 1} of ${featuredGames.length} · ${game.title}`;
  };

  if (!animate) {
    apply();
    return;
  }
  clearTimeout(copySwapTimer);
  heroCopy.classList.add('is-swapping');
  copySwapTimer = setTimeout(() => {
    apply();
    requestAnimationFrame(() => {
      heroCopy.classList.remove('is-swapping');
    });
  }, 190);
}

function renderDeckDots() {
  deckDots.innerHTML = '';
  featuredGames.forEach((game, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.role = 'tab';
    dot.className = `deck-dot${i === activeDeckIndex ? ' active' : ''}`;
    dot.ariaSelected = i === activeDeckIndex ? 'true' : 'false';
    dot.ariaLabel = `Show ${game.title}`;
    dot.title = game.title;
    dot.addEventListener('click', () => selectDeckIndex(i));
    deckDots.appendChild(dot);
  });
}

function clearInlineCardStyles(card) {
  card.style.removeProperty('--tx');
  card.style.removeProperty('--ty');
  card.style.removeProperty('--rot');
  card.style.removeProperty('--sc');
  card.style.removeProperty('opacity');
  card.style.removeProperty('filter');
  card.querySelector('.deck-swipe-badge.next')?.style.setProperty('opacity', '0');
  card.querySelector('.deck-swipe-badge.prev')?.style.setProperty('opacity', '0');
}

function syncDeckDepths() {
  heroDeck.querySelectorAll('.deck-card').forEach((card) => {
    const idx = Number(card.dataset.index);
    const depth = getDeckDepth(idx);
    card.dataset.depth = String(depth);
    card.setAttribute('aria-hidden', depth === 0 ? 'false' : 'true');
    const playBtn = card.querySelector('.deck-card-play');
    if (playBtn) playBtn.tabIndex = depth === 0 ? 0 : -1;
    clearInlineCardStyles(card);
  });
  deckDots.querySelectorAll('.deck-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === activeDeckIndex);
    dot.ariaSelected = i === activeDeckIndex ? 'true' : 'false';
  });
}

function advanceDeck(step, flungDir = null) {
  if (deckBusy || featuredGames.length < 2) return;
  const total = featuredGames.length;
  const outIndex = activeDeckIndex;
  const nextIndex = (activeDeckIndex + step + total) % total;
  const outCard = heroDeck.querySelector(`.deck-card[data-index="${outIndex}"]`);
  const dir = flungDir ?? (step > 0 ? -1 : 1);
  const isCompact = window.innerWidth <= 1024;
  const frontX = isCompact ? -54 : -56;

  deckBusy = true;
  clearTimeout(deckShuffleTimer);
  clearTimeout(deckDoneTimer);
  activeDeckIndex = nextIndex;
  updateHeroCopy(activeFeaturedGame(), true);

  if (outCard) {
    outCard.classList.remove('is-dragging');
    outCard.classList.add('is-leaving');
    // Phase 1: arc smoothly out to the side while staying visible.
    outCard.style.setProperty('--tx', `${frontX + dir * 64}%`);
    outCard.style.setProperty('--ty', '-57%');
    outCard.style.setProperty('--rot', `${dir * 12}deg`);
    outCard.style.setProperty('--sc', '0.92');
    outCard.style.filter = 'brightness(0.86)';
    outCard.querySelector('.deck-swipe-badge.next')?.style.setProperty('opacity', '0');
    outCard.querySelector('.deck-swipe-badge.prev')?.style.setProperty('opacity', '0');
  }

  // Slide the other two cards forward continuously underneath.
  heroDeck.querySelectorAll('.deck-card').forEach((card) => {
    const idx = Number(card.dataset.index);
    if (idx === outIndex) return;
    card.dataset.depth = String(getDeckDepth(idx));
    card.setAttribute('aria-hidden', idx === nextIndex ? 'false' : 'true');
    const playBtn = card.querySelector('.deck-card-play');
    if (playBtn) playBtn.tabIndex = idx === nextIndex ? 0 : -1;
    clearInlineCardStyles(card);
  });
  deckDots.querySelectorAll('.deck-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === activeDeckIndex);
    dot.ariaSelected = i === activeDeckIndex ? 'true' : 'false';
  });

  // Phase 2: tuck the departing card cleanly behind the stack with a continuous ease-in.
  deckShuffleTimer = setTimeout(() => {
    if (outCard) {
      outCard.classList.remove('is-leaving');
      outCard.dataset.depth = String(getDeckDepth(outIndex));
      outCard.setAttribute('aria-hidden', 'true');
      const playBtn = outCard.querySelector('.deck-card-play');
      if (playBtn) playBtn.tabIndex = -1;
      clearInlineCardStyles(outCard);
    }
  }, 260);

  deckDoneTimer = setTimeout(() => {
    deckBusy = false;
  }, 660);
}

function selectDeckIndex(targetIndex) {
  if (deckBusy || targetIndex === activeDeckIndex) return;
  const total = featuredGames.length;
  const forward = (targetIndex - activeDeckIndex + total) % total;
  if (forward === 1) {
    advanceDeck(1, -1);
  } else if (forward === total - 1) {
    advanceDeck(-1, 1);
  } else {
    activeDeckIndex = targetIndex;
    updateHeroCopy(activeFeaturedGame(), true);
    syncDeckDepths();
  }
  restartAutoScroll();
}

function buildFeaturedDeck() {
  if (!featuredGames.length) return;
  heroDeck.innerHTML = '';

  const dragState = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    sampleX: 0,
    sampleT: 0,
    vx: 0,
    dx: 0,
    dy: 0,
    moved: false,
    card: null,
  };

  featuredGames.forEach((game, index) => {
    const card = document.createElement('article');
    card.className = 'deck-card';
    card.dataset.index = String(index);
    card.style.setProperty('--card-glow', hexToRgba(game.dots?.[0] || '#22c55e', 0.3));

    const isNewest = featuredGame && game.id === featuredGame.id;
    const badgeText = isNewest ? 'Latest' : index === 0 ? 'Featured' : 'Live';
    card.innerHTML = `
      <div class="deck-card-art">
        <span class="deck-card-rank">${isNewest || index === 0 ? '<span class="live-dot"></span>' : ''}${badgeText}</span>
        <span class="deck-swipe-badge next">Next →</span>
        <span class="deck-swipe-badge prev">← Prev</span>
        ${game.art}
      </div>
      <div class="deck-card-body">
        <div class="deck-card-meta">
          <small>${game.genre} · ${game.mode}</small>
          <strong>${game.title}</strong>
          <span>${game.subtitle}</span>
        </div>
        <button class="deck-card-play" type="button" aria-label="Play ${game.title}">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
            <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
          </svg>
        </button>
      </div>
    `;

    card.querySelector('.deck-card-play').addEventListener('click', (e) => {
      e.stopPropagation();
      if (getDeckDepth(index) !== 0) {
        selectDeckIndex(index);
        return;
      }
      openPlayer(game);
    });

    card.addEventListener('click', () => {
      if (dragState.moved) return;
      if (getDeckDepth(index) !== 0) {
        selectDeckIndex(index);
      }
    });

    card.addEventListener('pointerdown', (e) => {
      if (deckBusy || getDeckDepth(index) !== 0) return;
      if (e.target.closest('.deck-card-play')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const now = performance.now();
      dragState.active = true;
      deckPaused = true;
      dragState.pointerId = e.pointerId;
      dragState.startX = e.clientX;
      dragState.startY = e.clientY;
      dragState.sampleX = e.clientX;
      dragState.sampleT = now;
      dragState.vx = 0;
      dragState.dx = 0;
      dragState.dy = 0;
      dragState.moved = false;
      dragState.card = card;
      card.classList.add('is-dragging');
      heroDeck.classList.add('is-dragging-deck');
      card.setPointerCapture?.(e.pointerId);
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragState.active || dragState.pointerId !== e.pointerId || dragState.card !== card) return;
      const now = performance.now();
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const dt = now - dragState.sampleT;
      if (dt >= 16) {
        dragState.vx = (e.clientX - dragState.sampleX) / dt;
        dragState.sampleX = e.clientX;
        dragState.sampleT = now;
      }
      dragState.dx = dx;
      dragState.dy = dy;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        dragState.moved = true;
      }

      const isCompact = window.innerWidth <= 1024;
      const isMobile = window.innerWidth <= 680;
      const frontX = isCompact ? -54 : -56;
      const progress = Math.min(1, Math.abs(dx) / 140);
      const pxOffset = dx * 0.95;
      const pyOffset = dy * 0.24;
      const rot = Math.max(-16, Math.min(16, dx * 0.055));

      card.style.setProperty('--tx', `calc(${frontX}% + ${pxOffset}px)`);
      card.style.setProperty('--ty', `calc(-52% + ${pyOffset}px)`);
      card.style.setProperty('--rot', `${rot}deg`);
      card.style.setProperty('--sc', `${1 - progress * 0.03}`);

      const nextBadge = card.querySelector('.deck-swipe-badge.next');
      const prevBadge = card.querySelector('.deck-swipe-badge.prev');
      if (nextBadge) nextBadge.style.opacity = dx < -18 ? String(Math.min(1, (-dx - 18) / 70)) : '0';
      if (prevBadge) prevBadge.style.opacity = dx > 18 ? String(Math.min(1, (dx - 18) / 70)) : '0';

      // Gently lift the cards underneath in sync with drag progress.
      const back1 = heroDeck.querySelector(`.deck-card[data-depth="1"]`);
      const back2 = heroDeck.querySelector(`.deck-card[data-depth="2"]`);
      const b1X = isMobile ? -45 : -44;
      const b2X = isMobile ? -36 : isCompact ? -35 : -34;
      const b1Rot = isMobile ? 4.5 : 5.5;
      const b2Rot = isMobile ? 9.5 : 11.5;
      if (back1) {
        back1.style.setProperty('--tx', `${b1X + progress * (frontX - b1X)}%`);
        back1.style.setProperty('--ty', `${-47 - progress * 5}%`);
        back1.style.setProperty('--rot', `${b1Rot - progress * (b1Rot + (isMobile ? 0.6 : 1))}deg`);
        back1.style.setProperty('--sc', `${0.935 + progress * 0.065}`);
        back1.style.opacity = String(0.92 + progress * 0.08);
      }
      if (back2) {
        back2.style.setProperty('--tx', `${b2X + progress * (b1X - b2X)}%`);
        back2.style.setProperty('--ty', `${-42 - progress * 5}%`);
        back2.style.setProperty('--rot', `${b2Rot - progress * (b2Rot - b1Rot)}deg`);
        back2.style.setProperty('--sc', `${0.87 + progress * 0.065}`);
        back2.style.opacity = String(0.78 + progress * 0.14);
      }
    });

    const finishDrag = (e) => {
      if (!dragState.active || dragState.pointerId !== e.pointerId || dragState.card !== card) return;
      const dx = dragState.dx;
      const velocity = dragState.vx;
      dragState.active = false;
      dragState.pointerId = null;
      dragState.card = null;
      card.classList.remove('is-dragging');
      heroDeck.classList.remove('is-dragging-deck');
      card.releasePointerCapture?.(e.pointerId);

      const shouldSwipe = Math.abs(dx) > 78 || (Math.abs(dx) > 28 && Math.abs(velocity) > 0.35);
      if (shouldSwipe) {
        const dir = dx < 0 ? -1 : 1;
        advanceDeck(dir < 0 ? 1 : -1, dir);
      } else {
        syncDeckDepths();
      }
      deckPaused = heroCard.matches(':hover');
      restartAutoScroll();
      setTimeout(() => {
        dragState.moved = false;
      }, 0);
    };

    card.addEventListener('pointerup', finishDrag);
    card.addEventListener('pointercancel', finishDrag);
    heroDeck.appendChild(card);
  });

  renderDeckDots();
  updateHeroCopy(activeFeaturedGame(), false);
  syncDeckDepths();
}

buildFeaturedDeck();
startAutoScroll();
heroCard.addEventListener('pointerenter', () => {
  deckPaused = true;
});
heroCard.addEventListener('pointerleave', () => {
  deckPaused = false;
  restartAutoScroll();
});
deckPrevBtn.addEventListener('click', () => {
  advanceDeck(-1, 1);
  restartAutoScroll();
});
deckNextBtn.addEventListener('click', () => {
  advanceDeck(1, -1);
  restartAutoScroll();
});
heroDeck.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    advanceDeck(-1, 1);
    restartAutoScroll();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    advanceDeck(1, -1);
    restartAutoScroll();
  }
});

// Play counts are kept in this browser only; there is no shared server-side counter.
const PLAYS_KEY = 'khelbox:plays';

function readPlays() {
  try {
    return JSON.parse(localStorage.getItem(PLAYS_KEY)) || {};
  } catch {
    return {};
  }
}

function playsLabel(id) {
  const n = readPlays()[id] || 0;
  return `Played ${n} ${n === 1 ? 'time' : 'times'} on this device`;
}

function recordPlay(id) {
  const plays = readPlays();
  plays[id] = (plays[id] || 0) + 1;
  try {
    localStorage.setItem(PLAYS_KEY, JSON.stringify(plays));
  } catch {
    return; // storage blocked: keep the game playable
  }
  // Update the text in place: re-rendering would detach a clicked link before it opens.
  const el = document.querySelector(`[data-plays="${id}"]`);
  if (el) el.textContent = playsLabel(id);
}

// An open game is its own browser history entry (/#game-id), so the phone's Back button returns to
// the hub instead of leaving the site.
function openPlayer(game) {
  if (!game || !game.playable) return;
  recordPlay(game.id);
  history.pushState({ player: game.id }, '', `#${game.id}`);
  showPlayer(game);
}

// Replacing the address inside the frame keeps the game's pages out of the history.
function setFrame(url) {
  gameIframe.contentWindow.location.replace(new URL(url, location.href).href);
}

function showPlayer(game) {
  playerGameTitle.textContent = game.title;
  playerGameSub.textContent = game.subtitle;
  newtabPlayerLink.href = game.launchUrl;
  setFrame(game.launchUrl);
  playerModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePlayer() {
  history.back(); // popstate hides the player
}

function hidePlayer() {
  if (playerModal.classList.contains('hidden')) return;
  playerModal.classList.add('hidden');
  setFrame('about:blank');
  document.body.style.overflow = '';
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

document.getElementById('hero-play-btn').addEventListener('click', () => {
  openPlayer(activeFeaturedGame());
});

const playableById = (id) => GAMES.find((g) => g.id === id && g.playable);

window.addEventListener('popstate', () => {
  const game = playableById(history.state?.player);
  if (game) showPlayer(game);
  else hidePlayer();
});

heroTabLink.addEventListener('click', () => recordPlay(activeFeaturedGame().id));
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
  const filtered = ORDERED_GAMES.filter((game) => {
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
    const isLatest = featuredGame && game.id === featuredGame.id;
    const card = document.createElement('article');
    card.className = `game-card ${game.playable ? 'playable' : 'disabled'}`;
    if (!game.playable) {
      card.setAttribute('aria-disabled', 'true');
    }

    const badgeHtml = game.playable
      ? `<span class="card-badge live"><span class="live-dot"></span>${isLatest ? 'New' : 'Live'}</span>`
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
        ${game.playable ? `<p class="card-plays" data-plays="${game.id}">${playsLabel(game.id)}</p>` : ''}
        <div class="card-actions">${actionsHtml}</div>
      </div>
    `;

    if (game.playable) {
      card.querySelector(`[data-play="${game.id}"]`).addEventListener('click', () => {
        openPlayer(game);
      });
      card.querySelector('.tab-icon-btn').addEventListener('click', () => recordPlay(game.id));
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

// Reloading the page, or arriving with a /#game-id link, opens that game.
const reopened = playableById(history.state?.player);
const linked = playableById(location.hash.slice(1));
if (reopened) {
  showPlayer(reopened);
} else if (linked) {
  history.replaceState(null, '', location.pathname + location.search); // Back leads to the hub
  openPlayer(linked);
}
