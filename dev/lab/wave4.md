# Motion lab wave4

2026-12-10T03:34:37.881Z. Fixed dt 1/60, seed 7, soloist, warmup 8 s then 30 s recorded unless noted. Values in brackets: dev/lab/take.json.

Snap = joint angular acceleration above 3000 deg/s^2 (velocity change over 50 deg/s inside one frame); snaps/min counts snap events (frames merged within 0.1 s) in the upper body (trunk, neck, head, arms) or the legs and feet. Jerk kurtosis: 3 = smooth Gaussian texture, higher = impulsive. Trunk wave r: mean |peak cross-correlation| of neighbouring spine01..06 lateral bend angles (6 s trend removed); trunk lag: spine01 to spine06 lag (positive = wave travels up); phase on trunk: that lag divided by the wave period (a readable S-wave needs about 0.5); chest>head r: spine06 vs head lateral bend (negative = the head cancels the wave); sagittal amp: mean sagittal wave amplitude per spine joint. Spine sat: share of frames with a spine joint inside the soft-clamp zone (over 75% of its limit).

## Smoothness and connectedness

| scenario | snaps/min upper | snaps/min legs | p99 acc trunk | p99 acc arms | jerk kurt trunk | jerk kurt arms | trunk wave r | trunk lag s (up +) | phase on trunk | chest>head r | sagittal amp deg | spine sat | arm passive r |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| idle | 0 (0) | 32 (32) | 53 (53) | 688 (688) | 9.3 (9.3) | 6.5 (6.5) | 0.97 (0.97) | -0.1 (-0.1) | 0.02 (0.02) | 0.82 (0.82) | 0.6 (0.6) | 0% (0%) | -0.18 (-0.18) |
| float | 0 (0) | 60 (60) | 67 (67) | 599 (599) | 27 (27) | 34.5 (34.5) | 0.99 (0.99) | 0.35 (0.35) | 0.05 (0.05) | 0.85 (0.85) | 1.2 (1.2) | 29% (29%) | 0.2 (0.2) |
| lunas | 0 (0) | 44 (44) | 57 (57) | 1663 (1663) | 7.5 (7.5) | 6.1 (6.1) | 0.97 (0.97) | -0.08 (-0.08) | 0.01 (0.01) | 0.8 (0.8) | 0.6 (0.6) | 0% (0%) | -0.19 (-0.19) |
| biba | 0 (0) | 32 (32) | 81 (81) | 160 (160) | 8.7 (8.7) | 17.3 (17.3) | 0.99 (0.99) | -0.2 (-0.2) | 0.04 (0.04) | 0.92 (0.92) | 0.8 (0.8) | 0% (0%) | 0.18 (0.18) |
| lena | 0 (0) | 50 (50) | 273 (273) | 883 (883) | 16.8 (16.8) | 12.3 (12.3) | 0.98 (0.98) | 0.42 (0.42) | 0.26 (0.26) | 0.9 (0.9) | 1.2 (1.2) | 1% (1%) | 0.38 (0.38) |
| snake | 0 (0) | 34 (34) | 68 (68) | 731 (731) | 16.5 (16.5) | 6.3 (6.3) | 0.98 (0.98) | 1.07 (1.07) | 0.38 (0.38) | 0.95 (0.95) | 3.1 (3.1) | 4% (4%) | -0.25 (-0.25) |
| flesh | 0 (0) | 34 (34) | 44 (44) | 249 (249) | 4.8 (4.8) | 6 (6) | 0.99 (0.99) | -0.2 (-0.2) | 0.04 (0.04) | 0.93 (0.93) | 0.6 (0.6) | 0% (0%) | 0.17 (0.17) |
| balls | 28 (28) | 46 (46) | 328 (328) | 3942 (3942) | 119.5 (119.5) | 268.7 (268.7) | 0.88 (0.88) | -0.1 (-0.1) | 0.03 (0.03) | 0.77 (0.77) | 0.9 (0.9) | 0% (0%) | 0.41 (0.41) |
| curves | 0 (0) | 62 (62) | 88 (88) | 698 (698) | 6.6 (6.6) | 6.7 (6.7) | 0.96 (0.96) | -0.33 (-0.33) | 0.1 (0.1) | 0.85 (0.85) | 0.9 (0.9) | 0% (0%) | 0.24 (0.24) |
| shake | 50 (50) | 64 (64) | 682 (682) | 6043 (6043) | 3.2 (3.2) | 6.4 (6.4) | 0.97 (0.97) | 0.05 (0.05) | 0.01 (0.01) | 0.41 (0.41) | 1.1 (1.1) | 0% (0%) | 0.06 (0.06) |
| quake | 8 (8) | 76 (76) | 4209 (4209) | 21520 (21520) | 7.3 (7.3) | 13.5 (13.5) | 0.97 (0.97) | 0.13 (0.13) | 0.03 (0.03) | 0.81 (0.81) | 0.8 (0.8) | 0% (0%) | -0.07 (-0.07) |
| boil | 154 (154) | 78 (78) | 4057 (4057) | 15796 (15796) | 312.8 (312.8) | 624.5 (624.5) | 0.77 (0.77) | -0.4 (-0.4) | 0.08 (0.08) | 0.39 (0.39) | 1 (1) | 1% (1%) | 0.18 (0.18) |
| thick | 0 (0) | 32 (32) | 37 (37) | 110 (110) | 19.6 (19.6) | 134.4 (134.4) | 0.97 (0.97) | -0.57 (-0.57) | 0.1 (0.1) | 0.94 (0.94) | 1.2 (1.2) | 0% (0%) | 0.35 (0.35) |
| time | 0 (0) | 32 (32) | 53 (53) | 161 (161) | 24 (24) | 12.5 (12.5) | 0.96 (0.96) | -0.43 (-0.43) | 0.11 (0.11) | 0.97 (0.97) | 1.1 (1.1) | 0% (0%) | 0.31 (0.31) |
| groove | 2 (2) | 88 (88) | 203 (203) | 1750 (1750) | 24.4 (24.4) | 44.4 (44.4) | 0.96 (0.96) | 0.02 (0.02) | 0 (0) | 0.86 (0.86) | 0.7 (0.7) | 0% (0%) | -0.52 (-0.52) |
| silly | 58 (58) | 50 (50) | 1652 (1652) | 27505 (27505) | 115.6 (115.6) | 162.8 (162.8) | 0.89 (0.89) | 0.15 (0.15) | 0.05 (0.05) | -0.71 (-0.71) | 0.6 (0.6) | 35% (35%) | 0.25 (0.25) |
| explosive | 56 (56) | 48 (48) | 605 (605) | 1950 (1950) | 253.6 (253.6) | 610.6 (610.6) | 0.98 (0.98) | -0.07 (-0.07) | 0.01 (0.01) | 0.63 (0.63) | 1.4 (1.4) | 4% (4%) | 0.05 (0.05) |
| tashi | 0 (0) | 0 (0) | 11 (11) | 248 (248) | 10.8 (10.8) | 6.4 (6.4) | 0.96 (0.96) | 0.27 (0.27) | 0.03 (0.03) | 0.83 (0.83) | 0.5 (0.5) | 0% (0%) | -0.09 (-0.09) |
| dolfi | 2 (2) | 44 (44) | 208 (208) | 316 (316) | 90.1 (90.1) | 277.3 (277.3) | 0.98 (0.98) | -0.27 (-0.27) | 0.05 (0.05) | 0.91 (0.91) | 0.9 (0.9) | 0% (0%) | 0.21 (0.21) |
| snake@0.8 | 0 (0) | 44 (44) | 62 (62) | 719 (719) | 16.3 (16.3) | 6.3 (6.3) | 0.97 (0.97) | 1.23 (1.23) | 0.43 (0.43) | 0.95 (0.95) | 3.6 (3.6) | 5% (5%) | -0.16 (-0.16) |
| snake+float | 0 (0) | 50 (50) | 62 (62) | 647 (647) | 21.7 (21.7) | 9.6 (9.6) | 0.97 (0.97) | 0.98 (0.98) | 0.35 (0.35) | 0.87 (0.87) | 3.5 (3.5) | 32% (32%) | 0.2 (0.2) |
| trans lena>snake | 0 (0) | 43.5 (43.5) | 128 (128) | 717 (717) | 12.3 (12.3) | 69.9 (69.9) | 0.97 (0.97) | 0.72 (0.72) | 0.17 (0.17) | 0.9 (0.9) | 1.7 (1.7) | 2% (2%) | -0.22 (-0.22) |
| trans shake>float | 1.5 (1.5) | 46.5 (46.5) | 542 (542) | 1460 (1460) | 9.8 (9.8) | 57.8 (57.8) | 0.97 (0.97) | 0.08 (0.08) | 0.02 (0.02) | 0.76 (0.76) | 1 (1) | 10% (10%) | 0.09 (0.09) |
| accents | 18 (18) | 57 (57) | 173 (173) | 825 (825) | 1334.9 (1334.9) | 434.8 (434.8) | 0.99 (0.99) | 0.35 (0.35) | 0.05 (0.05) | 0.81 (0.81) | 0.9 (0.9) | 9% (9%) | -0.19 (-0.19) |
| stack4 | 0 (0) | 78 (78) | 243 (243) | 1405 (1405) | 66.2 (66.2) | 20.4 (20.4) | 0.97 (0.97) | 0.53 (0.53) | 0.19 (0.19) | 0.86 (0.86) | 2.8 (2.8) | 39% (39%) | 0.24 (0.24) |
| stack4b | 0 (0) | 38 (38) | 161 (161) | 1531 (1531) | 6.5 (6.5) | 43.1 (43.1) | 0.95 (0.95) | 0.03 (0.03) | 0.01 (0.01) | 0.66 (0.66) | 1.6 (1.6) | 2% (2%) | 0.44 (0.44) |
| edge dt | 0 (0) | 66.2 (66.2) | 431 (431) | 1586 (1586) | 33.7 (33.7) | 37.5 (37.5) | 0.98 (0.98) | 0.09 (0.09) | 0.02 (0.02) | 0.71 (0.71) | 1.5 (1.5) | 15% (15%) | 0.06 (0.06) |
| oba | 0 | 48 | 74 | 360 | 6.5 | 5.9 | 0.93 | -0.02 | 0 | 0.75 | 1.3 | 2% | 0.11 |
| rope | 0 | 42 | 156 | 1314 | 18.6 | 21.2 | 0.95 | -0.08 | 0.01 | 0.93 | 0.6 | 1% | 0.7 |
| engines | 0 | 46 | 137 | 397 | 8.2 | 9.5 | 0.97 | -0.07 | 0.01 | 0.8 | 0.8 | 0% | -0.13 |
| weight | 0 | 42 | 47 | 225 | 10.9 | 9.6 | 0.93 | -0.05 | 0.01 | 0.91 | 0.7 | 0% | 0.4 |
| space | 0 | 44 | 117 | 766 | 31.7 | 39.3 | 0.97 | -0.08 | 0.02 | 0.92 | 0.6 | 0% | 0.19 |
| soft | 0 | 38 | 67 | 438 | 10.5 | 6.4 | 0.97 | -0.03 | 0.01 | 0.81 | 0.5 | 0% | -0.21 |
| engines+snake | 0 | 50 | 156 | 412 | 22.8 | 9.7 | 0.96 | -0.33 | 0.1 | 0.91 | 3.2 | 4% | -0.09 |
| snake@0.6 | 0 | 42 | 60 | 706 | 16.1 | 6.3 | 0.98 | 1.05 | 0.37 | 0.95 | 2.7 | 3% | -0.09 |
| soft+float | 0 | 42 | 76 | 464 | 13.4 | 56.6 | 0.98 | 0.38 | 0.09 | 0.89 | 1 | 19% | 0.16 |
| dials ref | 0 | 50 | 75 | 642 | 15.8 | 22.6 | 0.98 | 0.6 | 0.16 | 0.87 | 2.3 | 28% | 0.17 |
| size 1.6 | 0 | 60 | 91 | 1017 | 144.5 | 29.3 | 0.97 | 0.72 | 0.25 | 0.89 | 3.2 | 50% | 0.16 |
| size 0.5 | 0 | 42 | 61 | 337 | 8.6 | 8.9 | 0.96 | 0.18 | 0.03 | 0.81 | 1.3 | 2% | 0.16 |
| level -1 | 0 | 0 | 41 | 578 | 17.1 | 20.2 | 0.98 | 0.7 | 0.25 | 0.89 | 2.4 | 9% | -0.17 |
| level +1 | 0 | 54 | 65 | 628 | 12.7 | 82.6 | 0.97 | 0.75 | 0.26 | 0.87 | 2.4 | 32% | 0.14 |
| tempo 1.6 | 0 | 70 | 101 | 1337 | 77.8 | 9.4 | 0.98 | 0.48 | 0.1 | 0.88 | 2 | 28% | 0.29 |
| tempo 0.6 | 0 | 46 | 56 | 286 | 4.5 | 145.1 | 0.92 | -1.5 | 0.18 | 0.9 | 2.4 | 33% | -0.16 |
| size 1.6 level -1 | 0 | 0 | 65 | 898 | 156.7 | 29.9 | 0.98 | 0.77 | 0.27 | 0.9 | 3.7 | 34% | -0.12 |
| size 1.6 tempo 1.6 level +1 | 2 | 84 | 181 | 2193 | 97.9 | 12.4 | 0.98 | 0.5 | 0.26 | 0.86 | 2.7 | 56% | 0.22 |
| dial sweep | 0 | 43.5 | 124 | 992 | 222.7 | 59.3 | 0.98 | 0.7 | 0.11 | 0.87 | 2.8 | 21% | 0.21 |
| impulse hand_L | 0 | 38 | 133 | 1419 | 19.5 | 18.8 | 0.95 | -0.45 | 0.11 | 0.86 | 0.6 | 0% | 0.24 |
| impulse head | 0 | 34 | 159 | 815 | 17.8 | 11.5 | 0.96 | -0.37 | 0.05 | 0.74 | 0.8 | 0% | 0.49 |
| impulse foot_R | 0 | 34 | 148 | 1063 | 19.2 | 12.3 | 0.98 | 0.4 | 0.06 | 0.86 | 0.7 | 0% | -0.45 |
| impulse spine03 + float | 0 | 60 | 194 | 1128 | 36.3 | 27 | 0.96 | 0.22 | 0.04 | 0.75 | 1.2 | 22% | 0.15 |
| impulse unknown | 0 | 36 | 176 | 892 | 36.8 | 26.6 | 0.95 | 0.32 | 0.07 | 0.76 | 0.7 | 0% | -0.2 |
| impulse spam | 2 | 70 | 245 | 2213 | 165.5 | 51 | 0.98 | 0.15 | 0.03 | 0.78 | 1.7 | 22% | 0.15 |
| ensemble6 | 0 | 52 | 62 | 620 | 12.1 | 58.3 | 0.98 | 0.65 | 0.11 | 0.85 | 2.4 | 32% | -0.1 |
| ensemble6 member | 0 | 58 | 59 | 649 | 15.9 | 41.6 | 0.95 | -0.42 | 0.11 | 0.79 | 2.3 | 23% | 0.25 |
| ensemble6 member + oba | 0 | 34 | 48 | 250 | 7.6 | 6.3 | 0.97 | -0.23 | 0.05 | 0.55 | 1.1 | 1% | -0.19 |
| travel hand_L s7 | 0 | 60 | 115 | 901 | 11.9 | 9.5 | 1 | -0.37 | 0.17 | 1.05 | 0.5 | 0% | -0.7 |
| travel hand_L s8 | 0 | 60 | 132 | 1566 | 12.7 | 19 | 0.82 | -0.58 | 0.14 | 0.81 | 0.7 | 0% | 0.62 |
| travel hand_L s9 | 0 | 60 | 166 | 1140 | 10.7 | 12.5 | 0.96 | -0.55 | 0.13 | 1.03 | 0.8 | 0% | 0.36 |
| travel hand_R s7 | 0 | 75 | 133 | 1059 | 11.7 | 11.7 | 1 | -0.4 | 0.28 | 0.98 | 0.5 | 0% | 0.84 |
| travel hand_R s8 | 0 | 45 | 177 | 1549 | 13.3 | 14 | 0.95 | -0.55 | 0.26 | 1.03 | 0.8 | 0% | 0.47 |
| travel hand_R s9 | 0 | 45 | 149 | 1366 | 9.3 | 15.1 | 0.93 | -0.53 | 0.13 | 0.92 | 0.8 | 0% | 0.32 |
| travel head s7 | 0 | 60 | 131 | 717 | 10.3 | 6.8 | 1 | -0.38 | 0.09 | 0.89 | 0.7 | 0% | 0.81 |
| travel head s8 | 0 | 60 | 163 | 880 | 18.3 | 9.8 | 0.92 | 0.95 | - | 0.49 | 0.7 | 0% | 0.75 |
| travel head s9 | 0 | 30 | 154 | 781 | 11.7 | 7.3 | 0.99 | -0.43 | 0.1 | 0.93 | 0.8 | 0% | 0.6 |
| travel foot_R s7 | 0 | 60 | 186 | 1349 | 9.4 | 9.9 | 0.96 | -1.17 | 0.82 | 0.92 | 0.6 | 0% | -0.58 |
| travel foot_R s8 | 0 | 45 | 167 | 1226 | 15.7 | 11.6 | 0.99 | 1.05 | - | 0.93 | 0.8 | 0% | -0.68 |
| travel foot_R s9 | 0 | 45 | 159 | 988 | 12.1 | 9.6 | 0.96 | 0.43 | 0.3 | 0.97 | 0.9 | 0% | -0.53 |
| travel spine03 s7 | 0 | 60 | 205 | 716 | 7.4 | 7.2 | 1 | 0.08 | 0.02 | 0.96 | 0.9 | 0% | 0.27 |
| travel spine03 s8 | 0 | 45 | 243 | 685 | 16 | 10.9 | 1 | 0.1 | 0.05 | 1.02 | 0.7 | 0% | 0.32 |
| travel spine03 s9 | 0 | 30 | 242 | 672 | 9.5 | 8.1 | 0.97 | 0.08 | 0.08 | 0.94 | 1 | 0% | 0.73 |
| travel upperarm_L s7 | 0 | 60 | 129 | 844 | 12.3 | 11.6 | 1 | -0.33 | 0.16 | 1.05 | 0.5 | 0% | -0.62 |
| travel upperarm_L s8 | 0 | 60 | 171 | 1454 | 13.6 | 13.6 | 0.78 | -0.58 | 0.68 | 0.83 | 0.7 | 0% | 0.63 |
| travel upperarm_L s9 | 0 | 45 | 183 | 1622 | 10.7 | 14.2 | 0.96 | -0.57 | 0.13 | 1.05 | 0.7 | 1% | 0.27 |
| travel hand_L+oba s7 | 0 | 45 | 118 | 1381 | 12 | 18.8 | 0.93 | 1.42 | 0.33 | 0.69 | 0.7 | 0% | 0.46 |
| travel hand_L+oba s8 | 0 | 45 | 168 | 1336 | 13 | 19.6 | 0.77 | -0.6 | 0.28 | 1.01 | 0.9 | 0% | 0.54 |
| travel hand_L+oba s9 | 0 | 60 | 125 | 1636 | 10.8 | 20.6 | 0.89 | 1.12 | - | 0.84 | 1.1 | 1% | 0.65 |

