# Motion lab wavecheck2

2026-12-11T04:50:17.782Z. Fixed dt 1/60, seed 7, soloist, warmup 8 s then 30 s recorded unless noted. Values in brackets: dev/lab/wave5.json.

Snap = joint angular acceleration above 3000 deg/s^2 (velocity change over 50 deg/s inside one frame); snaps/min counts snap events (frames merged within 0.1 s) in the upper body (trunk, neck, head, arms) or the legs and feet. Jerk kurtosis: 3 = smooth Gaussian texture, higher = impulsive. Trunk wave r: mean |peak cross-correlation| of neighbouring spine01..06 lateral bend angles (6 s trend removed); trunk lag: spine01 to spine06 lag (positive = wave travels up); phase on trunk: that lag divided by the wave period (a readable S-wave needs about 0.5); chest>head r: spine06 vs head lateral bend (negative = the head cancels the wave); sagittal amp: mean sagittal wave amplitude per spine joint. Spine sat: share of frames with a spine joint inside the soft-clamp zone (over 75% of its limit).

## Smoothness and connectedness

| scenario | snaps/min upper | snaps/min legs | p99 acc trunk | p99 acc arms | jerk kurt trunk | jerk kurt arms | trunk wave r | trunk lag s (up +) | phase on trunk | chest>head r | sagittal amp deg | spine sat | arm passive r |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| idle | 0 (0) | 32 (32) | 53 (53) | 688 (688) | 9.3 (9.3) | 6.5 (6.5) | 0.97 (0.97) | -0.1 (-0.1) | 0.02 (0.02) | 0.82 (0.82) | 0.6 (0.6) | 0% (0%) | -0.18 (-0.18) |
| float | 0 (0) | 60 (60) | 67 (67) | 599 (599) | 27 (27) | 34.5 (34.5) | 0.99 (0.99) | 0.35 (0.35) | 0.05 (0.05) | 0.85 (0.85) | 1.2 (1.2) | 29% (29%) | 0.2 (0.2) |
| lena | 0 (0) | 50 (50) | 273 (273) | 847 (883) | 14.6 (16.8) | 9 (12.3) | 0.98 (0.98) | 0.43 (0.42) | 0.27 (0.26) | 0.9 (0.9) | 1.2 (1.2) | 1% (1%) | 0.38 (0.38) |
| snake | 0 (0) | 56 (34) | 60 (68) | 359 (731) | 6.1 (16.5) | 6.1 (6.3) | 0.97 (0.98) | -1.5 (1.07) | 0.53 (0.38) | 0.96 (0.95) | 4 (3.1) | 7% (4%) | 0.2 (-0.25) |
| snake+float | 0 (0) | 50 (50) | 68 (62) | 270 (647) | 46.1 (21.7) | 95.2 (9.6) | 0.97 (0.97) | 0.95 (0.98) | 0.25 (0.35) | 0.93 (0.87) | 4.3 (3.5) | 31% (32%) | 0.28 (0.2) |
| rope | 0 (0) | 44 (42) | 164 (156) | 1436 (1314) | 21.8 (18.6) | 12.2 (21.2) | 0.95 (0.95) | -0.08 (-0.08) | 0.01 (0.01) | 0.93 (0.93) | 0.6 (0.6) | 1% (1%) | 0.7 (0.7) |
| engines | 0 (0) | 48 (46) | 134 (137) | 379 (397) | 8.6 (8.2) | 6.8 (9.5) | 0.97 (0.97) | -0.07 (-0.07) | 0.01 (0.01) | 0.8 (0.8) | 0.8 (0.8) | 0% (0%) | -0.13 (-0.13) |
| engines+snake | 0 (0) | 46 (50) | 137 (156) | 257 (412) | 30 (22.8) | 6.5 (9.7) | 0.95 (0.96) | -0.32 (-0.33) | 0.11 (0.1) | 0.94 (0.91) | 4.1 (3.2) | 9% (4%) | 0.12 (-0.09) |

## Grounding, balance, head

| scenario | slide max mm | toe / heel penetration mm | heel lift L/R | steps/min | lifts/min | toe drag mm/min | COM outside % | COM p5 mm | stance knee p5/p50/p95 | head/neck sat | head counter/follow | head p99 deg/s | ACF 0.25-2 s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| idle | 1 (1) | 0 (0) / 0 | 17%/21% | 6 (6) | 10 (10) | 0 (0) | 1% (1%) | 10 (10) | 9/18.8/47.9 | 7% (7%) | 14%/63% | 60 (60) | 0.23 (0.23) |
| float | 0.9 (0.9) | 0 (0) / 0 | 37%/36% | 16 (16) | 6 (6) | 0 (0) | 3% (3%) | 8 (8) | 9/25.7/57 | 3% (3%) | 2%/86% | 80 (80) | 0.12 (0.12) |
| lena | 0.8 (0.8) | 0 (0) / 0 | 11%/28% | 10 (10) | 8 (8) | 0 (0) | 3% (3%) | 10 (10) | 9/28.5/50.7 | 1% (1%) | 8%/70% | 80 (80) | 0.35 (0.35) |
| snake | 1 (0.9) | 0 (0) / 0 | 22%/37% | 12 (10) | 10 (8) | 0 (0) | 5% (3%) | 2 (5) | 9/21.7/50.5 | 7% (4%) | 1%/84% | 89 (80) | 0.1 (0.39) |
| snake+float | 0.7 (1.2) | 0 (0) / 0 | 23%/41% | 10 (14) | 6 (12) | 0 (1) | 2% (4%) | 13 (7) | 9.2/61.3/78.6 | 3% (4%) | 3%/88% | 88 (81) | 0.18 (0.16) |
| rope | 0.8 (0.8) | 0 (0) / 0 | 26%/25% | 10 (10) | 8 (8) | 0 (0) | 3% (3%) | 13 (12) | 9/20.8/48.5 | 5% (5%) | 6%/85% | 112 (109) | 0.22 (0.21) |
| engines | 1.7 (1.7) | 0 (0) / 0 | 23%/25% | 14 (14) | 6 (6) | 0 (0) | 1% (1%) | 10 (10) | 9/20.9/47.2 | 8% (8%) | 4%/89% | 79 (79) | 0.19 (0.19) |
| engines+snake | 1.7 (1.4) | 0 (0) / 0 | 22%/23% | 16 (8) | 4 (16) | 1 (1) | 3% (2%) | 9 (7) | 9.7/25.9/53.3 | 6% (4%) | 0%/97% | 114 (132) | 0.15 (0.18) |

