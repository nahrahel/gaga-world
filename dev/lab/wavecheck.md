# Motion lab wavecheck

2026-12-11T04:40:28.327Z. Fixed dt 1/60, seed 7, soloist, warmup 8 s then 30 s recorded unless noted. 

Snap = joint angular acceleration above 3000 deg/s^2 (velocity change over 50 deg/s inside one frame); snaps/min counts snap events (frames merged within 0.1 s) in the upper body (trunk, neck, head, arms) or the legs and feet. Jerk kurtosis: 3 = smooth Gaussian texture, higher = impulsive. Trunk wave r: mean |peak cross-correlation| of neighbouring spine01..06 lateral bend angles (6 s trend removed); trunk lag: spine01 to spine06 lag (positive = wave travels up); phase on trunk: that lag divided by the wave period (a readable S-wave needs about 0.5); chest>head r: spine06 vs head lateral bend (negative = the head cancels the wave); sagittal amp: mean sagittal wave amplitude per spine joint. Spine sat: share of frames with a spine joint inside the soft-clamp zone (over 75% of its limit).

## Smoothness and connectedness

| scenario | snaps/min upper | snaps/min legs | p99 acc trunk | p99 acc arms | jerk kurt trunk | jerk kurt arms | trunk wave r | trunk lag s (up +) | phase on trunk | chest>head r | sagittal amp deg | spine sat | arm passive r |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| idle | 0 | 32 | 53 | 688 | 9.3 | 6.5 | 0.97 | -0.1 | 0.02 | 0.82 | 0.6 | 0% | -0.18 |
| float | 0 | 60 | 67 | 599 | 27 | 34.5 | 0.99 | 0.35 | 0.05 | 0.85 | 1.2 | 29% | 0.2 |
| lena | 0 | 50 | 273 | 883 | 16.8 | 12.3 | 0.98 | 0.42 | 0.26 | 0.9 | 1.2 | 1% | 0.38 |
| snake | 0 | 34 | 68 | 731 | 16.5 | 6.3 | 0.98 | 1.07 | 0.38 | 0.95 | 3.1 | 4% | -0.25 |
| flesh | 0 | 34 | 44 | 249 | 4.8 | 6 | 0.99 | -0.2 | 0.04 | 0.93 | 0.6 | 0% | 0.17 |
| balls | 28 | 46 | 328 | 3942 | 119.5 | 268.7 | 0.88 | -0.1 | 0.03 | 0.77 | 0.9 | 0% | 0.41 |
| curves | 0 | 62 | 88 | 698 | 6.6 | 6.7 | 0.96 | -0.33 | 0.1 | 0.85 | 0.9 | 0% | 0.24 |
| oba | 0 | 48 | 74 | 360 | 6.5 | 5.9 | 0.93 | -0.02 | 0 | 0.75 | 1.3 | 2% | 0.11 |
| rope | 0 | 42 | 156 | 1314 | 18.6 | 21.2 | 0.95 | -0.08 | 0.01 | 0.93 | 0.6 | 1% | 0.7 |
| engines | 0 | 46 | 137 | 397 | 8.2 | 9.5 | 0.97 | -0.07 | 0.01 | 0.8 | 0.8 | 0% | -0.13 |
| soft | 0 | 38 | 67 | 438 | 10.5 | 6.4 | 0.97 | -0.03 | 0.01 | 0.81 | 0.5 | 0% | -0.21 |

## Grounding, balance, head

| scenario | slide max mm | toe / heel penetration mm | heel lift L/R | steps/min | lifts/min | toe drag mm/min | COM outside % | COM p5 mm | stance knee p5/p50/p95 | head/neck sat | head counter/follow | head p99 deg/s | ACF 0.25-2 s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| idle | 1 | 0 / 0 | 17%/21% | 6 | 10 | 0 | 1% | 10 | 9/18.8/47.9 | 7% | 14%/63% | 60 | 0.23 |
| float | 0.9 | 0 / 0 | 37%/36% | 16 | 6 | 0 | 3% | 8 | 9/25.7/57 | 3% | 2%/86% | 80 | 0.12 |
| lena | 0.8 | 0 / 0 | 11%/28% | 10 | 8 | 0 | 3% | 10 | 9/28.5/50.7 | 1% | 8%/71% | 80 | 0.35 |
| snake | 0.9 | 0 / 0 | 16%/26% | 10 | 8 | 0 | 3% | 5 | 11.9/32.9/58.8 | 4% | 5%/79% | 80 | 0.39 |
| flesh | 0.7 | 0 / 0 | 10%/12% | 2 | 8 | 0 | 0% | 11 | 9/24.6/47 | 8% | 14%/65% | 96 | 0.2 |
| balls | 2.1 | 0 / 0 | 24%/34% | 2 | 18 | 1 | 2% | 10 | 9/21.3/48.3 | 6% | 4%/81% | 70 | 0.12 |
| curves | 1 | 0 / 0 | 32%/45% | 18 | 8 | 0 | 2% | 8 | 9/38.1/70.5 | 5% | 2%/91% | 79 | 0.15 |
| oba | 1.7 | 0 / 0 | 40%/17% | 14 | 8 | 0 | 3% | 10 | 9/21.9/48.3 | 3% | 16%/66% | 93 | 0.16 |
| rope | 0.8 | 0 / 0 | 26%/25% | 10 | 8 | 0 | 3% | 12 | 9/20.8/48.5 | 5% | 6%/84% | 109 | 0.21 |
| engines | 1.7 | 0 / 0 | 23%/25% | 14 | 6 | 0 | 1% | 10 | 9/20.9/47.2 | 8% | 4%/88% | 79 | 0.19 |
| soft | 0.9 | 0 / 0 | 22%/20% | 4 | 16 | 0 | 2% | 8 | 9/17.3/45.4 | 6% | 7%/76% | 87 | 0.27 |

