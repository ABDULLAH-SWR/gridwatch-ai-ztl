/** Synchronous SHA-256 (FIPS 180-4) in plain TypeScript, so the audit chain verifies the same way in the browser and on the server. */
const K = new Uint32Array(64);
const H0 = new Uint32Array(8);
(() => {
  const frac = (x: number) => ((x - Math.floor(x)) * 4294967296) | 0;
  let n = 2, found = 0;
  while (found < 64) {
    let prime = true;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (prime) { if (found < 8) H0[found] = frac(Math.sqrt(n)); K[found++] = frac(Math.cbrt(n)); }
    n++;
  }
})();
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(input: string): string {
  const src = new TextEncoder().encode(input);
  const len = (((src.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(len);
  buf.set(src);
  buf[src.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(len - 8, Math.floor(src.length / 536870912));
  view.setUint32(len - 4, (src.length << 3) >>> 0);
  const h = new Uint32Array(H0), w = new Uint32Array(64);
  for (let off = 0; off < len; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      w[i] = w[i - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10));
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, "0")).join("");
}

export function canonicalJSON(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJSON).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canonicalJSON(x)}`).join(",")}}`;
  return JSON.stringify(v) ?? "null";
}

export const GENESIS = "0".repeat(64);
type Hashed = { prevHash: string; hash: string };
export function chainHash<T extends Hashed>(entry: T): string {
  const body: Record<string, unknown> = { ...entry };
  delete body.hash; delete body.prevHash;
  return sha256(entry.prevHash + canonicalJSON(body));
}
/** Index of the first broken entry, or -1 when the chain is intact. */
export function firstBroken<T extends Hashed>(entries: T[]): number {
  let prev = GENESIS;
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].prevHash !== prev || chainHash(entries[i]) !== entries[i].hash) return i;
    prev = entries[i].hash;
  }
  return -1;
}
