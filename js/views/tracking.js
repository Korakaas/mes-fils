// Suivi d'un ouvrage : compteurs de rangs (fiche projet et lecteur) et historique des séances.
import * as store from '../store.js';
import * as L from '../logic.js';
import { actions, submits, esc, icons, openSheet, closeSheet, confirmSheet, rerender, toNum, numStr, toast } from '../ctx.js';

const shown = (c) => `${c.value}${c.total ? ` / ${c.total}` : ''}`;
const project = (el) => store.get('projects', el.closest('[data-project]').dataset.project);

const stepButton = (c, delta) =>
  `<button type="button" class="iconbtn" data-act="counter.step" data-id="${esc(c.id)}" data-delta="${delta}" aria-label="${delta > 0 ? 'Rang suivant' : 'Rang précédent'} : ${esc(c.name)}">${delta > 0 ? '+' : '−'}</button>`;

export function countersSection(p) {
  return `<div class="section" data-project="${esc(p.id)}"><h2>Compteur de rangs</h2><div class="stack">${L.countersOf(p)
    .map(
      (c) => `<div class="card counter"><button type="button" class="name" data-act="counter.edit" data-id="${esc(c.id)}">${esc(c.name)}<small>Modifier</small></button>
      ${stepButton(c, -1)}<output data-counter="${esc(c.id)}">${esc(shown(c))}</output>${stepButton(c, 1)}</div>`,
    )
    .join('')}
    <button type="button" class="linkbtn" data-act="counter.add">+ Autre compteur (bras, bordure…)</button></div></div>`;
}

/** Barre du lecteur de patron : un compteur à la fois, toucher son nom passe au suivant. */
export function readerCounter(p) {
  if (!p) return '';
  const all = L.countersOf(p);
  const c = all.find((x) => x.id === p.activeCounter) || all[0];
  return `<div class="counter dock" data-project="${esc(p.id)}">${stepButton(c, -1)}
    <button type="button" class="name" data-act="counter.next" data-id="${esc(c.id)}">${esc(c.name)}${all.length > 1 ? '<small>Changer</small>' : ''}</button>
    <button type="button" class="iconbtn ghost reset" data-act="counter.reset" data-id="${esc(c.id)}" aria-label="Remettre à zéro : ${esc(c.name)}">${icons.reset}</button>
    <output data-counter="${esc(c.id)}">${esc(shown(c))}</output>${stepButton(c, 1)}</div>`;
}

/** Chrono de séance dans l'en-tête du lecteur : une icône, et la durée tant qu'il tourne. Même séance que la fiche projet. */
export function readerTimer(p) {
  if (!p) return '';
  const running = !!p.timerStart;
  return `<span class="rtimer" data-project="${esc(p.id)}">${running ? `<span class="rlive" id="rtimer-live">${esc(L.fmtDuration(L.minutesSince(p.timerStart)))}</span>` : ''}<button type="button" class="iconbtn${running ? ' on' : ''}" data-act="reader.timer" aria-label="${running ? 'Arrêter le chrono' : 'Lancer le chrono'}">${icons.timer}</button></span>`;
}

let liveHandle = 0;
/** Met à jour la durée affichée tant qu'une séance tourne (à appeler à l'ouverture du lecteur). */
export function startReaderTimer() {
  clearInterval(liveHandle);
  const box = document.querySelector('.rtimer');
  const p = box && store.get('projects', box.dataset.project);
  if (!p || !p.timerStart) return;
  liveHandle = setInterval(() => {
    const cur = document.getElementById('rtimer-live');
    if (!cur) return clearInterval(liveHandle);
    cur.textContent = L.fmtDuration(L.minutesSince(p.timerStart));
  }, 15000);
}

actions['reader.timer'] = async (el) => {
  const box = el.closest('.rtimer');
  const p = store.get('projects', box.dataset.project);
  if (!p) return;
  const next = { ...p, ...(p.timerStart ? L.timerPatch(p) : L.startTimerPatch(p)) };
  // Mise à jour sur place : le lecteur ne doit pas se redessiner
  box.outerHTML = readerTimer(next);
  startReaderTimer();
  await store.put('projects', next);
  if (p.timerStart) toast('Séance enregistrée');
};

actions['counter.step'] = async (el) => {
  const p = project(el);
  const counters = L.stepCounter(L.countersOf(p), el.dataset.id, Number(el.dataset.delta));
  const c = counters.find((x) => x.id === el.dataset.id);
  // Mise à jour sur place : le lecteur ne doit pas se redessiner
  el.parentElement.querySelector('output').textContent = shown(c);
  await store.put('projects', { ...p, counters });
};

