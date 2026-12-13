'use strict';
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace('src="hardware/layout.svg"',()=> 'src="data:image/svg+xml;base64,'+fs.readFileSync('hardware/layout.svg').toString('base64')+'"')
 .replace(/<script src="(\w+\.js)"><\/script>/g,(_,p)=>'<script>\n'+read(p)+'</script>')
 .replace('</body>',()=> '<!--\n'+read('LICENSE')+'-->\n</body>');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',html);
