import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  knownYarn, guessWeightCategory, WEIGHT_GUIDE, WEIGHTS,
  skeinsText,
  safeHttpUrl, safeServerUrl, safeBlobType, resetAppShell,
  remainingGrams, metersFromGrams, stockLevel, reservedGrams, availableGrams, needGrams, withMargin,
  slotStatus, projectStatus, candidatesForSlot, scrapsCandidates, allocateAcross, finishConsumption, projectCost, reservesYarns,
  BULK_FIELDS, parseBulkValue, bulkChanges, toggleAll, toggleValue, withoutYarns,
} from '../js/logic.js';

const phil = { id: 'phil', name: 'Phil Coton 4', skeins: 20, gramsPerSkein: 50, metersPerSkein: 85, usedGrams: 233, weightCategory: 'Worsted', material: 'Coton', inStock: true, price: 3.99 };
const rose = { id: 'rose', name: 'Rose Water', skeins: 5, gramsPerSkein: 125, metersPerSkein: 100, weightCategory: 'Bulky', material: 'Coton', inStock: true };
const salt = { id: 'salt', name: 'Salt', skeins: 2, gramsPerSkein: 125, metersPerSkein: 100, weightCategory: 'Bulky', material: 'Coton', inStock: true };
const moutarde = { id: 'mout', name: 'Moutarde', skeins: 1, gramsPerSkein: 125, metersPerSkein: 100, weightCategory: 'Bulky', material: 'Coton', inStock: true };
const mohair = { id: 'moh', name: 'Eglantine', skeins: 8, gramsPerSkein: 25, metersPerSkein: 200, weightCategory: 'Fingering', material: 'Mohair', inStock: true };
const white = { id: 'white', name: 'White', skeins: 2, gramsPerSkein: 100, metersPerSkein: 120, weightCategory: 'Worsted', inStock: true };

test('restant, mètres et niveaux (valeurs de la maquette)', () => {
  assert.equal(remainingGrams(phil), 767);
  assert.equal(Math.round(metersFromGrams(phil, 767)), 1304);
  assert.equal(stockLevel(767).label, 'Gros stock');
  assert.equal(stockLevel(250).label, 'Moyen');
  assert.equal(stockLevel(125).label, 'Petit');
  assert.equal(stockLevel(99).label, 'Quasi fini');
});

test('le poids pesé remplace le calcul', () => {
  assert.equal(remainingGrams({ ...phil, weighedGrams: 600 }), 600);
  assert.equal(remainingGrams({ ...phil, weighedGrams: 0 }), 0);
});

test('besoin et marge de 10 %', () => {
  assert.equal(withMargin(600), 660);
  assert.equal(withMargin(300), 330);
  assert.equal(withMargin(170), 187);
  assert.equal(needGrams({ skeins: 3, skeinGrams: 50 }), 150);
  assert.equal(Math.round(needGrams({ meters: 340, skeinGrams: 50, skeinMeters: 85 })), 200);
  assert.equal(Math.round(needGrams({ meters: 340 }, phil)), 200);
  assert.equal(needGrams({ meters: 340 }), null);
});

test('réservations : en cours oui, en pause selon l\'interrupteur, terminé non', () => {
  const slot = { allocations: [{ yarnId: 'white', grams: 187 }] };
  const base = { id: 'p1', slots: [slot] };
  assert.equal(reservedGrams('white', [{ ...base, status: 'en_cours' }]), 187);
  assert.equal(reservedGrams('white', [{ ...base, status: 'en_pause' }]), 187);
  assert.equal(reservedGrams('white', [{ ...base, status: 'en_pause', keepReservedOnPause: false }]), 0);
  assert.equal(reservedGrams('white', [{ ...base, status: 'envie' }]), 0);
  assert.equal(reservedGrams('white', [{ ...base, status: 'termine' }]), 0);
  assert.equal(reservedGrams('white', [{ ...base, status: 'en_cours' }], 'p1'), 0);
  assert.equal(availableGrams(white, [{ ...base, status: 'en_cours' }]), 13);
  assert.equal(reservesYarns({ status: 'offert' }), false);
});

