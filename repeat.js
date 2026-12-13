'use strict';
const ZRepeat = (() => {
  const numeric=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  function parse(text) {
    const rows = text.trim().split(/\r\n?|\n/);
    const header = rows.shift().trim();
    const polar = header==='run,f_hz,mag_ohm,phase_deg';
    if (!polar && header!=='run,f_hz,r_ohm,x_ohm') throw Error('表头应为 run,f_hz,r_ohm,x_ohm 或 run,f_hz,mag_ohm,phase_deg');
    if (rows.length<2 || rows.length>100000) throw Error('需要 2–100000 行记录');
    const groups=new Map(), runs=new Set();
    rows.forEach((row,i) => {
      const [run,...fields] = row.split(',').map(s=>s.trim());
      const [f,a,b] = fields.map(s=>numeric.test(s)?Number(s):NaN);
      if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(run) || fields.length!==3 ||
          ![f,a,b].every(Number.isFinite) || !(f>0 && f<=1e12) ||
          Math.abs(a)>1e12 || Math.abs(b)>1e12 || (polar && (a<0 || Math.abs(b)>360)))
        throw Error('第 '+(i+2)+' 行格式或数值无效');
      if (!groups.has(f)) groups.set(f,new Map());
      if (groups.get(f).has(run)) throw Error('第 '+(i+2)+' 行重复了同一轮的频率');
      runs.add(run);
      const rad=b*Math.PI/180;
      groups.get(f).set(run,polar?[a*Math.cos(rad),a*Math.sin(rad)]:[a,b]);
    });
    if (runs.size<2) throw Error('至少两轮独立测量');
    const ordered=[...groups].sort((a,b)=>a[0]-b[0]);
    return ordered.map(([f,map])=>{
      if (map.size!==runs.size) throw Error('频点不完整 / '+f+' Hz，请对齐各轮频点');
      const pts=[...map.values()];
      const n=pts.length;
      const avg=i=>pts.reduce((s,v)=>s+v[i],0)/n;
      const r=avg(0), x=avg(1);
      const distances=pts.map(p=>Math.hypot(p[0]-r,p[1]-x));
      const sd=Math.sqrt(distances.reduce((s,v)=>s+v*v,0)/(n-1));
      const radius=distances.reduce((a,b)=>Math.max(a,b),0);
      const magnitude=Math.hypot(r,x);
      const scale=pts.reduce((m,p)=>Math.max(m,Math.hypot(...p)),0);
      const stable=magnitude>1e-12*scale;
      return {f_hz:f,n,r_ohm:r,x_ohm:x,mean_vector_ohm:magnitude,
        phase_deg:stable?Math.atan2(x,r)*180/Math.PI:null,
        spread_ohm:sd,max_distance_ohm:radius,
        relative_pct:stable?100*sd/magnitude:null};
    });
  }
  function csv(summary) {
    const keys=Object.keys(summary[0]);
    return [keys.join(','),...summary.map(row=>keys.map(k=>row[k]??'').join(','))].join('\n')+'\n';
  }
  return {parse,csv};
})();
if (typeof module!=='undefined') module.exports=ZRepeat;
