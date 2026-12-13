'use strict';
const {solve}=require('./match');
try {
  const args=process.argv.slice(2);
  if (![3,4].includes(args.length)||args.some(s=>!s.trim())) throw Error('node cli.js Hz R_ohm X_ohm [Z0_ohm]');
  console.log(JSON.stringify(solve(...args.map(Number)),null,2));
} catch(err) {console.error(err.message);process.exitCode=1;}