test('Assez de fil / il manque pour le plaid d\'exemple', () => {
  const byId = { phil, rose, mohair };
  const slotCoton = { kind: 'yarn', grams: 600, weightCategory: 'Worsted', allocations: [{ yarnId: 'phil', grams: 660 }] };
  const slotMohair = { kind: 'yarn', grams: 250, weightCategory: 'Fingering', allocations: [{ yarnId: 'moh', grams: 200 }] };
  const st1 = slotStatus(slotCoton, byId, [], null);
  assert.equal(st1.needMargin, 660);
  assert.equal(st1.ok, true);
  const st2 = slotStatus(slotMohair, byId, [], null);
  assert.equal(st2.needMargin, 275);
  assert.equal(st2.ok, false);
  assert.equal(st2.shortfall, 75);
  const ps = projectStatus({ id: 'x', slots: [slotCoton, slotMohair] }, byId, []);
  assert.equal(ps.all, false);
  assert.equal(ps.missing, 1);
  const none = projectStatus({ id: 'y', slots: [{ kind: 'yarn', grams: 100, allocations: [] }] }, byId, []);
  assert.equal(none.missing, 0);
  assert.equal(none.pending, 1);
});

test('choisir un fil : assez / à combiner / pas assez (écran 5)', () => {
  const yarns = [rose, phil, salt, moutarde, mohair];
  const slot = { kind: 'yarn', grams: 300, weightCategory: 'Bulky' };
  const res = candidatesForSlot(slot, yarns, []);
  assert.deepEqual(res.enough.map((r) => r.yarn.id), ['rose', 'phil']);
  assert.equal(res.enough[0].leftover, 625 - 330);
  assert.equal(res.enough[1].leftover, 437);
  assert.equal(res.combine.length, 1);
  assert.deepEqual(res.combine[0].yarns.map((r) => r.yarn.id).sort(), ['mout', 'salt']);
  assert.equal(res.combine[0].sum, 375);
  const moh = res.insufficient.find((r) => r.yarn.id === 'moh');
  assert.equal(moh.short, 330 - 200);
});

test('un fil réservé ailleurs n\'est plus proposé comme suffisant', () => {
  const other = { id: 'other', status: 'en_cours', slots: [{ allocations: [{ yarnId: 'rose', grams: 500 }] }] };
  const res = candidatesForSlot({ kind: 'yarn', grams: 300 }, [rose], [other]);
  assert.equal(res.enough.length, 0);
  assert.equal(res.insufficient[0].reason, 'reserved');
  const same = candidatesForSlot({ kind: 'yarn', grams: 300 }, [rose], [other], { projectId: 'other' });
  assert.equal(same.enough.length, 1);
});

test('filtres facultatifs', () => {
  const res = candidatesForSlot({ kind: 'yarn', grams: 100 }, [rose, mohair], [], { filters: { materials: ['Mohair'] } });
  const ids = [...res.enough, ...res.insufficient].map((r) => r.yarn.id);
  assert.deepEqual(ids, ['moh']);
});

test('répartition sur plusieurs fils', () => {
  const chosen = [{ yarn: salt, available: 250 }, { yarn: moutarde, available: 125 }];
  assert.deepEqual(allocateAcross(chosen, 330), [{ yarnId: 'salt', grams: 250 }, { yarnId: 'mout', grams: 80 }]);
});

test('fin de projet : consommation et seuil de 20 g', () => {
  const a = finishConsumption(white, 187, null);
  assert.equal(remainingGrams(a), 13);
  assert.equal(a.inStock, false);
  const b = finishConsumption(white, 100, 40);
  assert.equal(remainingGrams(b), 40);
  assert.equal(b.inStock, true);
});

test('coût du projet', () => {
  const project = { slots: [{ allocations: [{ yarnId: 'phil', grams: 100 }] }] };
  const c = projectCost(project, { phil });
  assert.equal(Math.round(c.total * 100) / 100, 7.98);
  assert.equal(c.complete, true);
  const c2 = projectCost({ slots: [{ allocations: [{ yarnId: 'rose', grams: 100 }] }] }, { rose });
  assert.equal(c2.complete, false);
});

