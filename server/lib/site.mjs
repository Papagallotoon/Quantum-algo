// Generation du site public (GitHub Pages, dossier docs/ du depot).
// Le site est une seule page qui lit docs/data.json, regenere chaque matin.

import fs from "node:fs";
import path from "node:path";
import { rowsAt } from "../../src/quantum/core/signals.js";
import { votes, familyContrib, verdictOf, sigmaAt, HORIZON_KEYS, HORIZONS } from "../../src/quantum/core/model.js";
import { evaluateAll, buildPlan } from "../../src/quantum/core/plan.js";
import { dayPlan } from "../../src/quantum/core/daily.js";
import { signalAge } from "../../src/quantum/core/timing.js";
import { simulate } from "../../src/quantum/core/montecarlo.js";
import { PROFILES } from "../../src/quantum/core/universe.js";
import { ELIG } from "./eligibility.mjs";

const r2 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);
const r4 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 1e4) / 1e4);
const pct = (a, b) => (b ? (a / b - 1) * 100 : null);

function assetData(it, model, extra) {
  const C = it.close, i = C.length - 1, c = it.c;
  const sg = sigmaAt(C, i, 60);
  const evals = evaluateAll(it.all, i, model, sg);
  const plan = buildPlan(c, evals, sg);
  const cur = c.currency || "";
  const ev = {}, mc = {};
  for (const h of HORIZON_KEYS) {
    ev[h] = { p: r4(evals[h].pUp), e: r2(evals[h].expPct), v: verdictOf(evals[h].pUp) };
    const m = simulate(C[i], sg, evals[h].muLog, HORIZONS[h], 3000);
    mc[h] = { lo: r2(m.p05), med: r2(m.median), hi: r2(m.p95) };
  }
  const hm = model.horizons[plan.horizon] || {};
  const yearStart = new Date(new Date().getUTCFullYear(), 0, 1).getTime() / 1000;
  let y0 = it.time.findIndex((t) => t >= yearStart); if (y0 < 1) y0 = 1;
  const prof = PROFILES[it.sym] || {};
  const p = plan;
  const tm = p.pUp >= 0.53 ? signalAge(it.all, c, i, p.horizon, model, p.expPct) : null;
  return {
    sym: it.sym, name: extra.name, cur, price: r2(C[i]), chg: r2(pct(C[i], C[i - 1])),
    elig: ELIG[it.sym] ? { srd: !!ELIG[it.sym][0], pea: !!ELIG[it.sym][1], peaPme: !!ELIG[it.sym][2] } : null,
    sector: prof.sector || null, profile: prof.text || null, index: extra.index || null,
    perf: { w1: r2(pct(C[i], C[i - 5])), m1: r2(pct(C[i], C[i - 21])), m3: r2(pct(C[i], C[i - 63])), ytd: r2(pct(C[i], C[y0 - 1])), y1: r2(pct(C[i], C[Math.max(0, i - 252)])) },
    ev, mc,
    plan: {
      h: p.horizon, action: p.action, label: p.actionLabel, start: p.start || null,
      zoneLo: r2(p.zoneLo), zoneHi: r2(p.zoneHi), stop: r2(p.stop), target: r2(p.target), rr: r2(p.rr),
      pTarget: r4(p.pTarget), riskPct: r2(p.riskPct), gainPct: r2(p.gainPct), sizePct: r2(p.sizePct),
      hold: p.holdDays || HORIZONS[p.horizon], review: p.reviewDate ? new Date(p.reviewDate).toISOString().slice(0, 10) : null,
      valid: p.validUntil ? new Date(p.validUntil).toISOString().slice(0, 10) : null, why: p.why || [],
      timing: tm ? { stage: tm.stage, gain: tm.gainPct, age: tm.age, since: tm.since ? new Date(tm.since * 1000).toISOString().slice(0, 10) : null } : null,
    },
    votes: votes(it.all, i),
    fam: familyContrib(it.all, i, hm),
    tech: rowsAt(it.all, i, cur).map((x) => [x.name, x.cat, x.val, x.sig]),
    hist: C.slice(-130).map(r2), dates: it.time.slice(-130),
    fund: extra.fund || null, earnings: extra.earnings || null, news: extra.news || null,
    day: dayPlan(c, { earnings: extra.earnings || null, news: extra.news || null }),
  };
}