## Grounding, balance, head

| scenario | slide max mm | toe / heel penetration mm | heel lift L/R | steps/min | lifts/min | toe drag mm/min | COM outside % | COM p5 mm | stance knee p5/p50/p95 | head/neck sat | head counter/follow | head p99 deg/s | ACF 0.25-2 s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| idle | 1 (1) | 0 (0) / 0 | 17%/21% | 6 (6) | 10 (10) | 0 (0) | 1% (1%) | 10 (10) | 9/18.8/47.9 | 7% (7%) | 14%/63% | 60 (60) | 0.23 (0.23) |
| float | 0.9 (0.9) | 0 (0) / 0 | 37%/36% | 16 (16) | 6 (6) | 0 (0) | 3% (3%) | 8 (8) | 9/25.7/57 | 3% (3%) | 2%/86% | 80 (80) | 0.12 (0.12) |
| lunas | 3.2 (3.2) | 0 (0) / 0 | 41%/39% | 8 (8) | 12 (12) | 3 (3) | 2% (2%) | 7 (7) | 9.7/23/51.5 | 6% (6%) | 23%/52% | 74 (74) | 0.19 (0.19) |
| biba | 0.8 (0.8) | 0 (0) / 0 | 26%/17% | 4 (4) | 12 (12) | 0 (0) | 3% (3%) | 9 (9) | 9.7/35/58.4 | 13% (13%) | 4%/84% | 87 (87) | 0.21 (0.21) |
| lena | 0.8 (0.8) | 0 (0) / 0 | 11%/28% | 10 (10) | 8 (8) | 0 (0) | 3% (3%) | 10 (10) | 9/28.5/50.7 | 1% (1%) | 8%/71% | 80 (80) | 0.35 (0.35) |
| snake | 0.9 (0.9) | 0 (0) / 0 | 16%/26% | 10 (10) | 8 (8) | 0 (0) | 3% (3%) | 5 (5) | 11.9/32.9/58.8 | 4% (4%) | 5%/79% | 80 (80) | 0.39 (0.39) |
| flesh | 0.7 (0.7) | 0 (0) / 0 | 10%/12% | 2 (2) | 8 (8) | 0 (0) | 0% (0%) | 11 (11) | 9/24.6/47 | 8% (8%) | 14%/65% | 96 (96) | 0.2 (0.2) |
| balls | 2.1 (2.1) | 0 (0) / 0 | 24%/34% | 2 (2) | 18 (18) | 1 (1) | 2% (2%) | 10 (10) | 9/21.3/48.3 | 6% (6%) | 4%/81% | 70 (70) | 0.12 (0.12) |
| curves | 1 (1) | 0 (0) / 0 | 32%/45% | 18 (18) | 8 (8) | 0 (0) | 2% (2%) | 8 (8) | 9/38.1/70.5 | 5% (5%) | 2%/91% | 79 (79) | 0.15 (0.15) |
| shake | 1.1 (1.1) | 0 (0) / 0 | 20%/22% | 18 (18) | 8 (8) | 1 (1) | 2% (2%) | 13 (13) | 20.2/33.8/54.9 | 0% (0%) | 1%/96% | 143 (143) | 0.3 (0.3) |
| quake | 1 (1) | 0 (0) / 0 | 21%/28% | 10 (10) | 12 (12) | 1 (1) | 2% (2%) | 9 (9) | 25.1/38.4/62.7 | 4% (4%) | 10%/68% | 140 (140) | 0.58 (0.58) |
| boil | 1.1 (1.1) | 0 (0) / 0 | 12%/14% | 4 (4) | 12 (12) | 0 (0) | 1% (1%) | 13 (13) | 20.4/32/52 | 2% (2%) | 5%/88% | 245 (245) | 0.09 (0.09) |
| thick | 0.8 (0.8) | 0 (0) / 0 | 24%/34% | 6 (6) | 6 (6) | 0 (0) | 3% (3%) | 8 (8) | 9/26.2/61.7 | 11% (11%) | 0%/98% | 63 (63) | 0.14 (0.14) |
| time | 0.6 (0.6) | 0 (0) / 0 | 36%/25% | 2 (2) | 6 (6) | 0 (0) | 1% (1%) | 11 (11) | 9/19.7/51.1 | 7% (7%) | 1%/87% | 71 (71) | 0.29 (0.29) |
| groove | 1.1 (1.1) | 0 (0) / 0 | 68%/73% | 14 (14) | 8 (8) | 0 (0) | 3% (3%) | 3 (3) | 9.7/29.3/53.1 | 6% (6%) | 0%/98% | 151 (151) | 0.45 (0.45) |
| silly | 1.1 (1.1) | 0 (0) / 0 | 20%/18% | 6 (6) | 10 (10) | 0 (0) | 2% (2%) | 8 (8) | 9/23.5/47.5 | 13% (13%) | 13%/73% | 125 (125) | 0.31 (0.31) |
| explosive | 1.2 (1.2) | 0 (0) / 0 | 29%/30% | 4 (4) | 14 (14) | 0 (0) | 1% (1%) | 14 (14) | 9/21.1/48.9 | 5% (5%) | 18%/71% | 287 (287) | 0.09 (0.09) |
| tashi | 3.4 (3.4) | 0 (0) / 0 | 0%/0% | 0 (0) | 0 (0) | 0 (0) | 0% (0%) | 75 (75) | 27.2/34/38.3 | 7% (7%) | 12%/69% | 90 (90) | 0.59 (0.59) |
| dolfi | 0.8 (0.8) | 0 (0) / 0 | 16%/24% | 6 (6) | 14 (14) | 0 (0) | 4% (4%) | 4 (4) | 9.6/27.1/53.5 | 8% (8%) | 3%/87% | 70 (70) | 0.22 (0.22) |
| snake@0.8 | 1 (1) | 0 (0) / 0 | 27%/29% | 8 (8) | 10 (10) | 0 (0) | 2% (2%) | 7 (7) | 15.1/29.1/53.2 | 8% (8%) | 5%/85% | 79 (79) | 0.33 (0.33) |
| snake+float | 1.2 (1.2) | 0 (0) / 0 | 32%/16% | 14 (14) | 12 (12) | 1 (1) | 4% (4%) | 7 (7) | 9/25.4/54.5 | 4% (4%) | 3%/89% | 81 (81) | 0.16 (0.16) |
| trans lena>snake | 1.3 (1.3) | 0 (0) / 0 | 17%/24% | 13.5 (13.5) | 6 (6) | 0 (0) | 2% (2%) | 8 (8) | 9.7/26.6/62.3 | 5% (5%) | 11%/73% | 75 (75) | 0.32 (0.32) |
| trans shake>float | 1 (1) | 0 (0) / 0 | 31%/24% | 10.5 (10.5) | 7.5 (7.5) | 0 (0) | 3% (3%) | 8 (8) | 9/26.7/52 | 4% (4%) | 9%/83% | 132 (132) | 0.48 (0.48) |
| accents | 0.8 (0.8) | 0 (0) / 0 | 39%/23% | 12 (12) | 9 (9) | 1 (1) | 3% (3%) | 10 (10) | 9/17.9/48.1 | 0% (0%) | 10%/71% | 68 (68) | 0.21 (0.21) |
| stack4 | 3.2 (3.2) | 0 (0) / 0 | 51%/34% | 10 (10) | 16 (16) | 0 (0) | 2% (2%) | 7 (7) | 9/34.5/72.5 | 4% (4%) | 5%/85% | 99 (99) | 0.2 (0.2) |
| stack4b | 0.7 (0.7) | 0 (0) / 0 | 77%/76% | 4 (4) | 4 (4) | 3 (3) | 5% (5%) | 0 (0) | 16.8/32.4/52.7 | 2% (2%) | 0%/99% | 110 (110) | 0.4 (0.4) |
| edge dt | 1.5 (1.5) | 0 (0) / 0 | 26%/17% | 3.2 (3.2) | 15.8 (15.8) | 4 (4) | 3% (3%) | 10 (10) | 9/24.3/52.8 | 0% (0%) | 3%/90% | 109 (109) | 0.39 (0.39) |
| oba | 1.7 | 0 / 0 | 40%/17% | 14 | 8 | 0 | 3% | 10 | 9/21.9/48.3 | 3% | 16%/66% | 93 | 0.16 |
| rope | 0.8 | 0 / 0 | 26%/25% | 10 | 8 | 0 | 3% | 12 | 9/20.8/48.5 | 5% | 6%/84% | 109 | 0.21 |
| engines | 1.7 | 0 / 0 | 23%/25% | 14 | 6 | 0 | 1% | 10 | 9/20.9/47.2 | 8% | 4%/88% | 79 | 0.19 |
| weight | 1 | 0 / 0 | 26%/22% | 4 | 18 | 0 | 1% | 12 | 9/26.4/50.5 | 4% | 8%/74% | 63 | 0.19 |
| space | 2.8 | 0 / 0 | 27%/24% | 8 | 12 | 0 | 2% | 9 | 9/22/48 | 6% | 15%/64% | 65 | 0.27 |
| soft | 0.9 | 0 / 0 | 22%/20% | 4 | 16 | 0 | 2% | 8 | 9/17.3/45.4 | 6% | 7%/76% | 87 | 0.27 |
| engines+snake | 1.4 | 0 / 0 | 29%/29% | 8 | 16 | 1 | 2% | 7 | 13.9/31.8/54.6 | 4% | 1%/94% | 132 | 0.18 |
| snake@0.6 | 1.1 | 0 / 0 | 31%/20% | 4 | 12 | 0 | 2% | 12 | 9/23/49.8 | 6% | 3%/82% | 84 | 0.22 |
| soft+float | 0.9 | 0 / 0 | 34%/23% | 12 | 6 | 0 | 7% | -7 | 9/21.7/50.2 | 10% | 7%/80% | 87 | 0.19 |
| dials ref | 1.1 | 0 / 0 | 32%/30% | 6 | 16 | 0 | 3% | 4 | 9/24.9/52 | 7% | 3%/87% | 73 | 0.11 |
| size 1.6 | 1.1 | 0 / 0 | 33%/20% | 14 | 10 | 0 | 4% | 6 | 9/26.4/56.2 | 5% | 2%/89% | 96 | 0.16 |
| size 0.5 | 1 | 0 / 0 | 38%/22% | 14 | 8 | 0 | 2% | 6 | 9/19.8/50.9 | 4% | 6%/80% | 78 | 0.23 |
| level -1 | 0.3 | 0 / 0 | 8%/8% | 0 | 0 | 0 | 0% | 11 | 61.8/71.6/93.4 | 13% | 2%/90% | 79 | 0.58 |
| level +1 | 1 | 0 / 0 | 31%/35% | 8 | 6 | 0 | 3% | 8 | 9/19/48.6 | 6% | 6%/80% | 73 | 0.24 |
| tempo 1.6 | 1.2 | 0 / 0 | 22%/28% | 14 | 12 | 0 | 3% | 15 | 9/23.7/62.3 | 8% | 5%/79% | 158 | 0.14 |
| tempo 0.6 | 1 | 0 / 0 | 51%/41% | 12 | 2 | 0 | 3% | 8 | 9/26/52.9 | 3% | 3%/89% | 42 | 0.18 |
| size 1.6 level -1 | 0.3 | 0 / 0 | 6%/6% | 0 | 0 | 0 | 1% | 29 | 59.1/72.4/95 | 18% | 2%/91% | 100 | 0.57 |
| size 1.6 tempo 1.6 level +1 | 1 | 0 / 0 | 37%/26% | 18 | 14 | 0 | 8% | -7 | 9/27.2/63.2 | 8% | 7%/84% | 176 | 0.17 |
| dial sweep | 1.1 | 0 / 0 | 22%/18% | 10.5 | 9 | 0 | 2% | 9 | 9/47/82.1 | 7% | 7%/83% | 93 | 0.36 |
| impulse hand_L | 1.1 | 0 / 0 | 19%/23% | 8 | 12 | 0 | 2% | 10 | 9/20.5/49.1 | 7% | 7%/74% | 98 | 0.29 |
| impulse head | 2.2 | 0 / 0 | 16%/21% | 6 | 10 | 0 | 1% | 10 | 9/18.5/48.1 | 8% | 18%/66% | 88 | 0.31 |
| impulse foot_R | 2.8 | 0 / 0 | 19%/27% | 6 | 14 | 2 | 1% | 10 | 9/19.6/48.5 | 5% | 10%/65% | 88 | 0.32 |
| impulse spine03 + float | 1.6 | 0 / 0 | 58%/30% | 8 | 6 | 0 | 4% | 3 | 9/25.4/50.1 | 10% | 12%/77% | 148 | 0.37 |
| impulse unknown | 1 | 0 / 0 | 16%/21% | 6 | 10 | 0 | 1% | 9 | 9/19.1/47.9 | 8% | 9%/66% | 76 | 0.23 |
| impulse spam | 2.1 | 0 / 0 | 46%/30% | 16 | 14 | 3 | 7% | -12 | 9/26.9/51.9 | 2% | 6%/80% | 202 | 0.57 |
| ensemble6 | 0.9 | 0 / 0 | 20%/26% | 18 | 8 | 0 | 5% | -3 | 9/28.7/65.7 | 6% | 7%/82% | 82 | 0.16 |
| ensemble6 member | 1.1 | 0 / 0 | 30%/26% | 16 | 6 | 0 | 6% | -9 | 9/27.1/53.9 | 8% | 10%/78% | 119 | 0.16 |
| ensemble6 member + oba | 1.4 | 0 / 0 | 23%/32% | 8 | 6 | 0 | 1% | 8 | 9.7/28.7/51.6 | 2% | 4%/83% | 72 | 0.24 |
| travel hand_L s7 | 1.1 | 0 / 0 | 27%/27% | 30 | 0 | 0 | 5% | 5 | 9/21.8/49.2 | 0% | 9%/74% | 96 | 0.19 |
| travel hand_L s8 | 0.6 | 0 / 0 | 44%/30% | 15 | 15 | 0 | 0% | 14 | 9/22.1/51.3 | 0% | 10%/70% | 50 | 0.18 |
| travel hand_L s9 | 0.5 | 0 / 0 | 60%/42% | 15 | 0 | 0 | 0% | 17 | 9/18/47.6 | 17% | 9%/67% | 123 | 0.36 |
| travel hand_R s7 | 1.1 | 0 / 0 | 28%/31% | 30 | 0 | 0 | 3% | 6 | 10.9/23/49.2 | 3% | 10%/74% | 106 | 0.21 |
| travel hand_R s8 | 0.8 | 0 / 0 | 26%/30% | 15 | 15 | 0 | 0% | 16 | 9/17.9/49.3 | 0% | 1%/94% | 80 | 0.36 |
| travel hand_R s9 | 0.5 | 0 / 0 | 61%/42% | 15 | 0 | 0 | 0% | 17 | 9/17.7/47.8 | 33% | 1%/96% | 56 | 0.33 |
| travel head s7 | 1.7 | 0 / 0 | 28%/25% | 30 | 0 | 0 | 6% | -4 | 9.6/23.4/49.5 | 0% | 22%/77% | 77 | 0.18 |
| travel head s8 | 0.8 | 0 / 0 | 57%/30% | 0 | 15 | 0 | 0% | 17 | 9/22.6/50.4 | 0% | 16%/71% | 82 | 0.36 |
| travel head s9 | 1.6 | 0 / 0 | 54%/39% | 15 | 0 | 0 | 0% | 14 | 9/12.1/47.3 | 33% | 9%/90% | 64 | 0.23 |
| travel foot_R s7 | 1 | 0 / 0 | 30%/30% | 30 | 0 | 0 | 3% | 15 | 9.8/24.2/49.5 | 0% | 16%/63% | 89 | 0.22 |
| travel foot_R s8 | 1.3 | 0 / 0 | 22%/30% | 15 | 15 | 0 | 3% | 15 | 9/19.2/49.2 | 0% | 6%/87% | 73 | 0.36 |
| travel foot_R s9 | 0.8 | 0 / 0 | 57%/39% | 15 | 0 | 0 | 0% | 17 | 9/18.4/47.3 | 33% | 4%/84% | 55 | 0.42 |
| travel spine03 s7 | 1.1 | 0 / 0 | 43%/25% | 30 | 0 | 0 | 3% | 9 | 9.5/23.3/50.5 | 0% | 6%/92% | 110 | 0.32 |
| travel spine03 s8 | 1.6 | 0 / 0 | 29%/45% | 15 | 15 | 0 | 1% | 13 | 9/19.2/49.9 | 0% | 6%/86% | 97 | 0.25 |
| travel spine03 s9 | 0.7 | 0 / 0 | 56%/39% | 15 | 0 | 0 | 0% | 18 | 9/11.5/47.3 | 33% | 0%/98% | 129 | 0.35 |
| travel upperarm_L s7 | 1 | 0 / 0 | 28%/24% | 30 | 0 | 0 | 5% | -1 | 10.6/22/49.3 | 0% | 4%/93% | 124 | 0.22 |
| travel upperarm_L s8 | 0.7 | 0 / 0 | 37%/30% | 15 | 15 | 0 | 0% | 15 | 9/21.7/51.2 | 0% | 9%/72% | 56 | 0.35 |
| travel upperarm_L s9 | 0.5 | 0 / 0 | 65%/47% | 15 | 0 | 0 | 0% | 15 | 9/19.4/47.3 | 18% | 9%/78% | 165 | 0.47 |
| travel hand_L+oba s7 | 0.6 | 0 / 0 | 37%/12% | 15 | 0 | 0 | 0% | 24 | 9/23.7/48.1 | 0% | 5%/79% | 87 | 0.36 |
| travel hand_L+oba s8 | 1.1 | 0 / 0 | 100%/100% | 0 | 0 | 0 | 0% | 5 | 9/33.8/55 | 29% | 0%/93% | 44 | 0.59 |
| travel hand_L+oba s9 | 0.5 | 0 / 0 | 66%/44% | 0 | 15 | 0 | 0% | 7 | 9/26.1/52 | 0% | 8%/70% | 64 | 0.41 |

