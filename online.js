// Une a los jugadores por servidores públicos de mensajes (MQTT sobre WebSocket seguro).
// Usa varios a la vez: basta con que los dos jugadores lleguen a uno en común.
// Lo que pasa por aquí (nombre, chat, cuántos personajes quedan) no es privado. El personaje secreto nunca se envía.
{
 const SERVIDORES = window.SERVIDORES || [
  'wss://mqtt.eclipseprojects.io:443/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
 ];
 // ?sala=otra en la dirección abre una sala aparte
 const sala_ = (new URLSearchParams(location.search).get('sala') || 'principal').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'principal';
 const BASE = 'cmas-udd-adivinaquien/v1/' + sala_ + '/';
 const yo = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
 let mio = {}, n = 0, avisar = null, activo = false, desde = 0, redes = [];
 const otros = new Map(); // id -> { n, p, visto }

 const listo = () => redes.some(r => r.connected) ? 'si' : activo && Date.now() - desde > 12000 ? 'falla' : 'no';
 const lista = () => [
  { peer: yo, by: null, isMe: true, sameTab: true, kind: 'viewer', presence: mio },
  ...[...otros].map(([id, o]) => ({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', presence: o.p }))
 ];
 let pendiente = false;
 const contar = () => { if (pendiente) return; pendiente = true; setTimeout(() => { pendiente = false; avisar?.({ peers: lista() }) }, 0) };
 const publicar = m => { const t = JSON.stringify({ id: yo, n: ++n, ...m }); for (const r of redes) if (r.connected) r.publish(BASE + yo, t) };
 const mandar = () => { if (activo) publicar({ p: mio }) };

 function recibir(crudo) {
  let d; try { d = JSON.parse(crudo) } catch { return }
  if (!d || typeof d.id !== 'string' || d.id === yo || d.id.length > 40 || !Number.isFinite(d.n)) return;
  const antes = otros.get(d.id);
  if (antes && d.n <= antes.n) return;
  if (d.adios) { if (antes) { otros.delete(d.id); contar() } return }
  if (!d.p || typeof d.p !== 'object' || typeof d.p.sid !== 'string') return;
  if (!antes && otros.size >= 30) return;
  // El mismo jugador que recargó la página: vale la visita nueva
  if (!antes) for (const [id, o] of otros) if (o.p.sid === d.p.sid) otros.delete(id);
  otros.set(d.id, { n: d.n, p: d.p, visto: Date.now() });
  if (!antes) mandar();
  contar();
 }
 function conectar() {
  desde = Date.now();
  redes = SERVIDORES.map(u => {
   const r = mqtt.connect(u, { clientId: 'aq_' + Math.random().toString(36).slice(2, 14), clean: true, keepalive: 30, reconnectPeriod: 3000, connectTimeout: 10000 });
   r.on('connect', () => r.subscribe(BASE + '+', () => { mandar(); contar() }));
   r.on('message', (_, m) => recibir(m.toString()));
   r.on('close', contar); r.on('error', () => {});
   return r;
  });
  setTimeout(contar, 12500);
 }
 function salir() { publicar({ adios: true }); for (const r of redes) r.end(); redes = []; otros.clear() }

 setInterval(() => {
  if (!activo) return;
  mandar();
  let cambio = false;
  for (const [id, o] of otros) if (Date.now() - o.visto > 70000) { otros.delete(id); cambio = true }
  if (cambio) contar();
 }, 5000);
 addEventListener('pagehide', () => { if (activo) publicar({ adios: true }) });
 addEventListener('pageshow', e => { if (e.persisted) mandar() });
 document.addEventListener('visibilitychange', () => { if (!document.hidden) mandar() });

 const sala = {
  listo,
  async presence(cambio) {
   mio = { ...mio };
   for (const k in cambio) cambio[k] === null ? delete mio[k] : mio[k] = cambio[k];
   const quiere = !!mio.sid;
   if (quiere && !activo) { activo = true; conectar() }
   else if (!quiere && activo) { activo = false; salir() }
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
 window.claude = { use: async q => q === 'db' ? datos : q === 'room' && window.mqtt ? sala : null };
}