export function buildSite({ subscribeApi, outDir, templateDir, items, commoItems, commoCats, bySym, indexDefs, components, names, model, signals, track, fundamentals, analysts, rssBySym, iso, dateLabel }) {
  fs.mkdirSync(outDir, { recursive: true });
  const indexOfSym = {};
  for (const d of indexDefs) for (const s of components[d.id] || []) (indexOfSym[s] ||= []).push(d.id);
  const newsBySym = {};
  for (const p of [...(signals.picks || []), ...(signals.watchNews || [])]) if (p.news) newsBySym[p.sym] = p.news;

  const stocks = {};
  for (const it of items) {
    const f = fundamentals?.[it.sym];
    stocks[it.sym] = assetData(it, model, {
      name: names[it.sym], index: indexOfSym[it.sym] || [],
      fund: f ? { pe: r2(f.pe), fpe: r2(f.fpe), eps: r2(f.eps), epsCur: r2(f.epsCur), epsFwd: r2(f.epsFwd), yield: r2(f.yield), rating: f.rating, target: r2(f.target), hi52: r2(f.hi52), lo52: r2(f.lo52), cap: f.cap } : null,
      earnings: f?.earnings ? new Date(f.earnings).toISOString() : null,
      news: newsBySym[it.sym] || (rssBySym && rssBySym[it.sym]) || null,
    });
  }
  // matieres premieres : meme fiche que les actions (page #/v/SYMBOLE), liste dans l'onglet Matieres
  const commo = [];
  for (const it of commoItems || []) {
    try {
      const a = assetData(it, model, { name: names[it.sym] });
      a.commo = it.commo; a.cur = it.c.currency || "USD";
      stocks[it.sym] = a; commo.push(it.sym);
    } catch (e) { /* matiere suivante */ }
  }
  // avis des analystes, compacts
  for (const [sym, an] of Object.entries(analysts || {})) {
    if (!stocks[sym] || !an || sym === "__error") continue;
    stocks[sym].an = { n: an.n, key: an.key, mean: r2(an.mean), t: r2(an.tMean), hi: r2(an.tHi), lo: r2(an.tLo), tr: an.trend, acts: (an.acts || []).map((x) => [new Date(x[0] * 1000).toISOString().slice(0, 10), x[1], x[2], x[3], x[4]]) };
  }
  const indices = [];
  for (const d of indexDefs) {
    const it = bySym[d.symbol];
    const base = it ? assetData(it, model, { name: d.label }) : null;
    indices.push({
      id: d.id, label: d.label, name: d.name, place: d.place, note: d.note || null, ref: d.list ? "cac" : null,
      data: d.list ? null : base,
      members: (components[d.id] || []).filter((s) => stocks[s]),
    });
  }
  const horizonsInfo = Object.fromEntries(HORIZON_KEYS.map((h) => [h, model.horizons[h]?.oos || null]));
  const data = {
    date: iso, dateLabel, generatedAt: new Date().toISOString(), subscribeApi: subscribeApi || null,
    model: { version: model.version, source: model.source, summary: model.summary, oos: horizonsInfo, changes: track.changes || [] },
    today: { brief: signals.brief || [], agenda: signals.agenda || null, earnings: signals.earnings || null, context: signals.context || [], movers: signals.movers || null, etfs: signals.etfs || [], radar: signals.radar || null, summary: signals.summary || [], news: signals.news || [], picks: (signals.picks || []).map((p) => p.sym), avoid: (signals.avoid || []).map((p) => p.sym) },
    track, indices, stocks,
    etf: { cats: signals.etfCats || {}, list: signals.etfUniverse || [] },
    portfolio: signals.portfolio || null,
    commo: { cats: commoCats || {}, list: commo },
  };
  fs.writeFileSync(path.join(outDir, "data.json"), JSON.stringify(data));
  // fichier leger pour l'appli : fondamentaux + niveau habituel des probabilites par horizon
  const base = {};
  for (const h of HORIZON_KEYS) {
    const ps = Object.values(stocks).filter((a) => !a.commo).map((a) => a.ev?.[h]?.p).filter((v) => v != null && isFinite(v)).sort((a, b) => a - b);
    base[h] = ps.length ? +ps[ps.length >> 1].toFixed(4) : 0.5;
  }
  const fund = {};
  for (const [sym, a] of Object.entries(stocks)) {
    if (a.commo) continue;
    const f = { ...(a.fund || {}) }; delete f.cap; delete f.target;
    if (a.earnings) f.earn = a.earnings;
    for (const k of Object.keys(f)) if (f[k] == null) delete f[k];
    if (Object.keys(f).length) fund[sym] = f;
  }
  fs.writeFileSync(path.join(outDir, "fund.json"), JSON.stringify({ date: iso, base, f: fund }));
  fs.copyFileSync(path.join(templateDir, "index.html"), path.join(outDir, "index.html"));
  if (fs.existsSync(path.join(templateDir, "learn.json"))) fs.copyFileSync(path.join(templateDir, "learn.json"), path.join(outDir, "learn.json"));
  fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
  return data;
}