## Hands near the head

Share of frames in which either hand's knuckle point is within 0.18 m of the head point (rig.js face opener points). Target 3% or less for float, idle, lena, snake, lunas and the stacks.

| scenario | share | left | right | closest m |
|---|---|---|---|---|
| idle | 0 (0)% | 0% | 0% | 0.904 |
| float | 0 (0)% | 0% | 0% | 0.544 |
| lunas | 0 (0)% | 0% | 0% | 0.646 |
| biba | 0 (0)% | 0% | 0% | 0.761 |
| lena | 0 (0)% | 0% | 0% | 0.769 |
| snake | 0 (0)% | 0% | 0% | 0.858 |
| flesh | 0 (0)% | 0% | 0% | 0.836 |
| balls | 0 (0)% | 0% | 0% | 0.704 |
| curves | 0 (0)% | 0% | 0% | 0.752 |
| shake | 0 (0)% | 0% | 0% | 0.718 |
| quake | 0 (0)% | 0% | 0% | 0.831 |
| boil | 0 (0)% | 0% | 0% | 0.722 |
| thick | 0 (0)% | 0% | 0% | 0.44 |
| time | 0 (0)% | 0% | 0% | 0.721 |
| groove | 0 (0)% | 0% | 0% | 0.343 |
| silly | 0 (0)% | 0% | 0% | 0.473 |
| explosive | 0 (0)% | 0% | 0% | 0.392 |
| tashi | 0 (0)% | 0% | 0% | 0.881 |
| dolfi | 0 (0)% | 0% | 0% | 0.849 |
| snake@0.8 | 0 (0)% | 0% | 0% | 0.801 |
| snake+float | 0 (0)% | 0% | 0% | 0.544 |
| trans lena>snake | 0 (0)% | 0% | 0% | 0.748 |
| trans shake>float | 0 (0)% | 0% | 0% | 0.556 |
| accents | 0 (0)% | 0% | 0% | 0.618 |
| stack4 | 0 (0)% | 0% | 0% | 0.485 |
| stack4b | 0 (0)% | 0% | 0% | 0.386 |
| edge dt | 0 (0)% | 0% | 0% | 0.662 |
| oba | 0% | 0% | 0% | 0.806 |
| rope | 0% | 0% | 0% | 0.71 |
| engines | 0% | 0% | 0% | 0.798 |
| weight | 0% | 0% | 0% | 0.825 |
| space | 0% | 0% | 0% | 0.879 |
| soft | 0% | 0% | 0% | 0.771 |
| engines+snake | 0% | 0% | 0% | 0.77 |
| snake@0.6 | 0% | 0% | 0% | 0.858 |
| soft+float | 0% | 0% | 0% | 0.454 |
| dials ref | 0% | 0% | 0% | 0.541 |
| size 1.6 | 0% | 0% | 0% | 0.48 |
| size 0.5 | 0% | 0% | 0% | 0.647 |
| level -1 | 0% | 0% | 0% | 0.738 |
| level +1 | 0% | 0% | 0% | 0.445 |
| tempo 1.6 | 0% | 0% | 0% | 0.473 |
| tempo 0.6 | 0% | 0% | 0% | 0.558 |
| size 1.6 level -1 | 0% | 0% | 0% | 0.685 |
| size 1.6 tempo 1.6 level +1 | 0% | 0% | 0% | 0.483 |
| dial sweep | 0% | 0% | 0% | 0.483 |
| impulse hand_L | 0% | 0% | 0% | 0.809 |
| impulse head | 0% | 0% | 0% | 0.884 |
| impulse foot_R | 0% | 0% | 0% | 0.853 |
| impulse spine03 + float | 0% | 0% | 0% | 0.583 |
| impulse unknown | 0% | 0% | 0% | 0.865 |
| impulse spam | 0% | 0% | 0% | 0.541 |
| ensemble6 | 0% | 0% | 0% | 0.436 |
| ensemble6 member | 0% | 0% | 0% | 0.523 |
| ensemble6 member + oba | 0% | 0% | 0% | 0.85 |
| travel hand_L s7 | 0% | 0% | 0% | 0.903 |
| travel hand_L s8 | 0% | 0% | 0% | 0.871 |
| travel hand_L s9 | 0% | 0% | 0% | 0.872 |
| travel hand_R s7 | 0% | 0% | 0% | 0.908 |
| travel hand_R s8 | 0% | 0% | 0% | 0.909 |
| travel hand_R s9 | 0% | 0% | 0% | 0.839 |
| travel head s7 | 0% | 0% | 0% | 0.907 |
| travel head s8 | 0% | 0% | 0% | 0.944 |
| travel head s9 | 0% | 0% | 0% | 0.876 |
| travel foot_R s7 | 0% | 0% | 0% | 0.853 |
| travel foot_R s8 | 0% | 0% | 0% | 0.921 |
| travel foot_R s9 | 0% | 0% | 0% | 0.876 |
| travel spine03 s7 | 0% | 0% | 0% | 0.888 |
| travel spine03 s8 | 0% | 0% | 0% | 0.948 |
| travel spine03 s9 | 0% | 0% | 0% | 0.876 |
| travel upperarm_L s7 | 0% | 0% | 0% | 0.902 |
| travel upperarm_L s8 | 0% | 0% | 0% | 0.861 |
| travel upperarm_L s9 | 0% | 0% | 0% | 0.871 |
| travel hand_L+oba s7 | 0% | 0% | 0% | 0.787 |
| travel hand_L+oba s8 | 0% | 0% | 0% | 0.806 |
| travel hand_L+oba s9 | 0% | 0% | 0% | 0.814 |

