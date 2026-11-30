/** Ilustrações próprias da marca (SVG inline, cores da paleta). */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 420" className={className} role="img" aria-label="Livro aberto com uma planta crescendo e um relógio, representando tempo devolvido ao professor">
      <defs>
        <linearGradient id="hi-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFB04D" /><stop offset="1" stopColor="#FF7A00" /></linearGradient>
        <linearGradient id="hi-page" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#F3F5FA" /></linearGradient>
      </defs>
      <circle cx="250" cy="215" r="170" fill="#FFF2E5" />
      <circle cx="250" cy="215" r="120" fill="#FFE2C4" opacity=".6" />
      {/* folhas soltas */}
      <g transform="rotate(-12 110 120)"><rect x="70" y="70" width="86" height="112" rx="8" fill="url(#hi-page)" stroke="#E6E9EF" />
        {[92, 106, 120, 134, 148].map((y) => <rect key={y} x="84" y={y} width={y === 148 ? 34 : 58} height="5" rx="2.5" fill="#D6E1F0" />)}
        <rect x="84" y="80" width="30" height="6" rx="3" fill="#FF7A00" /></g>
      <g transform="rotate(10 395 150)"><rect x="352" y="96" width="82" height="106" rx="8" fill="url(#hi-page)" stroke="#E6E9EF" />
        <circle cx="372" cy="122" r="7" fill="none" stroke="#0B2D5B" strokeWidth="2.5" /><path d="M368 122l3 3 6-6" stroke="#FF7A00" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {[118, 140, 158, 176].map((y) => <rect key={y} x={y === 118 ? 386 : 366} y={y} width={y === 118 ? 36 : 54} height="5" rx="2.5" fill="#D6E1F0" />)}</g>
      {/* livro */}
      <path d="M110 300c45-22 95-22 140 6 45-28 95-28 140-6v26c-45-20-95-20-140 8-45-28-95-28-140-8z" fill="#0B2D5B" />
      <path d="M122 292c40-18 84-17 128 8V170c-44-26-88-26-128-8z" fill="#fff" />
      <path d="M378 292c-40-18-84-17-128 8V170c44-26 88-26 128-8z" fill="#F7F8FB" />
      {[190, 208, 226, 244].map((y, i) => <g key={y}><path d={`M140 ${y + 4}c26-10 55-9 92 4`} stroke="#D6E1F0" strokeWidth="4" fill="none" strokeLinecap="round" opacity={i === 3 ? 0 : 1} /><path d={`M268 ${y + 8}c34-13 66-14 92-4`} stroke="#D6E1F0" strokeWidth="4" fill="none" strokeLinecap="round" /></g>)}
      {/* planta */}
      <path d="M250 300V180" stroke="#FF7A00" strokeWidth="7" strokeLinecap="round" />
      <path d="M250 230c-6-38-36-62-78-62 2 42 32 66 78 62z" fill="url(#hi-leaf)" />
      <path d="M250 214c6-38 36-62 78-62-2 42-32 66-78 62z" fill="url(#hi-leaf)" />
      <path d="M250 150c-18-20-20-44 0-68 20 24 18 48 0 68z" fill="#FF7A00" />
      <path d="M250 138c-6-8-6-18 0-28 6 10 6 20 0 28z" fill="#FFF2E5" />
      {/* relógio */}
      <g transform="translate(384 296)"><circle r="40" fill="#fff" stroke="#0B2D5B" strokeWidth="6" /><circle r="3.5" fill="#0B2D5B" />
        <path d="M0 0V-24M0 0l16 10" stroke="#0B2D5B" strokeWidth="5" strokeLinecap="round" />
        <path d="M-30 -42a52 52 0 0 1 60 0" stroke="#FF7A00" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M24 -48l8 6-9 4" stroke="#FF7A00" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
      {/* brilhos */}
      {[[96, 260, 7], [420, 74, 6], [178, 72, 5]].map(([x, y, r], i) => <path key={i} d={`M${x} ${y - r * 2}q2 ${r * 2 - 2} ${r * 2} ${r * 2}q-${r * 2 - 2} 2 -${r * 2} ${r * 2}q-2 -${r * 2 - 2} -${r * 2} -${r * 2}q${r * 2 - 2} -2 ${r * 2} -${r * 2}z`} fill="#FF7A00" opacity=".55" />)}
    </svg>
  );
}

export function EmptyIllustration({ className = "h-28 w-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <circle cx="60" cy="62" r="50" fill="#FFF2E5" />
      <rect x="34" y="30" width="46" height="60" rx="6" fill="#fff" stroke="#D6E1F0" strokeWidth="2" />
      <rect x="42" y="42" width="22" height="4" rx="2" fill="#FF7A00" />
      {[52, 60, 68].map((y) => <rect key={y} x="42" y={y} width="30" height="3.5" rx="1.75" fill="#D6E1F0" />)}
      <circle cx="80" cy="80" r="14" fill="#0B2D5B" /><path d="M75 80h10M80 75v10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function TimeBackIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 160" className={className} aria-hidden>
      <circle cx="110" cy="84" r="70" fill="#FFF2E5" />
      <path d="M50 120h120" stroke="#0B2D5B" strokeWidth="5" strokeLinecap="round" />
      <rect x="70" y="86" width="40" height="34" rx="6" fill="#0B2D5B" /><path d="M110 96h8a8 8 0 0 1 0 16h-8" stroke="#0B2D5B" strokeWidth="5" fill="none" />
      <path d="M80 76c0-8 6-8 6-16M92 76c0-8 6-8 6-16" stroke="#FF7A00" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="150" cy="70" r="22" fill="#fff" stroke="#0B2D5B" strokeWidth="4" /><path d="M150 70V56M150 70l9 6" stroke="#FF7A00" strokeWidth="4" strokeLinecap="round" />
      <path d="M124 118c6-14 14-22 26-26" stroke="#FF7A00" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M150 112c-4-10 0-18 10-22-2 10-4 16-10 22z" fill="#FF7A00" />
    </svg>
  );
}
