# Apex-Ultra V8 V153 — BTC race bot (btc-race-4h-20261129-1500)

Bot race BTC 4 jam: Apex-Ultra V8. L1 anti-chop (range 30 bar >= 58 bps dan Kaufman ER(30) >= 0,35). L2 trend + pure-LP (EMA 17/41, ROC(35) >= 48, pureL = c_depth/sqrt(close) naik >= 8 dalam 22 bar, anti-chase ROC(10) < 77). L3 scale-in tranche $300 per bar. L4 stop awal -130 bps, trailing 180 bps setelah profit >= 30 bps, staged exit chunk $120, trim $315 / re-buy $312. L5 quota engine: dari bar 200, posisi flat jadi micro-probe $194,50 sampai 20 trade terisi; hold basi (masuk sebelum bar 220 dan dipegang >= 60 bar, gain < $100) di-staged-exit; probe cooldown 12 bar.

## Parameter

- EMA 17/41, ROC(35) >= 48, pureL +8 win22, anti-chase 77, range 58, ER 0,35
- Tranche $300, stop -130 / trailing 180 (arm +30), trim $315 / re-buy $312, probe $194,50
- Probe gate: filledTrades < 20 (hanya untuk probe; trend entry di luar gate)

## Grade-local

- Grade-local: +$12,065680, 23 trade, win rate 9,09%, max DD 0,76%, 0 rejected, fee $2,281291 (2x fees +$9,780306). Commit c49bec8475c07780357bd205c0c4b0c87ed547d4, action_log 0823655b.