test('petite quantité : assez dès qu’un fil est choisi, restes proposés par ordre', () => {
  const slot = { id: 's', kind: 'yarn', scraps: true, weightCategory: 'Bulky', colorKey: 'rouge', allocations: [] };
  const project = { id: 'p', status: 'en_cours', slots: [slot] };
  const byId = { mout: moutarde, salt };
  assert.equal(slotStatus(slot, byId, [project], project).ok, null);
  assert.equal(projectStatus(project, byId, [project]).pending, 1);
  const chosen = { ...slot, allocations: [{ yarnId: 'mout', grams: 10 }] };
  const st = slotStatus(chosen, byId, [{ ...project, slots: [chosen] }], project);
  assert.equal(st.ok, true);
  assert.equal(st.unknown, false);
  const red = { ...mohair, id: 'red', colorKey: 'rouge', weightCategory: 'Fingering', skeins: 1 };
  const list = scrapsCandidates(slot, [salt, moutarde, red], [], {});
  assert.equal(list[0].yarn.id, 'red'); // même couleur d'abord
  assert.equal(list[1].yarn.id, 'mout'); // puis même épaisseur, plus petit reste en premier
  // un besoin chiffré reste prioritaire sur le mode « restes »
  const known = { ...slot, grams: 500 };
  assert.equal(slotStatus(known, byId, [project], project).scraps, undefined);
});

