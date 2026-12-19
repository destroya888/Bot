const ACCENTS = /[\u0300-\u036f]/g;

export function normalize(input = '') {
  return input
    .normalize('NFD').replace(ACCENTS, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function matches(input, aliases = []) {
  const n = normalize(input);
  if (!n) return false;
  for (const alias of aliases) {
    const a = normalize(alias);
    if (!a) continue;
    if (n === a) return true;
    const tolerance = a.length >= 8 ? 2 : a.length >= 5 ? 1 : 0;
    if (tolerance && Math.abs(n.length - a.length) <= tolerance && levenshtein(n, a) <= tolerance) return true;
  }
  return false;
}

export function findCommand(collection, input) {
  for (const cmd of collection.values()) {
    if (matches(input, [cmd.name, ...(cmd.aliases || [])])) return cmd;
  }
  return null;
}