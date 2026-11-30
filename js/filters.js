// Filtres dépliés sous les puces : pastilles pour la couleur, tags pour le reste. Utilisés par « Mon stock » et « Choisir un fil ».
import * as L from './logic.js';
import { esc } from './ctx.js';
import { dotStyle } from './colors.js';

const TITLES = { weights: 'Épaisseur', materials: 'Matière', colors: 'Couleur', boxes: 'Boîte' };

function options(key, boxes) {
  if (key === 'weights') return L.WEIGHTS.map((w) => ({ value: w, label: w }));
  if (key === 'materials') return L.MATERIALS.map((m) => ({ value: m, label: m }));
  if (key === 'colors') return L.COLORS.map((c) => ({ ...c, value: c.key }));
  return [{ value: 'none', label: 'Sans boîte' }, ...boxes.map((b) => ({ value: b.id, label: b.name }))];
}

/** Puce qui ouvre ou referme un filtre ; elle reste colorée tant qu'une valeur est cochée. */
export function filterChip(act, key, selected, openKey) {
  const n = selected.length;
  return `<button type="button" class="chip" aria-pressed="${n > 0}" aria-expanded="${openKey === key}" data-act="${act}" data-key="${key}">${TITLES[key]}${n ? ` · ${n}` : ''}</button>`;
}

/** Valeurs du filtre ouvert (rien si aucun n'est ouvert). */
export function filterPanel({ openKey, filters, boxes = [], toggleAct, clearAct }) {
  if (!openKey) return '';
  const selected = filters[openKey];
  const opts = options(openKey, boxes);
  const attrs = (o) => `aria-pressed="${selected.includes(o.value)}" data-act="${toggleAct}" data-key="${openKey}" data-value="${esc(o.value)}"`;
  let body;
  if (openKey === 'colors') {
    const dots = opts.map((o) => `<button type="button" class="dot" aria-label="${esc(o.label)}" ${attrs(o)} style="${dotStyle(o)}"></button>`).join('');
    const names = opts.filter((o) => selected.includes(o.value)).map((o) => o.label);
    body = `<div class="colors">${dots}</div>${names.length ? `<p class="hint">${esc(names.join(', '))}</p>` : ''}`;
  } else {
    body = `<div class="chips wrap">${opts.map((o) => `<button type="button" class="chip" ${attrs(o)}>${esc(o.label)}</button>`).join('')}</div>`;
  }
  const clear = selected.length ? `<button type="button" class="linkbtn" data-act="${clearAct}" data-key="${openKey}">Tout effacer</button>` : '';
  return `<div class="filter-panel" role="group" aria-label="${TITLES[openKey]}">${body}${clear}</div>`;
}
