# Motion lab wave5

2026-12-11T03:58:05.122Z. Fixed dt 1/60, seed 7. Full run: dev/lab/wave5.json (162 scenarios: the 104 older ones plus 58 travel runs). Regenerate with node dev/motion-lab.mjs --out wave5 --compare dev/lab/wave4.json --no-png, then keep this section. Contact sheet: dev/lab/wave5-sheet.png (side views over one stride: walk, strut, run, walk+snake, strut+float, run+shake).

## Travel

Slide: horizontal drift of a heel, ball or toe tip while it stays within 8 mm of the floor, per contact, while traveling (p99 / max over contacts). Speed: mean pelvis speed over cruise frames (moving, no turn, no start or stop) against the style target. Bob: pelvis height range over cruise (p98 - p2). Flight: share of cruise frames with both feet off the floor. Wall and box margins: closest pelvis distance beyond the 0.45 m wall and 0.35 m box limits (negative = inside the limit); pen: deepest tracked joint or foot point inside a wall or box. Performers: closest pelvis to pelvis distance. Heading: fastest turn of the reported heading. COM: share of moving frames with the centre of mass over the hull of both feet (3 cm tolerance). Reach drop: largest pelvis drop the rig needed to reach a foot during the gait's own steps. Pass: NaN 0, slide max under 10 mm, margins and pen at or above 0, performers 0.7 m or more, flight present for run and absent for walk and strut, arrival within 0.3 m, heading continuous.

