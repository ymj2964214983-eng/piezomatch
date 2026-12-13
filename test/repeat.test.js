'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const {parse,csv}=require('../repeat');
const sample=fs.readFileSync('examples/repeat.csv','utf8');
const header='run,f_hz,r_ohm,x_ohm\n';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
test('sample mean and complex spread',()=>{
  const s=parse(sample);
  assert.equal(s.length,3);
  near(s[0].r_ohm,25);near(s[0].x_ohm,-10);
  near(s[2].spread_ohm,Math.sqrt(.004));near(s[2].relative_pct,17.3748897105);
  near(s[0].spread_ohm,Math.sqrt(.02));near(s[1].spread_ohm,.1);
});
test('phase wrap uses vector averaging',()=>{
  const [s]=parse(fs.readFileSync('examples/phase-wrap.csv','utf8'));
  near(Math.abs(s.phase_deg),180);near(s.r_ohm,-10*Math.cos(Math.PI/180));
});
test('single frequency and unevenly ordered runs',()=>{
  const [s]=parse(header+'B,100,3,4\nA,100,1,2');
  near(s.r_ohm,2);near(s.x_ohm,3);near(s.spread_ohm,2);
});
test('cancelling vectors have undefined angle and ratio',()=>{
  const [s]=parse(header+'A,1,5,0\nB,1,-5,0');
  assert.equal(s.phase_deg,null);assert.equal(s.relative_pct,null);assert.ok(!csv([s]).includes('NaN'));
});
test('exactly repeated zero does not divide by zero',()=>{
  const [s]=parse(header+'A,1,0,0\nB,1,0,0');
  near(s.spread_ohm,0);assert.equal(s.relative_pct,null);
});
test('duplicate, missing and single runs fail loudly',()=>{
  for(const data of ['A,1,1,1\nA,1,2,3','A,1,1,1\nB,2,3,4','A,1,1,1\nA,2,2,2'])
    assert.throws(()=>parse(header+data));
});
test('exclude invalid fields and non-numeric input',()=>{
  for(const data of ['A,0,2,3','A,1,,3','A,1,NaN,1','=A,1,1,1','A,1,1,2,3'])
    assert.throws(()=>parse(header+data+'\nB,1,1,1'));
  assert.throws(()=>parse('run,f_hz,mag_ohm,phase_deg\nA,1,-2,3\nB,1,2,3'));
});
test('CSV rows are sorted by Hz, with finite independent means',()=>{
  const lines=csv(parse('\uFEFF'+sample)).trim().split('\n');
  assert.equal(lines.length,4);assert.ok(lines[1].startsWith('800000,3,25,-10,'));
});