## Events and posture switches

Peak upper-body acceleration in the 3 s after a layer change or accent (or 0.8 s around an internal posture switch), relative to a typical window with no event or switch. Legs: peak leg acceleration in the 3 s after the event, same baseline.

- **idle**: no events; shape/arm switches 10 (20/min), upper peak x1.18 avg (worst x1.54); steps starting within 3 s after a body-shape switch 0% of 3
- **float**: no events; shape/arm switches 14 (28/min), upper peak x1.22 avg (worst x2.36); steps starting within 3 s after a body-shape switch 38% of 8
- **lunas**: no events; shape/arm switches 13 (26/min), upper peak x1.03 avg (worst x1.53); steps starting within 3 s after a body-shape switch 50% of 4
- **biba**: no events; shape/arm switches 3 (6/min), upper peak x1.09 avg (worst x1.3); steps starting within 3 s after a body-shape switch 0% of 2
- **lena**: no events; shape/arm switches 9 (18/min), upper peak x0.95 avg (worst x1.41); steps starting within 3 s after a body-shape switch 20% of 5
- **snake**: no events; shape/arm switches 11 (22/min), upper peak x1.14 avg (worst x1.72); steps starting within 3 s after a body-shape switch 60% of 5
- **flesh**: no events; shape/arm switches 4 (8/min), upper peak x0.9 avg (worst x0.96); steps starting within 3 s after a body-shape switch 0% of 1
- **balls**: no events; shape/arm switches 13 (26/min), upper peak x0.94 avg (worst x2.31); steps starting within 3 s after a body-shape switch 100% of 1
- **curves**: no events; shape/arm switches 12 (24/min), upper peak x1.05 avg (worst x1.59); steps starting within 3 s after a body-shape switch 33% of 9
- **shake**: no events; shape/arm switches 10 (20/min), upper peak x0.83 avg (worst x1.3); steps starting within 3 s after a body-shape switch 56% of 9
- **quake**: no events; shape/arm switches 12 (24/min), upper peak x0.7 avg (worst x1.14); steps starting within 3 s after a body-shape switch 40% of 5
- **boil**: no events; shape/arm switches 9 (18/min), upper peak x1.48 avg (worst x3.69); steps starting within 3 s after a body-shape switch 0% of 2
- **thick**: no events; shape/arm switches 3 (6/min), upper peak x1.17 avg (worst x1.47); steps starting within 3 s after a body-shape switch 0% of 3
- **time**: no events; shape/arm switches 3 (6/min), upper peak x0.89 avg (worst x0.94); steps starting within 3 s after a body-shape switch 0% of 1
- **groove**: no events; shape/arm switches 11 (22/min), upper peak x1.1 avg (worst x2.45); steps starting within 3 s after a body-shape switch 29% of 7
- **silly**: no events; shape/arm switches 9 (18/min), upper peak x0.09 avg (worst x0.21); steps starting within 3 s after a body-shape switch 33% of 3
- **explosive**: no events; shape/arm switches 8 (16/min), upper peak x0.09 avg (worst x0.14); steps starting within 3 s after a body-shape switch 0% of 2
- **tashi**: no events; shape/arm switches 5 (10/min), upper peak x0.9 avg (worst x1.03); steps starting within 3 s after a body-shape switch - of 0
- **dolfi**: no events; shape/arm switches 5 (10/min), upper peak x0.69 avg (worst x1.8); steps starting within 3 s after a body-shape switch 33% of 3
- **snake@0.8**: no events; shape/arm switches 10 (20/min), upper peak x1.02 avg (worst x1.46); steps starting within 3 s after a body-shape switch 25% of 4
- **snake+float**: no events; shape/arm switches 11 (22/min), upper peak x1.06 avg (worst x1.44); steps starting within 3 s after a body-shape switch 29% of 7
- **trans lena>snake**: lena:0.7 @10.0s upper x1.16 legs x0.75, lena:0 @25.0s upper x1.67 legs x0.74, snake:0.7 @26.0s upper x1.67 legs x0.74; shape/arm switches 18 (27/min), upper peak x1.14 avg (worst x2.07); steps starting within 3 s after a body-shape switch 56% of 9
- **trans shake>float**: shake:0.7 @10.0s upper x1.43 legs x0.79, shake:0 @25.0s upper x3.1 legs x0.13, float:0.7 @26.0s upper x2.87 legs x0.66; shape/arm switches 18 (27/min), upper peak x1.06 avg (worst x3.67); steps starting within 3 s after a body-shape switch 71% of 7
- **accents**: !explosive @14.0s upper x28.2 legs x1.01, !explosive @19.0s upper x57.77 legs x1.31, !explosive @24.0s upper x55.62 legs x0.78; shape/arm switches 7 (21/min), upper peak x9.89 avg (worst x62.55); steps starting within 3 s after a body-shape switch 0% of 4
- **stack4**: no events; shape/arm switches 11 (22/min), upper peak x1.02 avg (worst x1.57); steps starting within 3 s after a body-shape switch 40% of 5
- **stack4b**: no events; shape/arm switches 1 (2/min), upper peak x1.01 avg (worst x1.01); steps starting within 3 s after a body-shape switch 0% of 2
- **edge dt**: no events; shape/arm switches 7 (22.1/min), upper peak x0.72 avg (worst x1.26); steps starting within 3 s after a body-shape switch 100% of 1
- **oba**: no events; shape/arm switches 8 (16/min), upper peak x1.02 avg (worst x1.38); steps starting within 3 s after a body-shape switch 29% of 7
- **rope**: no events; shape/arm switches 7 (14/min), upper peak x0.96 avg (worst x1.26); steps starting within 3 s after a body-shape switch 0% of 5
- **engines**: no events; shape/arm switches 7 (14/min), upper peak x1.13 avg (worst x1.42); steps starting within 3 s after a body-shape switch 14% of 7
- **weight**: no events; shape/arm switches 4 (8/min), upper peak x1.02 avg (worst x1.25); steps starting within 3 s after a body-shape switch 50% of 2
- **space**: no events; shape/arm switches 4 (8/min), upper peak x1.06 avg (worst x1.63); steps starting within 3 s after a body-shape switch 50% of 4
- **soft**: no events; shape/arm switches 12 (24/min), upper peak x1.21 avg (worst x1.91); steps starting within 3 s after a body-shape switch 0% of 2
- **engines+snake**: no events; shape/arm switches 8 (16/min), upper peak x1.12 avg (worst x1.3); steps starting within 3 s after a body-shape switch 25% of 4
- **snake@0.6**: no events; shape/arm switches 11 (22/min), upper peak x1.22 avg (worst x1.8); steps starting within 3 s after a body-shape switch 0% of 2
- **soft+float**: no events; shape/arm switches 11 (22/min), upper peak x1.18 avg (worst x1.85); steps starting within 3 s after a body-shape switch 33% of 6
- **dials ref**: no events; shape/arm switches 13 (26/min), upper peak x1.23 avg (worst x1.6); steps starting within 3 s after a body-shape switch 33% of 3
- **size 1.6**: no events; shape/arm switches 14 (28/min), upper peak x1.05 avg (worst x1.83); steps starting within 3 s after a body-shape switch 43% of 7
- **size 0.5**: no events; shape/arm switches 11 (22/min), upper peak x1.04 avg (worst x1.38); steps starting within 3 s after a body-shape switch 29% of 7
- **level -1**: no events; shape/arm switches 10 (20/min), upper peak x0.88 avg (worst x1.18); steps starting within 3 s after a body-shape switch - of 0
- **level +1**: no events; shape/arm switches 11 (22/min), upper peak x1.11 avg (worst x1.67); steps starting within 3 s after a body-shape switch 50% of 4
- **tempo 1.6**: no events; shape/arm switches 18 (36/min), upper peak x1.19 avg (worst x1.75); steps starting within 3 s after a body-shape switch 29% of 7
- **tempo 0.6**: no events; shape/arm switches 6 (12/min), upper peak x1.12 avg (worst x1.56); steps starting within 3 s after a body-shape switch 33% of 6
- **size 1.6 level -1**: no events; shape/arm switches 10 (20/min), upper peak x0.87 avg (worst x1.09); steps starting within 3 s after a body-shape switch - of 0
- **size 1.6 tempo 1.6 level +1**: no events; shape/arm switches 19 (38/min), upper peak x0.9 avg (worst x1.41); steps starting within 3 s after a body-shape switch 78% of 9
- **dial sweep**: dials size:1.6 @12.0s upper x1.72 legs x2, dials level:-1 @17.0s upper x3.19 legs x0.4, dials level:1 @23.0s upper x3.97 legs x0.76, dials tempo:1.6,size:0.5 @29.0s upper x1.66 legs x2.25, dials level:-1,tempo:0.6 @35.0s upper x1.53 legs x1.68, dials size:1,tempo:1,level:0 @41.0s upper x1.13 legs x0.77; shape/arm switches 15 (22.5/min), upper peak x1.39 avg (worst x3.19); steps starting within 3 s after a body-shape switch 29% of 7
- **impulse hand_L**: impulse hand_L @11.0s upper x0.74 legs x1, impulse hand_L @17.0s upper x1.47 legs x1.07, impulse hand_L @23.0s upper x1.27 legs x0.15, impulse hand_L @29.0s upper x1.71 legs x1.9, impulse hand_L @35.0s upper x1.32 legs x0.93; shape/arm switches 10 (20/min), upper peak x1.42 avg (worst x2.52); steps starting within 3 s after a body-shape switch 25% of 4
- **impulse head**: impulse head @11.0s upper x0.92 legs x0.93, impulse head @17.0s upper x1.24 legs x1.16, impulse head @23.0s upper x1.28 legs x0.18, impulse head @29.0s upper x1.07 legs x1, impulse head @35.0s upper x1.46 legs x0.28; shape/arm switches 10 (20/min), upper peak x1.67 avg (worst x2.49); steps starting within 3 s after a body-shape switch 0% of 3
- **impulse foot_R**: impulse foot_R @11.0s upper x1.08 legs x1.33, impulse foot_R @17.0s upper x1.19 legs x1.24, impulse foot_R @23.0s upper x1.02 legs x0.14, impulse foot_R @29.0s upper x1.13 legs x0.95, impulse foot_R @35.0s upper x1 legs x0.61; shape/arm switches 10 (20/min), upper peak x1.55 avg (worst x2.85); steps starting within 3 s after a body-shape switch 0% of 3
- **impulse spine03 + float**: impulse spine03 @11.0s upper x1 legs x1.3, impulse hand_R @17.0s upper x1.42 legs x0.87, impulse spine03 @23.0s upper x1.32 legs x0.8, impulse hand_R @29.0s upper x1.49 legs x1.28, impulse upperarm_L @35.0s upper x1.39 legs x1.57; shape/arm switches 12 (24/min), upper peak x1.45 avg (worst x2.98); steps starting within 3 s after a body-shape switch 25% of 4
- **impulse unknown**: impulse banana @12.0s upper x1.04 legs x1.43, impulse hand_L (refused) @18.0s upper x1.15 legs x1.13, impulse index02_R @24.0s upper x2.06 legs x0.34; shape/arm switches 10 (20/min), upper peak x1.19 avg (worst x1.54); steps starting within 3 s after a body-shape switch 0% of 3
- **impulse spam**: impulse hand_L @12.0s upper x5.17 legs x1.12, impulse hand_R @20.0s upper x2.88 legs x0.72, impulse hand_L @26.0s upper x4.95 legs x2.41; shape/arm switches 13 (26/min), upper peak x1.85 avg (worst x6.57); steps starting within 3 s after a body-shape switch 25% of 8
- **ensemble6**: no events; shape/arm switches 11 (22/min), upper peak x1.16 avg (worst x1.5); steps starting within 3 s after a body-shape switch 44% of 9
- **ensemble6 member**: no events; shape/arm switches 12 (24/min), upper peak x1.09 avg (worst x1.44); steps starting within 3 s after a body-shape switch 38% of 8
- **ensemble6 member + oba**: no events; shape/arm switches 6 (12/min), upper peak x1 avg (worst x1.28); steps starting within 3 s after a body-shape switch 0% of 4
- **travel hand_L s7**: impulse hand_L @10.5s upper x1 legs x1; shape/arm switches 2 (30/min), upper peak x1.1 avg (worst x1.24); steps starting within 3 s after a body-shape switch 0% of 2
- **travel hand_L s8**: impulse hand_L @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x0.31 avg (worst x0.31); steps starting within 3 s after a body-shape switch 0% of 1
- **travel hand_L s9**: impulse hand_L @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch 0% of 1
- **travel hand_R s7**: impulse hand_R @10.5s upper x1 legs x1; shape/arm switches 2 (30/min), upper peak x0.94 avg (worst x0.94); steps starting within 3 s after a body-shape switch 0% of 2
- **travel hand_R s8**: impulse hand_R @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x0.62 avg (worst x0.62); steps starting within 3 s after a body-shape switch 0% of 1
- **travel hand_R s9**: impulse hand_R @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch 0% of 1
- **travel head s7**: impulse head @10.5s upper x1 legs x1; shape/arm switches 2 (30/min), upper peak x1.01 avg (worst x1.18); steps starting within 3 s after a body-shape switch 0% of 2
- **travel head s8**: impulse head @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x0.92 avg (worst x0.92); steps starting within 3 s after a body-shape switch - of 0
- **travel head s9**: impulse head @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch 0% of 1
- **travel foot_R s7**: impulse foot_R @10.5s upper x1 legs x1; shape/arm switches 2 (30/min), upper peak x1.83 avg (worst x2.3); steps starting within 3 s after a body-shape switch 0% of 2
- **travel foot_R s8**: impulse foot_R @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x2.24 avg (worst x2.24); steps starting within 3 s after a body-shape switch 0% of 1
- **travel foot_R s9**: impulse foot_R @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch 0% of 1
- **travel spine03 s7**: impulse spine03 @10.5s upper x1 legs x1; shape/arm switches 2 (30/min), upper peak x0.95 avg (worst x1.08); steps starting within 3 s after a body-shape switch 0% of 2
- **travel spine03 s8**: impulse spine03 @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x0.92 avg (worst x0.92); steps starting within 3 s after a body-shape switch 0% of 1
- **travel spine03 s9**: impulse spine03 @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch 0% of 1
- **travel upperarm_L s7**: impulse upperarm_L @10.5s upper x1 legs x1; shape/arm switches 2 (30/min), upper peak x0.68 avg (worst x0.81); steps starting within 3 s after a body-shape switch 0% of 2
- **travel upperarm_L s8**: impulse upperarm_L @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x0.42 avg (worst x0.42); steps starting within 3 s after a body-shape switch 0% of 1
- **travel upperarm_L s9**: impulse upperarm_L @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch 0% of 1
- **travel hand_L+oba s7**: impulse hand_L @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x0.74 avg (worst x0.74); steps starting within 3 s after a body-shape switch 0% of 1
- **travel hand_L+oba s8**: impulse hand_L @10.5s upper x1 legs x1; shape/arm switches 0 (0/min), upper peak x0 avg (worst x0); steps starting within 3 s after a body-shape switch - of 0
- **travel hand_L+oba s9**: impulse hand_L @10.5s upper x1 legs x1; shape/arm switches 1 (15/min), upper peak x1.09 avg (worst x1.09); steps starting within 3 s after a body-shape switch - of 0