test('dates : durée, formats, grille du mois et événements', async () => {
  const L = await import('../js/logic.js');
  assert.equal(L.daysBetween('2026-11-01', '2026-11-01'), 1);
  assert.equal(L.daysBetween('2026-10-28', '2026-11-03'), 7); // heure d'été comprise
  assert.equal(L.addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(L.fmtDuration(150), '2 h 30');
  assert.equal(L.fmtDuration(45), '45 min');
  assert.equal(L.fmtDuration(120), '2 h');
  const weeks = L.monthGrid(2026, 10); // novembre 2026 : le 1er est un dimanche
  assert.equal(weeks[0][0], '2026-10-26');
  assert.equal(weeks[0][6], '2026-11-01');
  assert.ok(weeks.flat().includes('2026-11-30'));
  assert.ok(weeks.every((w) => w.length === 7));
  const ev = L.projectEvents([
    { id: 'a', name: 'Renard', startedAt: '2026-11-02', giftDeadline: '2026-12-20', status: 'en_cours' },
    { id: 'b', name: 'Plaid', startedAt: '2026-10-01', finishedAt: '2026-10-20', deadline: '2026-10-25', status: 'termine' },
  ]);
  assert.deepEqual(ev.map((e) => e.type + e.date), ['start2026-10-01', 'end2026-10-20', 'deadline2026-10-25', 'start2026-11-02', 'deadline2026-12-20']);
  assert.equal(ev.find((e) => e.projectId === 'b' && e.type === 'deadline').done, true);
  assert.deepEqual(L.projectSpan({ startedAt: '2026-11-02', status: 'en_cours' }, '2026-11-05'), ['2026-11-02', '2026-11-05']);
});

test('liens : seulement http(s), jamais javascript:', () => {
  assert.equal(safeHttpUrl('javascript:alert(1)'), '');
  assert.equal(safeHttpUrl('  JaVaScRiPt:alert(1)'), '');
  assert.equal(safeHttpUrl('data:text/html,<script>1</script>'), '');
  assert.equal(safeHttpUrl('vbscript:x'), '');
  assert.equal(safeHttpUrl('pas un lien'), '');
  assert.equal(safeHttpUrl('https://example.com/fil?a=1'), 'https://example.com/fil?a=1');
});

test('adresse du serveur : https obligatoire (http seulement en local)', () => {
  assert.equal(safeServerUrl('https://abc.supabase.co/'), 'https://abc.supabase.co');
  assert.equal(safeServerUrl('http://abc.supabase.co'), '');
  assert.equal(safeServerUrl('http://localhost:54321'), 'http://localhost:54321');
  assert.equal(safeServerUrl('javascript:alert(1)'), '');
  assert.equal(safeServerUrl(''), '');
});

test('fichiers reçus : seuls PDF et images gardent leur type', () => {
  assert.equal(safeBlobType('application/pdf'), 'application/pdf');
  assert.equal(safeBlobType('image/jpeg'), 'image/jpeg');
  assert.equal(safeBlobType('IMAGE/PNG; charset=x'), 'image/png');
  assert.equal(safeBlobType('text/html'), 'application/octet-stream');
  assert.equal(safeBlobType('image/svg+xml'), 'application/octet-stream');
  assert.equal(safeBlobType(''), 'application/octet-stream');
});

test('mise à jour : ne retire que le service et les caches de mes-fils (adresse partagée avec d’autres applis)', async () => {
  const retires = [];
  const scope = 'https://exemple.github.io/mes-fils/';
  const reg = (s) => ({ scope: s, unregister: async () => retires.push(s) });
  const regs = [reg('https://exemple.github.io/nikki-app/'), reg(scope), reg('https://exemple.github.io/')];
  const supprimes = [];
  const cacheStorage = {
    keys: async () => ['mes-fils-v15', 'programme-12s-v4', 'mes-fils-v16', 'workbox-precache-v2-https://exemple.github.io/nikki-app/'],
    delete: async (k) => supprimes.push(k),
  };
  await resetAppShell({ serviceWorker: { getRegistrations: async () => regs }, cacheStorage, scope });
  assert.deepEqual(retires, [scope]);
  assert.deepEqual(supprimes, ['mes-fils-v15', 'mes-fils-v16']);
});

test('mise à jour : fonctionne sans service ni cache (navigateur qui les bloque)', async () => {
  await resetAppShell({ scope: 'https://exemple.github.io/mes-fils/' });
});

test('pelote entamée : s\'ajoute aux pelotes entières', () => {
  const y = { skeins: 1, gramsPerSkein: 50, metersPerSkein: 121, openedGrams: 18, usedGrams: 0 };
  assert.equal(remainingGrams(y), 68);
  assert.equal(remainingGrams({ ...y, usedGrams: 20 }), 48);
  assert.equal(skeinsText(y), '≈ 1,4 pelote');
  assert.equal(skeinsText({ ...y, skeins: 3 }), '≈ 3,4 pelotes');
  assert.equal(skeinsText({ ...y, skeins: 0 }), '≈ 0,4 pelote');
  assert.equal(skeinsText({ skeins: 2, gramsPerSkein: 50 }), '2 pelotes');
  assert.equal(skeinsText({ skeins: 1, gramsPerSkein: 50, weighedGrams: 72 }), '≈ 1,4 pelote');
  assert.equal(skeinsText({ skeins: 1, gramsPerSkein: 50, weighedGrams: 0 }), '');
  assert.equal(skeinsText({ skeins: 2 }), '2 pelotes');
  assert.equal(remainingGrams({ ...y, weighedGrams: 60 }), 60);
});

test('épaisseur devinée d\'après le nom du fil', () => {
  assert.equal(guessWeightCategory('Phil Coton 3'), 'Sport');
  assert.equal(guessWeightCategory('Phildar Coton 3'), 'Sport');
  assert.equal(guessWeightCategory('Scheepjes Catona'), 'Fingering');
  assert.equal(guessWeightCategory('Ricorumi DK'), 'DK');
  assert.equal(knownYarn('Ricorumi DK').brand, 'Rico Design');
  assert.equal(guessWeightCategory('Phil Coton 5'), '');
  assert.equal(guessWeightCategory(''), '');
  assert.deepEqual(WEIGHT_GUIDE.map((r) => r[0]), WEIGHTS);
});

test('fils connus : Phil Coton 4, Phil Irlandais', () => {
  assert.equal(guessWeightCategory('Phil Coton 4'), 'DK');
  assert.deepEqual(knownYarn('Phildar Coton 4'), { weightCategory: 'DK', material: 'Coton', brand: 'Phildar', gramsPerSkein: 50, metersPerSkein: 85 });
  assert.equal(guessWeightCategory('Phil Coton 4,5'), '');
  assert.equal(guessWeightCategory('Phil Coton 4.5'), '');
  const irl = knownYarn('Phil Irlandais');
  assert.equal(irl.weightCategory, 'Aran');
  assert.equal(irl.metersPerSkein, 100);
  assert.equal(knownYarn('fil inconnu'), null);
});

test('niveau de stock : une pelote entière n\'est jamais « Quasi fini »', () => {
  assert.equal(stockLevel(50).key, 'fini');
  assert.equal(stockLevel(50, { gramsPerSkein: 50 }).key, 'petit');
  assert.equal(stockLevel(72, { gramsPerSkein: 50 }).key, 'petit');
  assert.equal(stockLevel(30, { gramsPerSkein: 50 }).key, 'fini');
  assert.equal(stockLevel(25, { gramsPerSkein: 25 }).key, 'petit');
  assert.equal(stockLevel(150).key, 'petit');
  assert.equal(stockLevel(250, { gramsPerSkein: 50 }).key, 'moyen');
  assert.equal(stockLevel(600).key, 'gros');
});

test('modification en lot : champs proposés', () => {
  assert.deepEqual(BULK_FIELDS.map((f) => f.key), ['boxId', 'weightCategory', 'material', 'brand', 'price', 'purchasedAt']);
});

test('modification en lot : valeurs saisies', () => {
  assert.deepEqual(parseBulkValue('price', ' 3,99 '), { ok: true, value: 3.99 });
  assert.deepEqual(parseBulkValue('price', '0'), { ok: true, value: 0 });
  for (const bad of ['', 'abc', '3,9,9', '-2', '4 euros']) assert.equal(parseBulkValue('price', bad).ok, false, bad);
  assert.deepEqual(parseBulkValue('brand', '  Phildar '), { ok: true, value: 'Phildar' });
  assert.equal(parseBulkValue('brand', '   ').ok, false);
  assert.deepEqual(parseBulkValue('purchasedAt', '2026-11-27'), { ok: true, value: '2026-11-27' });
  assert.equal(parseBulkValue('purchasedAt', '').ok, false);
  assert.deepEqual(parseBulkValue('weightCategory', 'DK'), { ok: true, value: 'DK' });
  assert.equal(parseBulkValue('weightCategory', 'Énorme').ok, false);
  assert.deepEqual(parseBulkValue('material', 'Coton'), { ok: true, value: 'Coton' });
  assert.equal(parseBulkValue('material', '').ok, false);
  assert.deepEqual(parseBulkValue('boxId', ''), { ok: true, value: '' });
  assert.deepEqual(parseBulkValue('boxId', 'b1'), { ok: true, value: 'b1' });
  assert.equal(parseBulkValue('skeins', '3').ok, false);
});

test('modification en lot : seuls les fils choisis qui changent, sans toucher au reste', () => {
  const yarns = [
    { id: 'a', name: 'A', skeins: 2, usedGrams: 10, openedGrams: 5 },
    { id: 'b', name: 'B', boxId: 'b1' },
    { id: 'c', name: 'C', boxId: 'b2' },
    { id: 'd', name: 'D', deleted: true },
  ];
  const out = bulkChanges(yarns, new Set(['a', 'b', 'd', 'disparu']), 'boxId', 'b1');
  assert.deepEqual(out, [{ id: 'a', name: 'A', skeins: 2, usedGrams: 10, openedGrams: 5, boxId: 'b1' }]);
  assert.equal(yarns[0].boxId, undefined);
});

test('modification en lot : une valeur vide ou absente compte comme identique', () => {
  const yarns = [{ id: 'a' }, { id: 'b', boxId: '' }, { id: 'c', boxId: 'b1' }];
  assert.deepEqual(bulkChanges(yarns, ['a', 'b', 'c'], 'boxId', '').map((y) => y.id), ['c']);
  const priced = [{ id: 'a', price: 0 }, { id: 'b', price: null }, { id: 'c', price: '3,5' }];
  assert.deepEqual(bulkChanges(priced, ['a', 'b', 'c'], 'price', 0).map((y) => y.id), ['b', 'c']);
  assert.deepEqual(bulkChanges(priced, ['c'], 'price', 3.5), []);
});

test('modification en lot : un champ hors liste ne modifie rien', () => {
  assert.deepEqual(bulkChanges([{ id: 'a', skeins: 2 }], ['a'], 'skeins', 9), []);
});

test('tout sélectionner : ajoute les fils affichés, ou les retire s\'ils le sont tous, sans toucher aux masqués', () => {
  assert.deepEqual([...toggleAll(new Set(['x']), ['a', 'b'])].sort(), ['a', 'b', 'x']);
  assert.deepEqual([...toggleAll(new Set(['x', 'a', 'b']), ['a', 'b'])], ['x']);
  assert.deepEqual([...toggleAll(new Set(['x']), [])], ['x']);
});

test('filtre : toucher une valeur la coche ou la décoche, sans modifier la liste reçue', () => {
  const list = ['rose'];
  assert.deepEqual(toggleValue(list, 'bleu'), ['rose', 'bleu']);
  assert.deepEqual(toggleValue(list, 'rose'), []);
  assert.deepEqual(list, ['rose']);
});

test('la version affichée dans les Réglages est celle de sw.js', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const sw = /const VERSION = 'v(\d+)'/.exec(read('sw.js'))?.[1];
  const shown = /Mes fils · version (\d+)/.exec(read('js/views/settings.js'))?.[1];
  assert.ok(sw, 'VERSION introuvable dans sw.js');
  assert.equal(shown, sw);
});

