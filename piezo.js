'use strict';
// All internal quantities use SI units. The UI converts kHz, µH and nF at its edges.
const Piezo = (() => {
  const core = typeof module === 'undefined' ? LMatch : require('./match');
  const repeat = typeof module === 'undefined' ? ZRepeat : require('./repeat');
  const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  function readField(s) {
    if (!number.test(s) || !Number.isFinite(Number(s))) throw Error('需要有限数值');
    return Number(s);
  }
  function point(f,r,x,n=1,spread=null,relative=null,maxDistance=null) {
    if (![f,r,x].every(Number.isFinite) || f<1 || f>1e9 || r<.001 || r>1e6 || Math.abs(x)>1e6)
      throw Error('需要 1 Hz–1 GHz，0.001 ≤ R ≤ 10⁶ Ω，|X| ≤ 10⁶ Ω。请核对单位及参考面');
    const mag=Math.hypot(r,x);
    return {f,r,x,n,spread,relative,maxDistance,mag,phase:Math.atan2(x,r)*180/Math.PI,g:r/(mag*mag)};
  }
  function parse(text) {
    const lines=text.trim().split(/\r\n?|\n/);
    if(lines.length>100200) throw Error('最多 100000 个数据点');
    const split=(s,sep)=>s.split(sep).map(v=>v.trim().replace(/^"([^"]*)"$/,'$1').trim());
    const clean=s=>s.toLowerCase().replace(/[\s()[\]_-]/g,'').replace(/ω|Ω/g,'ohm').replace('°','deg');
    let schema;
    for(let i=0;i<Math.min(100,lines.length);i++){
      const line=lines[i].replace(/^\s*[#!%]\s*/,'');
      const sep=line.includes('\t')?'\t':line.includes(';')?';':',';
      const h=split(line,sep).map(clean);
      const freq=h.findIndex(v=>/^(f|freq|frequency|频率)(hz|khz|mhz)$/.test(v));
      if(freq<0)continue;
      const mult=h[freq].endsWith('mhz')?1e6:h[freq].endsWith('khz')?1e3:1;
      const pair=[
        ['rx',/^(r|rs|resistance|电阻|实部)(ohm)?$/, /^(x|xs|reactance|电抗|虚部)(ohm)?$/],
        ['polar',/^(z|zs|mag|magnitude|\|z\||阻抗|阻抗模值)(ohm)?$/, /^(phase|theta|θ|相位|相角)(deg|度)$/],
        ['rad',/^(z|zs|mag|magnitude|\|z\||阻抗|阻抗模值)(ohm)?$/, /^(phase|theta|θ|相位|相角)rad$/],
        ['gp',/^gps$/, /^cpf$/],
        ['gb',/^(g|电导)s$/, /^(b|电纳)s$/],
        ['gbm',/^(g|电导)ms$/, /^(b|电纳)ms$/]
      ].filter(([,a,b])=>h.some(v=>a.test(v))&&h.some(v=>b.test(v)));
      if(!pair.length)continue;
      if(h.includes('channel'))throw Error('不同阵元请使用阵列配料');
      if(h.filter(k=>k==='run').length>1)throw Error('重复的 run 列');
      if(pair.length>1)throw Error('多组阻抗列，请保留一种表示法');
      const [kind,first,second]=pair[0];
      const unique=re=>{
        const indices=h.flatMap((v,j)=>re.test(v)?[j]:[]);
        if(indices.length!==1)throw Error('表头有重复字段，请只保留一个对应列');
        return indices[0];
      };
      schema={i,sep,mult,kind,freq:unique(/^(f|freq|frequency|频率)(hz|khz|mhz)$/),
        a:unique(first),b:unique(second),run:h.indexOf('run'),length:h.length};
      break;
    }
    if(!schema)throw Error('未识别表头。请用 f_hz,r_ohm,x_ohm 或 Frequency(kHz),|Z|(Ω),Phase(°)');
    const {i,sep,mult,kind,freq,a,b,run,length}=schema;
    const records=[], ids=new Set(), seen=new Set();
    for(let j=i+1;j<lines.length;j++){
      if(!lines[j].trim()||/^\s*[#!%]/.test(lines[j]))continue;
      try{
        const fields=split(lines[j],sep);
        if(fields.length!==length)throw Error('列数与表头不一致');
        const id=run<0?'A':fields[run];
        if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(id))throw Error('轮次编号无效');
        const f=readField(fields[freq])*mult;
        let r=readField(fields[a]), x=readField(fields[b]);
        if(kind==='gp'){
          x*=2*Math.PI*f;
          const d=r*r+x*x;
          if(!d)throw Error('导纳为零');
          [r,x]=[r/d,-x/d];
        } else if(kind==='polar'||kind==='rad'){
          if(kind==='rad')x*=180/Math.PI;
          if(r<0||Math.abs(x)>360)throw Error('阻抗模或角度无效');
          const rad=x*Math.PI/180;
          [r,x]=[r*Math.cos(rad),r*Math.sin(rad)];
        } else if(kind.startsWith('gb')){
          const d=(r*r+x*x)*(kind==='gbm'?.001:1);
          if(!d)throw Error('导纳为零');
          [r,x]=[r/d,-x/d];
        }
        if(seen.has(id+':'+f))throw Error('同一轮频率重复，请添加 run 列或去重');
        seen.add(id+':'+f);ids.add(id);
        records.push({id,...point(f,r,x)});
      }catch(err){throw Error('第 '+(j+1)+' 行 · '+err.message);}
    }
    if(!records.length || records.length>100000)throw Error('需要 1–100000 条记录');
    if(ids.size===1)return records.sort((a,b)=>a.f-b.f);
    const csv='run,f_hz,r_ohm,x_ohm\n'+records.map(p=>[p.id,p.f,p.r,p.x].join(',')).join('\n');
    return repeat.parse(csv).map(p=>point(p.f_hz,p.r_ohm,p.x_ohm,p.n,p.spread_ohm,p.relative_pct,p.max_distance_ohm));
  }
  function demo(){
    // Synthetic single-mode Butterworth–Van Dyke admittance.
    const result=[], C0=2.2e-9, Cm=.24e-9, Lm=1/((2*Math.PI*8e5)**2*Cm), Rm=24;
    for(let f=720000;f<=900000;f+=500){
      const w=2*Math.PI*f, x=w*Lm-1/(w*Cm);
      const g=Rm/(Rm*Rm+x*x), b=w*C0-x/(Rm*Rm+x*x);
      result.push(point(f,g/(g*g+b*b),-b/(g*g+b*b)));
    }
    return result;
  }
  function features(data){
    function extreme(key,op){
      return data.reduce((best,p,i)=>op(p[key],data[best][key])?i:best,0);
    }
    return [extreme('mag',(x,y)=>x<y),extreme('g',(x,y)=>x>y),extreme('mag',(x,y)=>x>y)];
  }
  function nearest(rows,hz){
    if(!Number.isFinite(hz) || hz<rows[0].f || hz>rows.at(-1).f)throw Error('目标超出扫频范围');
    let lo=0,hi=rows.length-1;
    while(lo<hi){const m=(lo+hi)>>1;if(rows[m].f<hz)lo=m+1;else hi=m;}
    return lo && hz-rows[lo-1].f<=rows[lo].f-hz ? lo-1:lo;
  }
  function gamma(r,x,z0){return Math.hypot(r-z0,x)/Math.hypot(r+z0,x);}
  function network(p,z0,parts){
    const w=2*Math.PI*p.f;
    let r=p.r, x=p.x;
    for(const i of [2,1,0]){
      const [type,v,esr=0]=parts[i];
      if(type===(i===1?'LINK':'DNP'))continue;
      if(!['L','C'].includes(type)||!Number.isFinite(v)||v<=0||!Number.isFinite(esr)||esr<0)
        throw Error('请检查元件值和串联损耗');
      const xs=type==='L'?w*v:-1/(w*v);
      if(i===1){r+=esr;x+=xs;continue;}
      const a=r*r+x*x,d=esr*esr+xs*xs;
      const g=r/a+esr/d,b=-x/a-xs/d;
      r=g/(g*g+b*b);x=-b/(g*g+b*b);
    }
    const mag=Math.hypot(r,x),phase=Math.atan2(x,r)*180/Math.PI;
    const rho=gamma(r,x,z0);
    if(![r,x,mag,rho].every(Number.isFinite))throw Error('数值超界，请检查元件值');
    return {f:p.f,r,x,mag,phase,rho,g:r/(mag*mag)};
  }
  const series={
    E12:[10,12,15,18,22,27,33,39,47,56,68,82],
    E24:[10,11,12,13,15,16,18,20,22,24,27,30,33,36,39,43,47,51,56,62,68,75,82,91]
  };
  function candidates(p,z0,mode){
    const solutions=core.solve(p.f,p.r,p.x,z0);
    function nearby([kind,v]){
      if(!v || mode==='ideal')return [[kind,v,0]];
      const power=Math.floor(Math.log10(v))-1;
      const values=[-1,0,1].flatMap(s=>series[mode].map(m=>m*10**(power+s)));
      return values.sort((a,b)=>Math.abs(a-v)-Math.abs(b-v)).slice(0,3).map(n=>[kind,n,0]);
    }
    return solutions.map(sol=>{
      const [a,b,c]=sol.parts.map(nearby);
      let best;
      for(const i of a)for(const j of b)for(const k of c){
        const parts=[i,j,k], r=network(p,z0,parts);
        if(!best||r.rho<best.rho)best={parts,...r};
      }
      return best;
    }).sort((a,b)=>a.rho-b.rho);
  }
  function corners(p,z0,parts,tol){
    if(!Number.isFinite(tol)||tol<0||tol>=100)throw Error('容差范围 0–<100%');
    let max=network(p,z0,parts).rho;
    for(let mask=0;mask<8;mask++){
      const alt=parts.map(([k,v,e],i)=>[k,v*(1+(mask&(1<<i)?tol:-tol)/100),e]);
      max=Math.max(max,network(p,z0,alt).rho);
    }
    return max;
  }
  function exportCSV(rows,pred,measured,z0){
    const keys='f_hz,r_ohm,x_ohm,mag_ohm,phase_deg,g_s,runs,spread_ohm,relative_pct,max_distance_ohm,raw_gamma,pred_r_ohm,pred_x_ohm,pred_gamma,meas_r_ohm,meas_x_ohm,meas_gamma';
    return [keys,...rows.map((p,i)=>{
      const m=measured.get(p.f), q=pred[i];
      return [p.f,p.r,p.x,p.mag,p.phase,p.g,p.n,p.spread,p.relative,p.maxDistance,gamma(p.r,p.x,z0),
        q.r,q.x,q.rho,m?.r,m?.x,m?gamma(m.r,m.x,z0):null].join(',');
    })].join('\n')+'\n';
  }
  return {parse,point,features,nearest,demo,gamma,network,candidates,corners,exportCSV};
})();
if(typeof module!=='undefined')module.exports=Piezo;
