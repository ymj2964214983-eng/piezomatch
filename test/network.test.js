'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {solve,installed}=require('../match');
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
test('800 kHz example has two input shunt options',()=>{
  const sol=solve(8e5,25,-10);
  assert.equal(sol.length,2);
  near(sol[0].p1,.02);near(sol[0].s1,35);
  near(sol[1].p1,-.02);near(sol[1].s1,-15);
  assert.equal(sol[0].parts[2][0],'DNP');
});
test('nominal substitutions preserve finite residual error',()=>{
  const v=installed(8e5,25,-10,50,[['C',3.9e-9],['L',6.8e-6],['DNP',0]]);
  near(v.re,48.3710988447);near(v.im,.901963086);near(v.gamma,.018927016);
});
test('high resistance needs a load-side shunt',()=>{
  const list=solve(1e6,100,0);
  assert.equal(list.length,2);
  near(list[0].p2,.01);near(list[0].s1,50);near(list[0].p1,0);
});
test('already matched uses a link, never an open series port',()=>{
  const s=solve(1e6,50,0);
  assert.equal(s.length,1);
  assert.deepEqual(s[0].parts.map(p=>p[0]),['DNP','LINK','DNP']);
});
test('both topology families may apply to the same reactive load',()=>{
  assert.equal(solve(1.5e6,20,-60).length,4);
});
test('independent ABCD reconstruction across an impedance grid',()=>{
  for(const r of [1,10,25,50,75,100,200])
  for(const x of [-125,-40,0,40,125])
  for(const z0 of [25,50,75])
  for(const f of [3e5,8e5,1.5e6]){
    const list=solve(f,r,x,z0);
    assert.ok(list.length>=1);
    for(const s of list){
      const a=1-s.s1*s.p2, d=1-s.p1*s.s1;
      const c=s.p1+s.p2-s.p1*s.s1*s.p2;
      near(a*r,z0*(d-c*x));near(a*x+s.s1,z0*c*r);
      const check=installed(f,r,x,z0,s.parts);
      near(check.re,z0);near(check.im,0);
    }
  }
});
test('no shunts leaves one series reactance',()=>{
  const v=installed(1e6,25,-10,50,[['DNP',0],['L',1e-6],['DNP',0]]);
  near(v.re,25);near(v.im,-10+2*Math.PI);
});
test('reject invalid frequency, nonpassive R and missing series link',()=>{
  for(const args of [[0,25,10],[1e6,0,0],[1e6,-1,0],[1e6,50,NaN]])assert.throws(()=>solve(...args));
  assert.throws(()=>installed(1e6,50,0,50,[['DNP',0],['DNP',0],['DNP',0]]));
});
