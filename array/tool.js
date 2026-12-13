"use strict";
const App = (() => {
  const {
    ok,
    num,
    esc,
    csv,
    read,
    stats,
    fmt,
    table,
    plot,
    extent,
    panel,
    colors,
  } = typeof module === "undefined" ? K : require("./lib");

  const P = typeof module === "undefined" ? Piezo : require("../piezo");
  function demo() {
    let a = [["channel", "f_hz", "r_ohm", "x_ohm"]];
    for (let i = 1; i <= 32; i++) {
      for (let df of [-1000, 0, 1000]) {
        let f = 650000 + df,
          w = 2 * Math.PI * f,
          xc = 1 / (w * (750 + i * 8) * 1e-12),
          r = 45 + (i % 10),
          g = r / (r * r + xc * xc),
          b = -xc / (r * r + xc * xc) + 1 / (w * [56, 68, 82][i % 3] * 1e-6);
        a.push([
          "CH" + String(i).padStart(2, "0"),
          f,
          i === 31 ? 15 : g / (g * g + b * b),
          -b / (g * g + b * b),
        ]);
      }
    }
    return [{ name: "array.csv", text: csv(a) }];
  }
  function groups(files) {
    const out = new Map();
    for (let f of files) {
      let lines = f.text.trim().split(/\r\n?|\n/);
      if (/^channel,/i.test(lines[0])) {
        let h = lines.shift().slice(8),
          rows = new Map();
        for (let l of lines) {
          const j = l.indexOf(","),
            id = l.slice(0, j).trim();
          ok(
            j > 0 && /^[\p{L}\d_][\p{L}\d_.-]{0,63}$/u.test(id),
            "检查 channel 列",
          );
          if (!rows.has(id)) rows.set(id, [h]);
          rows.get(id).push(l.slice(j + 1));
        }
        ok(rows.size, "通道文件为空");
        for (const [id, ls] of rows) {
          ok(!out.has(id), "通道重复 " + id);
          out.set(id, ls.join("\n"));
        }
      } else {
        ok(!out.has(f.name), "文件编号冲突");
        out.set(f.name, f.text);
      }
    }
    ok(out.size && out.size <= 128, "需要 1 至 128 路");
    return out;
  }
  function stock(s, max) {
    const a = [
      ...new Set(
        s
          .trim()
          .split(/[,，\s]+/)
          .map((x) => num(x, 0.001, 1e7)),
      ),
    ];
    ok(a.length <= max, "库存种类上限 " + max);
    return a;
  }
  function run(files, o) {
    const data = groups(files),
      f = num(o.freq, 0.001, 1e6) * 1e3,
      z = num(o.z, 0.01, 1e6),
      offset = num(o.offset, 0, 1e9),
      tol = num(o.tol, 0, 50) / 100,
      limit = num(o.limit, 1, 1e4);
    const L = stock(o.l, 20),
      C = stock(o.c, 40),
      rc = num(o.rc, 0, 1e4),
      rl = num(o.rl, 0, 1e4),
      caps = C.map((v) => [v]);
    if (o.pair === "2")
      for (let i = 0; i < C.length; i++)
        for (let j = i; j < C.length; j++)
          if (!C.includes(C[i] + C[j])) caps.push([C[i], C[j]]);
    ok(
      data.size * L.length * caps.length <= 350000,
      "组合太多，请缩小库存或分批计算",
    );
    const parts = new Map(),
      res = [],
      check = [["channel", "reason"]],
      all = [
        [
          "channel",
          "status",
          "sample_Hz",
          "delta_Hz",
          "L_uH",
          "C1_pF",
          "C2_pF",
          "Rin_ohm",
          "Xin_ohm",
          "phase_deg",
          "VSWR",
          "max_checked_VSWR",
          "sampled_low_Hz",
          "sampled_high_Hz",
          "reason",
        ],
      ];
    const ratio = (q) => {
      ok(q.rho < 1, "反射系数超出数值分辨率");
      return (1 + q.rho) / (1 - q.rho);
    };
    const circuit = (l, c) => [
      ["DNP", 0],
      ["C", c * 1e-12, rc],
      ["L", l * 1e-6, rl],
    ];
    for (const [id, text] of data) {
      let p;
      try {
        const a = P.parse(text);
        p = a[P.nearest(a, f)];
        ok(Math.abs(p.f - f) <= offset, "最近采样点超出允许偏差");
        let best;
        for (const l of L)
          for (const cs of caps) {
            let c = cs.reduce((a, b) => a + b),
              q = P.network(p, z, circuit(l, c)),
              v = ratio(q),
              m = v;
            for (let i of [1 - tol, 1 + tol])
              for (let j of [1 - tol, 1 + tol])
                m = Math.max(m, ratio(P.network(p, z, circuit(l * i, c * j))));
            if (!best || m < best.m || (m === best.m && v < best.v))
              best = { l, cs, c, q, v, m };
          }
        const { l, cs, c, q, v, m } = best,
          status = v > limit ? "所选标称超限" : m > limit ? "角点超限" : "通过";
        let lo = a.indexOf(p),
          hi = lo;
        const pass = (i) => ratio(P.network(a[i], z, circuit(l, c))) <= limit;
        if (v <= limit) {
          while (lo > 0 && pass(lo - 1)) lo--;
          while (hi < a.length - 1 && pass(hi + 1)) hi++;
        }
        all.push([
          id,
          status,
          p.f,
          p.f - f,
          l,
          cs[0],
          cs[1],
          q.r,
          q.x,
          q.phase,
          v,
          m,
          v <= limit ? a[lo].f : null,
          v <= limit ? a[hi].f : null,
          "",
        ]);
        res.push([id, status, p.f - f, l, cs.join(" + "), v, m, q.phase]);
        if (m <= limit)
          for (const part of [l + " µH", ...cs.map((x) => x + " pF")])
            parts.set(part, (parts.get(part) || 0) + 1);
        else check.push([id, status]);
      } catch (e) {
        res.push([
          id,
          "待复测",
          p ? p.f - f : null,
          null,
          null,
          null,
          null,
          null,
        ]);
        check.push([id, e.message]);
        all.push([
          id,
          "待复测",
          p?.f,
          p ? p.f - f : null,
          ...Array(10).fill(null),
          e.message,
        ]);
      }
    }
    res.sort((a, b) => (b[6] ?? Infinity) - (a[6] ?? Infinity));
    const bom = [["value", "quantity"], ...parts],
      n = res.filter((r) => r[1] === "通过").length;
    let series = res.map((r, i) => (r[6] ? [i + 1, r[6]] : null));
    return {
      html:
        stats([
          ["阵元", data.size, "路"],
          ["检查通过", n, "路"],
          ["需复核", data.size - n, "路"],
          ["备料规格", parts.size, "种"],
        ]) +
        (series.some(Boolean)
          ? panel(
              "按风险排序 · 标称与容差",
              plot(
                [
                  ["检查最大值", series],
                  ["标称", res.map((r, i) => (r[5] ? [i + 1, r[5]] : null))],
                  [
                    "限值",
                    [
                      [1, limit],
                      [data.size, limit],
                    ],
                  ],
                ],
                "排序序号",
                "VSWR",
                192,
              ),
            )
          : "") +
        panel(
          "逐路配料 · 并联 L，输入串联 C",
          table(
            [
              "通道",
              "状态",
              "Δ Hz",
              "L µH",
              "C pF",
              "标称",
              "检查最大",
              "相位 °",
            ],
            res,
          ),
        ) +
        panel("复核清单", table(["通道", "原因"], check.slice(1))) +
        panel("通过项用料", table(["规格", "数量"], [...parts])),
      sheets: {
        逐路结果: all,
        备料: bom,
        复核: check,
        条件: [Object.keys(o), Object.values(o)],
      },
    };
  }
  return {
    name: "PiezoMatch",
    max: 128,
    demo,
    run,
    form: `<label>目标 kHz<input name="freq" value="650"></label><label>参考电阻 Ω<input name="z" value="50"></label><label>允许偏差 Hz<input name="offset" value="0"></label><label>电感 µH<input name="l" value="47 56 68 82 100 120"></label><label>电容 pF<input name="c" value="22 33 47 68 100 150 220 330 470 680 820 1000"></label><label>电容组合<select name="pair"><option value="2">最多两颗并联</option><option value="1">只用一颗</option></select></label><label>L、总 C 容差 %<input name="tol" value="5"></label><label>VSWR 上限<input name="limit" value="2"></label><label>L ESR Ω<input name="rl" value="0"></label><label>总 C 等效 ESR Ω<input name="rc" value="0"></label>`,
    help: "每路一个裸件扫频文件，或按示例加 channel 列。run 仅用于同一阵元复测。请核对编号、介质和校准面。\\nP1 空，S1 串 C，P2 并 L。按标称及四角中最大 VSWR 最小选料。库存按规格筛选，数量不限。备料只计通过项。角点仅作小信号筛查。".replaceAll(
      "\\n",
      "\n",
    ),
  };
})();
if (typeof module !== "undefined") module.exports = App;
