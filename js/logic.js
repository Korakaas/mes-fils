// Règles de calcul du cahier des charges. Aucune dépendance : testable avec Node.

export const DEFAULTS = { margin: 0.1, restThreshold: 20 };

export const WEIGHTS = ['Dentelle', 'Fingering', 'Sport', 'DK', 'Worsted', 'Aran', 'Bulky', 'Super bulky'];

/** Guide des épaisseurs : [catégorie de l'appli, classement américain CYC, plis (UK), crochet en mm, mètres pour 100 g (ordre de grandeur)]. */
export const WEIGHT_GUIDE = [
  ['Dentelle', '0 Lace', '1-2 plis', '1,5 – 2,25', '400 et +'],
  ['Fingering', '1 Super fine', '3-4 plis', '2,25 – 3,5', '350 – 450'],
  ['Sport', '2 Fine', '5 plis', '3,5 – 4,5', '280 – 350'],
  ['DK', '3 Light', '8 plis', '4,5 – 5,5', '200 – 250'],
  ['Worsted', '4 Medium', '10 plis', '5,5 – 6,5', '170 – 200'],
  ['Aran', '4 Medium (épais)', '10-12 plis', '5,5 – 6,5', '150 – 180'],
  ['Bulky', '5 Bulky', '12 plis', '6,5 – 9', '100 – 130'],
  ['Super bulky', '6 Super bulky', '14 plis et +', '9 – 15', '< 100'],
];

// Fils connus (proposés seulement dans les champs encore vides). Poids et mètres : ceux d'une pelote.
const KNOWN_YARNS = [
  [/phil(?:dar)?\s*coton\s*3\b|coton\s*3\b.*phildar/i, { weightCategory: 'Sport', material: 'Coton', brand: 'Phildar', gramsPerSkein: 50, metersPerSkein: 121 }],
  [/phil(?:dar)?\s*coton\s*4(?![\d,.])|coton\s*4(?![\d,.]).*phildar/i, { weightCategory: 'DK', material: 'Coton', brand: 'Phildar', gramsPerSkein: 50, metersPerSkein: 85 }],
  [/phil(?:dar)?\s*irlandais/i, { weightCategory: 'Aran', material: 'Mélange', brand: 'Phildar', gramsPerSkein: 50, metersPerSkein: 100 }],
  [/\bcatona\b/i, { weightCategory: 'Fingering', material: 'Coton', brand: 'Scheepjes' }],
  [/\bricorumi\b/i, { weightCategory: 'DK', material: 'Coton', brand: 'Rico Design' }],
];

export function knownYarn(name) {
  const s = String(name || '');
  const hit = KNOWN_YARNS.find(([re]) => re.test(s));
  return hit ? { ...hit[1] } : null;
}

export function guessWeightCategory(name) {
  const k = knownYarn(name);
  return k ? k.weightCategory : '';
}

export const MATERIALS = ['Coton', 'Acrylique', 'Laine', 'Mohair', 'Mélange', 'Bambou', 'Lin', 'Soie', 'Polyester', 'Autre'];

export const COLORS = [
  { key: 'blanc', label: 'Blanc', hex: '#F4F1EE' },
  { key: 'beige', label: 'Beige', hex: '#E7D5BC' },
  { key: 'jaune', label: 'Jaune', hex: '#F1CE6B' },
  { key: 'orange', label: 'Orange', hex: '#EBA467' },
  { key: 'rouge', label: 'Rouge', hex: '#E98A7A' },
  { key: 'rose', label: 'Rose', hex: '#F0B7C4' },
  { key: 'violet', label: 'Violet', hex: '#B9A5D6' },
  { key: 'bleu', label: 'Bleu', hex: '#9DBFE0' },
  { key: 'vert', label: 'Vert', hex: '#A9CDA5' },
  { key: 'marron', label: 'Marron', hex: '#B08C74' },
  { key: 'gris', label: 'Gris', hex: '#B9B5B6' },
  { key: 'noir', label: 'Noir', hex: '#4A4246' },
  { key: 'multi', label: 'Multicolore', hex: 'linear-gradient(135deg,#F0B7C4,#F1CE6B,#9DBFE0)' },
];

export const STATUSES = [
  { key: 'envie', label: 'Envie' },
  { key: 'en_cours', label: 'En cours' },
  { key: 'en_pause', label: 'En pause' },
  { key: 'abandonne', label: 'Abandonné' },
  { key: 'termine', label: 'Terminé' },
  { key: 'offert', label: 'Offert' },
];

export function statusLabel(key) {
  return (STATUSES.find((s) => s.key === key) || STATUSES[0]).label;
}

export function colorOf(key) {
  return COLORS.find((c) => c.key === key) || null;
}

const n = (v) => {
  const x = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
  return typeof x === 'number' && isFinite(x) ? x : 0;
};

export const toNumber = n;

// ---------- Fils ----------

