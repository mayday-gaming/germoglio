import type { SeedKind } from '../sim/data/seeds';

/** Small hand-drawn style SVG icons for the pouch. */
export const SEED_ICON: Record<SeedKind, string> = {
  stone: `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="20" rx="9" ry="7" fill="hsl(34,12%,70%)"/><ellipse cx="13" cy="17.5" rx="3" ry="2" fill="hsl(34,14%,84%)"/><path d="M16 13c0-4 2-6 5-7" stroke="hsl(105,40%,42%)" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="6.5" rx="3.2" ry="1.6" transform="rotate(-25 22 6.5)" fill="hsl(100,48%,56%)"/></svg>`,
  wood: `<svg viewBox="0 0 32 32"><path d="M9 15h14c0 7-3 11-7 11s-7-4-7-11z" fill="hsl(28,48%,56%)"/><path d="M8 15c0-3 4-5 8-5s8 2 8 5z" fill="hsl(24,34%,40%)"/><path d="M16 10V6" stroke="hsl(24,34%,36%)" stroke-width="2" stroke-linecap="round"/><ellipse cx="13" cy="19" rx="1.6" ry="2.6" fill="hsl(34,60%,72%)"/></svg>`,
  moss: `<svg viewBox="0 0 32 32"><circle cx="16" cy="19" r="8" fill="hsl(104,36%,48%)"/><circle cx="12" cy="16" r="5" fill="hsl(100,44%,60%)"/><circle cx="20" cy="15" r="4" fill="hsl(98,46%,66%)"/><circle cx="18" cy="21" r="1.4" fill="hsl(350,70%,80%)"/></svg>`,
  glass: `<svg viewBox="0 0 32 32"><path d="M16 4l7 11-7 13-7-13z" fill="hsl(186,55%,78%)"/><path d="M16 4l7 11-7 13z" fill="hsl(190,50%,64%)"/><path d="M14 9l-3 6" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  water: `<svg viewBox="0 0 32 32"><path d="M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="hsl(198,58%,66%)"/><path d="M12 19a4 4 0 0 0 3 4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
};

export const WATERING_CAN = `<svg viewBox="0 0 32 32"><path d="M7 13h14v9a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" fill="hsl(200,30%,62%)"/><path d="M21 15l7-5" stroke="hsl(200,30%,52%)" stroke-width="2.4" stroke-linecap="round"/><path d="M10 13a4 4 0 0 1 8 0" stroke="hsl(200,30%,46%)" stroke-width="2" fill="none"/><circle cx="29" cy="8.5" r="1" fill="hsl(198,70%,70%)"/><circle cx="27" cy="6" r="0.8" fill="hsl(198,70%,70%)"/></svg>`;
