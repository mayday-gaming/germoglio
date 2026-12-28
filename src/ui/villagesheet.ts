import { vt } from '../i18n/village';

/** What the village sheet shows; built by the app from the simulation. */
export interface Need {
  icon: string;
  name: string;
  have: number;
  need: number;
}

export interface TownView {
  goods: { icon: string; name: string; n: number; cap: number }[];
  projects: {
    id: string;
    name: string;
    effect: string;
    state: 'locked' | 'open' | 'busy' | 'building' | 'done';
    level: number;
    phase: number;
    phases: number;
    needs: Need[];
    canGive: boolean;
    stars: number;
  }[];
  shops: { name: string; icon: string; good: string; how: string; open: number }[];
  folk: {
    id: string;
    name: string;
    role: string;
    hue: number;
    state: 'away' | 'asking' | 'resting' | 'done';
    arrive: string;
    line: string;
    chapter: number;
    chapters: number;
    need?: Need;
    deliver: boolean;
    canDeliver: boolean;
  }[];
  animals: {
    name: string;
    icon: string;
    how: string;
    state: 'here' | 'coming' | 'away' | 'unknown';
  }[];
  paths: { used: number; budget: number };
}

export type TownTab = 'projects' | 'shops' | 'folk' | 'animals';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const bar = (have: number, need: number) =>
  `<span class="q-pbar"><b style="width:${Math.round((Math.min(have, need) / Math.max(1, need)) * 100)}%"></b></span>`;

const needRow = (n: Need) =>
  `<span class="v-need${n.have >= n.need ? ' ok' : ''}" title="${esc(n.name)}">${n.icon}<b>${Math.min(n.have, n.need)}/${n.need}</b></span>`;

/** A round portrait: a face under a wide hat in the person's colour. */
export const portrait = (hue: number, faded: boolean) =>
  `<svg viewBox="0 0 40 40" class="v-face${faded ? ' faded' : ''}"><circle cx="20" cy="20" r="19" fill="hsl(${hue},40%,90%)"/><path d="M8 36c2-8 7-11 12-11s10 3 12 11" fill="hsl(${hue},45%,55%)"/><circle cx="20" cy="18" r="7" fill="hsl(28,50%,76%)"/><ellipse cx="20" cy="12" rx="11" ry="3" fill="hsl(${hue},55%,40%)"/><rect x="14" y="5" width="12" height="7" rx="2" fill="hsl(${hue},55%,40%)"/><circle cx="17.5" cy="19" r="1" fill="#334"/><circle cx="22.5" cy="19" r="1" fill="#334"/><path d="M17.5 22.5c1.5 1.2 3.5 1.2 5 0" stroke="#a55" stroke-width="1" fill="none" stroke-linecap="round"/></svg>`;

export function paintTown(v: TownView, tab: TownTab): string {
  const T = vt();
  const store = v.goods.some((g) => g.n > 0)
    ? `<div class="v-store">${v.goods
        .map(
          (g) =>
            `<span class="v-good${g.n ? '' : ' empty'}" title="${esc(g.name)}">${g.icon}<b>${g.n}</b></span>`,
        )
        .join('')}</div>`
    : `<p class="g-lead v-dim">${esc(T.storeEmpty)}</p>`;
  switch (tab) {
    case 'projects':
      return `<p class="g-lead">${esc(T.projectsLead)}</p>
        <h3 class="herb-h">${esc(T.store)}</h3>${store}
        ${v.projects
          .map((p) => {
            const head = `<h4>${esc(p.name)} ${p.state === 'done' ? '<em class="g-ok">✓</em>' : ''}</h4><p>${esc(p.effect)}</p>`;
            let body: string;
            if (p.state === 'locked') body = `<small>${esc(T.startAt(p.level))}</small>`;
            else if (p.state === 'busy') body = `<small>${esc(T.busy)}</small>`;
            else if (p.state === 'open')
              body = `<button class="pill v-start" data-start="${p.id}">${esc(T.choose)}</button>`;
            else if (p.state === 'building')
              body = `<div class="v-phase"><small>${esc(T.phase(p.phase + 1, p.phases))}</small>${bar(p.phase, p.phases)}</div>
                <div class="v-needs">${p.needs.map(needRow).join('')}</div>
                <button class="pill v-give" data-give ${p.canGive ? '' : 'disabled'}>${esc(T.give)}</button>`;
            else body = `<small>${esc(T.done)}</small>`;
            return `<article class="quest v-card ${p.state}"><div>${head}${body}</div></article>`;
          })
          .join('')}`;
    case 'shops':
      return `<p class="g-lead">${esc(T.shopsLead)}</p>
        <h3 class="herb-h">${esc(T.store)}</h3>${store}
        ${v.shops
          .map(
            (s) => `<article class="quest g-row ${s.open ? 'complete' : 'locked'}">
              <span class="g-icon">${s.icon}</span>
              <div><h4>${esc(s.name)} · ${esc(s.good)}</h4><p>${esc(s.how)}</p><small>${esc(s.open ? T.open(s.open) : T.none)}</small></div>
            </article>`,
          )
          .join('')}
        <h3 class="herb-h">${esc(T.paths(v.paths.used, v.paths.budget))}</h3>
        <p class="g-lead">${esc(T.pathsLead)}</p>`;
    case 'folk':
      return `<p class="g-lead">${esc(T.folkLead)}</p>
        ${v.folk
          .map((f) => {
            const away = f.state === 'away';
            let body: string;
            if (away) body = `<small>${esc(f.arrive)}</small>`;
            else if (f.state === 'done') body = `<p>${esc(T.storyDone)}</p>`;
            else if (f.state === 'resting') body = `<p class="v-dim">${esc(T.resting)}</p>`;
            else
              body = `<p class="v-line">${esc(f.line)}</p>${
                f.need
                  ? `<div class="q-prog">${bar(f.need.have, f.need.need)}<small>${Math.min(f.need.have, f.need.need)}/${f.need.need}</small></div>`
                  : ''
              }${f.deliver ? `<button class="pill v-give" data-deliver="${f.id}" ${f.canDeliver ? '' : 'disabled'}>${esc(T.deliver)}</button>` : ''}`;
            const dots = Array.from(
              { length: f.chapters },
              (_, i) => `<i class="${i < f.chapter ? 'on' : ''}"></i>`,
            ).join('');
            return `<article class="quest v-person ${f.state}">
              ${portrait(f.hue, away)}
              <div><h4>${esc(away ? '?' : f.name)} <span class="v-role">${esc(away ? T.notYet : f.role)}</span></h4>
              <span class="v-dots">${dots}</span>${body}</div>
            </article>`;
          })
          .join('')}`;
    case 'animals':
      return `<p class="g-lead">${esc(T.animalsLead)}</p>
        <div class="v-album">${v.animals
          .map(
            (a) => `<article class="v-animal ${a.state}">
              <span class="v-aicon">${a.icon}</span>
              <h4>${esc(a.state === 'unknown' ? '?' : a.name)}</h4>
              <small>${esc(a.state === 'here' ? T.here : a.state === 'coming' ? T.coming : a.state === 'away' ? T.away : a.how)}</small>
            </article>`,
          )
          .join('')}</div>`;
  }
}
