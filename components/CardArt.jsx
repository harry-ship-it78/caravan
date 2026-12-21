import React from 'react';

// ---------------------------------------------------------------------------
// Vector card art. Everything is drawn in a 250 x 350 viewBox and scaled by CSS.
// Suit shapes and shared gradients live in <CardDefs/>, rendered once per page.
// ---------------------------------------------------------------------------

const SUIT_PATHS = {
  hearts:
    'M50 93 C 22 72, 3 54, 3 32 C 3 14, 16 4, 30 4 C 40 4, 47 10, 50 19 C 53 10, 60 4, 70 4 C 84 4, 97 14, 97 32 C 97 54, 78 72, 50 93 Z',
  diamonds:
    'M50 2 C 61 21, 75 37, 92 50 C 75 63, 61 79, 50 98 C 39 79, 25 63, 8 50 C 25 37, 39 21, 50 2 Z',
  spades:
    'M50 3 C 63 22, 96 39, 96 62 C 96 77, 85 86, 72 86 C 64 86, 57 82, 53 76 C 54 86, 58 92, 67 97 L 33 97 C 42 92, 46 86, 47 76 C 43 82, 36 86, 28 86 C 15 86, 4 77, 4 62 C 4 39, 37 22, 50 3 Z',
};

export function CardDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ink-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b82c20" />
          <stop offset="1" stopColor="#7e1710" />
        </linearGradient>
        <linearGradient id="ink-black" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b241d" />
          <stop offset="1" stopColor="#120e0b" />
        </linearGradient>
        <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9a557" />
          <stop offset="1" stopColor="#a8843a" />
        </linearGradient>
        <linearGradient id="back-field" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d4a46" />
          <stop offset="1" stopColor="#0e2b29" />
        </linearGradient>
        <pattern id="back-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 L0 10" stroke="#d8b862" strokeOpacity="0.13" strokeWidth="2" />
        </pattern>

        <symbol id="suit-hearts" viewBox="0 0 100 100"><path d={SUIT_PATHS.hearts} /></symbol>
        <symbol id="suit-diamonds" viewBox="0 0 100 100"><path d={SUIT_PATHS.diamonds} /></symbol>
        <symbol id="suit-spades" viewBox="0 0 100 100"><path d={SUIT_PATHS.spades} /></symbol>
        <symbol id="suit-clubs" viewBox="0 0 100 100">
          <circle cx="50" cy="27" r="21" />
          <circle cx="26" cy="58" r="21" />
          <circle cx="74" cy="58" r="21" />
          <path d="M40 40 L60 40 L62 62 L38 62 Z" />
          <path d="M47 58 C 46 77, 40 89, 31 97 L 69 97 C 60 89, 54 77, 53 58 Z" />
        </symbol>
      </defs>
    </svg>
  );
}

const inkFor = (card) => (card.color === 'red' ? 'url(#ink-red)' : 'url(#ink-black)');

function Pip({ suit, x, y, size, flip = false, fill }) {
  const h = size / 2;
  return (
    <use
      href={`#suit-${suit}`}
      x={x - h}
      y={y - h}
      width={size}
      height={size}
      fill={fill}
      transform={flip ? `rotate(180 ${x} ${y})` : undefined}
    />
  );
}

// Standard pip layouts (column x, row y) inside the 250 x 350 card.
const L = 82, C = 125, R = 168;
const PIP_LAYOUTS = {
  2: [[C, 84], [C, 266]],
  3: [[C, 84], [C, 175], [C, 266]],
  4: [[L, 84], [R, 84], [L, 266], [R, 266]],
  5: [[L, 84], [R, 84], [C, 175], [L, 266], [R, 266]],
  6: [[L, 84], [R, 84], [L, 175], [R, 175], [L, 266], [R, 266]],
  7: [[L, 84], [R, 84], [C, 130], [L, 175], [R, 175], [L, 266], [R, 266]],
  8: [[L, 84], [R, 84], [C, 130], [L, 175], [R, 175], [C, 220], [L, 266], [R, 266]],
  9: [[L, 84], [R, 84], [L, 145], [R, 145], [C, 175], [L, 205], [R, 205], [L, 266], [R, 266]],
  10: [[L, 84], [R, 84], [C, 114], [L, 145], [R, 145], [L, 205], [R, 205], [C, 236], [L, 266], [R, 266]],
};

