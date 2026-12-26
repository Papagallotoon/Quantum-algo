// Portefeuille virtuel : 100 000 EUR geres uniquement avec les signaux du modele Quantum Algo.
// Regles simples et verifiables :
//  - achat seulement sur feu vert (ENTRER) parmi les pepites du jour, a l'ouverture de la seance suivante ;
//  - au plus MAX_POS lignes, chacune environ 1/MAX_POS du portefeuille (jamais plus que la liquidite disponible) ;
//  - vente au stop ou a l'objectif du plan (s'ils sont touches pendant la seance, au prix touche ou a l'ouverture si elle les depasse),
//    a la fin de la duree conseillee, ou a l'ouverture suivante si le modele passe a "eviter" ;
//  - frais de courtage FEE par ordre ; actions en euros ou en dollars (converties au cours de l'euro du jour).
// Une seule mise a jour par seance : la routine peut tourner plusieurs fois par jour sans rien fausser.

export const PF_RULES = { capital: 100000, maxPos: 10, fee: 0.001, minFee: 1, minLine: 1000 };

const day = (t) => new Date(t * 1000).toISOString().slice(0, 10);
const r2 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);

export function runPortfolio(state, { candles, fx, bench, plans, picks, names, log = () => {} }) {
  const R = PF_RULES;
  const s = state && state.v === 1 ? state : { v: 1, start: null, capital: R.capital, cash: R.capital, pos: [], orders: [], trades: [], hist: [], last: null };
  // jours de Bourse a traiter : ceux de l'indice de reference apres la derniere mise a jour
  const bDays = bench.time.map(day);
  // au tout premier lancement, le portefeuille part de la derniere seance connue (pas de retour en arriere)
  const newDays = !s.last ? bDays.slice(-1) : bDays.filter((d) => d > s.last);
  const fxBy = {}; if (fx) fx.time.forEach((t, k) => { fxBy[day(t)] = fx.close[k]; });
  const fxDays = Object.keys(fxBy).sort();
  const eurusd = (d) => { let v = null; for (const x of fxDays) { if (x > d) break; v = fxBy[x]; } return v; };
  const toEur = (px, cur, d) => (cur === "USD" ? (eurusd(d) ? px / eurusd(d) : null) : px);
  const bar = (sym, d) => { const c = candles[sym]; if (!c) return null; const k = c.time.findIndex((t) => day(t) === d); return k < 0 ? null : { o: c.open[k], h: c.high[k], l: c.low[k], c: c.close[k] }; };
  const fee = (eur) => Math.max(R.minFee, eur * R.fee);
  const sell = (p, px, d, why) => {
    const eur = toEur(px * p.qty, p.cur, d); if (eur == null) return false;
    const f = fee(eur); s.cash += eur - f;
    const pnl = eur - f - p.costEur;
    s.trades.unshift({ sym: p.sym, name: p.name, cur: p.cur, qty: p.qty, dIn: p.date, pIn: p.entry, dOut: d, pOut: r2(px), pnl: r2(pnl), pnlPct: r2(pnl / p.costEur * 100), why });
    s.pos = s.pos.filter((x) => x !== p);
    log(`portefeuille : vente ${p.qty} ${p.sym} a ${r2(px)} (${why}), resultat ${r2(pnl)} EUR`);
    return true;
  };
  const value = (d) => s.cash + s.pos.reduce((a, p) => { const c = candles[p.sym]; let px = p.last ?? p.entry; const b = bar(p.sym, d); if (b) px = b.c; p.last = px; const e = toEur(px * p.qty, p.cur, d); return a + (e ?? p.costEur); }, 0);

  for (const d of newDays) {
    if (!s.start) { s.start = d; s.last = d; s.hist.push([d, R.capital, r2(bench.close[bDays.indexOf(d)])]); continue; }
    // 1. ordres de la veille, a l'ouverture : d'abord les ventes, puis les achats
    for (const o of s.orders.filter((x) => x.type === "sell")) { const p = s.pos.find((x) => x.sym === o.sym); const b = bar(o.sym, d); if (p && b) sell(p, b.o, d, o.why); }
    const equity0 = value(d);
    for (const o of s.orders.filter((x) => x.type === "buy")) {
      if (s.pos.length >= R.maxPos || s.pos.some((x) => x.sym === o.sym)) continue;
      const b = bar(o.sym, d); if (!b || !b.o) continue;
      // on n'achete pas si l'ouverture est deja au-dessus de l'objectif ou sous le stop (le signal ne tient plus)
      if ((o.target && b.o >= o.target) || (o.stop && b.o <= o.stop)) continue;
      const budget = Math.min(equity0 / R.maxPos, s.cash - R.minFee * 2);
      const pxEur = toEur(b.o, o.cur, d); if (!pxEur || budget < R.minLine) continue;
      const qty = Math.floor((budget / (1 + R.fee)) / pxEur); if (qty < 1) continue;
      const eur = qty * pxEur, f = fee(eur);
      s.cash -= eur + f;
      s.pos.push({ sym: o.sym, name: o.name, cur: o.cur, qty, entry: r2(b.o), date: d, costEur: eur + f, stop: o.stop, target: o.target, hold: o.hold, h: o.h, pUp: o.pUp, days: 0 });
      log(`portefeuille : achat ${qty} ${o.sym} a ${r2(b.o)}`);
    }
    s.orders = [];
    // 2. pendant la seance : stop, objectif ; en cloture : duree depassee
    for (const p of s.pos.slice()) {
      const b = bar(p.sym, d); if (!b) continue;
      if (p.date !== d) p.days++;
      if (p.stop && b.l <= p.stop) { sell(p, Math.min(b.o, p.stop), d, "stop"); continue; }
      if (p.target && b.h >= p.target) { sell(p, Math.max(b.o, p.target), d, "objectif"); continue; }
      if (p.hold && p.days >= p.hold) sell(p, b.c, d, "durée écoulée");
    }
    s.last = d;
    s.hist.push([d, r2(value(d)), r2(bench.close[bDays.indexOf(d)])]);
  }
  // 3. ordres pour la prochaine seance, d'apres les signaux de ce matin
  const today = s.last;
  for (const p of s.pos) { const pl = plans[p.sym]; if (pl && pl.action === "EVITER") s.orders.push({ type: "sell", sym: p.sym, name: p.name, why: "le modèle passe à éviter", created: today }); }
  let free = R.maxPos - s.pos.length + s.orders.filter((o) => o.type === "sell").length;
  for (const k of picks) {
    if (free <= 0) break;
    if (k.action !== "ENTRER" || s.pos.some((x) => x.sym === k.sym) || !["EUR", "USD"].includes(k.cur)) continue;
    s.orders.push({ type: "buy", sym: k.sym, name: k.name || names[k.sym], cur: k.cur, stop: r2(k.stop), target: r2(k.target), hold: k.holdDays || null, h: k.h, pUp: r2(k.pUp), created: today });
    free--;
  }
  // 4. bilan
  const eq = s.hist.length ? s.hist[s.hist.length - 1][1] : R.capital;
  const b0 = s.hist.length ? s.hist[0][2] : null, b1 = s.hist.length ? s.hist[s.hist.length - 1][2] : null;
  const wins = s.trades.filter((t) => t.pnl > 0);
  s.stats = { equity: r2(eq), perf: r2((eq / R.capital - 1) * 100), bench: b0 && b1 ? r2((b1 / b0 - 1) * 100) : null,
    trades: s.trades.length, winRate: s.trades.length ? Math.round(wins.length / s.trades.length * 100) : null,
    avgWin: wins.length ? r2(wins.reduce((a, t) => a + t.pnlPct, 0) / wins.length) : null,
    avgLoss: s.trades.length - wins.length ? r2(s.trades.filter((t) => t.pnl <= 0).reduce((a, t) => a + t.pnlPct, 0) / (s.trades.length - wins.length)) : null,
    maxDD: (() => { let pk = 0, m = 0; for (const h of s.hist) { pk = Math.max(pk, h[1]); m = Math.min(m, h[1] / pk - 1); } return r2(m * 100); })() };
  s.trades = s.trades.slice(0, 300);
  return s;
}