| scenario | speed m/s (target) | cadence | slide p99/max mm | bob mm | flight | wall / box margin mm | pen mm | performers m | heading max deg/s | COM over feet | reach drop mm | upper / leg snaps/min | leg jerk p99 | arrive m | NaN | pass |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| w5 world only | - | - | 0 / 0 | - | 0 | 4352 / - | 0 | - | 0 | 0 | 0 | 0 / 32 | 0 | - | 0 | yes |
| w5 walk straight | 1.1 (1.1) | 103 | 0.5 / 0.5 | 30 | 0 | 1017 / - | 0 | - | 0 | 1 | 0 | 0 / 35.5 | 1453 | 0.03 | 0 | yes |
| w5 strut straight | 1 (1) | 106 | 0.6 / 0.9 | 16 | 0 | 1018 / - | 0 | - | 0 | 0.97 | 0 | 0 / 43.6 | 1365 | 0.02 | 0 | yes |
| w5 run straight | 2.4 (2.4) | 162 | 1.3 / 1.3 | 27 | 0.132 | 875 / - | 0 | - | 0 | 1 | 0 | 0 / 30 | 2209 | 0.09 | 0 | yes |
| w5 run+thick | 2.13 (2.4) | 161 | 1.3 / 1.3 | 33 | 0.153 | 848 / - | 0 | - | 0 | 0.96 | 0 | 0 / 10.9 | 1664 | 0.17 | 0 | yes |
| w5 strut+float | 0.97 (1) | 102 | 0.5 / 0.8 | 25 | 0 | 1010 / - | 0 | - | 0 | 0.88 | 0 | 0 / 38.2 | 1385 | 0.03 | 0 | yes |
| w5 walk+groove | 1.1 (1.1) | 104 | 0.5 / 0.6 | 70 | 0 | 881 / - | 0 | - | 0 | 1 | 0 | 0 / 49.1 | 1013 | 0.18 | 0 | yes |
| w5 figure 8 | 1.01 | 104 | 0.6 / 1.6 | 27 | 0 | 1872 / - | 0 | - | 103 | 0.86 | 0 | 0 / 46 | 1562 | 0.02 | 0 | yes |
| w5 steer reversal | 1.07 | 108 | 0.6 / 0.7 | 28 | 0 | 101 / - | 0 | - | 177 | 0.87 | 0 | 0 / 66.7 | 1633 | - | 0 | yes |
| w5 stop and start | 1.06 | 98 | 1.3 / 1.3 | 25 | 0 | 1059 / - | 0 | - | 0 | 1 | 0 | 0 / 86.7 | 1059 | - | 0 | yes |
| w5 restart while settling | 1.03 | 92 | 1.9 / 1.9 | 26 | 0 | 1060 / - | 0 | - | 129 | 0.94 | 0 | 0 / 97.5 | 1556 | - | 0 | yes |
| w5 run stop | 2.39 | 151 | 1.3 / 1.3 | 25 | 0.12 | 1059 / - | 0 | - | 0 | 1 | 0 | 0 / 20 | 2205 | - | 0 | yes |
| w5 wander 60 s | 1.06 | 100 | 1.8 / 2.1 | 34 | 0 | 73 / 428 | 0 | - | 171 | 0.94 | 0 | 0 / 48 | 1810 | - | 0 | yes |
| w5 class wander | 1.03 | 100 | 1.8 / 2.3 | 31 | 0 | 6 / - | 0 | 0.97 | 169 | 0.93 | 0 | 0 / 52.5 | 1819 | - | 0 | yes |
| w5 head on | 1.08 | 119 | 0.4 / 0.4 | 25 | 0 | 878 / - | 0 | 0.72 | 46 | 0.98 | 0 | 4.3 / 72.9 | 1237 | 0.18 | 0 | yes |
| w5 past the join figure | 1.08 | 103 | 0.7 / 0.7 | 26 | 0 | 900 / - | 0 | 0.93 | 64 | 1 | 0 | 0 / 45 | 1358 | 0.16 | 0 | yes |
| w5 obstacles | 1.04 | 94 | 0.5 / 1.6 | 33 | 0 | 46 / 227 | 0 | - | 121 | 0.83 | 0 | 0 / 57.7 | 1277 | 0.04 | 0 | yes |
| w5 come back | 1.09 | 100 | 3.4 / 3.4 | 25 | 0 | 1516 / - | 0 | - | 177 | 0.95 | 0 | 0 / 70.9 | 1313 | - | 0 | yes |
| w5 square | 1.09 | 107 | 0.6 / 1.5 | 32 | 0 | 2043 / - | 0 | - | 173 | 0.94 | 0 | 0 / 41.5 | 1578 | 0.02 | 0 | yes |
| w5 square+float | 1.05 | 98 | 1.4 / 2.8 | 60 | 0 | 2083 / - | 0 | - | 173 | 0.9 | 0 | 0 / 57.7 | 1371 | 0.07 | 0 | yes |
| w5 square+lunas | 1.09 | 109 | 0.8 / 1.6 | 30 | 0 | 2052 / - | 0 | - | 173 | 0.93 | 0 | 0 / 39.2 | 1248 | 0.07 | 0 | yes |
| w5 square+lena | 1.09 | 110 | 0.8 / 1.3 | 39 | 0 | 2025 / - | 0 | - | 173 | 0.93 | 0 | 0 / 36.9 | 1243 | 0.04 | 0 | yes |
| w5 square+snake | 1.09 | 103 | 0.6 / 1.5 | 73 | 0 | 2055 / - | 0 | - | 173 | 0.93 | 0 | 0 / 55.4 | 1127 | 0.12 | 0 | yes |
| w5 square+balls | 1.08 | 110 | 2.4 / 2.5 | 35 | 0 | 1772 / - | 0 | - | 174 | 0.89 | 0 | 16.2 / 46.2 | 1312 | 0.01 | 0 | yes |
| w5 square+curves | 1.09 | 107 | 0.9 / 1.5 | 35 | 0 | 2043 / - | 0 | - | 173 | 0.91 | 0 | 0 / 41.5 | 1760 | 0.02 | 0 | yes |
| w5 square+shake | 1.09 | 108 | 0.7 / 1.5 | 42 | 0 | 2071 / - | 0 | - | 173 | 0.94 | 0 | 60 / 39.2 | 1078 | 0.01 | 0 | yes |
| w5 square+quake | 1.09 | 104 | 0.8 / 1.5 | 35 | 0 | 2039 / - | 0 | - | 173 | 0.92 | 0 | 9.2 / 53.1 | 1081 | 0.02 | 0 | yes |
| w5 square+boil | 1.09 | 107 | 0.6 / 1.6 | 40 | 0 | 2027 / - | 0 | - | 173 | 0.93 | 0 | 161.5 / 57.7 | 1247 | 0.04 | 0 | yes |
| w5 square+groove | 1.09 | 103 | 0.7 / 1.5 | 63 | 0 | 1820 / - | 0 | - | 174 | 0.85 | 0 | 0 / 53.1 | 1101 | 0.16 | 0 | yes |
| w5 square+silly | 1.08 | 104 | 2 / 2.3 | 31 | 0 | 1633 / - | 0 | - | 174 | 0.89 | 0 | 46.2 / 60 | 1896 | 0.02 | 0 | yes |
| w5 square+explosive | 1.09 | 101 | 0.8 / 1.5 | 31 | 0 | 1944 / - | 0 | - | 174 | 0.87 | 0 | 57.7 / 41.5 | 1674 | 0.01 | 0 | yes |
| w5 square+collapse | 1.08 | 100 | 0.7 / 1.5 | 100 | 0 | 1647 / - | 0 | - | 174 | 0.96 | 0 | 9.2 / 60 | 1275 | 0.04 | 0 | yes |
| w5 square+melt | 1.09 | 104 | 0.7 / 1.4 | 160 | 0 | 2055 / - | 0 | - | 173 | 0.94 | 0 | 0 / 43.8 | 973 | 0.01 | 0 | yes |
| w5 square+tashi | 1.09 | 108 | 1.5 / 2.5 | 33 | 0 | 2027 / - | 0 | - | 173 | 0.94 | 0 | 0 / 43.8 | 1088 | 0.03 | 0 | yes |
| w5 square+ashi | 1.09 | 105 | 1.4 / 1.5 | 29 | 0 | 2036 / - | 0 | - | 173 | 0.92 | 0 | 0 / 48.5 | 1175 | 0.02 | 0 | yes |
| w5 square+grab | 1.09 | 108 | 0.6 / 1.5 | 42 | 0 | 2048 / - | 0 | - | 173 | 0.94 | 0 | 16.2 / 41.5 | 1205 | 0.04 | 0 | yes |
| w5 square+forces | 1.09 | 106 | 0.8 / 1.5 | 34 | 0 | 1959 / - | 0 | - | 174 | 0.9 | 0 | 2.3 / 43.8 | 1740 | 0.16 | 0 | yes |
| w5 square+dolfi | 1.08 | 102 | 0.8 / 1.4 | 31 | 0 | 1832 / - | 0 | - | 174 | 0.88 | 1 | 9.2 / 48.5 | 1159 | 0.02 | 0 | yes |
| w5 square+hotfloor | 1 | 123 | 0.9 / 1 | 24 | 0 | 2076 / - | 0 | - | 173 | 0.95 | 0 | 43.8 / 34.6 | 1081 | 0.18 | 0 | yes |
| w5 square+countdown | 1.09 | 105 | 0.8 / 1.5 | 68 | 0 | 2026 / - | 0 | - | 173 | 0.91 | 0 | 2.3 / 30 | 1756 | 0.02 | 0 | yes |
| w5 square+thick | 0.96 | 95 | 1.3 / 2.4 | 27 | 0 | 2132 / - | 0 | - | 173 | 0.92 | 0 | 0 / 62.3 | 639 | 0.02 | 0 | yes |
| w5 square+time | 1.09 | 107 | 0.6 / 1.5 | 34 | 0 | 2037 / - | 0 | - | 173 | 0.94 | 0 | 0 / 39.2 | 1727 | 0.03 | 0 | yes |
| w5 square+biba | 1.08 | 106 | 0.8 / 1.8 | 38 | 0 | 2007 / - | 0 | - | 173 | 0.84 | 13 | 0 / 43.8 | 1229 | 0.02 | 0 | yes |
| w5 square+flesh | 1.08 | 107 | 0.6 / 1.6 | 38 | 0 | 2037 / - | 0 | - | 173 | 0.94 | 0 | 0 / 48.5 | 1208 | 0.01 | 0 | yes |
| w5 square+oba | 1.09 | 105 | 0.8 / 1.7 | 41 | 0 | 2056 / - | 0 | - | 173 | 0.9 | 0 | 0 / 48.5 | 1284 | 0.01 | 0 | yes |
| w5 square+rope | 1.09 | 106 | 0.8 / 1.8 | 33 | 0 | 1988 / - | 0 | - | 173 | 0.86 | 0 | 0 / 48.5 | 1667 | 0.03 | 0 | yes |
| w5 square+engines | 1.09 | 102 | 1.2 / 1.8 | 37 | 0 | 1921 / - | 0 | - | 174 | 0.86 | 0 | 0 / 53.1 | 1210 | 0.12 | 0 | yes |
| w5 square+weight | 0.99 | 104 | 2.2 / 2.6 | 80 | 0 | 2066 / - | 0 | - | 173 | 0.94 | 0 | 0 / 66.9 | 878 | 0.02 | 0 | yes |
| w5 square+space | 1.09 | 102 | 0.8 / 1.8 | 30 | 0 | 1919 / - | 0 | - | 174 | 0.87 | 0 | 0 / 43.8 | 1827 | 0.02 | 0 | yes |
| w5 square+soft | 1.05 | 99 | 2.2 / 3 | 31 | 0 | 1676 / - | 0 | - | 174 | 0.92 | 0 | 0 / 41.5 | 2250 | 0.04 | 0 | yes |
| w5 square impulses | 1.09 | 107 | 0.6 / 1.5 | 32 | 0 | 2043 / - | 0 | - | 173 | 0.95 | 0 | 0 / 41.5 | 1474 | 0.02 | 0 | yes |
| w5 square reseed | 1.09 | 107 | 0.6 / 1.5 | 31 | 0 | 2043 / - | 0 | - | 173 | 0.95 | 0 | 0 / 43.8 | 1657 | 0.02 | 0 | yes |
| w5 square dials | 1.09 | 105 | 1.3 / 3 | 167 | 0 | 2001 / - | 0 | - | 173 | 0.86 | 0 | 0 / 46.2 | 1972 | 0.08 | 0 | yes |
| w5 square big dt | 1.09 | 107 | 0.6 / 1.5 | 31 | 0 | 2043 / - | 0 | - | 173 | 0.94 | 0 | 0 / 41.5 | 1590 | 0.02 | 0 | yes |
| w5 strut square | 0.99 | 107 | 2.9 / 3 | 21 | 0 | 2099 / - | 0 | - | 173 | 0.94 | 0 | 0 / 64.6 | 1152 | 0.02 | 0 | yes |
| w5 run square | 2.23 | 155 | 1.4 / 1.4 | 32 | 0.12 | 1938 / - | 0 | - | 173 | 0.9 | 0 | 0 / 46.2 | 2606 | 0.01 | 0 | yes |

Wave 5 scenarios passing: 56 of 56.

Determinism with a command timeline (repeat runs, same hash): w5 figure 8 true, w5 class wander true.

Older scenarios against dev/lab/wave4.json: 104 of 104 bit-identical (same hash).

Class of 6 traveling (headless Chromium): 0.2902 ms per frame, 0.0484 ms per performer.
