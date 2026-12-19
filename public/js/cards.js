import { api, toast, guildId } from './api.js';

const state = { img: null, gif: null, font: 'Inter', size: 52, color: '#ffffff', align: 'center', y: 0.5, overlay: 0.35, text: 'bienvenido {nickname}' };

const $ = s => document.querySelector(s);
const canvas = $('#stage');
const ctx = canvas.getContext('2d');

function draw() {
  canvas.width = 900; canvas.height = 320;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (state.img) {
    const s = Math.max(canvas.width / state.img.width, canvas.height / state.img.height);
    const w = state.img.width * s, h = state.img.height * s;
    ctx.drawImage(state.img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }
  ctx.fillStyle = `rgba(0,0,0,${state.overlay})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${state.size}px "${state.font}"`;
  ctx.fillStyle = state.color; ctx.textAlign = state.align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 14;
  const x = state.align === 'center' ? canvas.width / 2 : state.align === 'right' ? canvas.width * .94 : canvas.width * .06;
  ctx.fillText(state.text.slice(0, 60), x, canvas.height * state.y, canvas.width * .9);
  ctx.shadowBlur = 0;
}

function loadFile(file) {
  const url = URL.createObjectURL(file);
  if (file.type === 'image/gif') {
    state.gif = file;
    const g = new Image();
    g.onload = () => { state.img = g; draw(); };
    g.src = url;
    return;
  }
  state.gif = null;
  const img = new Image();
  img.onload = () => { state.img = img; draw(); };
  img.src = url;
}

$('#file')?.addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
$('#text')?.addEventListener('input', e => { state.text = e.target.value || ' '; draw(); });
$('#font')?.addEventListener('change', e => { state.font = e.target.value; draw(); });
$('#size')?.addEventListener('input', e => { state.size = Number(e.target.value); draw(); });
$('#color')?.addEventListener('input', e => { state.color = e.target.value; draw(); });
$('#align')?.addEventListener('change', e => { state.align = e.target.value; draw(); });
$('#y')?.addEventListener('input', e => { state.y = Number(e.target.value) / 100; draw(); });
$('#overlay')?.addEventListener('input', e => { state.overlay = Number(e.target.value) / 100; draw(); });

$('#save')?.addEventListener('click', async () => {
  const g = guildId();
  if (!g) return toast('Elige un servidor primero');
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const fd = new FormData();
  fd.append('png', blob, 'card.png');
  if (state.gif) fd.append('gif', state.gif, 'card.gif');
  fd.append('name', $('#name')?.value || 'Tarjeta');
  fd.append('type', $('#type')?.value || 'welcome');
  fd.append('text', state.text);
  fd.append('font', state.font);
  fd.append('size', state.size);
  fd.append('color', state.color);
  fd.append('align', state.align);
  fd.append('x', 0.5);
  fd.append('y', state.y);
  fd.append('overlay', state.overlay);

  try {
    await api(`/api/cards/${g}`, { method: 'POST', body: fd });
    toast('Tarjeta guardada y asignada');
    render();
  } catch (e) { toast(`Error: ${e.message}`); }
});

async function render() {
  const g = guildId();
  const box = $('#cards');
  if (!g || !box) return;
  const rows = await api(`/api/cards/${g}`);
  box.innerHTML = rows.length ? '' : '<p class="empty">Aún no hay tarjetas.</p>';
  for (const c of rows) {
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = `<div><strong>${c.name}</strong><small>${c.gif_path ? 'GIF' : 'estática'}</small></div>
      <div class="row" style="flex:0 0 auto">
        <button class="pill" data-test="${c.id}">Probar</button>
        <button class="pill" data-del="${c.id}">Borrar</button>
      </div>`;
    box.append(el);
  }
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    await api(`/api/cards/${g}/${b.dataset.del}`, { method: 'DELETE' });
    render();
  });
  box.querySelectorAll('[data-test]').forEach(b => b.onclick = async () => {
    const channelId = $('#testChannel')?.value;
    if (!channelId) return toast('Elige un canal de prueba');
    try {
      await api(`/api/cards/${g}/${b.dataset.test}/test`, { method: 'POST', body: { channelId } });
      toast('Enviada al canal');
    } catch { toast('No se pudo enviar'); }
  });
}

export function initCards() {
  draw();
  render();
}