Edge dt: pose change during dt=0 0 deg, during dt=1e-5 0.0004 deg, resume spike x0.47, irregular dt p99 x6.41, dt=0.5 (clamped) spike x0.86, NaN 0.

## Sameness across words

Determinism (idle twice, same hash): true. Mean pairwise cosine of the words' band-power change vs idle (11 body groups x 4 bands): **0.36** (0.36) (1 = every word moves away from idle in the same way).

Same seed, different words: the body shape and both arm postures are identical in **2%** of 0.5 s samples on average across word pairs (body shape alone: 20%).

| word | distance from idle (log10 power) | own generator share of motion | full / gen off / idle mean speed deg/s | same pose as idle |
|---|---|---|---|---|
| float | 0.911 | 26% | 16.52 / 12.21 / 9.4 | 0% |
| lunas | 0.422 | 0% | 14.61 / 14.66 / 9.4 | 0% |
| biba | 0.69 | 35% | 11.8 / 7.66 / 9.4 | 0% |
| lena | 1.22 | 37% | 17.65 / 11.14 / 9.4 | 0% |
| snake | 0.549 | 10% | 11.53 / 10.32 / 9.4 | 0% |
| flesh | 0.572 | 35% | 11.55 / 7.52 / 9.4 | 0% |
| balls | 1.626 | 26% | 14.65 / 10.86 / 9.4 | 0% |
| curves | 0.704 | 30% | 16.02 / 11.29 / 9.4 | 0% |
| shake | 2.774 | 59% | 31.66 / 12.83 / 9.4 | 0% |
| quake | 2.811 | 65% | 30.8 / 10.69 / 9.4 | 0% |
| boil | 2.915 | 49% | 23.85 / 12.18 / 9.4 | 0% |
| thick | 1.13 | 47% | 10.64 / 5.66 / 9.4 | 0% |
| time | 0.885 | 42% | 9.94 / 5.8 / 9.4 | 0% |
| groove | 1.951 | 66% | 31.19 / 10.68 / 9.4 | 5% |
| silly | 2.598 | 37% | 18.75 / 11.79 / 9.4 | 0% |
| explosive | 2.446 | - | - | 0% |

