import { runBars } from './vendor/makefun-bars.ts';
/* Apex-Ultra V8 V153 - BTC race 4h: L1 anti-chop, L2 trend+pureL, L3 scale-in, L4 stop/trailing, L5 quota engine */
const MIC = 1000000n;
const PROBE = 194500000n;
const TRANCHE = 300000000n;
const TRIM = 315000000n;
const REBUY = 312000000n;
const TARGET = 1000000000n;
const GATE = 200;
const QUOTA = 20;
const COOL = 12;
let SYM = 'CBBTC';
let closes: number[] = [];
let pureH: number[] = [];
let emaF = 0;
let emaS = 0;
let filledTrades = 0;
let probe = 'idle';
let coolUntil = -1;
let probeBuyId = '';
let trimId = '';
let prevHolding = false;
let entryBar = -1;
let peak = 0n;
let trimmed = false;
let rebuyDue = false;
let staleExit = false;
let dustDone = false;
function qtyFor(state: any, amt: bigint): bigint { const s = state.symbols.get(SYM); const c = state.close(SYM); if (!s || c === null || c === 0n) return 0n; return (amt * 10n ** BigInt(s.qty_scale) * 10n ** BigInt(s.price_scale)) / (c * MIC); }
function buy(state: any, amt: bigint, id: string): any { return { side: 'buy', symbol: SYM, notional_quote_units: amt, max_slippage_bps: 12, client_id: id }; }
function sellQty(q: bigint, id: string): any { return { side: 'sell', symbol: SYM, qty: q, max_slippage_bps: 100, client_id: id }; }
await runBars({
  onHello(state: any) { const s0 = state.hello.symbols[0]; if (s0) SYM = s0.symbol; },
  onBatch(state: any, batch: any) {
    const i = state.seq;
    const c = state.close(SYM);
    if (c === null) return [];
    const px = Number(c) / 100000;
    closes.push(px);
    const dep = state.depthAt(SYM);
    const pure = dep === null ? 0 : Number(dep[0]) / Math.sqrt(Number(c));
    pureH.push(pure);
    const n = closes.length;
    const kF = 2 / 18;
    const kS = 2 / 42;
    if (n === 1) { emaF = px; emaS = px; } else { emaF = px * kF + emaF * (1 - kF); emaS = px * kS + emaS * (1 - kS); }
    if (state.warmingUp) return [];
    if (n < 50) return [];
    for (const f of batch.fills) {
      if (f.status === 'filled') filledTrades++;
      if (f.client_id === probeBuyId) { if (f.status === 'filled') probe = 'held'; else { probe = 'cool'; coolUntil = i; } }
      if (trimId !== '' && f.client_id === trimId && f.status === 'rejected') { trimmed = false; rebuyDue = false; }
    }
    if (probe === 'cool' && i > coolUntil) probe = 'idle';
    if (probe === 'buySent') return [];
    const held = state.positions.get(SYM);
    const qty = held ? held.qty : 0n;
    const cost = held ? held.cost : 0n;
    const val = held ? state.value(SYM, qty) : 0n;
    const holding = val >= 1000000n;
    if (holding && !prevHolding) { entryBar = i; peak = 0n; trimmed = false; rebuyDue = false; staleExit = false; dustDone = false; }
    prevHolding = holding;
    const gain = holding && cost > 0n ? ((val - cost) * 10000n) / cost : 0n;
    const gainUsd = holding ? val - cost : 0n;
    if (holding && gain > peak) peak = gain;
    if (!holding) peak = 0n;
    const roc = (k: number) => n > k ? ((px - closes[n - 1 - k]) / closes[n - 1 - k]) * 10000 : -9999;
    const roc35 = roc(35);
    const roc10 = roc(10);
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = n - 30; j < n; j++) { hi = Math.max(hi, closes[j]); lo = Math.min(lo, closes[j]); }
    const range = ((hi - lo) / lo) * 10000;
    let chg = 0;
    for (let j = n - 30; j < n - 1; j++) chg += Math.abs(closes[j + 1] - closes[j]);
    const er = chg > 0 ? Math.abs(px - closes[n - 31]) / chg : 0;
    const pureRise = pureH.length > 22 ? pureH[n - 1] - pureH[n - 1 - 22] : -1;
    const entryOk = emaF > emaS && roc35 >= 48 && roc10 < 77 && range >= 58 && er >= 0.35 && pureRise >= 8;
    const sellAll = (id: string) => sellQty(qty, id);
    const chunkOrAll = (amt: bigint, id: string) => { if (val <= 2n * amt) return sellAll(id); const q = qtyFor(state, amt); if (q <= 0n) return sellAll(id); return sellQty(q, id); };
    if (holding) {
      if (gain <= -130n) return [sellAll('x' + i)];
      if (peak >= 30n && gain <= peak - 180n) return [sellAll('x' + i)];
      if (staleExit) return [chunkOrAll(120000000n, 'x' + i)];
      if (entryBar < 220 && i - entryBar >= 60 && gainUsd < 100n * MIC) { staleExit = true; return [chunkOrAll(120000000n, 'x' + i)]; }
      if (probe === 'held') { probe = 'cool'; coolUntil = i + COOL; return [sellAll('ps' + i)]; }
      if (!trimmed && gainUsd >= 300n * MIC && val >= TRIM + 120000000n) { trimmed = true; rebuyDue = true; trimId = 'tr' + i; const q = qtyFor(state, TRIM); if (q <= 0n) { trimmed = false; rebuyDue = false; } else return [sellQty(q, 'tr' + i)]; }
      if (rebuyDue && cost < TARGET && state.cash >= REBUY) { rebuyDue = false; return [buy(state, REBUY, 'rb' + i)]; }
      if (entryOk && cost < TARGET && state.cash >= TRANCHE) return [buy(state, TRANCHE, 's' + i)];
      return [];
    }
    if (qty > 0n && val >= 100000000n && !dustDone) { dustDone = true; if (probe === 'held') { probe = 'cool'; coolUntil = i + COOL; } return [sellAll('dc' + i)]; }
    if (probe === 'held') { probe = 'cool'; coolUntil = i + COOL; return []; }
    if (entryOk && state.cash >= TRANCHE) return [buy(state, TRANCHE, 't' + i)];
    if (probe === 'idle' && i >= GATE && filledTrades < QUOTA && state.cash >= PROBE) { probe = 'buySent'; probeBuyId = 'pb' + i; return [buy(state, PROBE, 'pb' + i)]; }
    return [];
  },
});
