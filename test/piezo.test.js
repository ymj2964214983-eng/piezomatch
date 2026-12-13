'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const P=require('../piezo');
const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y);
const trace=P.demo(), p=trace[160];
const preferred=P.candidates(p,50,'E24')[0];
test('different extrema and series branch frequency are not collapsed',()=>{
  assert.equal(trace.length,361);
  assert.deepEqual(P.features(trace).map(i=>trace[i].f),[797000,800000,845000]);
  near(p.g,1/24); near(p.r,22.4207268781); near(p.x,-5.9505000909);
});
test('header, units, comments, semicolon and polar conversion',()=>{
  const [s]=P.parse('\uFEFFInstrument export\n# Frequency(kHz);|Z|(Ω);Phase(°)\n800;50;-60');
  near(s.r,25);near(s.x,-25*Math.sqrt(3));assert.equal(s.f,800000);
});
test('admittance in millisiemens and tab-separated Chinese data',()=>{
  const [s]=P.parse('频率(MHz)\t电导(mS)\t电纳(mS)\n0.8\t20\t20');
  near(s.r,25);near(s.x,-25);assert.equal(s.f,800000);
});
test('repeated sweeps summarized by complex vectors',()=>{
  const d=P.parse(fs.readFileSync('examples/repeat.csv','utf8'));
  assert.equal(d[0].n,3);near(d[0].spread,Math.sqrt(.02));near(d[0].x,-10);
});
test('no silent units, missing phase, nonpassive or duplicate data',()=>{
  for(const s of ['f,r,x\n1,2,3','f_hz,mag_ohm,y\n1,1,2','f_hz,r,x\n1,-1,3',
    'f_hz,r,x\n1,2,3\n1,2,4','f_hz,g_s,b_s\n2,0,0','run,f_hz,r,x\nA,1,2,3\nB,2,2,3'])
    assert.throws(()=>P.parse(s));
});
test('nearest bin is deterministic, out of range requests are rejected',()=>{
  assert.equal(P.nearest(trace,800250),160);assert.equal(P.nearest(trace,800251),161);
  assert.throws(()=>P.nearest(trace,1));
});
test('E24 default topology and 5 percent corner evaluation',()=>{
  assert.deepEqual(preferred.parts.map(v=>v[0]),['C','L','DNP']);
  near(preferred.parts[0][1]*1e9,4.3);near(preferred.parts[1][1]*1e6,6.2);
  near(preferred.rho,.01549570517);near(P.corners(p,50,preferred.parts,5),.05598320029);
  near(P.corners(p,50,preferred.parts,0),preferred.rho);
  assert.throws(()=>P.corners(p,50,preferred.parts,100));
});
test('ideal solutions agree with the independent lossless solver over all demo bins',()=>{
  for(const row of trace)for(const plan of P.candidates(row,50,'ideal')){
    near(plan.r,50);near(plan.x,0);
  }
});
test('every prediction keeps its original frequency and one fixed network',()=>{
  const q=trace.map(v=>P.network(v,50,preferred.parts));
  assert.deepEqual(q.map(v=>v.f),trace.map(v=>v.f));
  assert.ok(q[0].rho>q[160].rho);
});
test('series resistance affects both shunt and series impedance',()=>{
  const q=P.network(p,50,[['C',4.3e-9,.08],['L',6.2e-6,.32],['DNP',0,0]]);
  near(q.r,50.59283111829);near(q.x,.655945097394);
  assert.throws(()=>P.network(p,50,[['C',-1,0],['LINK',0,0],['DNP',0,0]]));
});
test('after data only exported on exact common frequencies',()=>{
  const d=trace.slice(0,2),pred=d.map(v=>P.network(v,50,preferred.parts));
  const csv=P.exportCSV(d,pred,new Map([[d[0].f,d[0]]]),50).trim().split('\n');
  assert.equal(csv[1].split(',')[14],String(d[0].r));assert.ok(csv[2].endsWith(',,,'));
});
test('example sweep command reproduces the after-network comparison',()=>{
  const out=execFileSync(process.execPath,['sweep.js','examples/piezo.csv','800000','50','E24','examples/assembled.csv'],
    {encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim().split('\n');
  assert.equal(out.length,362);const row=out[161].split(',').map(Number);
  near(row[11],50.73894796);near(row[14],50.59283112);
});