function Index({ card, fill }) {
  return (
    <g>
      <text x="30" y="52" textAnchor="middle" className="card-index" fill={fill}
        textLength={card.rank === '10' ? 42 : undefined} lengthAdjust="spacingAndGlyphs">
        {card.rank}
      </text>
      <Pip suit={card.suit} x={30} y={72} size={24} fill={fill} />
    </g>
  );
}

// ---- Court emblems (drawn in a local 120 x 100 box, centred on 60,50) ----

function OutlawEmblem({ ink, suit }) {
  return (
    <g>
      {/* bandana */}
      <path d="M26 70 C 40 76, 80 76, 94 70 L 60 100 Z" fill={ink} opacity="0.92" />
      <path d="M26 70 C 40 76, 80 76, 94 70" fill="none" stroke="url(#brass)" strokeWidth="2.5" />
      {/* hat crown */}
      <path d="M30 52 C 28 32, 32 12, 45 8 C 53 6, 56 14, 60 14 C 64 14, 67 6, 75 8 C 88 12, 92 32, 90 52 Z" fill={ink} />
      {/* band */}
      <path d="M30 43 L 90 43 L 90.5 51 L 29.5 51 Z" fill="url(#brass)" />
      {/* brim */}
      <path d="M0 54 C 16 68, 104 68, 120 54 C 112 47, 98 49, 90 51 L 30 51 C 22 49, 8 47, 0 54 Z" fill={ink} />
      <path d="M0 54 C 16 68, 104 68, 120 54" fill="none" stroke="url(#brass)" strokeWidth="1.6" opacity="0.8" />
      <Pip suit={suit} x={60} y={84} size={12} fill="url(#brass)" />
    </g>
  );
}

function FanEmblem({ ink, suit }) {
  const cx = 60, cy = 92, r = 78;
  const a0 = (-160 * Math.PI) / 180, a1 = (-20 * Math.PI) / 180;
  const pt = (a, rr = r) => `${cx + rr * Math.cos(a)} ${cy + rr * Math.sin(a)}`;
  const ribs = [];
  const scallops = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    ribs.push(<path key={`r${i}`} d={`M${cx} ${cy} L${pt(a)}`} stroke="url(#brass)" strokeWidth="1.6" />);
    if (i < n) {
      const am = a0 + ((a1 - a0) * (i + 0.5)) / n;
      scallops.push(
        <circle key={`s${i}`} cx={cx + (r - 1) * Math.cos(am)} cy={cy + (r - 1) * Math.sin(am)} r="8" fill={ink} />
      );
    }
  }
  return (
    <g>
      {scallops}
      <path d={`M${cx} ${cy} L${pt(a0)} A ${r} ${r} 0 0 1 ${pt(a1)} Z`} fill={ink} />
      <path d={`M${pt(a0, r - 16)} A ${r - 16} ${r - 16} 0 0 1 ${pt(a1, r - 16)}`} fill="none" stroke="url(#brass)" strokeWidth="2" opacity="0.7" />
      {ribs}
      <circle cx={cx} cy={cy} r="11" fill="url(#brass)" />
      <Pip suit={suit} x={cx} y={cy} size={12} fill={ink} />
    </g>
  );
}

function CrownEmblem({ ink, suit }) {
  return (
    <g>
      <path d="M14 82 L 6 26 L 36 52 L 60 10 L 84 52 L 114 26 L 106 82 Z" fill={ink} />
      <rect x="12" y="78" width="96" height="16" rx="2" fill="url(#brass)" />
      <circle cx="6" cy="24" r="6" fill="url(#brass)" />
      <circle cx="60" cy="8" r="7" fill="url(#brass)" />
      <circle cx="114" cy="24" r="6" fill="url(#brass)" />
      <circle cx="60" cy="56" r="13" fill="url(#brass)" />
      <Pip suit={suit} x={60} y={56} size={15} fill={ink} />
      <circle cx="30" cy="86" r="3" fill={ink} />
      <circle cx="90" cy="86" r="3" fill={ink} />
    </g>
  );
}

