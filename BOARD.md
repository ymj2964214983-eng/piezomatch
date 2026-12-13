# PiezoMatch · Rev A 试验板

[回到首页](README.md) · [单点算例](examples/nominal.cir)

板上丝印 LC MATCH 和文件名沿用最初版本。hardware/bom.csv 以 25 − j10 Ω 单点案例为例，和网页版 BVD 示例是两组不同负载。当前 PCB 未打样，尚未执行 KiCad 原生 DRC。配套网表未运行 SPICE 仿真。

## 这块小板怎么读

![三位置无源网络电路图](hardware/schematic.svg)

![PCB 正面示意，方焊盘为 1 脚](hardware/layout.svg)

[可编辑 PCB 文件](hardware/lc-match-lab.kicad_pcb) · [BOM](hardware/bom.csv) · [标称值 SPICE 网表](examples/nominal.cir)

板框 44 × 22 mm，板厚设计值 1.6 mm，双层板，走线在正面。通孔焊盘 2 mm，钻孔设计值 1 mm，方焊盘为 1 脚。SVG 用于看位置和连接，实际尺寸以 PCB 文件为准。

| 位号 | 端点与孔距 | 装配时留意 |
| --- | --- | --- |
| J1 | 1 接 IN，2 接 GND，2.54 mm | 从这里看输入阻抗 |
| J2 | 1 接 OUT，2 接 GND，2.54 mm | 接被测负载 |
| P1 | IN 到 GND，5.08 mm | 输入并联位，DNP 表示不装 |
| S1 | IN 到 OUT，7.62 mm | 串联位，LINK 表示用导线连通两孔 |
| P2 | OUT 到 GND，5.08 mm | 输出并联位，DNP 表示不装 |

两个端口共用回路。求解器给的是 L 型及退化解，手动代入允许使用三个位置。它没有优化任意 π 型网络，也没有做到宽带匹配。

### 假如要拿去做对照

1. 核对孔距、引脚直径和元件本体空间。当前封装只有焊盘和位号，未定义完整元件外形、庭院和三维模型。先在 KiCad 里复核，再决定是否制板。
2. 在相同介质、夹具、频点和测量参考面下记录负载的 R、X。保留原始数据，尤其要记清楚电抗符号。
3. 先用两边留空、S1 连通的状态检查直通基线。再按一个方案换件，保持其他条件一致，记录输入端阻抗和相角。
4. 把实际元件值代回网页。如果偏差明显，逐项检查测量参考面、引线、元件损耗和自谐振。不要靠改变多个元件去猜原因。

仅供无源小信号分析。未验证电压、电流、绝缘、温升或大功率工况，不提供功放驱动额定值。它也不是受控阻抗传输线设计。计算里的 50 Ω 指目标输入阻抗。

## 公式和复算

设负载为 R + jX，Z₀ 为目标实电阻，G + jB = 1 / (R + jX)。S1 用串联电抗 Xs 表示，P1、P2 用并联电纳 Bp 表示。下列正负号分别取两支。

- 输入并联时，先令 q = ±√[R(Z₀ − R)]。当 R ≤ Z₀，取 Xs = q − X，P1 = q / (R Z₀)，P2 = 0。
- 输出并联时，令 q = ±√[G(1/Z₀ − G)]。当 G ≤ 1/Z₀，取 P2 = q − B，Xs = q Z₀ / G，P1 = 0。
- 程序按负载到输入的顺序反算复阻抗，去掉完全相同的参数组，保留 |Γ| ≤ 10⁻⁷ 的数值解。边界上可能退化为单元件或直通。数值极端时可能没有稳定解。
- Γ = (Zin − Z₀) / (Zin + Z₀)。网页显示 |Γ| 和 **Zin 的相角**。推导背景见 [Michael Steer 关于复数负载匹配的章节](https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/Microwave_and_RF_Design_III_-_Networks_%28Steer%29/06%3A_Chapter_6/6.5%3A_Dealing_with_Complex_Loads)。

命令行需要 Node.js 18 或以上。注意这里的频率单位换成了 **Hz**。

```sh
node cli.js 800000 25 -10 50
node --test
node build.js
```

JSON 中 `p1`、`p2` 的单位是 S，`s1` 是 Ω，`parts` 依次为 P1、S1、P2，电感用 H，电容用 F。构建生成 `dist/index.html`。示例网表用串联 RC 在 800 kHz 近似指定负载，交流 1 A 仅为计算阻抗的归一化激励。网表未在 SPICE 中运行，不能把这一点的 RC 等效当作换能器全频模型。
