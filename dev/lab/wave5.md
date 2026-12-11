# Motion lab wave5

2026-12-10T05:11:22.432Z. Fixed dt 1/60, seed 7. Full run: dev/lab/wave5.json (161 scenarios: the 104 older ones plus 57 travel runs). Regenerate with node dev/motion-lab.mjs --out wave5 --compare dev/lab/wave4.json --no-png, then keep this section. Contact sheet: dev/lab/wave5-sheet.png (side views over one stride: walk, strut, run, walk+snake, strut+float, run+shake).

## Travel

Slide: horizontal drift of a heel, ball or toe tip while it stays within 8 mm of the floor, per contact, while traveling (p99 / max over contacts). Speed: mean pelvis speed over cruise frames (moving, no turn, no start or stop) against the style target. Bob: pelvis height range over cruise (p98 - p2). Flight: share of cruise frames with both feet off the floor. Wall and box margins: closest pelvis distance beyond the 0.45 m wall and 0.35 m box limits (negative = inside the limit); pen: deepest tracked joint or foot point inside a wall or box. Performers: closest pelvis to pelvis distance. Heading: fastest turn of the reported heading. COM: share of moving frames with the centre of mass over the hull of both feet (3 cm tolerance). Reach drop: largest pelvis drop the rig needed to reach a foot during the gait's own steps. Pass: NaN 0, slide max under 10 mm, margins and pen at or above 0, performers 0.7 m or more, flight present for run and absent for walk and strut, arrival within 0.3 m, heading continuous.

