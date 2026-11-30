import { BleClient } from '@capacitor-community/bluetooth-le';

const $ = id => document.getElementById(id);
const DEF = { F:'F', B:'B', L:'L', R:'R', S:'S', a1:['W','w'], a2:['U','u'], a3:['V','v'], a4:['X','x'] };
let cmd = JSON.parse(JSON.stringify(DEF));
try { const s = localStorage.getItem('blerc'); if (s) cmd = Object.assign(cmd, JSON.parse(s)); } catch (e) {}
const save = () => { try { localStorage.setItem('blerc', JSON.stringify(cmd)); } catch (e) {} };

let devId = null, SVC = '', CHR = '', queue = Promise.resolve();
const log = (t, c) => { const l = $('log'), d = document.createElement('div'); d.textContent = (c || '') + t; l.appendChild(d); l.scrollTop = l.scrollHeight; while (l.childNodes.length > 200) l.removeChild(l.firstChild); };
const setSt = (on, t) => { $('st').className = 'st' + (on ? ' on' : ''); $('stt').textContent = t; $('conn').textContent = on ? 'Desconectar' : 'Conectar'; };
const full = v => { v = v.trim().toLowerCase(); return /^0x[0-9a-f]{1,4}$/.test(v) ? '0000' + v.slice(2).padStart(4, '0') + '-0000-1000-8000-00805f9b34fb' : v; };

function send(str) {
  if (!devId) { log('Sin conexión', '! '); return; }
  const data = new DataView(new TextEncoder().encode(str).buffer);
  queue = queue.then(async () => {
    try { await BleClient.writeWithoutResponse(devId, SVC, CHR, data); }
    catch (e) { await BleClient.write(devId, SVC, CHR, data); }
    log(str.replace(/\n/g, '\\n'), '→ ');
  }).catch(e => log(e.message || String(e), '! '));
}

async function connect() {
  try {
    SVC = full($('svc').value); CHR = full($('chr').value);
    setSt(false, 'Buscando…');
    await BleClient.initialize();
    const d = await BleClient.requestDevice({ optionalServices: [SVC] });
    setSt(false, 'Conectando…');
    await BleClient.connect(d.deviceId, () => { devId = null; setSt(false, 'Desconectado'); log('Desconectado', '! '); });
    devId = d.deviceId;
    try { await BleClient.startNotifications(devId, SVC, CHR, v => log(new TextDecoder().decode(v), '← ')); } catch (e) {}
    setSt(true, 'Conectado a ' + (d.name || 'dispositivo'));
    log('Conectado', '✓ ');
  } catch (e) { devId = null; setSt(false, 'Desconectado'); log(e.message || String(e), '! '); }
}
$('conn').onclick = async () => { if (devId) { try { await BleClient.disconnect(devId); } catch (e) {} devId = null; setSt(false, 'Desconectado'); } else connect(); };

document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  if (k === 'S') { b.onclick = () => send(cmd.S); return; }
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('act'); send(cmd[k]); if (navigator.vibrate) navigator.vibrate(10); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => { if (b.classList.contains('act')) { b.classList.remove('act'); send(cmd.S); } }));
  b.addEventListener('contextmenu', e => e.preventDefault());
});

$('sp').oninput = e => { $('spv').textContent = e.target.value; };
$('sp').onchange = e => send(+e.target.value >= 10 ? 'q' : String(e.target.value));

['a1', 'a2', 'a3', 'a4'].forEach((k, i) => {
  const b = document.createElement('button'); b.textContent = ['Luces', 'Aux 2', 'Claxon', 'Aux 4'][i];
  let on = false; b.onclick = () => { on = !on; b.classList.toggle('on', on); send(cmd[k][on ? 0 : 1]); };
  $('aux').appendChild(b);
});

[['F', 'Adelante'], ['B', 'Atrás'], ['L', 'Izquierda'], ['R', 'Derecha'], ['S', 'Stop']].forEach(([k, n]) => {
  const d = document.createElement('div'); d.innerHTML = '<label>' + n + '</label><input type="text" maxlength="4">';
  const i = d.querySelector('input'); i.value = cmd[k]; i.oninput = () => { cmd[k] = i.value; save(); }; $('cfg').appendChild(d);
});
[['a1', 'Luces ON,OFF'], ['a2', 'Aux 2 ON,OFF'], ['a3', 'Claxon ON,OFF'], ['a4', 'Aux 4 ON,OFF']].forEach(([k, n]) => {
  const d = document.createElement('div'); d.innerHTML = '<label>' + n + '</label><input type="text" maxlength="9">';
  const i = d.querySelector('input'); i.value = cmd[k].join(',');
  i.oninput = () => { const p = i.value.split(','); if (p.length === 2 && p[0] && p[1]) { cmd[k] = p; save(); } }; $('cfg').appendChild(d);
});

$('send').onclick = () => { const v = $('tx').value; if (v) { send(v + '\n'); $('tx').value = ''; } };
$('tx').onkeydown = e => { if (e.key === 'Enter') $('send').click(); };
$('clr').onclick = () => { $('log').innerHTML = ''; };
