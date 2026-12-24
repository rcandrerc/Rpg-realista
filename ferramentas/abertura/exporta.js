const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});
p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file:///tmp/aoe/abertura.html');await p.evaluate(()=>window.pronto);
const o=await p.evaluate(()=>exportar());const d=process.argv[2];fs.mkdirSync(d,{recursive:true});
for(const k in o){if(k=='meta')fs.writeFileSync(d+'/meta.json',JSON.stringify(o.meta));else fs.writeFileSync(d+'/'+k,Buffer.from(o[k].split(',')[1],'base64'));}
await b.close();})();
