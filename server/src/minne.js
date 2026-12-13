// En lagring i minnet med samma gränssnitt som Durable Objects lagring (det VanLogik använder): get(nyckel | [nycklar]),
// put(nyckel, värde | { nyckel: värde }), delete(nyckel | [nycklar]), list({ prefix, reverse, limit }). Värdena kopieras in och ut (structuredClone) som
// i den riktiga. Bara för testerna (test-vanner.mjs): index.js importerar den inte. (Från Moon Dust.)
export function minneslager() {
  const m = new Map(), kopia = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    map: m,
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => m.has(x)).map((x) => [x, kopia(m.get(x))])) : kopia(m.get(k)); },
    async put(k, v) { if (typeof k === 'string') m.set(k, kopia(v)); else for (const [a, b] of Object.entries(k)) m.set(a, kopia(b)); },
    // list({ prefix, reverse, limit }) → Map i nyckelordning, som den riktiga
    async list({ prefix = '', reverse = false, limit = Infinity } = {}) {
      const k = [...m.keys()].filter((x) => x.startsWith(prefix)).sort();
      if (reverse) k.reverse();
      return new Map(k.slice(0, limit).map((x) => [x, kopia(m.get(x))]));
    },
    async delete(k) { if (Array.isArray(k)) { let n = 0; for (const x of k) n += m.delete(x) ? 1 : 0; return n; } return m.delete(k); },
  };
}