const COURT = {
  J: { Emblem: OutlawEmblem },
  Q: { Emblem: FanEmblem },
  K: { Emblem: CrownEmblem },
};

function CourtArt({ card }) {
  const ink = inkFor(card);
  const { Emblem } = COURT[card.rank];
  const half = (
    <g>
      <g transform="translate(65 62)"><Emblem ink={ink} suit={card.suit} /></g>
    </g>
  );
  return (
    <g>
      <defs>
        <clipPath id={`court-clip-${card.id}`}>
          <rect x="50" y="34" width="150" height="282" rx="6" />
        </clipPath>
      </defs>
      <g clipPath={`url(#court-clip-${card.id})`}>
        <rect x="50" y="34" width="150" height="282" fill="#e6d8b6" />
        {half}
        <g transform="rotate(180 125 175)">{half}</g>
        <path d="M50 175 L200 175" stroke={ink} strokeWidth="1.5" opacity="0.5" />
      </g>
      <rect x="50" y="34" width="150" height="282" rx="6" fill="none" stroke="url(#brass)" strokeWidth="4" />
      <rect x="56" y="40" width="138" height="270" rx="4" fill="none" stroke={ink} strokeWidth="1.2" />
    </g>
  );
}

function AceArt({ card }) {
  const ink = inkFor(card);
  return (
    <g>
      <Pip suit={card.suit} x={125} y={175} size={104} fill={ink} />
    </g>
  );
}

export function CardFaceSVG({ card }) {
  const ink = inkFor(card);
  const n = card.rank === 'A' ? 1 : parseInt(card.rank, 10);
  let body = null;
  if (card.rank === 'A') body = <AceArt card={card} />;
  else if (COURT[card.rank]) body = <CourtArt card={card} />;
  else {
    body = PIP_LAYOUTS[n].map(([x, y], i) => (
      <Pip key={i} suit={card.suit} x={x} y={y} size={50} flip={y > 175} fill={ink} />
    ));
  }
  return (
    <svg className="card-svg" viewBox="0 0 250 350" aria-hidden="true">
      <rect x="9" y="9" width="232" height="332" rx="14" fill="none" stroke={ink} strokeOpacity="0.18" strokeWidth="1.5" />
      {body}
      <Index card={card} fill={ink} />
      <g transform="rotate(180 125 175)"><Index card={card} fill={ink} /></g>
    </svg>
  );
}

export function CardBackSVG() {
  const spokes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spokes.push(
      <path key={i} d={`M${125 + 12 * Math.cos(a)} ${175 + 12 * Math.sin(a)} L${125 + 46 * Math.cos(a)} ${175 + 46 * Math.sin(a)}`}
        stroke="url(#brass)" strokeWidth="5" strokeLinecap="round" />
    );
  }
  return (
    <svg className="card-svg" viewBox="0 0 250 350" aria-hidden="true">
      <rect x="0" y="0" width="250" height="350" rx="16" fill="url(#back-field)" />
      <rect x="0" y="0" width="250" height="350" rx="16" fill="url(#back-hatch)" />
      <rect x="12" y="12" width="226" height="326" rx="10" fill="none" stroke="url(#brass)" strokeWidth="3" />
      <rect x="20" y="20" width="210" height="310" rx="7" fill="none" stroke="url(#brass)" strokeWidth="1" opacity="0.7" />
      <circle cx="125" cy="175" r="66" fill="#0e2b29" stroke="url(#brass)" strokeWidth="2" />
      <circle cx="125" cy="175" r="54" fill="none" stroke="url(#brass)" strokeWidth="7" />
      {spokes}
      <circle cx="125" cy="175" r="13" fill="url(#brass)" />
      <circle cx="125" cy="175" r="5" fill="#0e2b29" />
    </svg>
  );
}

// Card shell: paper texture + vector ink.
export function Card({ card, faceDown = false, className = '', style, ...rest }) {
  if (faceDown) {
    return (
      <div className={`card back ${className}`} style={style} {...rest}>
        <CardBackSVG />
      </div>
    );
  }
  return (
    <div className={`card ${card.color} ${className}`} style={style} {...rest}>
      <CardFaceSVG card={card} />
    </div>
  );
}