## Wave 4 bar

Leg snaps come with foot events (every step or lift makes about 2 to 3; tier 1 words range 1.9 to 4.9 per event), so they are given per step or lift. Bar: upper snaps no higher than the reference + 1/min, leg snaps per foot event 3.5 or less (or leg snaps/min within the reference + 6), toe and heel penetration 0, slide under 3.5 mm, COM outside under 6%, NaN 0. Gen share: the word's own generator share of the motion (1 - mean speed with it off / with it on); upper: the same over the trunk, neck, head and arms only (steps excluded).

| scenario | ref | upper snaps/min (ref) | leg snaps per step or lift | slide max mm | pen toe/heel mm | COM outside | NaN | gen share / upper | ms/frame/performer | pass |
|---|---|---|---|---|---|---|---|---|---|---|
| oba | idle | 0 (0) | 2.18 | 1.7 | 0/0 | 3% | 0 | 20% / 15% | 0.0264 | yes |
| rope | idle | 0 (0) | 2.33 | 0.8 | 0/0 | 3% | 0 | 42% / 68% | 0.0286 | yes |
| engines | idle | 0 (0) | 2.3 | 1.7 | 0/0 | 1% | 0 | 39% / 49% | 0.0385 | yes |
| weight | idle | 0 (0) | 1.91 | 1 | 0/0 | 1% | 0 | 11% / 23% | 0.0345 | yes |
| space | idle | 0 (0) | 2.2 | 2.8 | 0/0 | 2% | 0 | 7% / 31% | 0.0325 | yes |
| soft | idle | 0 (0) | 1.9 | 0.9 | 0/0 | 2% | 0 | 1% / 2% | 0.0302 | yes |
| engines+snake | snake@0.6 | 0 (0) | 2.08 | 1.4 | 0/0 | 2% | 0 | 36% / 41% | 0.0583 | yes |
| soft+float | idle | 0 (0) | 2.33 | 0.9 | 0/0 | 7% | 0 | - | 0.0506 | **no** |
| size 1.6 | dials ref | 0 (0) | 2.5 | 1.1 | 0/0 | 4% | 0 | - | 0.0542 | yes |
| size 0.5 | dials ref | 0 (0) | 1.91 | 1 | 0/0 | 2% | 0 | - | 0.0544 | yes |
| level -1 | dials ref | 0 (0) | 0 | 0.3 | 0/0 | 0% | 0 | - | 0.0508 | yes |
| level +1 | dials ref | 0 (0) | 3.86 | 1 | 0/0 | 3% | 0 | - | 0.0467 | yes |
| tempo 1.6 | dials ref | 0 (0) | 2.69 | 1.2 | 0/0 | 3% | 0 | - | 0.0528 | yes |
| tempo 0.6 | dials ref | 0 (0) | 3.29 | 1 | 0/0 | 3% | 0 | - | 0.0436 | yes |
| size 1.6 level -1 | dials ref | 0 (0) | 0 | 0.3 | 0/0 | 1% | 0 | - | 0.0512 | yes |
| size 1.6 tempo 1.6 level +1 | dials ref | 2 (0) | 2.63 | 1 | 0/0 | 8% | 0 | - | 0.0543 | **no** |
| dial sweep | dials ref | 0 (0) | 2.23 | 1.1 | 0/0 | 2% | 0 | - | 0.052 | yes |
| impulse hand_L | idle | 0 (0) | 1.9 | 1.1 | 0/0 | 2% | 0 | - | 0.0514 | yes |
| impulse head | idle | 0 (0) | 2.13 | 2.2 | 0/0 | 1% | 0 | - | 0.0439 | yes |
| impulse foot_R | idle | 0 (0) | 1.7 | 2.8 | 0/0 | 1% | 0 | - | 0.0495 | yes |
| impulse spine03 + float | float | 0 (0) | 4.29 | 1.6 | 0/0 | 4% | 0 | - | 0.0487 | yes |
| impulse unknown | idle | 0 (0) | 2.25 | 1 | 0/0 | 1% | 0 | - | 0.0523 | yes |
| impulse spam | float | 2 (0) | 2.33 | 2.1 | 0/0 | 7% | 0 | - | 0.0454 | **no** |
| ensemble6 | dials ref | 0 (0) | 2 | 0.9 | 0/0 | 5% | 0 | - | 0.0353 | yes |
| ensemble6 member | dials ref | 0 (0) | 2.64 | 1.1 | 0/0 | 6% | 0 | - | 0.0339 | **no** |
| ensemble6 member + oba | oba | 0 (0) | 2.43 | 1.4 | 0/0 | 1% | 0 | - | 0.0328 | yes |

