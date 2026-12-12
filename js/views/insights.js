// Liste de courses et bilan : calculés à partir des données, rien n'est enregistré.
import * as L from '../logic.js';
import { actions, esc, icons, topbar, data, toast, emptyState, plural, numStr } from '../ctx.js';

const amount = (line) => {
  const { slot, grams, meters } = line;
  if (grams === null && meters === null) return 'un reste';
  if (grams === null) return `${L.fmtMeters(meters)}`;
  const per = L.toNumber(slot.skeinGrams);
  return `${L.fmtGrams(grams)}${per > 0 ? ` (${plural(Math.ceil(grams / per), 'pelote', 'pelotes')} de ${numStr(per)} g)` : ''}`;
};
const what = (slot) => [slot.label || 'Fil', slot.colorName || L.colorOf(slot.colorKey)?.label, slot.weightCategory].filter(Boolean).join(' · ');

function list() {
  const d = data();
  return L.shoppingList(d.projects, d.yarns, d.settings.margin);
}

export function renderShopping() {
  const rows = list();
  const body = rows
    .map(
      ({ project, lines }) => `<div class="section"><h2>${esc(project.name)}<small>${esc(L.statusLabel(project.status))}</small></h2><div class="stack">${lines
        .map((l) => `<a class="listrow" href="#/projet/${esc(project.id)}"><span class="grow"><span class="t">${esc(amount(l))}</span><span class="s">${esc(what(l.slot))}</span></span><span class="chev">${icons.chev}</span></a>`)
        .join('')}</div></div>`,
    )
    .join('');
  return `
    ${topbar('Liste de courses', { backHref: '#/projets' })}
    ${
      rows.length
        ? `<p class="hint">Ce qui manque à tes projets en cours, en pause et en envie, marge comprise. Chaque projet est calculé à part : deux envies peuvent compter sur le même fil.</p>${body}
      <button type="button" class="btn block section" data-act="shopping.copy">Copier la liste</button>`
        : emptyState(icons.check, 'Rien à acheter : ton stock couvre tous les projets dont les quantités sont connues.')
    }`;
}

actions['shopping.copy'] = async () => {
  const text = list()
    .map(({ project, lines }) => `${project.name}\n${lines.map((l) => `- ${amount(l)} : ${what(l.slot)}`).join('\n')}`)
    .join('\n\n');
  try {
    await navigator.clipboard.writeText(text);
    toast('Liste copiée');
  } catch {
    toast('Impossible de copier sur cet appareil');
  }
};

export function renderBilan() {
  const d = data();
  const s = L.stockSummary(d.yarns);
  const year = L.todayISO().slice(0, 4);
  const done = d.projects.filter((p) => ['termine', 'offert'].includes(p.status));
  const minutes = d.projects.reduce((t, p) => t + (Number(p.workMinutes) || 0), 0);
  const kv = (k, v) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`;
  return `
    ${topbar('Bilan', { backHref: '#/projets' })}
    <div class="section" style="margin-top:0"><h2>Stock</h2><div class="card">
      ${kv('Fils en stock', String(s.count))}
      ${kv('Poids', L.fmtGrams(s.grams))}
      ${kv('Longueur', `≈ ${L.fmtMeters(s.meters)}`)}
      ${kv('Valeur', `≈ ${L.fmtEuro(s.value)}`)}
    </div>${s.noPrice || s.noMeters ? `<p class="hint">Non comptés : ${s.noPrice} fil(s) sans prix, ${s.noMeters} sans métrage.</p>` : ''}</div>
    <div class="section"><h2>Projets</h2><div class="card">
      ${L.STATUSES.map((st) => kv(st.label, String(d.projects.filter((p) => p.status === st.key).length))).join('')}
      ${kv(`Finis en ${year}`, String(done.filter((p) => (p.finishedAt || '').startsWith(year)).length))}
      ${kv('Temps de crochet noté', L.fmtDuration(minutes))}
    </div></div>`;
}
