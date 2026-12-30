// Conexión directa entre dos navegadores (WebRTC con PeerJS), sin servidor propio.
// El primero que inicia el juego toma la sala. El segundo se conecta a ella.
{
 const SALA = 'adivinaquien-cmas-udd-1', opciones = window.PEER_OPCIONES || {};
 const yo = Math.random().toString(36).slice(2);
 let mio = {}, otro = null, llena = false, avisar = null;
 let peer = null, con = null, activo = false, reloj = 0, visto = 0;

 const lista = () => [
  { peer: yo, by: null, isMe: true, sameTab: true, kind: 'viewer', presence: mio },
  ...(otro ? [{ peer: otro.id, by: null, isMe: false, sameTab: false, kind: 'viewer', presence: otro.p }] : []),
  ...(llena ? [{ peer: 'lleno', by: null, isMe: false, sameTab: false, kind: 'viewer', presence: { sid: 'lleno', con: 'otro' } }] : [])
 ];
 const contar = () => setTimeout(() => avisar?.({ peers: lista() }), 0);
 const mandar = () => { if (con?.open) con.send({ id: yo, p: mio }) };
 const cerrar = () => { const p = peer; peer = con = otro = null; try { p?.destroy() } catch {} };
 const reintentar = ms => { clearTimeout(reloj); if (activo) reloj = setTimeout(entrar, ms + Math.random() * 600) };
 const cortar = ms => { cerrar(); contar(); reintentar(ms) };

 function usar(c) {
  con = c; visto = Date.now();
  const lista_ = () => { visto = Date.now(); mandar() };
  c.open ? lista_() : c.on('open', lista_);
  c.on('data', d => {
   if (con !== c) return;
   visto = Date.now();
   if (d?.llena) { llena = true; cortar(5000); return }
   if (typeof d?.id !== 'string' || typeof d.p !== 'object' || !d.p) return;
   llena = false; otro = { id: d.id.slice(0, 40), p: d.p }; contar();
  });
  const fin = () => { if (con === c) cortar(700) };
  c.on('close', fin); c.on('error', fin);
 }
 function entrar() {
  if (!activo) return;
  cerrar();
  const p = peer = new Peer(SALA, opciones);
  p.on('connection', c => {
   if (peer !== p) return;
   if (con) { c.on('open', () => { c.send({ llena: true }); setTimeout(() => c.close(), 500) }); return }
   llena = false; usar(c);
  });
  p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { if (peer === p) try { p.reconnect() } catch {} }, 2000) });
  p.on('error', e => {
   if (peer !== p) return;
   if (e.type === 'unavailable-id') visitar(); else if (!con?.open) cortar(3000);
  });
 }
 function visitar() {
  cerrar();
  const p = peer = new Peer(opciones);
  p.on('open', () => { if (peer === p) { usar(p.connect(SALA, { reliable: true })); const c = con; setTimeout(() => { if (con === c && !c.open) cortar(500) }, 9000) } });
  p.on('error', () => { if (peer === p && !con?.open) cortar(1500) });
 }
 // Latido: detecta si el otro cerró la página sin avisar.
 setInterval(() => { if (!con?.open) return; if (Date.now() - visto > 20000) cortar(300); else mandar() }, 4000);
 addEventListener('pagehide', cerrar);

 const sala = {
  async presence(cambio) {
   mio = { ...mio };
   for (const k in cambio) cambio[k] === null ? delete mio[k] : mio[k] = cambio[k];
   const quiere = !!mio.sid;
   if (quiere && !activo) { activo = true; entrar() }
   else if (!quiere && activo) { activo = false; clearTimeout(reloj); llena = false; cerrar() }
   mandar(); contar();
  },
  onPeers(f) { avisar = f; contar() }
 };
 const datos = {
  collection: () => ({
   onSnapshot: async (bien, mal) => {
    try {
     const l = await (await fetch('personajes.json')).json();
     bien({ docs: l.map((p, i) => ({ id: p.id, data: () => ({ ...p, order: i }) })), metadata: { fromCache: false } });
    } catch (e) { mal(e) }
   }
  })
 };
 window.claude = { use: async n => n === 'db' ? datos : n === 'room' && window.Peer ? sala : null };
}
