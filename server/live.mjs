// Cours en direct (toutes les 10 minutes pendant les heures de Bourse) : ecrit un petit fichier live.json
// avec le dernier cours et la variation du jour de toutes les valeurs du site. Ne touche ni aux signaux ni a la lettre.
// Usage : node server/live.mjs <fichier de sortie>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { yahooCrumb } from "./lib/extras.mjs";
import { COMMO_SYNTH } from "./lib/commodities.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.join(HERE, "out", "live.json");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const D = JSON.parse(fs.readFileSync(path.join(HERE, "..", "docs", "data.json"), "utf8"));
const syms = new Set(Object.keys(D.stocks || {}));
for (const i of D.indices || []) if (i.data && i.data.sym) syms.add(i.data.sym);
for (const o of (D.etf && D.etf.list) || []) syms.add(o.s);
for (const s of Object.keys(COMMO_SYNTH)) { syms.delete(s); syms.add(COMMO_SYNTH[s].from); syms.add(COMMO_SYNTH[s].fx); }
const list = [...syms];
const r4 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 1e4) / 1e4);
const q = {};
const { cookie, crumb } = await yahooCrumb();
for (let i = 0; i < list.length; i += 50) {
  const chunk = list.slice(i, i + 50);
  const url = `https://query2.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(chunk.join(","))}&fields=regularMarketPrice,regularMarketChangePercent,regularMarketTime,marketState,regularMarketPreviousClose&crumb=${encodeURIComponent(crumb)}`;
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, Cookie: cookie } });
    const j = await r.json();
    for (const x of j?.quoteResponse?.result || []) {
      if (x.regularMarketPrice == null) continue;
      q[x.symbol] = [r4(x.regularMarketPrice), r4(x.regularMarketChangePercent), x.regularMarketTime || null, x.marketState || null, r4(x.regularMarketPreviousClose)];
    }
  } catch (e) { console.log("lot en echec", i, e.message); }
  await new Promise((res) => setTimeout(res, 250));
}
// series calculees (lingot d'or en euros...) a partir de la once et de l'euro
for (const [s, d] of Object.entries(COMMO_SYNTH)) {
  const a = q[d.from], fx = q[d.fx];
  if (!a || !fx || !fx[0]) continue;
  const p = a[0] * d.mult / fx[0], prev = a[4] && fx[4] ? a[4] * d.mult / fx[4] : null;
  q[s] = [r4(p), prev ? r4((p / prev - 1) * 100) : a[1], a[2], a[3], r4(prev)];
}
const open = Object.values(q).filter((x) => x[3] === "REGULAR").length;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ t: new Date().toISOString(), open, n: Object.keys(q).length, q }));
console.log(`cours en direct : ${Object.keys(q).length} sur ${list.length} valeurs, ${open} marches ouverts -> ${out}`);