export function totalGrams(y) {
  return n(y.skeins) * n(y.gramsPerSkein) + n(y.openedGrams);
}

/**
 * Nombre de pelotes restantes, écrit pareil partout : « 2 pelotes », « ≈ 1,4 pelote ».
 * Il se calcule d'après le poids restant et le poids d'une pelote ; sans ce dernier, on garde le nombre saisi.
 */
export function skeinsText(y) {
  const g = n(y.gramsPerSkein);
  const fmt = (v) => String(v).replace('.', ',');
  if (g > 0) {
    const s = remainingGrams(y) / g;
    if (s <= 0) return '';
    const r = Math.round(s * 10) / 10;
    return `${Math.abs(s - r) > 0.001 ? '≈ ' : ''}${fmt(r)} pelote${r >= 2 ? 's' : ''}`;
  }
  const whole = n(y.skeins);
  return whole > 0 ? `${fmt(Math.round(whole * 100) / 100)} pelote${whole >= 2 ? 's' : ''}` : '';
}

/** Restant en grammes : le poids pesé remplace le calcul. */
export function remainingGrams(y) {
  if (y.weighedGrams !== null && y.weighedGrams !== undefined && y.weighedGrams !== '') {
    return Math.max(0, n(y.weighedGrams));
  }
  return Math.max(0, totalGrams(y) - n(y.usedGrams));
}

export function metersFromGrams(y, grams) {
  const g = n(y.gramsPerSkein);
  const m = n(y.metersPerSkein);
  return g > 0 && m > 0 ? (grams * m) / g : null;
}

export function gramsFromMeters(y, meters) {
  const g = n(y.gramsPerSkein);
  const m = n(y.metersPerSkein);
  return g > 0 && m > 0 ? (meters * g) / m : null;
}

export function skeinsFromGrams(y, grams) {
  const g = n(y.gramsPerSkein);
  return g > 0 ? grams / g : null;
}

/**
 * Niveau de stock, aligné sur la formule « Quantité » de Notion (seuils en grammes).
 * Une pelote entière au moins n'est jamais « Quasi fini », quel que soit son poids : on passe `yarn` pour le savoir.
 */
export function stockLevel(grams, yarn = null) {
  if (grams >= 500) return { key: 'gros', label: 'Gros stock' };
  if (grams >= 200) return { key: 'moyen', label: 'Moyen' };
  const g = yarn ? n(yarn.gramsPerSkein) : 0;
  if (grams >= 100 || (g > 0 && grams >= g * 0.999)) return { key: 'petit', label: 'Petit' };
  return { key: 'fini', label: 'Quasi fini' };
}

// ---------- Réservations ----------

/** Un projet réserve ses fils quand il est en cours, ou en pause si l'interrupteur est activé. */
export function reservesYarns(project) {
  if (project.status === 'en_cours') return true;
  if (project.status === 'en_pause') return project.keepReservedOnPause !== false;
  return false;
}

export function reservedGrams(yarnId, projects, excludeProjectId = null) {
  let total = 0;
  for (const p of projects) {
    if (p.deleted || p.id === excludeProjectId || !reservesYarns(p)) continue;
    for (const slot of p.slots || []) {
      for (const a of slot.allocations || []) {
        if (a.yarnId === yarnId) total += n(a.grams);
      }
    }
  }
  return total;
}

export function reservingProjects(yarnId, projects, excludeProjectId = null) {
  return projects.filter(
    (p) =>
      !p.deleted &&
      p.id !== excludeProjectId &&
      reservesYarns(p) &&
      (p.slots || []).some((s) => (s.allocations || []).some((a) => a.yarnId === yarnId && n(a.grams) > 0)),
  );
}

export function availableGrams(y, projects, excludeProjectId = null) {
  return Math.max(0, remainingGrams(y) - reservedGrams(y.id, projects, excludeProjectId));
}

// ---------- Besoin ----------

/**
 * Besoin d'une ligne de matériel en grammes. `slot` porte : grams, skeins, skeinGrams, meters, skeinMeters.
 * Si seul un métrage est connu, il faut un fil de référence pour convertir.
 */
export function needGrams(slot, yarn = null) {
  if (n(slot.grams) > 0) return n(slot.grams);
  if (n(slot.skeins) > 0 && n(slot.skeinGrams) > 0) return n(slot.skeins) * n(slot.skeinGrams);
  if (n(slot.meters) > 0) {
    if (n(slot.skeinGrams) > 0 && n(slot.skeinMeters) > 0) {
      return (n(slot.meters) * n(slot.skeinGrams)) / n(slot.skeinMeters);
    }
    if (yarn) return gramsFromMeters(yarn, n(slot.meters));
  }
  return null;
}

export function withMargin(grams, margin = DEFAULTS.margin) {
  if (grams === null || grams === undefined) return null;
  return Math.ceil(grams * (1 + margin) - 1e-9);
}