| word | distance from idle | full / gen off mean speed deg/s | gen share | upper-body gen share | max cosine to a tier 1 word |
|---|---|---|---|---|---|
| oba | 0.603 | 10.81 / 8.66 | 20% | 15% | 0.78 |
| rope | 1.257 | 17.55 / 10.17 | 42% | 68% | 0.91 |
| engines | 0.749 | 13.67 / 8.4 | 39% | 49% | 0.88 |
| weight | 0.566 | 9.39 / 8.37 | 11% | 23% | 0.82 |
| space | 0.892 | 9.89 / 9.23 | 7% | 31% | 0.81 |
| soft | 0.506 | 9.53 / 9.45 | 1% | 2% | 0.81 |
| engines+snake | 0.846 | 14.92 / 9.48 | 36% | 41% | 0.9 |

### Impulses

rho: Spearman correlation of hop distance from the origin vs onset time over the bones that respond (1 = strictly in order). spread: first to last onset. settle: time until the summed extra speed stays under 20% of its peak.

- **impulse hand_L**: 5 measured, refused 0; mean rho 0.64, spread 1.4 s, settle 2.77 s, origin peak 174.6 deg/s
  - @11 hand_L: rho 0.01, 8 bones, head onset 0.68 s; order foot_L 0.05, thigh_L 0.07, shin_L 0.07, hand_L 0.25, forearm_L 0.37, thigh_R 0.60, shin_R 0.60
  - @17 hand_L: rho 0.74, 10 bones, head onset 1.22 s; order hand_L 0.23, forearm_L 0.33, upperarm_L 0.58, thigh_R 0.73, shin_R 0.73, foot_R 0.88, forearm_R 1.25
