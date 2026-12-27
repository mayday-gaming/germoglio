import type { SeedKind } from '../sim/data/seeds';

/** Small hand-drawn style SVG icons for the pouch. */
export const SEED_ICON: Record<SeedKind, string> = {
  stone: `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="20" rx="9" ry="7" fill="hsl(34,12%,70%)"/><ellipse cx="13" cy="17.5" rx="3" ry="2" fill="hsl(34,14%,84%)"/><path d="M16 13c0-4 2-6 5-7" stroke="hsl(105,40%,42%)" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="6.5" rx="3.2" ry="1.6" transform="rotate(-25 22 6.5)" fill="hsl(100,48%,56%)"/></svg>`,
  wood: `<svg viewBox="0 0 32 32"><path d="M9 15h14c0 7-3 11-7 11s-7-4-7-11z" fill="hsl(28,48%,56%)"/><path d="M8 15c0-3 4-5 8-5s8 2 8 5z" fill="hsl(24,34%,40%)"/><path d="M16 10V6" stroke="hsl(24,34%,36%)" stroke-width="2" stroke-linecap="round"/><ellipse cx="13" cy="19" rx="1.6" ry="2.6" fill="hsl(34,60%,72%)"/></svg>`,
  moss: `<svg viewBox="0 0 32 32"><circle cx="16" cy="19" r="8" fill="hsl(104,36%,48%)"/><circle cx="12" cy="16" r="5" fill="hsl(100,44%,60%)"/><circle cx="20" cy="15" r="4" fill="hsl(98,46%,66%)"/><circle cx="18" cy="21" r="1.4" fill="hsl(350,70%,80%)"/></svg>`,
  glass: `<svg viewBox="0 0 32 32"><path d="M16 4l7 11-7 13-7-13z" fill="hsl(186,55%,78%)"/><path d="M16 4l7 11-7 13z" fill="hsl(190,50%,64%)"/><path d="M14 9l-3 6" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  bell: `<svg viewBox="0 0 32 32"><path d="M16 5c-1.5 0-2.5 1-2.5 2.2C10 8.5 9.5 12 9.5 16c0 3-1.5 4.5-3 6h19c-1.5-1.5-3-3-3-6 0-4-.5-7.5-4-8.8C18.5 6 17.5 5 16 5z" fill="hsl(42,62%,58%)"/><circle cx="16" cy="24.5" r="2.4" fill="hsl(30,40%,32%)"/><path d="M12.5 12c-.6 1.6-.8 3.4-.8 5" stroke="hsl(46,80%,82%)" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  mill: `<svg viewBox="0 0 32 32"><path d="M12 30l1.5-14h5L20 30z" fill="hsl(38,40%,84%)"/><path d="M12.5 16l3.5-4 3.5 4z" fill="hsl(10,52%,58%)"/><g stroke="hsl(24,30%,34%)" stroke-width="1.6" stroke-linecap="round"><path d="M16 13L7 4M16 13l9-9M16 13l-9 9M16 13l9 9"/></g><g fill="hsl(40,40%,95%)"><path d="M8 5l4 4 2-2-4-4z"/><path d="M24 5l-4 4 2 2 4-4z" transform="rotate(90 22 7)"/></g><circle cx="16" cy="13" r="1.8" fill="hsl(24,30%,30%)"/></svg>`,
  lighthouse: `<svg viewBox="0 0 32 32"><path d="M12 29l1.5-17h5L20 29z" fill="hsl(40,30%,94%)"/><path d="M12.6 22h6.8l.4 4h-7.6zM13.3 14h5.4l.4 4h-6.2z" fill="hsl(4,58%,58%)"/><rect x="12.5" y="8" width="7" height="4.5" rx="1" fill="hsl(46,90%,72%)"/><path d="M12 8l4-4 4 4z" fill="hsl(4,52%,50%)"/><path d="M20 10l9-3v6z" fill="hsl(48,100%,80%)" opacity="0.7"/></svg>`,
  water: `<svg viewBox="0 0 32 32"><path d="M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="hsl(198,58%,66%)"/><path d="M12 19a4 4 0 0 0 3 4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
};

export const WATERING_CAN = `<svg viewBox="0 0 32 32"><path d="M7 13h14v9a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" fill="hsl(200,30%,62%)"/><path d="M21 15l7-5" stroke="hsl(200,30%,52%)" stroke-width="2.4" stroke-linecap="round"/><path d="M10 13a4 4 0 0 1 8 0" stroke="hsl(200,30%,46%)" stroke-width="2" fill="none"/><circle cx="29" cy="8.5" r="1" fill="hsl(198,70%,70%)"/><circle cx="27" cy="6" r="0.8" fill="hsl(198,70%,70%)"/></svg>`;

export const SKY_ICON = {
  sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" fill="hsl(44,95%,62%)"/><g stroke="hsl(40,90%,55%)" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>`,
  moon: `<svg viewBox="0 0 24 24"><path d="M16.5 15.5A7 7 0 0 1 9 5a7.5 7.5 0 1 0 10 10 7 7 0 0 1-2.5.5z" fill="hsl(225,38%,62%)"/><circle cx="18" cy="5" r="0.9" fill="hsl(220,40%,90%)"/><circle cx="20.5" cy="9" r="0.6" fill="hsl(220,40%,90%)"/></svg>`,
  clear: ``,
  cloudy: `<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z" fill="hsl(210,15%,80%)"/></svg>`,
  rain: `<svg viewBox="0 0 24 24"><path d="M7 14h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 14z" fill="hsl(210,15%,74%)"/><g stroke="hsl(205,60%,60%)" stroke-width="1.8" stroke-linecap="round"><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></g></svg>`,
  snow: `<svg viewBox="0 0 24 24"><path d="M7 14h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 14z" fill="hsl(210,15%,80%)"/><g fill="hsl(205,40%,72%)"><circle cx="8" cy="18" r="1.3"/><circle cx="12" cy="20" r="1.3"/><circle cx="16" cy="18" r="1.3"/></g></svg>`,
  breeze: `<svg viewBox="0 0 24 24"><g stroke="hsl(200,20%,55%)" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3"/></g><path d="M18 8c2 0 3 1 3 2-1.5 0-3-.5-3-2z" fill="hsl(28,70%,55%)"/></svg>`,
};

export const SPEAKER = {
  on: `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,
  off: `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" width="18" height="18"><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 6h14M5 12h14M5 18h14"/></g><g fill="currentColor"><circle cx="9" cy="6" r="2.4"/><circle cx="15" cy="12" r="2.4"/><circle cx="7" cy="18" r="2.4"/></g></svg>`,
};

export const BOOK = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6v13.5" stroke="currentColor" stroke-width="1.5"/></svg>`;
export const CAMERA = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;
export const WISH = `<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="hsl(45,90%,58%)"/></svg>`;
export const CLOSE = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

export const FLAG = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 21V4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6 4.5c3-1.6 5 1.4 8 0s4-.6 4-.6v8.6s-1-.8-4 .6-5-1.6-8 0" fill="hsl(104,40%,60%)" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
export const STAR = `<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="hsl(44,92%,56%)"/></svg>`;
export const CLOCK = `<svg viewBox="0 0 24 24" width="13" height="13"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