/** État d'une ligne de matériel dans un projet. */
export function slotStatus(slot, yarnsById, projects, project, margin = DEFAULTS.margin) {
  const allocations = slot.allocations || [];
  const refYarn = allocations.map((a) => yarnsById[a.yarnId]).find(Boolean) || null;
  const need = needGrams(slot, refYarn);
  const needMargin = withMargin(need, margin);
  const allocated = allocations.reduce((s, a) => s + n(a.grams), 0);
  let conflict = false;
  for (const a of allocations) {
    const y = yarnsById[a.yarnId];
    if (!y) {
      conflict = true;
      continue;
    }
    if (n(a.grams) > availableGrams(y, projects, project ? project.id : null) + 0.0001) conflict = true;
  }
  const known = needMargin !== null;
  // Petite quantité (restes de pelotes) sans besoin chiffré : une ligne est « assez » dès qu'un fil est choisi.
  const scraps = !!slot.scraps && !known;
  if (scraps) {
    return { need: null, needMargin: null, allocated, shortfall: 0, conflict, ok: allocations.length > 0 ? !conflict : null, unknown: false, scraps: true, hasYarn: allocations.length > 0 };
  }
  const ok = known ? allocated >= needMargin && !conflict : null;
  return {
    need,
    needMargin,
    allocated,
    shortfall: known ? Math.max(0, needMargin - allocated) : null,
    conflict,
    ok,
    unknown: !known,
    hasYarn: allocations.length > 0,
  };
}

export function projectStatus(project, yarnsById, projects, margin = DEFAULTS.margin) {
  const slots = (project.slots || []).filter((s) => (s.kind || 'yarn') === 'yarn');
  const states = slots.map((s) => slotStatus(s, yarnsById, projects, project, margin));
  const all = states.length > 0 && states.every((s) => s.ok === true);
  // « manque » : un fil est choisi mais n'en fournit pas assez. « pending » : aucun fil choisi pour la ligne.
  const missing = states.filter((s) => s.hasYarn && s.ok === false).length;
  const pending = states.filter((s) => !s.hasYarn).length;
  const unknown = states.filter((s) => s.hasYarn && s.ok === null).length;
  return { states, all, missing, pending, unknown, count: states.length };
}

export function projectCost(project, yarnsById) {
  let total = 0;
  let known = true;
  for (const slot of project.slots || []) {
    for (const a of slot.allocations || []) {
      const y = yarnsById[a.yarnId];
      if (!y) continue;
      const skeins = skeinsFromGrams(y, n(a.grams));
      if (skeins === null || y.price === '' || y.price === null || y.price === undefined) {
        known = false;
        continue;
      }
      total += skeins * n(y.price);
    }
  }
  return { total, complete: known };
}

// ---------- Modification en lot ----------

/** Champs qu'on peut changer sur plusieurs fils à la fois. Les quantités, le nom, la couleur et la photo restent propres à chaque fil. */
export const BULK_FIELDS = [
  { key: 'boxId', label: 'Boîte' },
  { key: 'weightCategory', label: 'Épaisseur' },
  { key: 'material', label: 'Matière' },
  { key: 'brand', label: 'Marque' },
  { key: 'price', label: 'Prix d’une pelote' },
  { key: 'purchasedAt', label: 'Date d’achat' },
];

/** Valeur saisie → valeur à enregistrer. Une saisie vide est refusée (elle effacerait tout), sauf « Pas de boîte ». */
export function parseBulkValue(field, raw) {
  const text = String(raw ?? '').trim();
  const ok = (value) => ({ ok: true, value });
  const ko = (error) => ({ ok: false, error });
  if (field === 'boxId') return ok(text);
  if (field === 'weightCategory') return WEIGHTS.includes(text) ? ok(text) : ko('Choisis une épaisseur');
  if (field === 'material') return MATERIALS.includes(text) ? ok(text) : ko('Choisis une matière');
  if (field === 'brand') return text ? ok(text) : ko('Saisis une marque');
  if (field === 'price') return /^\d+([.,]\d+)?$/.test(text) ? ok(n(text)) : ko('Saisis un prix, par exemple 3,50');
  if (field === 'purchasedAt') return /^\d{4}-\d{2}-\d{2}$/.test(text) ? ok(text) : ko('Choisis une date');
  return ko('Ce champ ne se modifie pas en lot');
}

/** Les fils choisis dont la valeur change, déjà mis à jour (les originaux ne sont pas modifiés). */
export function bulkChanges(yarns, ids, field, value) {
  if (!BULK_FIELDS.some((f) => f.key === field)) return [];
  const chosen = new Set(ids);
  const blank = (v) => v === undefined || v === null || v === '';
  const same = (a, b) => {
    if (blank(a) || blank(b)) return blank(a) && blank(b);
    return field === 'price' ? n(a) === n(b) : a === b;
  };
  return yarns.filter((y) => chosen.has(y.id) && !y.deleted && !same(y[field], value)).map((y) => ({ ...y, [field]: value }));
}

