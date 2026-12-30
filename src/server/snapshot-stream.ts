import { indexed, type SnapshotDelta } from '../shared/snapshot-stream.js';
import type { Snapshot } from '../shared/model.js';

export type Basis = {
  seq: number;
  fields: Map<keyof Snapshot, string>;
  lists: Map<keyof Snapshot, string[]>;
};

// Compare the JSON representation, including changes that don't increment a card's revision.
// Shared rows (chat, compendium and characters) are serialized only once per broadcast.
export function signatures() {
  const cache = new WeakMap<object, string>();
  function encode(value: unknown) {
    if (!value || typeof value !== 'object') return JSON.stringify(value);
    const known = cache.get(value);
    if (known !== undefined) return known;
    const text = JSON.stringify(value);
    cache.set(value, text);
    return text;
  }
  return (s: Snapshot, seq: number): Basis => {
    const basis: Basis = { seq, fields: new Map(), lists: new Map() };
    for (const key of Object.keys(s) as (keyof Snapshot)[]) {
      const value = s[key];
      if (value === undefined) continue;
      if (Array.isArray(value) && indexed.some((k) => k === key))
        basis.lists.set(key, value.map(encode));
      else basis.fields.set(key, encode(value));
    }
    return basis;
  };
}

export function difference(s: Snapshot, prior: Basis, current: Basis): SnapshotDelta {
  const delta: SnapshotDelta = {
    base: prior.seq,
    seq: current.seq,
    fields: {},
    removed: [],
    lists: {},
  };
  for (const key of [...prior.fields.keys(), ...prior.lists.keys()]) {
    if (!current.fields.has(key) && !current.lists.has(key)) delta.removed.push(key);
  }
  for (const [key, value] of current.fields) {
    if (key === 'people' || value !== prior.fields.get(key))
      Object.assign(delta.fields, { [key]: s[key] });
  }
  for (const key of indexed) {
    const values = current.lists.get(key),
      old = prior.lists.get(key) ?? [];
    if (
      !values ||
      (prior.lists.has(key) && values.length === old.length && values.every((v, i) => old[i] === v))
    )
      continue;
    const positions = new Map(old.map((v, i) => [v, i]));
    Object.assign(delta.lists, { [key]: values.map((v, i) => positions.get(v) ?? s[key]![i]) });
  }
  return delta;
}
