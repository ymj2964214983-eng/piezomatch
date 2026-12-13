'use strict';
const el=id=>document.getElementById(id);
let params;
const slots=['P1','S1','P2'];
const unit=type=>type==='L'?'µH':'nF';
const factor=type=>type==='L'?1e6:1e9;
const fmt=x=>Number(x.toPrecision(7)).toString();
const impedance=r=>fmt(r.re)+(r.im<0?' − j':' + j')+fmt(Math.abs(r.im)<1e-10?0:Math.abs(r.im))+' Ω';
const labels=([type,v])=>v ? type+' '+fmt(v*factor(type))+' '+unit(type) : type;
const controls=slots.map((name,i)=>{
  const wrap=document.createElement('label');
  wrap.textContent=name;
  const select=document.createElement('select');
  const value=document.createElement('input');
  value.type='number';value.step='any';value.setAttribute('aria-label',name+' 数值');
  select.setAttribute('aria-label',name+' 元件');
  for(const k of ['L','C',i===1?'LINK':'DNP']) select.add(new Option(k.length===1?k+' / '+unit(k):k,k));
  wrap.append(select,value);el('parts').append(wrap);
  select.onchange=()=>{value.disabled=select.value.length!==1;value.value='';update();};
  value.oninput=update;
  return {select,value};
});
function update(){
  el('imp').textContent='—';el('metric').textContent='';
  if(!params)return;
  try{
    const parts=controls.map(({select,value})=>[select.value,value.valueAsNumber/factor(select.value)]);
    const r=LMatch.installed(...params,parts);
    el('imp').textContent=impedance(r);
    el('metric').textContent='|Γ| = '+r.gamma.toFixed(6)+'　∠Zin = '+(Math.atan2(r.im,r.re)*180/Math.PI).toFixed(3)+'°';
  }catch(e){el('metric').textContent=e.message;}
}
function loadParts(parts){
  parts.forEach(([k,v],i)=>{
    const {select,value}=controls[i];
    select.value=k;value.disabled=k.length!==1;value.value=v?Number((v*factor(k)).toPrecision(12)):'';
  });update();
}
function clear(){
  params=null;el('rows').replaceChildren();el('tag').textContent='—';update();
}
function solve(){
  clear();el('error').textContent='';
  try{
    const p=['f','r','x','z'].map(id=>el(id).valueAsNumber);p[0]*=1000;
    const cases=LMatch.solve(...p);params=p;
    el('tag').textContent=cases.length+' SOLUTIONS';
    cases.forEach((sol,i)=>{
      const row=el('rows').insertRow();
      for(const val of [i+1,...sol.parts.map(labels),impedance(sol)])row.insertCell().textContent=val;
      const btn=document.createElement('button');btn.textContent='代入';btn.onclick=()=>loadParts(sol.parts);row.insertCell().append(btn);
    });
    loadParts(cases[0].parts);
  }catch(e){el('error').textContent=e.message;}
}
el('form').oninput=()=>{clear();el('error').textContent='参数已更改，请重新计算。';};
el('form').onsubmit=e=>{e.preventDefault();solve();};
function reset(){el('form').reset();solve();loadParts([['C',3.9e-9],['L',6.8e-6],['DNP',0]]);}
el('reset').onclick=reset;el('nominal').onclick=reset;reset();
