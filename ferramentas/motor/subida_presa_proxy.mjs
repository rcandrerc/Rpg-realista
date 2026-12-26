// Internet com a subida presa (André 2026-12-26, registros do Poco): na frente do servidor local, o PRIMEIRO WebSocket para
// de levar o que o app manda depois de SEG segundos (nem o adeus passa), mas o que o servidor manda segue chegando. As
// conexões de depois passam direto. Uso: node subida_presa_proxy.mjs PORTA HOST PORTA_DO_SERVIDOR SEG
import net from 'node:net';
const [porta, host, alvo, seg] = [Number(process.argv[2]), process.argv[3], Number(process.argv[4]), Number(process.argv[5] || 5)];
let ws = 0;
net.createServer({ allowHalfOpen: true }, (c) => {
  const s = net.connect({ host, port: alvo, allowHalfOpen: true });
  let presa = false, primeira = true;
  c.on('data', (b) => {
    if (primeira) { primeira = false; if (/upgrade: websocket/i.test(b.toString('latin1')) && ++ws === 1) setTimeout(() => { presa = true; console.log('presa'); }, seg * 1000); }
    if (!presa) s.write(b);
  });
  s.on('data', (b) => { if (!c.destroyed) c.write(b); });
  c.on('end', () => { if (!presa) s.end(); }); c.on('close', () => { if (!presa) s.destroy(); });
  s.on('end', () => c.end()); s.on('close', () => c.destroy());
  c.on('error', () => {}); s.on('error', () => c.destroy());
}).listen(porta, '127.0.0.1', () => console.log('proxy ' + porta));