test('suppression de fils : ils sont retirés des projets, seuls les projets touchés sont renvoyés', () => {
  const projects = [
    { id: 'p1', name: 'A', slots: [{ id: 's1', allocations: [{ yarnId: 'a', grams: 10 }, { yarnId: 'k', grams: 20 }] }, { id: 's2' }] },
    { id: 'p2', name: 'B', slots: [{ id: 's3', allocations: [{ yarnId: 'k', grams: 5 }] }] },
    { id: 'p3', name: 'C' },
    { id: 'p4', name: 'D', deleted: true, slots: [{ id: 's4', allocations: [{ yarnId: 'a', grams: 1 }] }] },
    { id: 'p5', name: 'E', status: 'termine', slots: [{ id: 's5', allocations: [{ yarnId: 'b', grams: 1 }] }] },
  ];
  const out = withoutYarns(projects, ['a', 'b']);
  assert.deepEqual(out, [
    { id: 'p1', name: 'A', slots: [{ id: 's1', allocations: [{ yarnId: 'k', grams: 20 }] }, { id: 's2' }] },
    { id: 'p5', name: 'E', status: 'termine', slots: [{ id: 's5', allocations: [] }] },
  ]);
  assert.equal(projects[0].slots[0].allocations.length, 2);
  assert.deepEqual(withoutYarns(projects, []), []);
});