/** Filtre : coche la valeur, ou la décoche si elle l'est déjà. */
export function toggleValue(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** « Tout sélectionner » : coche les fils affichés, ou les décoche s'ils le sont tous. Les fils masqués gardent leur état. */
export function toggleAll(selected, visibleIds) {
  const next = new Set(selected);
  const all = visibleIds.length > 0 && visibleIds.every((id) => next.has(id));
  for (const id of visibleIds) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** Les projets qui utilisent des fils à supprimer, sans ces fils (les originaux ne sont pas modifiés). */
export function withoutYarns(projects, ids) {
  const gone = new Set(ids);
  const used = (s) => (s.allocations || []).some((a) => gone.has(a.yarnId));
  return projects
    .filter((p) => !p.deleted && (p.slots || []).some(used))
    .map((p) => ({ ...p, slots: p.slots.map((s) => (used(s) ? { ...s, allocations: s.allocations.filter((a) => !gone.has(a.yarnId)) } : s)) }));
}

// ---------- Choisir un fil ----------

export function matchesFilters(y, f = {}) {
  if (f.weights && f.weights.length && !f.weights.includes(y.weightCategory)) return false;
  if (f.materials && f.materials.length && !f.materials.includes(y.material)) return false;
  if (f.colors && f.colors.length && !f.colors.includes(y.colorKey)) return false;
  return true;
}

/** Fils à proposer pour une petite quantité : mêmes couleur et épaisseur d'abord, puis les plus petits restes. */
export function scrapsCandidates(slot, yarns, projects, opts = {}) {
  const filters = opts.filters || {};
  const projectId = opts.projectId ?? null;
  return yarns
    .filter((y) => !y.deleted && y.inStock !== false && matchesFilters(y, filters))
    .map((y) => ({
      yarn: y,
      available: availableGrams(y, projects, projectId),
      sameWeight: !!slot.weightCategory && slot.weightCategory === y.weightCategory,
      sameColor: !!slot.colorKey && slot.colorKey === y.colorKey,
    }))
    .filter((r) => r.available > 0)
    .sort((a, b) => Number(b.sameColor) - Number(a.sameColor) || Number(b.sameWeight) - Number(a.sameWeight) || a.available - b.available);
}

/**
 * Classe les fils du stock pour une ligne de matériel :
 * enough (assez seul), combine (assez à deux), insufficient (pas assez ou réservé).
 */
export function candidatesForSlot(slot, yarns, projects, opts = {}) {
  const margin = opts.margin ?? DEFAULTS.margin;
  const projectId = opts.projectId ?? null;
  const filters = opts.filters || {};
  const pool = yarns.filter((y) => !y.deleted && y.inStock !== false && matchesFilters(y, filters));
  const rows = pool.map((y) => {
    const need = needGrams(slot, y);
    const needM = withMargin(need, margin);
    const remaining = remainingGrams(y);
    const available = availableGrams(y, projects, projectId);
    const sameWeight = !!slot.weightCategory && slot.weightCategory === y.weightCategory;
    const sameColor = !!slot.colorKey && slot.colorKey === y.colorKey;
    return { yarn: y, need, needM, remaining, available, sameWeight, sameColor };
  });
  const enough = [];
  const insufficient = [];
  for (const r of rows) {
    if (r.needM === null) {
      insufficient.push({ ...r, reason: 'unknown', short: null });
    } else if (r.available >= r.needM) {
      enough.push({ ...r, leftover: r.available - r.needM });
    } else if (r.remaining >= r.needM) {
      insufficient.push({ ...r, reason: 'reserved', short: r.needM - r.available });
    } else {
      insufficient.push({ ...r, reason: 'short', short: r.needM - r.available });
    }
  }
  enough.sort((a, b) => Number(b.sameWeight) - Number(a.sameWeight) || Number(b.sameColor) - Number(a.sameColor) || a.leftover - b.leftover);
  insufficient.sort((a, b) => (a.short ?? 1e9) - (b.short ?? 1e9));

  const combine = [];
  const partial = insufficient.filter((r) => r.reason !== 'unknown' && r.available > 0);
  for (let i = 0; i < partial.length; i++) {
    for (let j = i + 1; j < partial.length; j++) {
      const a = partial[i];
      const b = partial[j];
      const needM = a.needM;
      if (needM === null) continue;
      // On ne combine que des fils de même épaisseur : mélanger deux épaisseurs donne un ouvrage irrégulier.
      if (a.yarn.weightCategory !== b.yarn.weightCategory) continue;
      const sum = a.available + b.available;
      if (sum >= needM) {
        combine.push({ yarns: [a, b], sum, needM, leftover: sum - needM, sameWeight: a.sameWeight && b.sameWeight });
      }
    }
  }
  combine.sort((a, b) => Number(b.sameWeight) - Number(a.sameWeight) || a.leftover - b.leftover);
  return { enough, combine: combine.slice(0, 5), insufficient };
}

/** Répartit le besoin sur les fils choisis, dans l'ordre. */
export function allocateAcross(chosen, needM) {
  let remaining = needM;
  const out = [];
  for (const c of chosen) {
    if (remaining <= 0) break;
    const g = Math.min(c.available, remaining);
    if (g > 0) {
      out.push({ yarnId: c.yarn.id, grams: Math.ceil(g) });
      remaining -= g;
    }
  }
  return out;
}

// ---------- Fin de projet ----------

/** Applique la consommation d'un projet terminé et retire du stock les restes sous le seuil. */
export function finishConsumption(yarn, allocatedGrams, weighedAfter, threshold = DEFAULTS.restThreshold) {
  const next = { ...yarn };
  if (weighedAfter !== null && weighedAfter !== undefined && weighedAfter !== '') {
    next.weighedGrams = Math.max(0, n(weighedAfter));
  } else if (next.weighedGrams !== null && next.weighedGrams !== undefined && next.weighedGrams !== '') {
    next.weighedGrams = Math.max(0, n(next.weighedGrams) - n(allocatedGrams));
  } else {
    next.usedGrams = n(next.usedGrams) + n(allocatedGrams);
  }
  next.inStock = remainingGrams(next) >= threshold;
  return next;
}

// ---------- Formats ----------

export function fmtGrams(g) {
  const r = Math.round(g);
  return `${r.toLocaleString('fr-FR')} g`;
}

export function fmtMeters(m) {
  if (m === null || m === undefined) return '';
  return `${Math.round(m).toLocaleString('fr-FR')} m`;
}

export function fmtEuro(v) {
  return `${(Math.round(v * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

/** Un lien saisi (ou reçu de la synchro) n'est ouvrable que s'il commence par http:// ou https:// (jamais javascript:). */
export function safeHttpUrl(u) {
  const s = String(u || '').trim();
  try {
    const x = new URL(s);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
  } catch {
    return '';
  }
}

/** Adresse d'un projet Supabase : https obligatoire (http seulement en local). Renvoie l'origine, ou '' si invalide. */
export function safeServerUrl(u) {
  try {
    const x = new URL(String(u || '').trim());
    const local = x.hostname === 'localhost' || x.hostname === '127.0.0.1';
    return x.protocol === 'https:' || (x.protocol === 'http:' && local) ? x.origin : '';
  } catch {
    return '';
  }
}

/** Seuls les PDF et les images courantes gardent leur type ; tout le reste devient un simple fichier à télécharger. */
export function safeBlobType(t) {
  const s = String(t || '').toLowerCase().split(';')[0].trim();
  return /^(application\/pdf|image\/(jpeg|png|webp|gif|avif|heic|heif))$/.test(s) ? s : 'application/octet-stream';
}

/** « Mettre à jour l'appli » : ne retire que le service et les caches de mes-fils. D'autres applis partagent la même adresse. */
export async function resetAppShell({ serviceWorker, cacheStorage, scope }) {
  if (serviceWorker) {
    const regs = await serviceWorker.getRegistrations();
    await Promise.all(regs.filter((r) => r.scope === scope).map((r) => r.unregister()));
  }
  if (cacheStorage) {
    const keys = await cacheStorage.keys();
    await Promise.all(keys.filter((k) => k.startsWith('mes-fils-')).map((k) => cacheStorage.delete(k)));
  }
}

export function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ---------- Dates et temps (calendrier des projets) ----------

const pad2 = (x) => String(x).padStart(2, '0');

/** Date locale du jour au format AAAA-MM-JJ. */
export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** AAAA-MM-JJ → Date locale à midi (évite les décalages d'heure d'été). */
export function parseISO(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : null;
}

export function addDays(iso, days) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return todayISO(d);
}

/** Nombre de jours entre deux dates, premier et dernier jour compris (début = fin → 1 jour). */
export function daysBetween(fromISO, toISO) {
  const a = parseISO(fromISO);
  const b = parseISO(toISO);
  if (!a || !b) return null;
  return Math.round((b - a) / 86400000) + 1;
}

/** 150 → « 2 h 30 », 45 → « 45 min », 0 → « 0 min ». */
export function fmtDuration(minutes) {
  const m = Math.max(0, Math.round(n(minutes)));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${pad2(r)}` : `${h} h`;
}

/** Date limite d'un projet : champ « deadline », ou l'ancienne date limite de cadeau. */
export function projectDeadline(p) {
  return p.deadline || p.giftDeadline || '';
}

/** Événements d'un projet pour le calendrier : début, fin, date limite. */
export function projectEvents(projects) {
  const out = [];
  for (const p of projects) {
    if (p.deleted) continue;
    if (p.startedAt) out.push({ date: p.startedAt, type: 'start', projectId: p.id, name: p.name });
    if (p.finishedAt) out.push({ date: p.finishedAt, type: 'end', projectId: p.id, name: p.name });
    const dl = projectDeadline(p);
    if (dl) out.push({ date: dl, type: 'deadline', projectId: p.id, name: p.name, done: ['termine', 'offert'].includes(p.status) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Période d'un projet : du début à la fin, ou jusqu'à aujourd'hui s'il est en cours. */
export function projectSpan(p, today = todayISO()) {
  if (!p.startedAt) return null;
  const end = p.finishedAt || (p.status === 'en_cours' ? today : null);
  return end && end >= p.startedAt ? [p.startedAt, end] : [p.startedAt, p.startedAt];
}

/** Semaines (lundi en premier) d'un mois : tableaux de 7 dates AAAA-MM-JJ, avec les jours voisins du mois. */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7; // lundi = 0
  const start = new Date(year, month, 1 - offset, 12);
  const weeks = [];
  const cur = new Date(start);
  for (let w = 0; w < 6; w++) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push(todayISO(cur));
      cur.setDate(cur.getDate() + 1);
    }
    if (w >= 4 && week[0].slice(0, 7) > `${year}-${pad2(month + 1)}`) break;
    weeks.push(week);
  }
  return weeks;
}

// ---------- Faisable avec le stock, liste de courses ----------

/** Essaie de couvrir une ligne avec un fil, sinon deux de même épaisseur. `avail` (id → grammes libres) est entamé si ça passe. */
function coverSlot(slot, yarns, avail, already, margin, strictColor) {
  const pool = yarns.filter(
    (y) =>
      avail.get(y.id) > 0 &&
      (!slot.weightCategory || y.weightCategory === slot.weightCategory) &&
      (!strictColor || !slot.colorKey || y.colorKey === slot.colorKey),
  );
  const rest = (y) => {
    const need = withMargin(needGrams(slot, y), margin);
    return need === null ? null : Math.max(0, need - already);
  };
  const sameColor = (y) => Number(!!slot.colorKey && y.colorKey === slot.colorKey);
  const single = pool
    .filter((y) => rest(y) !== null && avail.get(y.id) >= rest(y))
    .sort((a, b) => sameColor(b) - sameColor(a) || avail.get(a.id) - avail.get(b.id))[0];
  if (single) {
    avail.set(single.id, avail.get(single.id) - rest(single));
    return { ok: true, partial: 0 };
  }
  let best = { sum: 0, ids: [] };
  const bySize = [...pool].sort((a, b) => avail.get(b.id) - avail.get(a.id));
  for (const a of bySize) {
    const b = bySize.find((x) => x !== a && x.weightCategory === a.weightCategory);
    const sum = avail.get(a.id) + (b ? avail.get(b.id) : 0);
    if (sum > best.sum) best = { sum, ids: b ? [a, b] : [a] };
  }
  const need = best.ids.length ? rest(best.ids[0]) : null;
  if (need !== null && best.sum >= need) {
    let left = need;
    for (const y of best.ids) {
      const g = Math.min(left, avail.get(y.id));
      avail.set(y.id, avail.get(y.id) - g);
      left -= g;
    }
    return { ok: true, partial: 0 };
  }
  return { ok: false, partial: best.sum };
}

/**
 * Ce qui manque à un projet, ses fils déjà choisis compris. Les autres lignes piochent dans le stock libre,
 * un même gramme ne servant qu'une fois. `strictColor` : la couleur demandée par la ligne est exigée.
 */
export function planProject(project, yarns, projects, margin = DEFAULTS.margin, { strictColor = true } = {}) {
  const stock = yarns.filter((y) => !y.deleted && y.inStock !== false);
  const avail = new Map(stock.map((y) => [y.id, availableGrams(y, projects, project.id)]));
  const byId = Object.fromEntries(stock.map((y) => [y.id, y]));
  const slots = (project.slots || []).filter((s) => (s.kind || 'yarn') === 'yarn');
  const taken = slots.map((s) => {
    let got = 0;
    let ref = null;
    for (const a of s.allocations || []) {
      const free = avail.get(a.yarnId) || 0;
      const g = Math.min(n(a.grams), free);
      if (byId[a.yarnId]) ref = ref || byId[a.yarnId];
      avail.set(a.yarnId, free - g);
      got += g;
    }
    return { slot: s, got, ref };
  });
  const missing = [];
  let unknown = 0;
  taken.sort((a, b) => (needGrams(b.slot, b.ref) || 0) - (needGrams(a.slot, a.ref) || 0));
  for (const { slot, got, ref } of taken) {
    const need = withMargin(needGrams(slot, ref), margin);
    if (need !== null && got >= need) continue;
    if (need === null && slot.scraps) {
      const any = ref || coverSlot({ ...slot, grams: 1 }, stock, new Map(avail), 0, 0, strictColor).ok;
      if (!any) missing.push({ slot, grams: null, meters: null });
      continue;
    }
    if (need === null && !(n(slot.meters) > 0)) {
      unknown++;
      continue;
    }
    const res = coverSlot(slot, stock, avail, got, margin, strictColor);
    if (res.ok) continue;
    missing.push({
      slot,
      grams: need === null ? null : Math.max(1, Math.ceil(need - got - res.partial)),
      meters: need === null ? Math.ceil(n(slot.meters) * (1 + margin)) : null,
    });
  }
  return { missing, unknown, count: slots.length };
}

/** « oui » : tout est en stock ; « couleurs » : en stock mais dans d'autres couleurs ; « non » ; « inconnu ». */
export function feasibility(project, yarns, projects, margin = DEFAULTS.margin) {
  const strict = planProject(project, yarns, projects, margin);
  if (!strict.count) return 'inconnu';
  if (!strict.missing.length) return strict.unknown ? 'inconnu' : 'oui';
  const loose = planProject(project, yarns, projects, margin, { strictColor: false });
  if (loose.missing.length) return 'non';
  return loose.unknown ? 'inconnu' : 'couleurs';
}

/** Les lignes à acheter, projet par projet : en cours d'abord, puis en pause, puis les envies. */
export function shoppingList(projects, yarns, margin = DEFAULTS.margin) {
  const order = ['en_cours', 'en_pause', 'envie'];
  return projects
    .filter((p) => !p.deleted && order.includes(p.status))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || (a.name || '').localeCompare(b.name || '', 'fr'))
    .map((project) => ({ project, lines: planProject(project, yarns, projects, margin).missing }))
    .filter((r) => r.lines.length);
}

// ---------- Bilan ----------

export function stockSummary(yarns) {
  const out = { count: 0, grams: 0, meters: 0, value: 0, noPrice: 0, noMeters: 0 };
  for (const y of yarns) {
    if (y.deleted || y.inStock === false) continue;
    const g = remainingGrams(y);
    out.count++;
    out.grams += g;
    const m = metersFromGrams(y, g);
    if (m) out.meters += m;
    else out.noMeters++;
    const skeins = skeinsFromGrams(y, g);
    if (skeins === null || y.price === '' || y.price === null || y.price === undefined) out.noPrice++;
    else out.value += skeins * n(y.price);
  }
  return out;
}

// ---------- Annuler « Terminé » ----------

const quantities = (y) => ({ usedGrams: y.usedGrams ?? 0, weighedGrams: y.weighedGrams ?? null, inStock: y.inStock !== false });

export function consumptionRecord(before, after) {
  return { yarnId: before.id, before: quantities(before), after: quantities(after) };
}

/** Le fil tel qu'il était avant la fin du projet, ou null s'il a changé depuis (on n'écrase pas une pesée plus récente). */
export function restoreConsumption(yarn, record) {
  const now = quantities(yarn);
  const same = Object.keys(record.after).every((k) => now[k] === record.after[k]);
  return same ? { ...yarn, ...record.before } : null;
}

// ---------- Matériel du patron (crochets, accessoires) ----------

/** Texte d'un crochet : « Crochet 2,5 mm » même si la ligne ne porte que la taille. */
export function hookText(m) {
  const label = String(m.label || '').trim();
  const size = n(m.size) > 0 ? `${String(n(m.size)).replace('.', ',')} mm` : '';
  if (!label) return size ? `Crochet ${size}` : 'Crochet';
  return size && !/\d/.test(label) ? `${label} ${size}` : label;
}

/** Crochets et accessoires d'un patron, dans l'ordre du patron (les fils ont leur propre section). */
export function patternTools(pattern) {
  const mats = (pattern && pattern.materials) || [];
  return {
    hooks: mats.filter((m) => m.kind === 'hook').map(hookText),
    accessories: mats.filter((m) => m.kind === 'accessory' && String(m.label || '').trim()).map((m) => String(m.label).trim()),
  };
}

// ---------- Rognage des marges des pages (lecteur) ----------

/**
 * Zone occupée par du contenu dans une page dessinée (pixels RGBA), marges vides exclues.
 * `null` si le fond n'est pas uni (image pleine page, scan) : on ne rogne pas. `{ blank: true }` si la page est vide.
 */
export function pageContentBox(rgba, w, h) {
  if (w < 4 || h < 4) return null;
  const at = (x, y) => (y * w + x) * 4;
  const o = at(1, 1);
  const bg = [rgba[o], rgba[o + 1], rgba[o + 2]];
  const far = (i) => Math.abs(rgba[i] - bg[0]) + Math.abs(rgba[i + 1] - bg[1]) + Math.abs(rgba[i + 2] - bg[2]) > 60;
  if ([at(w - 2, 1), at(1, h - 2), at(w - 2, h - 2)].some(far)) return null;
  const rows = new Uint32Array(h);
  const cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    let i = y * w * 4;
    for (let x = 0; x < w; x++, i += 4) {
      if (far(i)) {
        rows[y]++;
        cols[x]++;
      }
    }
  }
  // Une ligne ou une colonne doit compter au moins 2 points : un grain de poussière ne compte pas
  const first = (a) => {
    let k = 0;
    while (k < a.length && a[k] < 2) k++;
    return k;
  };
  const last = (a) => {
    let k = a.length - 1;
    while (k >= 0 && a[k] < 2) k--;
    return k + 1;
  };
  const box = { x0: first(cols), x1: last(cols), y0: first(rows), y1: last(rows) };
  return box.x1 > box.x0 && box.y1 > box.y0 ? box : { blank: true };
}

/**
 * Rectangles à garder pour chaque page d'un fichier. Même bande de largeur pour toutes les pages
 * (le texte garde la même taille d'une page à l'autre), hauteur propre à chaque page.
 * `null` si on ne doit rien rogner : un fond non uni, trop peu à gagner, ou un contenu trop étroit pour être crédible.
 */
export function cropRects(boxes, sizes, pad = 0.025) {
  const used = boxes.filter((b) => b && !b.blank);
  if (!used.length || boxes.some((b) => b === null)) return null;
  const W = sizes[0].w; // toutes les pages sont dessinées à la même largeur
  const margin = Math.round(W * pad);
  const left = Math.max(0, Math.min(...used.map((b) => b.x0)) - margin);
  const right = Math.min(W, Math.max(...used.map((b) => b.x1)) + margin);
  const kept = right - left;
  if (kept > W * 0.96 || kept < W * 0.5) return null;
  return boxes.map((b, i) => {
    const H = sizes[i].h;
    const top = b && !b.blank ? Math.max(0, b.y0 - margin) : 0;
    const bottom = b && !b.blank ? Math.min(H, b.y1 + margin) : H;
    return { x: left, y: top, w: kept, h: bottom - top };
  });
}

// ---------- Compteur de rangs ----------

export function countersOf(project) {
  return project.counters && project.counters.length ? project.counters : [{ id: 'rangs', name: 'Rangs', value: 0, total: null }];
}

export function stepCounter(counters, id, delta) {
  return counters.map((c) => (c.id === id ? { ...c, value: Math.max(0, n(c.value) + delta) } : c));
}

/** Remet un compteur à zéro (les autres ne bougent pas). */
export function resetCounter(counters, id) {
  return counters.map((c) => (c.id === id ? { ...c, value: 0 } : c));
}

// ---------- Séances de crochet ----------

/** Ajoute du temps au total et à la ligne du jour (une ligne par jour et par type). */
export function addSession(project, minutes, date, type = 'seance') {
  const sessions = [...(project.sessions || [])];
  const i = sessions.findIndex((s) => s.date === date && s.type === type);
  if (i >= 0) sessions[i] = { ...sessions[i], minutes: sessions[i].minutes + minutes };
  else sessions.push({ id: uid(), date, type, minutes });
  return { sessions: sessions.filter((s) => s.minutes !== 0), workMinutes: Math.max(0, n(project.workMinutes) + minutes) };
}

/** Minutes écoulées depuis le début d'une séance (arrondies). */
export function minutesSince(start, now = Date.now()) {
  return Math.max(0, Math.round((now - start) / 60000));
}

/** Démarrage du chrono : le début du projet se remplit tout seul. */
export function startTimerPatch(project, now = Date.now(), today = todayISO()) {
  const patch = { timerStart: now };
  if (!project.startedAt && project.status !== 'termine') patch.startedAt = today;
  return patch;
}

/** Arrêt du chrono : la séance en cours (au moins 1 min) rejoint le total et l'historique. */
export function timerPatch(project, now = Date.now()) {
  if (!project.timerStart) return {};
  const mins = Math.max(1, minutesSince(project.timerStart, now));
  return { ...addSession(project, mins, todayISO(new Date(project.timerStart))), timerStart: null };
}

export function removeSession(project, id) {
  const gone = (project.sessions || []).find((s) => s.id === id);
  if (!gone) return {};
  return { sessions: project.sessions.filter((s) => s.id !== id), workMinutes: Math.max(0, n(project.workMinutes) - gone.minutes) };
}

// ---------- Sauvegarde ----------

/** Tous les fichiers (photos, PDF) cités par les données. */
export function fileIds(data) {
  const ids = new Set();
  const live = (list) => (list || []).filter((d) => !d.deleted);
  for (const y of live(data.yarns)) ids.add(y.photoId);
  for (const p of live(data.patterns)) {
    ids.add(p.photoId);
    ids.add(p.fileId);
    for (const f of p.files || []) ids.add(f.id);
  }
  for (const p of live(data.projects)) for (const id of p.photos || []) ids.add(id);
  return [...ids].filter(Boolean);
}
