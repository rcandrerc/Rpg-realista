const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [modos,tempos,saida]=[process.argv[2].split(',').map(Number),process.argv[3],process.argv[4]];
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});
p.on('console',m=>console.log('LOG',m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file:///tmp/aoe/abertura.html');console.log('shards',await p.evaluate(()=>window.pronto));
fs.mkdirSync(saida,{recursive:true});
for(const m of modos){let ts;if(tempos=='video'){ts=[];for(let i=0;i<8.4*30;i++)ts.push(i/30);}else ts=tempos.split(',').map(Number);
 for(let i=0;i<ts.length;i++){const u=await p.evaluate(([m,t])=>{render(m,t);return document.getElementById('c').toDataURL('image/jpeg',.92)},[m,ts[i]]);
  fs.writeFileSync(`${saida}/m${m}_${String(i).padStart(4,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64'));}}
await b.close();})();
