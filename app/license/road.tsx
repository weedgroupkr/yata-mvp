export function Road() {
  return <svg viewBox="0 0 510 278" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false" fill="none">
    <defs>
      <path id="license-road" d="M112 323C108 250 235 282 235 207C235 139 93 188 93 114C93 31 336 57 354 111S264 183 345 214Q410 239 553 158"/>
      <g id="license-tree">
        <ellipse cy="10" cx="4" rx="14" ry="6" fill="#145858" opacity=".09"/>
        <path d="M0 13v-24" stroke="#245256" strokeWidth="3" strokeLinecap="round"/>
        <path d="M0-39C-9-39-16-12-14-6S-6 0 0 0C8 0 14-3 14-9S8-39 0-39" fill="currentColor"/>
        <path d="M0-26v20L-6-14M0-17l5-5" stroke="#fcf6db" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round"/>
      </g>
    </defs>
    <circle cx="265" cy="133" r="116" fill="#ffddbd"/>
    <path d="M47 140C29 116 20 57 82 30S201 26 250 47C306 70 366 26 415 48S444 161 503 168V278H41C12 210 66 171 47 140" fill="#e2ecd9"/>
    <g strokeLinecap="round">
      <use href="#license-road" stroke="#fffdfa" strokeWidth="62"/>
      <use href="#license-road" stroke="#245259" strokeWidth="51"/>
      <use href="#license-road" stroke="#fff6de" strokeWidth="3.4" strokeDasharray="12 14"/>
    </g>
    <use href="#license-tree" transform="translate(48 199)" color="#2c8b78"/>
    <use href="#license-tree" transform="translate(78 217) scale(.72)" color="#81b075"/>
    <use href="#license-tree" transform="translate(411 159) scale(1.1)" color="#327c72"/>
    <use href="#license-tree" transform="translate(446 163) scale(.75)" color="#8ab284"/>
    <use href="#license-tree" transform="translate(298 256) scale(.78)" color="#2c8b78"/>
    <g transform="translate(212 63) rotate(3)">
      <rect x="-33" y="-12" width="74" height="38" rx="14" fill="#112a30" opacity=".28"/>
      <rect x="-36" y="-19" width="72" height="38" rx="12" fill="#ff5924" stroke="#ba3306" strokeWidth="2"/>
      <path d="M5-16 18-13Q23 0 18 13L5 16Q10 0 5-16M-17-15-25-12Q-29 0-25 12L-17 15Z" fill="#102e39"/>
      <path d="M12-10Q15 0 12 10" stroke="#568a90" strokeWidth="2.5"/>
      <path d="M-14-15H3M-14 15H3" stroke="#702e21" strokeWidth="3"/>
      <rect x="-15" y="-11" width="19" height="22" rx="3" fill="#ff8144"/>
      <path d="M31-12v5m0 14v5" stroke="#fffbd6" strokeWidth="4" strokeLinecap="round"/>
      <path d="M9-19v-4M9 19v4" stroke="#ff5624" strokeWidth="5" strokeLinecap="round"/>
    </g>
    <g transform="translate(104 204)">
      <ellipse cx="0" cy="15" rx="16" ry="5" fill="#2b5540" opacity=".15"/>
      <path d="M0 14c-4-6-19-19-19-32a19 19 0 0 1 38 0C19-5 4 8 0 14" fill="#f24b12" stroke="white" strokeWidth="3"/>
      <circle cy="-18" r="7" fill="white"/>
    </g>
    <g transform="translate(415 50)">
      <path d="M0 51V-20" stroke="#142d34" strokeWidth="5" strokeLinecap="round"/>
      <path d="M2-18h42V12H2" fill="#fff"/>
      <path d="M2-18h10v10H2zm20 0h10v10H22zM12-8h10V2H12zm20 0h12V2H32zM2 2h10v10H2zm20 0h10v10H22z" fill="#193e43"/>
    </g>
    <g transform="translate(295 123)">
      <path d="M0 0v45" stroke="#587875" strokeWidth="5"/>
      <circle r="19" fill="#fff" stroke="#df4818" strokeWidth="5"/>
      <path d="M-10 0H10M2-8l8 8-8 8" stroke="#1b4449" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
  </svg>
}
