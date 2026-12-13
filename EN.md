# PiezoMatch

Drop in an ultrasonic transducer or piezoceramic impedance sweep, pick a frequency, and see what a fixed set of components does across the band.

[Offline HTML](https://github.com/ymj2964214983-eng/piezomatch/releases/latest/download/PiezoMatch.html) · [Example](examples/piezo.csv) · [PCB](hardware/lc-match-lab.kicad_pcb) · [MIT](LICENSE)

The original question dates to September 2026. How close to 50 Ω can I get at 800 kHz with components I can actually find? This release combines LC Match Lab with repeated-sweep statistics from Z Repeat.

1. Open the standalone file in a browser. The Chinese UI starts with synthetic single-mode Butterworth–Van Dyke data. Drag a bare-device CSV onto the page or use **导入扫频**. Use **单点输入** for an individual R + jX reading.
2. Click the chart to design at a measured bin. Hover to inspect without redesigning. The three buttons below the plot select minimum impedance magnitude, maximum conductance and maximum magnitude. These sampled extrema can differ. They do not establish an optimum acoustic operating point.
3. Select an ideal, E12 or E24 solution. Preferred values are a local search over three nearby values per component. P1 shunts the input, S1 is in series, P2 shunts the output. Edit the component values and constant series resistances. Tolerance checks cover nominal and endpoint combinations at the selected frequency.
4. Use **装板复测** to compare an assembled measurement at J1 with the prediction from bare J2 data. Keep fixture and acoustic conditions consistent. Only exact frequency matches are plotted. [Synthetic comparison data](examples/assembled.csv) use 4.3 nF and 6.2 µH with 0.08 and 0.32 Ω ESR respectively.
5. Export a CSV sweep, a parts list or a text report. All processing runs locally.

Use UTF-8 CSV headers such as `f_hz,r_ohm,x_ohm`, `Frequency(kHz),Mag(Ohm),Phase(deg)`, or `f_hz,g_s,b_s`. Include a run column to average repeated measurements on the same grid. Up to 100000 rows. Positive real part required. UI frequency is in kHz, CLI frequency in Hz.

Run `node sweep.js examples/piezo.csv 800000 50 E24 examples/assembled.csv > comparison.csv`, `node --test` and `node build.js` with Node 18+. The [Rev A board](BOARD.md) is an unbuilt low-level prototype. Its original file names and silkscreen remain unchanged. Native KiCad DRC, physical characterization and power ratings have not been verified. Electrical matching does not establish acoustic efficiency.

**阵列配料** opens the array planner. Use [32 synthetic channels](array/examples/array.csv) or one bare sweep per device. Each channel uses a shunt inductor at the load and a series capacitor at the input. The BOM counts only designs meeting the nominal and four corner checks. Verify actual parts and the assembled network separately.
