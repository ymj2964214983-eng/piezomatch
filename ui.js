'use strict';
const $=id=>document.getElementById(id);
const canvas=$('curve'), ctx=canvas.getContext('2d');
const slots=['P1','S1','P2'];
let data=[],pred=[],after=new Map(),afterName='',source='',kind='',features=[],solutions=[];
let idx=0,z0=50,mode='E24',key='mag',active=0,hover=-1,request=0,purpose='load',parts=[],worst=0;
const fmt=(n,d=6)=>Number(n.toPrecision(d)).toString();
const khz=p=>fmt(p.f/1000,10);
const impedance=p=>fmt(p.r)+(p.x<0?' − j':' + j')+fmt(Math.abs(p.x)<1e-10?0:Math.abs(p.x));
const value=(p,k)=>k==='rho'?Piezo.gamma(p.r,p.x,z0):k==='g'?p.g*1000:p[k];
const units={mag:'Ω',phase:'°',g:'mS',rho:'|Γ|'};
const factor=k=>k==='L'?1e6:1e9;
const unit=k=>k==='L'?'µH':'nF';
const describe=([k,v])=>v?fmt(v*factor(k))+' '+unit(k):k;
const issue=s=>{$('error').hidden=!s;$('error').textContent=s;};
function mark(id,attr,selected){
  for(const b of $(id).children)b.setAttribute('aria-pressed',String(b.dataset[attr]===selected));
}
function limits(){
  const start=data[0].f,span=data.at(-1).f-start;
  return {start,span,width:canvas.clientWidth-82};
}
function draw(){
  if(!data.length)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=window.devicePixelRatio||1;
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
  const {start,span,width}=limits();
  const x=f=>60+width*(span?(f-start)/span:.5);
  const sets=[[data,'#62e4be'],[pred,'#feb470']];
  if(after.size)sets.push([data.map(p=>after.get(p.f)),'#b4b2ff']);
  let lo=0,hi=0;
  for(const [set] of sets)for(const p of set)if(p){
    const v=value(p,key);lo=Math.min(lo,v);hi=Math.max(hi,v);
  }
  if(key==='rho')hi=1;
  if(lo===hi)hi=lo+1;
  const y=v=>19+(hi-v)/(hi-lo)*(h-57);
  function line(a,b,c,d,color){
    ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
  }
  function dot(a,b,color,r){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fill();
  }
  ctx.font='12px Consolas,monospace';ctx.fillStyle='#bed4da';ctx.textAlign='right';
  for(let i=0;i<=4;i++){
    const t=lo+(hi-lo)*(i/4);
    line(60,y(t),w-22,y(t),'#2b4e58');
    ctx.fillText(fmt(t,4),51,y(t)+4,49);
  }
  const count=span?(w>500?6:3):0;
  for(let i=0;i<=count;i++){
    const f=start+span*(i/(count||1));
    ctx.textAlign=i===count&&count?'right':'center';
    ctx.fillText(fmt(f/1000,6),x(f),h-13,width/(count||1)-4);
  }
  ctx.textAlign='left';ctx.fillText('kHz',5,h-13);
  ctx.setLineDash([4,4]);
  line(x(data[idx].f),11,x(data[idx].f),h-37,'#b7f6ed');
  if(hover>=0)line(x(data[hover].f),11,x(data[hover].f),h-37,'#71989c');
  ctx.setLineDash([]);
  for(const [set,color] of sets){
    const overlay=color==='#b4b2ff';
    ctx.setLineDash(overlay?[6,8]:[]);
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=overlay?2.5:2;
    let pen=false;
    for(const p of set){
      if(!p){pen=false;continue;}
      const a=x(p.f),b=y(value(p,key));
      if(!pen)ctx.moveTo(a,b);else ctx.lineTo(a,b);
      pen=true;
    }
    ctx.stroke();ctx.setLineDash([]);
    if(set.length<=30){
      for(const p of set)if(p)dot(x(p.f),y(value(p,key)),color,2.7);
    }else if(overlay){
      set.forEach((p,i)=>{if(p&&!set[i-1]&&!set[i+1])dot(x(p.f),y(value(p,key)),color,2.7);});
    }
    for(const j of [idx,hover])if(set[j])dot(x(set[j].f),y(value(set[j],key)),color,4.5);
  }
  const j=hover<0?idx:hover;
  $('probe').textContent=khz(data[j])+' kHz · '+sets.map(([s])=>s[j]?fmt(value(s[j],key),5):'—').join(' / ')+' '+units[key];
  $('readout').textContent='工作点  '+khz(data[idx])+' kHz　 ·　 裸件  '+impedance(data[idx])+' Ω';
}
function pointAt(e){
  const {start,span,width}=limits();
  return Piezo.nearest(data,start+span*Math.max(0,Math.min(1,(e.offsetX-60)/width)));
}
canvas.onpointermove=e=>{const next=pointAt(e);if(next!==hover){hover=next;draw();}};
canvas.onpointerleave=()=>{hover=-1;draw();};
canvas.onclick=e=>select(pointAt(e));
canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();select(Math.min(data.length-1,Math.max(0,idx+(e.key==='ArrowRight'?1:-1))));
};
for(const btn of $('tabs').children)btn.onclick=()=>{key=btn.dataset.key;mark('tabs','key',key);draw();};
function compare(){
  $('compare').replaceChildren();
  const p=data[idx], q=pred[idx], m=after.get(p.f);
  for(const [name,r] of [['裸件 J2',p],['预测 J1',q],['复测 J1',m]]){
    const row=$('compare').insertRow();
    const cells=r?[impedance(r),fmt(r.phase,5)+'°',fmt(Piezo.gamma(r.r,r.x,z0),5)]:['—','—','—'];
    for(const field of [name,...cells])row.insertCell().textContent=field;
  }
  $('repeat').textContent=p.n>1?p.n+' 轮 · 复阻抗离散量 '+fmt(p.spread)+' Ω · 相对 '+fmt(p.relative)+'%':'单轮数据 · 可用 run 列导入多轮复测';
  $('remove').hidden=$('reLegend').hidden=!after.size;
  $('overlap').textContent=after.size?afterName+' · 频点重合 '+data.filter(v=>after.has(v.f)).length+'/'+data.length+'。只对齐相同频率，复测列保留原装配结果。':'复测请选加了匹配网络后，从 J1 测得的阻抗。';
}
const editors=slots.map((slot,i)=>{
  const label=document.createElement('b');label.textContent=slot;
  const type=document.createElement('select');
  type.setAttribute('aria-label',slot+' 类型');
  for(const k of ['L','C',i===1?'LINK':'DNP'])type.add(new Option(k.length===1?k+' '+unit(k):k,k));
  const fields=['标称值','ESR'].map(s=>{
    const el=document.createElement('input');el.type='number';el.step='any';el.setAttribute('aria-label',slot+' '+s);return el;
  });
  $('parts').append(label,type,...fields);
  type.onchange=()=>{
    fields.forEach(el=>el.disabled=type.value.length!==1);
    fields[0].value='';fields[1].value='0';manual();
  };
  fields.forEach(el=>el.oninput=manual);
  return {type,v:fields[0],esr:fields[1]};
});
function manual(){
  active=-1;mark('solutions','id','-1');recalculate();
}
function recalculate(){
  const buttons=['export','bom','report'];
  pred=[];issue(pending()?'频率或目标尚未应用，请先计算。':'');
  try{
    parts=editors.map(({type,v,esr})=>{
      const k=type.value;
      return k.length===1?[k,v.valueAsNumber/factor(k),esr.valueAsNumber]:[k,0,0];
    });
    worst=Piezo.corners(data[idx],z0,parts,$('tol').valueAsNumber);
    pred=data.map(p=>Piezo.network(p,z0,parts));
    $('result').textContent='|Γ|　'+fmt(pred[idx].rho,4)+'　·　容差角点含标称最大 '+fmt(worst,4);
  }catch(e){$('result').textContent=e.message;}
  buttons.forEach(b=>$(b).disabled=!pred.length||pending());
  $('partState').textContent=active<0?'手动修改':mode==='ideal'?'理想值':'标称值';
  compare();draw();
}
$('tol').oninput=recalculate;
function choose(i){
  active=i;mark('solutions','id',String(i));
  solutions[i].parts.forEach(([k,v],j)=>{
    const ed=editors[j];ed.type.value=k;
    ed.v.disabled=ed.esr.disabled=!v;ed.v.value=v?Number((v*factor(k)).toPrecision(13)):'';
    ed.esr.value=0;
  });
  recalculate();
}
function select(i,ref=z0){
  try{
    const plans=Piezo.candidates(data[i],ref,mode);
    solutions=plans;idx=i;z0=ref;hover=-1;
    $('frequency').value=data[idx].f/1000;$('target').value=z0;
    $('solutions').replaceChildren();
    plans.forEach((plan,j)=>{
      const btn=document.createElement('button');btn.dataset.id=j;
      btn.textContent=(j+1)+'　'+plan.parts.map(describe).join('  /  ');
      const summary=document.createElement('small');
      summary.textContent='P1 · S1 · P2　　 |Γ| '+(plan.rho<1e-10?'≈ 0':fmt(plan.rho,4));
      btn.append(summary);btn.onclick=()=>choose(j);$('solutions').append(btn);
    });
    ['low','highG','high'].forEach((id,j)=>{
      const p=data[features[j]], tag=$(id);
      tag.disabled=data.length===1;
      tag.querySelector('strong').textContent=data.length===1?'—':khz(p)+' kHz';
      tag.querySelector('small').textContent=data.length===1?'单点输入':j===1?fmt(p.g*1000,5)+' mS':fmt(p.mag,5)+' Ω';
      tag.setAttribute('aria-pressed',String(data.length>1&&features[j]===idx));
      tag.onclick=()=>select(features[j]);
    });
    choose(0);
  }catch(e){issue(e.message);}
}
for(const btn of $('modes').children)btn.onclick=()=>{
  mode=btn.dataset.mode;mark('modes','mode',mode);select(idx);
};
function pending(){
  return $('target').valueAsNumber!==z0||$('frequency').valueAsNumber!==data[idx].f/1000;
}
$('design').oninput=()=>{
  issue(pending()?'参数尚未应用，曲线仍为上一次结果。请点击「按最近采样点计算」。':'');
  for(const b of ['export','bom','report'])$(b).disabled=!pred.length||pending();
};
$('design').onsubmit=e=>{
  e.preventDefault();
  try{
    const requested=$('frequency').valueAsNumber;
    const target=requested===data[idx].f/1000?data[idx].f:requested*1000;
    const i=Piezo.nearest(data,target);
    select(i,$('target').valueAsNumber);
  }catch(err){issue(err.message);}
};
function load(rows,name,type,ref=50,position=0){
  Piezo.candidates(rows[position],ref,mode);
  data=rows;kind=type;source=name;after=new Map();afterName='';
  $('kind').textContent=kind;$('file').textContent=name;
  $('range').textContent=khz(rows[0])+' – '+khz(rows.at(-1))+' kHz · '+rows.length+' 点';
  features=Piezo.features(data);$('tol').value=5;select(position,ref);
}
function demo(){
  request++;mode='E24';mark('modes','mode',mode);key='mag';mark('tabs','key',key);
  load(Piezo.demo(),'压电陶瓷 · 单模 BVD','合成示例',50,160);
}
$('demo').onclick=demo;
$('manual').onclick=()=>{$('singleError').textContent='';$('dialog').showModal();};
$('cancel').onclick=()=>$('dialog').close();
$('single').onsubmit=e=>{
  e.preventDefault();
  try{
    const f=$('sf').valueAsNumber*1000;
    const p=Piezo.point(f,$('sr').valueAsNumber,$('sx').valueAsNumber);
    request++;load([p],'手动输入的裸件阻抗','单点',$('sz').valueAsNumber);$('dialog').close();
  }catch(err){$('singleError').textContent=err.message;}
};
function pick(side){purpose=side;$('reader').click();}
$('open').onclick=()=>pick('load');$('after').onclick=()=>pick('after');
$('remove').onclick=()=>{request++;after.clear();afterName='';issue('');compare();draw();};
async function importFile(file,side){
  const id=++request;
  if(!file)return;
  try{
    if(file.size>12*1024**2)throw Error('文件上限为 12 MiB');
    const text=await file.text();if(id!==request)return;
    const points=Piezo.parse(text);
    if(side==='after'){
      const map=new Map(points.map(p=>[p.f,p]));
      if(!data.some(p=>map.has(p.f)))throw Error('复测没有相同频点，请核对频率单位。');
      after=map;afterName=file.name;issue('');compare();draw();
    }else load(points,file.name,'本地数据',z0,Piezo.features(points)[1]);
  }catch(e){if(id===request)issue('导入失败，仍显示之前的数据。'+e.message);}
}
$('reader').onchange=e=>{const f=e.target.files[0];e.target.value='';importFile(f,purpose);};
document.ondragover=e=>e.preventDefault();
document.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length!==1)return issue('请一次拖入一个裸件文件。');importFile(e.dataTransfer.files[0],'load');};
function download(name,text){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('export').onclick=()=>download('PiezoMatch-sweep.csv',Piezo.exportCSV(data,pred,after,z0));
function bom(){
  return ['ref,type,value,unit,esr_ohm,tolerance_pct,design_hz,target_ohm',...parts.map(([k,v,e],i)=>
    [slots[i],k,v?fmt(v*factor(k),13):'',v?k==='L'?'uH':'nF':'',v?e:'',v?$('tol').value:'',data[idx].f,z0].join(','))].join('\n')+'\n';
}
$('bom').onclick=()=>download('PiezoMatch-bom.csv',bom());
$('report').onclick=()=>{
  const p=data[idx],q=pred[idx],m=after.get(p.f);
  const lines=['PiezoMatch v0.2.0 · 压电超声匹配',kind+' / '+source,
    '频率 '+p.f+' Hz，目标 '+z0+' Ω，样本 '+data.length+' 点',
    '裸件 J2　'+impedance(p)+' Ω　|Γ| '+fmt(Piezo.gamma(p.r,p.x,z0)),
    '预测 J1　'+impedance(q)+' Ω　|Γ| '+fmt(q.rho)+'　∠Z '+fmt(q.phase)+'°',
    '复测 J1　'+(m?impedance(m)+' Ω  |Γ| '+fmt(Piezo.gamma(m.r,m.x,z0)):'此处无记录'),
    '复测文件 '+(afterName||'未载入')+'（请确认与当前元件配置一致）',
    $('repeat').textContent,'配置 '+(active<0?'手动修改':mode)+'，容差角点含标称最大 |Γ| '+fmt(worst),
    '',bom(),'模型以各元件固定串联 ESR 和恒定标称值计算，未包含自谐振或声功率模型。',
    '参考面、夹具、补偿、介质、温度及驱动条件需另行记录。'];
  download('PiezoMatch-report.txt',lines.join('\n'));
};
demo();new ResizeObserver(draw).observe(canvas);
