# LC Match Lab

An offline L-network solver and an editable through-hole test board. The original matching question dates to **September 2026**. This is a new public design with synthetic examples, not a historical board release.

[Download the Chinese-language app](https://github.com/ymj2964214983-eng/lc-match-lab/releases/latest/download/LC-Match-Lab.html) · [PCB](hardware/lc-match-lab.kicad_pcb) · [BOM](hardware/bom.csv) · [Schematic](hardware/schematic.svg) · [MIT](LICENSE)

Open the HTML locally. The upper fields are frequency in kHz, positive real target impedance, load resistance and signed reactance in ohms. Choose a solution and edit the lower fields in µH or nF. P1 shunts the input, S1 is in series and P2 shunts the output. DNP leaves a shunt open. LINK closes the series path. Both ports share a return.

At 800 kHz with a synthetic 25 − j10 Ω load and 50 Ω target, fitting P1 = 3.9 nF, S1 = 6.8 µH and leaving P2 open yields about 48.3711 + j0.9020 Ω under an ideal model. Do not infer acoustic output, power ratings or bandwidth from this result.

Run `node cli.js 800000 25 -10 50` with Node 18+ for JSON. The CLI uses Hz and SI units. Run `node --test` for the network tests and `node build.js` for a portable HTML file. The [SPICE example](examples/nominal.cir) has not been run in a simulator.

Rev A is an unbuilt, small-signal design. The 44 × 22 mm PCB includes pad-only footprints. Verify lead spacing, body clearances and the design rules before fabrication. The [geometry check](hardware/check.py) validates expected connections and selected distances only. No native KiCad DRC, manufacturing approval or electrical characterization has been completed.