## Hands near the head

Share of frames in which either hand's knuckle point is within 0.18 m of the head point (rig.js face opener points). Target 3% or less for float, idle, lena, snake, lunas and the stacks.

| scenario | share | left | right | closest m |
|---|---|---|---|---|
| idle | 0 (0)% | 0% | 0% | 0.904 |
| float | 0 (0)% | 0% | 0% | 0.544 |
| lena | 0 (0)% | 0% | 0% | 0.77 |
| snake | 0 (0)% | 0% | 0% | 0.856 |
| snake+float | 0 (0)% | 0% | 0% | 0.493 |
| rope | 0 (0)% | 0% | 0% | 0.706 |
| engines | 0 (0)% | 0% | 0% | 0.798 |
| engines+snake | 0 (0)% | 0% | 0% | 0.783 |

## Events and posture switches

Peak upper-body acceleration in the 3 s after a layer change or accent (or 0.8 s around an internal posture switch), relative to a typical window with no event or switch. Legs: peak leg acceleration in the 3 s after the event, same baseline.

- **idle**: no events; shape/arm switches 10 (20/min), upper peak x1.18 avg (worst x1.54); steps starting within 3 s after a body-shape switch 0% of 3
- **float**: no events; shape/arm switches 14 (28/min), upper peak x1.22 avg (worst x2.36); steps starting within 3 s after a body-shape switch 38% of 8
- **lena**: no events; shape/arm switches 9 (18/min), upper peak x0.98 avg (worst x1.17); steps starting within 3 s after a body-shape switch 20% of 5
- **snake**: no events; shape/arm switches 6 (12/min), upper peak x0.88 avg (worst x1.05); steps starting within 3 s after a body-shape switch 0% of 6
- **snake+float**: no events; shape/arm switches 6 (12/min), upper peak x1.36 avg (worst x3.05); steps starting within 3 s after a body-shape switch 20% of 5
- **rope**: no events; shape/arm switches 7 (14/min), upper peak x0.93 avg (worst x1.12); steps starting within 3 s after a body-shape switch 0% of 5
- **engines**: no events; shape/arm switches 7 (14/min), upper peak x1.04 avg (worst x1.36); steps starting within 3 s after a body-shape switch 14% of 7
- **engines+snake**: no events; shape/arm switches 4 (8/min), upper peak x0.93 avg (worst x1.13); steps starting within 3 s after a body-shape switch 13% of 8

## Sameness across words

Determinism (idle twice, same hash): undefined. Mean pairwise cosine of the words' band-power change vs idle (11 body groups x 4 bands): **0.36** (0.36) (1 = every word moves away from idle in the same way).

Same seed, different words: the body shape and both arm postures are identical in **0%** of 0.5 s samples on average across word pairs (body shape alone: 21%).

| word | distance from idle (log10 power) | own generator share of motion | full / gen off / idle mean speed deg/s | same pose as idle |
|---|---|---|---|---|
| float | 0.911 | - | - | 0% |
| lena | 1.123 | - | - | 0% |
| snake | 0.517 | - | - | 0% |

## Wave 4 bar

Leg snaps come with foot events (every step or lift makes about 2 to 3; tier 1 words range 1.9 to 4.9 per event), so they are given per step or lift. Bar: upper snaps no higher than the reference + 1/min, leg snaps per foot event 3.5 or less (or leg snaps/min within the reference + 6), toe and heel penetration 0, slide under 3.5 mm, COM outside under 6%, NaN 0. Gen share: the word's own generator share of the motion (1 - mean speed with it off / with it on); upper: the same over the trunk, neck, head and arms only (steps excluded).

| scenario | ref | upper snaps/min (ref) | leg snaps per step or lift | slide max mm | pen toe/heel mm | COM outside | NaN | gen share / upper | ms/frame/performer | pass |
|---|---|---|---|---|---|---|---|---|---|---|
| rope | idle | 0 (0) | 2.44 | 0.8 | 0/0 | 3% | 0 | - | 0.0313 | yes |
| engines | idle | 0 (0) | 2.4 | 1.7 | 0/0 | 1% | 0 | - | 0.04 | yes |
| engines+snake | snake@0.6 | 0 (-) | 2.3 | 1.7 | 0/0 | 3% | 0 | - | 0.0428 | yes |

| word | distance from idle | full / gen off mean speed deg/s | gen share | upper-body gen share | max cosine to a tier 1 word |
|---|---|---|---|---|---|
| rope | 1.22 | - / - | - | - | 0.85 |
| engines | 0.659 | - / - | - | - | 0.84 |
| engines+snake | 0.793 | - / - | - | - | 0.86 |