- **impulse head**: 5 measured, refused 0; mean rho 0.28, spread 1.16 s, settle 2.5 s, origin peak 60.4 deg/s
  - @11 head: rho -0.67, 9 bones, head onset 0.27 s; order foot_L 0.05, thigh_L 0.07, shin_L 0.07, thigh_R 0.60, shin_R 0.60, foot_R 0.63, forearm_R 1.03
  - @17 head: rho 0.13, 9 bones, head onset 0.37 s; order thigh_R 0.73, shin_R 0.73, foot_R 0.88, forearm_R 0.95, forearm_L 0.98, hand_R 1.43, thigh_L 1.48
- **impulse foot_R**: 5 measured, refused 0; mean rho 0.65, spread 1.71 s, settle 2.71 s, origin peak 131.8 deg/s
  - @11 foot_R: rho 0.58, 10 bones, head onset 0.72 s; order foot_L 0.05, thigh_L 0.07, shin_L 0.07, thigh_R 0.62, shin_R 0.62, foot_R 0.63, forearm_R 1.67
  - @17 foot_R: rho 0.9, 8 bones, head onset 0.83 s; order thigh_R 0.70, shin_R 0.72, foot_R 0.75, thigh_L 1.48, shin_L 1.48, foot_L 1.52, hand_L 1.78
- **impulse spine03 + float**: 5 measured, refused 0; mean rho 0.58, spread 1.1 s, settle 2.27 s, origin peak 108.6 deg/s
  - @11 spine03: rho 0.96, 6 bones, head onset 0.73 s; order thigh_L 0.58, shin_L 0.58, foot_L 0.60, forearm_R 0.68, hand_L 0.78, hand_R 1.08
  - @17 hand_R: rho 0.7, 10 bones, head onset 1.1 s; order forearm_L 0.18, hand_R 0.27, forearm_R 0.32, upperarm_R 0.63, thigh_R 1.28, shin_R 1.28, foot_R 1.30
- **impulse unknown**: 0 measured, refused 1; mean rho undefined, spread undefined s, settle undefined s, origin peak undefined deg/s
- **impulse spam**: 3 measured, refused 0; mean rho 0.17, spread 1.08 s, settle 2.41 s, origin peak 191.67 deg/s
  - @13.97 foot_L: rho -0.67, 5 bones, head onset 0 s; order hand_R 0.00, thigh_R 0.00, foot_R 0.00, shin_R 0.02, shin_L 0.48
  - @20.65 hand_R: rho 0.24, 12 bones, head onset 1.08 s; order upperarm_R 0.00, forearm_R 0.02, thigh_R 0.08, shin_R 0.08, foot_R 0.22, upperarm_L 0.50, hand_R 0.60

### Impulse travel (one impulse per run, compared with a twin run without it; seeds 7, 8, 9)

| origin | rho (hop distance vs onset) | spread s | settle s | head onset s | origin peak deg/s | bones responding | order (seed 7, onset s) |
|---|---|---|---|---|---|---|---|
| hand_L | 0.7 | 1.73 | 2.63 | 1.01 | 180.33 | 11 | hand_L 0.25, forearm_L 0.37, thigh_L 0.37, shin_L 0.37, foot_L 0.52, thigh_R 1.08, shin_R 1.08, foot_R 1.12, forearm_R 1.23 |
| hand_R | 0.95 | 1.7 | 2.26 | 0.96 | 178.67 | 9 | hand_R 0.25, forearm_R 0.37, thigh_R 1.87, shin_R 1.87, foot_R 1.87 |
| head | 0.98 | 1.58 | 2.21 | 0.29 | 52.33 | 15 | head 0.30, forearm_R 0.97, forearm_L 0.98, hand_L 1.08, hand_R 1.08, thigh_R 1.77, shin_R 1.77, foot_R 1.93, shin_L 1.97 |
| foot_R | 0.47 | 1.28 | 2.57 | 0.78 | 134.67 | 11 | thigh_L 0.38, shin_L 0.38, foot_L 0.55, shin_R 1.10, forearm_L 1.63, forearm_R 1.63, hand_L 1.77, hand_R 1.77, thigh_R 2.02 |
| spine03 | 0.43 | 0.78 | 2.54 | 0.85 | 31.33 | 12.67 | thigh_L 0.40, shin_L 0.40, foot_L 0.55, hand_L 1.07, hand_R 1.07, shin_R 1.10, thigh_R 1.12, foot_R 1.13 |
| upperarm_L | 0.56 | 1.03 | 2.27 | 1.07 | 103.33 | 12.33 | thigh_L 0.37, shin_L 0.37, forearm_L 0.43, foot_L 0.50, hand_L 0.53, thigh_R 1.08, shin_R 1.08, foot_R 1.12 |
| hand_L+oba | 0.94 | 1.57 | 2.74 | 1.05 | 210.67 | 12.33 | hand_L 0.23, forearm_L 0.40, upperarm_L 0.57, clavicle_L 0.63, clavicle_R 0.95, upperarm_R 1.10, forearm_R 1.20, hand_R 1.33, shin_R 1.65 |

Determinism (repeat runs, same hash): idle true, impulse hand_L true, ensemble6 member true, dial sweep true.

Ensemble cost (headless Chromium, 6 performers): 0.212 ms per frame, 0.0353 ms per performer; single performer idle: 0.0392 ms.