## Hands near the head

Share of frames in which either hand's knuckle point is within 0.18 m of the head point (rig.js face opener points). Target 3% or less for float, idle, lena, snake, lunas and the stacks.

| scenario | share | left | right | closest m |
|---|---|---|---|---|
| idle | 0% | 0% | 0% | 0.904 |
| float | 0% | 0% | 0% | 0.544 |
| lena | 0% | 0% | 0% | 0.769 |
| snake | 0% | 0% | 0% | 0.858 |
| flesh | 0% | 0% | 0% | 0.836 |
| balls | 0% | 0% | 0% | 0.704 |
| curves | 0% | 0% | 0% | 0.752 |
| oba | 0% | 0% | 0% | 0.806 |
| rope | 0% | 0% | 0% | 0.71 |
| engines | 0% | 0% | 0% | 0.798 |
| soft | 0% | 0% | 0% | 0.771 |

## Events and posture switches

Peak upper-body acceleration in the 3 s after a layer change or accent (or 0.8 s around an internal posture switch), relative to a typical window with no event or switch. Legs: peak leg acceleration in the 3 s after the event, same baseline.

- **idle**: no events; shape/arm switches 10 (20/min), upper peak x1.18 avg (worst x1.54); steps starting within 3 s after a body-shape switch 0% of 3
- **float**: no events; shape/arm switches 14 (28/min), upper peak x1.22 avg (worst x2.36); steps starting within 3 s after a body-shape switch 38% of 8
- **lena**: no events; shape/arm switches 9 (18/min), upper peak x0.95 avg (worst x1.41); steps starting within 3 s after a body-shape switch 20% of 5
- **snake**: no events; shape/arm switches 11 (22/min), upper peak x1.14 avg (worst x1.72); steps starting within 3 s after a body-shape switch 60% of 5
- **flesh**: no events; shape/arm switches 4 (8/min), upper peak x0.9 avg (worst x0.96); steps starting within 3 s after a body-shape switch 0% of 1
- **balls**: no events; shape/arm switches 13 (26/min), upper peak x0.94 avg (worst x2.31); steps starting within 3 s after a body-shape switch 100% of 1
- **curves**: no events; shape/arm switches 12 (24/min), upper peak x1.05 avg (worst x1.59); steps starting within 3 s after a body-shape switch 33% of 9
- **oba**: no events; shape/arm switches 8 (16/min), upper peak x1.02 avg (worst x1.38); steps starting within 3 s after a body-shape switch 29% of 7
- **rope**: no events; shape/arm switches 7 (14/min), upper peak x0.96 avg (worst x1.26); steps starting within 3 s after a body-shape switch 0% of 5
- **engines**: no events; shape/arm switches 7 (14/min), upper peak x1.13 avg (worst x1.42); steps starting within 3 s after a body-shape switch 14% of 7
- **soft**: no events; shape/arm switches 12 (24/min), upper peak x1.21 avg (worst x1.91); steps starting within 3 s after a body-shape switch 0% of 2

## Sameness across words

Determinism (idle twice, same hash): undefined. Mean pairwise cosine of the words' band-power change vs idle (11 body groups x 4 bands): **0.43** (1 = every word moves away from idle in the same way).

Same seed, different words: the body shape and both arm postures are identical in **1%** of 0.5 s samples on average across word pairs (body shape alone: 20%).

| word | distance from idle (log10 power) | own generator share of motion | full / gen off / idle mean speed deg/s | same pose as idle |
|---|---|---|---|---|
| float | 0.911 | - | - | 0% |
| lena | 1.22 | - | - | 0% |
| snake | 0.549 | - | - | 0% |
| flesh | 0.572 | - | - | 0% |
| balls | 1.626 | - | - | 0% |
| curves | 0.704 | - | - | 0% |

## Wave 4 bar

Leg snaps come with foot events (every step or lift makes about 2 to 3; tier 1 words range 1.9 to 4.9 per event), so they are given per step or lift. Bar: upper snaps no higher than the reference + 1/min, leg snaps per foot event 3.5 or less (or leg snaps/min within the reference + 6), toe and heel penetration 0, slide under 3.5 mm, COM outside under 6%, NaN 0. Gen share: the word's own generator share of the motion (1 - mean speed with it off / with it on); upper: the same over the trunk, neck, head and arms only (steps excluded).

| scenario | ref | upper snaps/min (ref) | leg snaps per step or lift | slide max mm | pen toe/heel mm | COM outside | NaN | gen share / upper | ms/frame/performer | pass |
|---|---|---|---|---|---|---|---|---|---|---|
| oba | idle | 0 (0) | 2.18 | 1.7 | 0/0 | 3% | 0 | - | 0.027 | yes |
| rope | idle | 0 (0) | 2.33 | 0.8 | 0/0 | 3% | 0 | - | 0.0291 | yes |
| engines | idle | 0 (0) | 2.3 | 1.7 | 0/0 | 1% | 0 | - | 0.0382 | yes |
| soft | idle | 0 (0) | 1.9 | 0.9 | 0/0 | 2% | 0 | - | 0.032 | yes |

| word | distance from idle | full / gen off mean speed deg/s | gen share | upper-body gen share | max cosine to a tier 1 word |
|---|---|---|---|---|---|
| oba | 0.603 | - / - | - | - | 0.72 |
| rope | 1.257 | - / - | - | - | 0.89 |
| engines | 0.749 | - / - | - | - | 0.88 |
| soft | 0.506 | - / - | - | - | 0.81 |
