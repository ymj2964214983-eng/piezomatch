'use strict';
// A shunt uses susceptance B in siemens. A series element uses X in ohms.
const LMatch = (() => {
  function check(f, r, x, z0) {
    if (![f,r,x,z0].every(Number.isFinite) || f < 1 || f > 1e9 ||
        r < 0.001 || r > 1e6 || Math.abs(x) > 1e6 || z0 < 1 || z0 > 1e4)
      throw Error('输入范围 / Hz 1–1e9, R 0.001–1e6 Ω, |X| ≤ 1e6 Ω, Z₀ 1–10000 Ω');
  }
  function invert([a,b]) {
    const den = a*a + b*b;
    return [a/den, -b/den];
  }
  function evaluate(r,x,z0,p1,s1,p2) {
    let z = [r,x];
    for (const [i,b] of [p2,p1].entries()) {
      if (b) {
        const [g,y] = invert(z);
        z = invert([g,y+b]);
      }
      // The series branch sits between the two parallel ports.
      if (i === 0) z[1] += s1;
    }
    const [re,im] = z;
    const gamma = Math.hypot(re-z0,im)/Math.hypot(re+z0,im);
    return {re,im,gamma};
  }
  function components(w,p1,s1,p2) {
    const shunt = b => b > 0 ? ['C',b/w] : b < 0 ? ['L',-1/(b*w)] : ['DNP',0];
    const series = s1 > 0 ? ['L',s1/w] : s1 < 0 ? ['C',-1/(s1*w)] : ['LINK',0];
    return [shunt(p1),series,shunt(p2)];
  }
  function solve(f,r,x,z0=50) {
    check(f,r,x,z0);
    const list = [];
    function add(a,b,c) {
      const [p1,s1,p2] = [a,b,c].map(v => Math.abs(v)<1e-15 ? 0 : v);
      if (list.some(v => v.p1===p1 && v.s1===s1 && v.p2===p2)) return;
      const result = evaluate(r,x,z0,p1,s1,p2);
      if (!Number.isFinite(result.gamma) || result.gamma > 1e-7) return;
      list.push({p1,s1,p2,parts:components(2*Math.PI*f,p1,s1,p2),...result});
    }
    const [g,b] = invert([r,x]);
    for (const sign of [1,-1]) {
      if (r <= z0) {
        const q = sign*Math.sqrt(r*(z0-r));
        add(q/(r*z0),q-x,0);
      }
      if (g <= 1/z0) {
        const q = sign*Math.sqrt(g*(1/z0-g));
        add(0,q*z0/g,q-b);
      }
    }
    if (!list.length) throw Error('超出数值精度 / No numerically stable solution');
    return list;
  }
  function installed(f,r,x,z0,parts) {
    check(f,r,x,z0);
    if (!Array.isArray(parts) || parts.length!==3) throw Error('Need P1, S1, P2');
    const v = parts.map(([type,value],i) => {
      if (type===(i===1?'LINK':'DNP')) return 0;
      if (!['L','C'].includes(type) || !Number.isFinite(value) || value<=0)
        throw Error('请选择正确的元件类型并输入正值 / Invalid component');
      const w = 2*Math.PI*f;
      const reactance = type==='L' ? w*value : -1/(w*value);
      return i===1 ? reactance : -1/reactance;
    });
    const result=evaluate(r,x,z0,...v);
    if (![...v,...Object.values(result)].every(Number.isFinite)) throw Error('数值超出范围');
    return result;
  }
  return {solve,installed};
})();
if (typeof module!=='undefined') module.exports=LMatch;
