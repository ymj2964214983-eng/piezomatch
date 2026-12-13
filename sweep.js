'use strict';
// node sweep.js unloaded.csv frequency_hz target_ohm [E24|E12|ideal] [assembled.csv]
const fs=require('node:fs');
const P=require('./piezo');
try{
  const args=process.argv.slice(2);
  const [file,hz,z,mode='E24',loaded]=args;
  if(args.length<3||args.length>5||!['E24','E12','ideal'].includes(mode))
    throw Error('node sweep.js unloaded.csv frequency_hz target_ohm [E24|E12|ideal] [assembled.csv]');
  const read=name=>P.parse(fs.readFileSync(name,'utf8'));
  const data=read(file), z0=Number(z);
  const p=data[P.nearest(data, Number(hz))];
  const plan=P.candidates(p,z0,mode)[0];
  const after=new Map(loaded?read(loaded).map(v=>[v.f,v]):[]);
  if(loaded&&!data.some(v=>after.has(v.f)))throw Error('No overlapping frequency');
  const pred=data.map(v=>P.network(v,z0,plan.parts));
  console.error(JSON.stringify({selected_hz:p.f,target_ohm:z0,mode,parts_SI:plan.parts,gamma:plan.rho}));
  process.stdout.write(P.exportCSV(data,pred,after,z0));
}catch(e){console.error(e.message);process.exitCode=1;}