actions['counter.next'] = async (el) => {
  const p = project(el);
  const all = L.countersOf(p);
  const next = all[(all.findIndex((x) => x.id === el.dataset.id) + 1) % all.length];
  el.closest('.dock').outerHTML = readerCounter({ ...p, activeCounter: next.id });
  if (all.length > 1) await store.put('projects', { ...p, activeCounter: next.id });
};

/** Remise à zéro avec confirmation : un doigt qui glisse ne doit pas effacer le rang en cours. */
actions['counter.reset'] = (el) => {
  const p = project(el);
  const c = L.countersOf(p).find((x) => x.id === el.dataset.id);
  if (!c || !c.value) return;
  confirmSheet({
    title: 'Remettre à zéro ?',
    text: `« ${c.name} » repasse de ${c.value} à 0.`,
    confirmLabel: 'Remettre à zéro',
    danger: true,
    onConfirm: async () => {
      const fresh = store.get('projects', p.id);
      if (!fresh) return;
      const counters = L.resetCounter(L.countersOf(fresh), c.id);
      const next = { ...fresh, counters };
      // Mise à jour sur place : le lecteur ne doit pas se redessiner
      const dock = document.querySelector(`.counter.dock[data-project="${fresh.id}"]`);
      if (dock) dock.outerHTML = readerCounter(next);
      await store.put('projects', next);
    },
  });
};

function counterSheet(p, c) {
  openSheet({
    type: 'html',
    title: c ? 'Modifier le compteur' : 'Nouveau compteur',
    html: `<h2>${c ? 'Modifier le compteur' : 'Nouveau compteur'}</h2>
      <form data-submit="counter.save" data-project="${esc(p.id)}" data-id="${esc(c ? c.id : '')}" class="stack">
        <div class="field"><label for="c-name">Nom</label><input id="c-name" name="name" type="text" value="${esc(c ? c.name : '')}" placeholder="ex. Bras" autocomplete="off"></div>
        <div class="row"><div class="field"><label for="c-value">Rang actuel</label><input id="c-value" name="value" type="text" inputmode="numeric" value="${esc(c ? numStr(c.value) : '0')}"></div>
        <div class="field"><label for="c-total">Sur (facultatif)</label><input id="c-total" name="total" type="text" inputmode="numeric" value="${esc(c ? numStr(c.total) : '')}"></div></div>
        <div class="actions">${c ? `<button type="button" class="btn danger" data-act="counter.remove" data-id="${esc(c.id)}">Retirer</button>` : '<button type="button" class="btn" data-act="sheet.close">Annuler</button>'}<button type="submit" class="btn primary">Enregistrer</button></div>
      </form>`,
  });
}

actions['counter.add'] = (el) => counterSheet(project(el), null);
actions['counter.edit'] = (el) => {
  const p = project(el);
  counterSheet(p, L.countersOf(p).find((c) => c.id === el.dataset.id));
};

submits['counter.save'] = async (form) => {
  const v = Object.fromEntries(new FormData(form));
  const p = store.get('projects', form.dataset.project);
  const all = L.countersOf(p);
  const id = form.dataset.id || L.uid();
  const c = { id, name: (v.name || '').trim() || 'Rangs', value: Math.max(0, Math.round(toNum(v.value) ?? 0)), total: Math.round(toNum(v.total) ?? 0) || null };
  const counters = form.dataset.id ? all.map((x) => (x.id === id ? c : x)) : [...all, c];
  closeSheet();
  await store.put('projects', { ...p, counters });
  rerender();
};

actions['counter.remove'] = async (el) => {
  const form = el.closest('form');
  const p = store.get('projects', form.dataset.project);
  const counters = L.countersOf(p).filter((c) => c.id !== el.dataset.id);
  closeSheet();
  await store.put('projects', { ...p, counters });
  rerender();
};

export function sessionList(p) {
  const all = [...(p.sessions || [])].sort((a, b) => b.date.localeCompare(a.date));
  if (!all.length) return '';
  const older = (Number(p.workMinutes) || 0) - all.reduce((t, s) => t + s.minutes, 0);
  const day = (iso) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(L.parseISO(iso));
  return `<details class="more"><summary>Historique (${all.length})</summary><div class="inner">${all
    .map(
      (s) => `<div class="kv session"><span>${esc(day(s.date))}${s.type === 'correction' ? ' · correction' : ''}</span><span>${s.minutes < 0 ? '−' : ''}${esc(L.fmtDuration(Math.abs(s.minutes)))}
      <button type="button" class="iconbtn ghost" data-act="session.remove" data-id="${esc(s.id)}" aria-label="Retirer le temps du ${esc(day(s.date))}">${icons.close}</button></span></div>`,
    )
    .join('')}${older > 0 ? `<div class="kv"><span>Avant l’historique</span><span>${esc(L.fmtDuration(older))}</span></div>` : ''}</div></details>`;
}