// ---------- Faisable, courses, annulation, compteurs, séances ----------
import { planProject, feasibility, shoppingList, stockSummary, consumptionRecord, restoreConsumption, countersOf, stepCounter, addSession, removeSession, fileIds, minutesSince, startTimerPatch, timerPatch, hookText, patternTools, resetCounter, pageContentBox, cropRects } from '../js/logic.js';

const bleu = { id: 'b', weightCategory: 'DK', colorKey: 'bleu', skeins: 2, gramsPerSkein: 50, price: 3 };
const envie = (slots) => ({ id: 'p', name: 'Pull', status: 'envie', slots });
const line = (over) => ({ id: 's', weightCategory: 'DK', colorKey: 'bleu', grams: 80, allocations: [], ...over });

test('faisable : couleur, autre couleur, pas assez', () => {
  assert.equal(feasibility(envie([line()]), [bleu], []), 'oui');
  assert.equal(feasibility(envie([line({ colorKey: 'rose' })]), [bleu], []), 'couleurs');
  assert.equal(feasibility(envie([line({ grams: 200 })]), [bleu], []), 'non');
  assert.equal(feasibility(envie([]), [bleu], []), 'inconnu');
});

test('un même gramme ne sert pas à deux lignes', () => {
  const plan = planProject(envie([line({ id: '1' }), line({ id: '2' })]), [bleu], []);
  assert.equal(plan.missing.length, 1);
  assert.equal(plan.missing[0].grams, 76); // 88 avec marge, moins les 12 g restants
});

