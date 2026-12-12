// Sauvegarde complète : une ligne JSON pour les données, puis une ligne par photo ou PDF.
// Ligne par ligne, pour ne jamais avoir tout le fichier dans une seule chaîne de texte.

import * as store from './store.js';
import { fileIds, safeBlobType } from './logic.js';

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function fromBase64(text, type) {
  const bin = atob(text);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: safeBlobType(type) });
}

/** Renvoie le fichier de sauvegarde et le nombre de photos ou PDF introuvables sur cet appareil. */
export async function buildBackup() {
  const data = { ...store.exportAll(), version: 2 };
  const parts = [JSON.stringify(data) + '\n'];
  let missing = 0;
  for (const id of fileIds(data)) {
    const rec = await store.loadBlob(id).catch(() => null);
    if (!rec) {
      missing++;
      continue;
    }
    parts.push(JSON.stringify({ file: { id, type: rec.type, name: rec.name, data: await toBase64(rec.blob) } }) + '\n');
  }
  return { blob: new Blob(parts, { type: 'application/json' }), missing };
}

async function* lines(file) {
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  let pending = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const bits = value.split('\n');
    if (bits.length === 1) {
      pending.push(value);
      continue;
    }
    yield pending.join('') + bits[0];
    for (let i = 1; i < bits.length - 1; i++) yield bits[i];
    pending = [bits[bits.length - 1]];
  }
  const last = pending.join('');
  if (last) yield last;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Restaure une sauvegarde, complète (version 2) ou ancienne (données seules). */
export async function restoreBackup(file) {
  let data = null;
  let files = 0;
  for await (const line of lines(file)) {
    if (!data) {
      data = parse(line);
      // Ancien format : un seul JSON écrit sur plusieurs lignes
      if (!data) data = parse(await file.text());
      if (!data || data.app !== 'crochet') throw new Error('format');
      if (data.version !== 2) break;
      continue;
    }
    const f = parse(line)?.file;
    if (!f || !f.id) continue;
    if (!(await store.getBlobRecord(f.id))) {
      const blob = fromBase64(f.data, f.type);
      await store.saveBlobRecord({ id: f.id, blob, type: blob.type, name: f.name || '', uploaded: false, size: blob.size });
    }
    files++;
  }
  if (!data) throw new Error('format');
  const items = await store.importAll(data);
  return { items, files };
}