| scenario | speed m/s (target) | cadence | slide p99/max mm | bob mm | flight | wall / box margin mm | pen mm | performers m | heading max deg/s | COM over feet | reach drop mm | upper / leg snaps/min | leg jerk p99 | arrive m | NaN | pass |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| w5 world only | - | - | 0 / 0 | - | 0 | 4352 / - | 0 | - | 0 | 0 | 0 | 0 / 32 | 0 | - | 0 | yes |
| w5 walk straight | 1.1 (1.1) | 109 | 0.5 / 0.8 | 30 | 0 | 1017 / - | 0 | - | 0 | 1 | 0 | 0 / 35.5 | 1465 | 0.02 | 0 | yes |
| w5 strut straight | 1 (1) | 103 | 0.5 / 0.7 | 16 | 0 | 1018 / - | 0 | - | 0 | 0.97 | 0 | 0 / 49.1 | 1278 | 0.09 | 0 | yes |
| w5 run straight | 2.4 (2.4) | 165 | 1.3 / 1.3 | 26 | 0.134 | 875 / - | 0 | - | 0 | 1 | 0 | 0 / 30 | 2232 | 0.09 | 0 | yes |
| w5 run+thick | 2.13 (2.4) | 154 | 1.3 / 1.3 | 33 | 0.147 | 848 / - | 0 | - | 0 | 0.96 | 0 | 0 / 16.4 | 1634 | 0.17 | 0 | yes |
| w5 strut+float | 0.97 (1) | 103 | 0.6 / 0.6 | 25 | 0 | 1011 / - | 0 | - | 0 | 0.87 | 0 | 0 / 49.1 | 1375 | 0.03 | 0 | yes |
| w5 walk+groove | 1.1 (1.1) | 105 | 0.6 / 0.8 | 67 | 0 | 879 / - | 0 | - | 0 | 1 | 0 | 0 / 40.9 | 992 | 0.16 | 0 | yes |
| w5 figure 8 | 1.01 | 95 | 0.7 / 1.3 | 28 | 0 | 1854 / - | 0 | - | 106 | 0.89 | 0 | 0 / 42 | 1675 | 0.01 | 0 | yes |
| w5 steer reversal | 1.04 | 118 | 2.7 / 2.7 | 30 | 0 | 10 / - | 0 | - | 128 | 0.9 | 0 | 3.3 / 86.7 | 1506 | - | 0 | yes |
| w5 stop and start | 1.04 | 122 | 1.4 / 1.4 | 20 | 0 | 1059 / - | 0 | - | 0 | 1 | 0 | 0 / 80 | 988 | - | 0 | yes |
| w5 run stop | 2.38 | 164 | 1.2 / 1.2 | 24 | 0.136 | 1059 / - | 0 | - | 0 | 1 | 0 | 0 / 20 | 2339 | - | 0 | yes |
| w5 wander 60 s | 1.05 | 106 | 1.8 / 2 | 40 | 0 | 74 / 414 | 0 | - | 131 | 0.91 | 0 | 1 / 56 | 1459 | - | 0 | yes |
| w5 class wander | 1.03 | 96 | 1.8 / 2.2 | 29 | 0 | 10 / - | 0 | 0.98 | 131 | 0.88 | 0 | 0 / 58.5 | 1848 | - | 0 | yes |
| w5 head on | 1.08 | 115 | 0.8 / 0.8 | 22 | 0 | 880 / - | 0 | 0.74 | 46 | 0.94 | 0 | 4.3 / 55.7 | 1217 | 0.18 | 0 | yes |
| w5 past the join figure | 1.08 | 105 | 0.8 / 0.8 | 25 | 0 | 903 / - | 0 | 0.93 | 71 | 0.94 | 0 | 0 / 45 | 1194 | 0.16 | 0 | yes |
| w5 obstacles | 1.03 | 106 | 1.3 / 2.6 | 33 | 0 | 46 / 232 | 0 | - | 107 | 0.89 | 0 | 0 / 53.1 | 1308 | 0.05 | 0 | yes |
| w5 come back | 1.08 | 91 | 2.7 / 2.7 | 27 | 0 | 1516 / - | 0 | - | 131 | 0.91 | 0 | 0 / 76.4 | 1149 | - | 0 | yes |
| w5 square | 1.08 | 104 | 0.7 / 1.3 | 36 | 0 | 1962 / - | 0 | - | 106 | 0.99 | 0 | 0 / 46.2 | 1421 | 0.01 | 0 | yes |
| w5 square+float | 1.04 | 110 | 2.3 / 2.4 | 60 | 0 | 2054 / - | 0 | - | 107 | 0.86 | 0 | 0 / 73.8 | 1338 | 0.05 | 0 | yes |
| w5 square+lunas | 1.07 | 101 | 2.1 / 2.3 | 28 | 0 | 2068 / - | 0 | - | 105 | 0.92 | 0 | 0 / 55.4 | 1234 | 0.04 | 0 | yes |
| w5 square+lena | 1.07 | 101 | 2.1 / 2.3 | 39 | 0 | 2068 / - | 0 | - | 105 | 0.9 | 0 | 0 / 53.1 | 1254 | 0.04 | 0 | yes |
| w5 square+snake | 1.07 | 104 | 2.3 / 2.7 | 90 | 0 | 1994 / - | 0 | - | 106 | 0.97 | 0 | 0 / 69.2 | 1109 | 0.13 | 0 | yes |
| w5 square+balls | 1.07 | 105 | 2.8 / 3 | 37 | 0 | 2108 / - | 0 | - | 105 | 0.83 | 0 | 16.2 / 53.1 | 1389 | 0.02 | 0 | yes |
| w5 square+curves | 1.08 | 109 | 2.5 / 2.6 | 36 | 0 | 1958 / - | 0 | - | 106 | 0.94 | 0 | 0 / 62.3 | 1695 | 0.02 | 0 | yes |
| w5 square+shake | 1.07 | 105 | 2.2 / 2.5 | 38 | 0 | 2049 / - | 0 | - | 105 | 0.95 | 0 | 55.4 / 53.1 | 1010 | 0.01 | 0 | yes |
| w5 square+quake | 1.07 | 101 | 2.1 / 2.2 | 30 | 0 | 2071 / - | 0 | - | 105 | 0.9 | 0 | 9.2 / 43.8 | 1059 | 0.02 | 0 | yes |
| w5 square+boil | 1.08 | 104 | 1.3 / 2.6 | 39 | 0 | 1937 / - | 0 | - | 106 | 0.98 | 0 | 163.8 / 64.6 | 1147 | 0.01 | 0 | yes |
| w5 square+groove | 1.07 | 103 | 2.5 / 2.9 | 55 | 0 | 2105 / - | 0 | - | 105 | 0.84 | 0 | 0 / 55.4 | 1124 | 0.16 | 0 | yes |
| w5 square+silly | 1.07 | 105 | 2.7 / 2.9 | 33 | 0 | 2084 / - | 0 | - | 107 | 0.86 | 0 | 46.2 / 55.4 | 1699 | 0.02 | 0 | yes |
| w5 square+explosive | 1.07 | 92 | 2 / 2.2 | 30 | 0 | 2093 / - | 0 | - | 105 | 0.91 | 0 | 57.7 / 50.8 | 1552 | 0.01 | 0 | yes |
| w5 square+collapse | 1.07 | 95 | 2.5 / 2.6 | 75 | 0 | 2059 / - | 0 | - | 107 | 0.86 | 0 | 6.9 / 64.6 | 1266 | 0.01 | 0 | yes |
| w5 square+melt | 1.07 | 105 | 2.2 / 2.5 | 156 | 0 | 2066 / - | 0 | - | 105 | 0.94 | 0 | 0 / 53.1 | 886 | 0.02 | 0 | yes |
| w5 square+tashi | 1.08 | 104 | 2.6 / 2.7 | 34 | 0 | 1942 / - | 0 | - | 106 | 0.97 | 0 | 0 / 55.4 | 1037 | 0.03 | 0 | yes |
| w5 square+ashi | 1.07 | 101 | 2 / 2.3 | 26 | 0 | 2073 / - | 0 | - | 105 | 0.92 | 0 | 0 / 60 | 1214 | 0.01 | 0 | yes |
| w5 square+grab | 1.08 | 104 | 1.3 / 2.7 | 45 | 0 | 1977 / - | 0 | - | 106 | 0.97 | 0 | 16.2 / 62.3 | 1167 | 0.04 | 0 | yes |
| w5 square+forces | 1.07 | 91 | 2 / 2.1 | 34 | 0 | 2091 / - | 0 | - | 105 | 0.91 | 0 | 0 / 53.1 | 1694 | 0.11 | 0 | yes |
| w5 square+dolfi | 1.07 | 109 | 2 / 2 | 32 | 0 | 2112 / - | 0 | - | 105 | 0.88 | 3 | 4.6 / 69.2 | 1158 | 0.02 | 0 | yes |
| w5 square+hotfloor | 0.99 | 137 | 0.7 / 0.7 | 23 | 0 | 2062 / - | 0 | - | 115 | 0.98 | 0 | 34.6 / 57.7 | 1049 | 0.18 | 0 | yes |
| w5 square+countdown | 1.07 | 91 | 1.9 / 2.2 | 67 | 0 | 2080 / - | 0 | - | 105 | 0.89 | 0 | 2.3 / 39.2 | 1554 | 0.02 | 0 | yes |
| w5 square+thick | 0.95 | 105 | 2.2 / 2.5 | 26 | 0 | 2120 / - | 0 | - | 118 | 0.93 | 0 | 0 / 76.2 | 716 | 0.03 | 0 | yes |
| w5 square+time | 1.08 | 104 | 1.3 / 2.7 | 38 | 0 | 1970 / - | 0 | - | 106 | 0.95 | 0 | 0 / 48.5 | 1620 | 0.02 | 0 | yes |
| w5 square+biba | 1.07 | 91 | 2 / 2.2 | 40 | 0 | 2095 / - | 0 | - | 105 | 0.86 | 6 | 0 / 53.1 | 1099 | 0.02 | 0 | yes |
| w5 square+flesh | 1.07 | 104 | 2.6 / 2.8 | 40 | 0 | 1953 / - | 0 | - | 106 | 0.94 | 0 | 0 / 62.3 | 1258 | 0.01 | 0 | yes |
| w5 square+oba | 1.07 | 91 | 2 / 2.2 | 42 | 0 | 2076 / - | 0 | - | 105 | 0.89 | 0 | 0 / 57.7 | 1244 | 0.02 | 0 | yes |
| w5 square+rope | 1.07 | 108 | 2.1 / 2.1 | 33 | 0 | 2097 / - | 0 | - | 105 | 0.92 | 0 | 0 / 57.7 | 1695 | 0.02 | 0 | yes |
| w5 square+engines | 1.07 | 109 | 2.6 / 3 | 67 | 0 | 2107 / - | 0 | - | 105 | 0.85 | 0 | 0 / 69.2 | 1394 | 0.05 | 0 | yes |
| w5 square+weight | 0.98 | 88 | 1.6 / 2.2 | 79 | 0 | 2198 / - | 0 | - | 115 | 0.88 | 0 | 0 / 73.8 | 833 | 0.03 | 0 | yes |
| w5 square+space | 1.07 | 103 | 2 / 2.6 | 29 | 0 | 2103 / - | 0 | - | 105 | 0.85 | 0 | 0 / 48.5 | 1964 | 0.01 | 0 | yes |
| w5 square+soft | 1.04 | 101 | 1.8 / 2.4 | 31 | 0 | 2089 / - | 0 | - | 111 | 0.91 | 0 | 0 / 55.4 | 2154 | 0.02 | 0 | yes |
| w5 square impulses | 1.08 | 104 | 0.7 / 1.3 | 36 | 0 | 1962 / - | 0 | - | 106 | 0.98 | 0 | 0 / 46.2 | 1352 | 0.01 | 0 | yes |
| w5 square reseed | 1.08 | 104 | 0.7 / 1.3 | 36 | 0 | 1962 / - | 0 | - | 106 | 0.99 | 0 | 0 / 46.2 | 1699 | 0.01 | 0 | yes |
| w5 square dials | 1.12 | 102 | 2.3 / 2.6 | 166 | 0 | 1902 / - | 0 | - | 112 | 0.87 | 0 | 0 / 62.3 | 1921 | 0.13 | 0 | yes |
| w5 square big dt | 1.08 | 104 | 0.7 / 1.3 | 36 | 0 | 1962 / - | 0 | - | 106 | 0.99 | 0 | 0 / 46.1 | 1422 | 0.01 | 0 | yes |
| w5 strut square | 0.97 | 104 | 2.4 / 2.5 | 19 | 0 | 2117 / - | 0 | - | 114 | 0.94 | 0 | 0 / 85.4 | 1097 | 0.01 | 0 | yes |
| w5 run square | 2.18 | 158 | 1.3 / 1.3 | 29 | 0.121 | 1365 / - | 0 | - | 111 | 0.8 | 0 | 2.3 / 41.5 | 2240 | 0.01 | 0 | yes |

Wave 5 scenarios passing: 55 of 55.

Determinism with a command timeline (repeat runs, same hash): w5 figure 8 true, w5 class wander true.

Older scenarios against dev/lab/wave4.json: 104 of 104 bit-identical (same hash).

Class of 6 traveling (headless Chromium): 0.2241 ms per frame, 0.0374 ms per performer.
