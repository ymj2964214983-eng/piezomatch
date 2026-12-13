const test = require("node:test"),
  assert = require("node:assert/strict"),
  K = require("./lib"),
  app = require("./tool");
const opts = Object.fromEntries(
  [...app.form.matchAll(/name="(\w+)"(?: value="([^"]*)")?/g)].map(
    ([, k, v]) => [k, v ?? (k === "pair" ? "2" : "")],
  ),
);
const run = (files = app.demo(), settings = {}) =>
  app.run(files, { ...opts, ...settings });
const file = (text) => [{ name: "x.csv", text }];
const near = (a, b, e = 1e-6) =>
  assert.ok(Number.isFinite(a) && Math.abs(a - b) < e, a + " != " + b);
test("example produces a finite report and CSV", () => {
  const r = run();
  assert.ok(r.html.includes("<section>"));
  assert.doesNotMatch(r.html, /NaN|undefined|Infinity/);
  for (let a of Object.values(r.sheets)) assert.ok(K.csv(a).length);
});
test("strict numbers, rectangular input and escaped filenames", () => {
  for (let s of ["", "NaN", "0x10", "1V", "1e999"])
    assert.throws(() => K.num(s));
  assert.throws(() => K.read("a,b\n1", "a,b"));
  assert.match(K.csv([["=1+1", "a,b"]]), /^'=1\+1,"a,b"/);
  assert.equal(K.esc("<1>"), "&lt;1&gt;");
});

const p = require("../piezo");
test("Gp and Cp convert through complex admittance, phase rad is explicit", () => {
  let q = p.parse(
    "f_hz,Gp_S,Cp_F\n1000000,0.01," + 0.01 / (2 * Math.PI * 1e6),
  )[0];
  near(q.r, 50);
  near(q.x, -50);
  near(p.parse("f_hz,z_ohm,phase_rad\n100,10," + Math.PI / 3)[0].r, 5);
  assert.throws(() => p.parse("f_hz,z_ohm,phase_rad,phase_deg\n100,10,0,0"));
});
test("complex inverse design hits 50 ohms, pair counted twice", () => {
  const w = 2 * Math.PI * 650000,
    x = 1 / (w * 200e-12),
    g = 50 / (2500 + x * x),
    b = 1 / (w * 68e-6) - x / (2500 + x * x);
  let input = file("f_hz,Gp_S,Cp_F\n650000," + g + "," + b / w);
  let r = run(input, { l: "68", c: "100", tol: 0, limit: 1.01 }).sheets;
  near(r.逐路结果[1][7], 50);
  near(r.逐路结果[1][8], 0);
  near(r.逐路结果[1][10], 1);
  assert.equal(r.备料[2][1], 2);
  let q = run(input, { l: "68", c: "100", tol: 5, limit: 1.01 }).sheets;
  assert.equal(q.逐路结果[1][1], "角点超限");
  assert.equal(q.备料.length, 1);
});
test("never extrapolate or silently choose off-grid points", () => {
  let a = file("f_hz,r_ohm,x_ohm\n649999,10,2\n650001,11,2");
  assert.equal(run(a).sheets.逐路结果[1][1], "待复测");
  assert.equal(run(a, { offset: 1 }).sheets.逐路结果[1][3], -1);
  assert.equal(
    run(a, { freq: 900, offset: 1e6 }).sheets.逐路结果[1][1],
    "待复测",
  );
});
test("single channel parser rejects implicit array merges", () => {
  assert.throws(
    () => p.parse("channel,f_hz,r_ohm,x_ohm\nX,1000,2,2\nY,1100,4,3"),
    /阵列配料/,
  );
});
test("channel and BOM accounting", () => {
  let r = run().sheets;
  assert.equal(r.逐路结果.length, 33);
  assert.equal(
    r.备料
      .slice(1)
      .filter((a) => a[0].endsWith("µH"))
      .reduce((n, a) => n + a[1], 0),
    33 - r.复核.length,
  );
});