test('le fil réservé par un projet en cours n’est pas disponible', () => {
  const other = { id: 'o', status: 'en_cours', slots: [line({ allocations: [{ yarnId: 'b', grams: 90 }] })] };
  assert.equal(feasibility(envie([line()]), [bleu], [other]), 'non');
});

test('liste de courses : rien pour les projets finis', () => {
  const p = envie([line({ grams: 200 })]);
  assert.equal(shoppingList([p], [bleu]).length, 1);
  assert.equal(shoppingList([{ ...p, status: 'termine' }], [bleu]).length, 0);
});

test('bilan du stock', () => {
  assert.deepEqual(stockSummary([bleu]), { count: 1, grams: 100, meters: 0, value: 6, noPrice: 0, noMeters: 1 });
});

test('annuler « Terminé » rend le fil, sauf s’il a changé depuis', () => {
  const after = finishConsumption(bleu, 90, null);
  const rec = consumptionRecord(bleu, after);
  assert.equal(remainingGrams(restoreConsumption(after, rec)), 100);
  assert.equal(restoreConsumption({ ...after, weighedGrams: 5 }, rec), null);
});

test('compteur de rangs : jamais sous zéro', () => {
  const c = countersOf({});
  assert.equal(stepCounter(c, 'rangs', -1)[0].value, 0);
  assert.equal(stepCounter(c, 'rangs', 1)[0].value, 1);
});

test('remise à zéro : seul le compteur visé repart à 0', () => {
  const c = [{ id: 'rangs', name: 'Rangs', value: 34, total: 60 }, { id: 'bras', name: 'Bras', value: 7, total: null }];
  const r = resetCounter(c, 'rangs');
  assert.equal(r[0].value, 0);
  assert.equal(r[0].total, 60);
  assert.equal(r[1].value, 7);
  assert.equal(c[0].value, 34);
});

/** Page synthétique : fond uni, avec des rectangles de contenu. */
function fakePage(w, h, rects, bg = [255, 255, 255]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) d.set([...bg, 255], i * 4);
  for (const [x0, y0, x1, y1] of rects) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.set([0, 0, 0, 255], (y * w + x) * 4);
  return d;
}

test('rognage : zone de contenu d’une page', () => {
  const page = fakePage(100, 140, [[20, 30, 80, 110]]);
  assert.deepEqual(pageContentBox(page, 100, 140), { x0: 20, y0: 30, x1: 80, y1: 110 });
  // un grain isolé ne compte pas
  const speck = fakePage(100, 140, [[20, 30, 80, 110], [2, 2, 3, 3]]);
  assert.deepEqual(pageContentBox(speck, 100, 140), { x0: 20, y0: 30, x1: 80, y1: 110 });
  // page vide, fond coloré uni accepté, image pleine page refusée
  assert.deepEqual(pageContentBox(fakePage(100, 140, []), 100, 140), { blank: true });
  assert.deepEqual(pageContentBox(fakePage(100, 140, [[20, 30, 80, 110]], [250, 240, 230]), 100, 140), { x0: 20, y0: 30, x1: 80, y1: 110 });
  assert.equal(pageContentBox(fakePage(100, 140, [[0, 0, 60, 80]]), 100, 140), null); // coins de couleurs différentes
});

test('rognage : même largeur pour toutes les pages, hauteur propre à chacune', () => {
  const sizes = [{ w: 1000, h: 1400 }, { w: 1000, h: 1400 }, { w: 1000, h: 1400 }];
  const boxes = [{ x0: 200, y0: 300, x1: 800, y1: 1000 }, { x0: 150, y0: 100, x1: 850, y1: 1300 }, { blank: true }];
  const r = cropRects(boxes, sizes);
  // union 150 → 850, plus 25 px de marge de chaque côté
  assert.deepEqual(r[0], { x: 125, y: 275, w: 750, h: 750 });
  assert.deepEqual(r[1], { x: 125, y: 75, w: 750, h: 1250 });
  assert.deepEqual(r[2], { x: 125, y: 0, w: 750, h: 1400 }); // page vide : pleine hauteur, même bande
  // rien à gagner, contenu trop étroit, ou une page à fond non uni : on ne rogne pas
  assert.equal(cropRects([{ x0: 10, y0: 0, x1: 990, y1: 100 }], [sizes[0]]), null);
  assert.equal(cropRects([{ x0: 480, y0: 0, x1: 520, y1: 100 }], [sizes[0]]), null);
  assert.equal(cropRects([{ x0: 200, y0: 0, x1: 800, y1: 100 }, null], sizes.slice(0, 2)), null);
  assert.equal(cropRects([{ blank: true }], [sizes[0]]), null);
});

test('séances : total et historique restent d’accord', () => {
  const a = addSession({ workMinutes: 60 }, 15, '2026-12-12');
  const b = addSession(a, 30, '2026-12-12');
  assert.equal(b.workMinutes, 105);
  assert.equal(b.sessions.length, 1);
  assert.equal(removeSession(b, b.sessions[0].id).workMinutes, 60);
});

test('chrono : démarrage, arrêt et séance enregistrée', () => {
  const t0 = new Date(2026, 11, 15, 14, 0).getTime();
  assert.equal(minutesSince(t0, t0 + 12 * 60000), 12);
  assert.equal(minutesSince(t0, t0 - 5000), 0);
  // Démarrage : le début du projet se remplit, sauf s'il existe déjà ou si le projet est terminé
  assert.deepEqual(startTimerPatch({}, t0, '2026-12-15'), { timerStart: t0, startedAt: '2026-12-15' });
  assert.deepEqual(startTimerPatch({ startedAt: '2026-12-01' }, t0, '2026-12-15'), { timerStart: t0 });
  assert.deepEqual(startTimerPatch({ status: 'termine' }, t0, '2026-12-15'), { timerStart: t0 });
  // Arrêt : au moins 1 min, rattachée au jour du début, chrono remis à zéro
  const stopped = timerPatch({ workMinutes: 60, timerStart: t0 }, t0 + 45 * 60000);
  assert.equal(stopped.workMinutes, 105);
  assert.equal(stopped.timerStart, null);
  assert.equal(stopped.sessions[0].date, '2026-12-15');
  assert.equal(timerPatch({ workMinutes: 0, timerStart: t0 }, t0 + 1000).workMinutes, 1);
  assert.deepEqual(timerPatch({ workMinutes: 10 }), {});
});

test('matériel du patron : crochets et accessoires, sans les fils', () => {
  assert.equal(hookText({ label: 'Crochet 2,5 mm (Phildar)', size: 2.5 }), 'Crochet 2,5 mm (Phildar)');
  assert.equal(hookText({ label: 'Crochet', size: 3 }), 'Crochet 3 mm');
  assert.equal(hookText({ label: '', size: 2.5 }), 'Crochet 2,5 mm');
  assert.equal(hookText({ label: '', size: null }), 'Crochet');
  const pattern = { materials: [
    { kind: 'yarn', label: 'Coton' },
    { kind: 'hook', label: 'Crochet 2 mm', size: 2 },
    { kind: 'accessory', label: ' Yeux de sécurité 6 mm ' },
    { kind: 'accessory', label: '' },
    { kind: 'hook', label: '', size: 3.5 },
  ] };
  assert.deepEqual(patternTools(pattern), { hooks: ['Crochet 2 mm', 'Crochet 3,5 mm'], accessories: ['Yeux de sécurité 6 mm'] });
  assert.deepEqual(patternTools(null), { hooks: [], accessories: [] });
});

test('sauvegarde : fichiers cités, éléments supprimés ignorés', () => {
  assert.deepEqual(fileIds({ yarns: [{ photoId: 'a' }, { photoId: 'x', deleted: true }], patterns: [{ files: [{ id: 'f' }] }], projects: [{ photos: ['a', 'c'] }] }), ['a', 'f', 'c']);
});
