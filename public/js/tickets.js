import { api, toast, guildId } from './api.js';

const $ = s => document.querySelector(s);
let buttons = [];

function paint() {
  const box = $('#btnList');
  box.innerHTML = buttons.length ? '' : '<p class="empty">Sin botones.</p>';
  buttons.forEach((b, i) => {
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = `<div><strong>${b.emoji || '🎫'} ${b.label}</strong><small>${b.base || b.label}</small></div>
      <button class="pill" data-i="${i}">Quitar</button>`;
    box.append(el);
  });
  box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { buttons.splice(Number(b.dataset.i), 1); paint(); });
}

$('#addBtn')?.addEventListener('click', () => {
  const label = $('#btnLabel').value.trim();
  if (!label) return toast('Pon un nombre');
  buttons.push({
    label, base: $('#btnBase').value.trim() || label,
    emoji: $('#btnEmoji').value.trim() || '🎫',
    style: $('#btnStyle').value,
    welcome: $('#btnWelcome').value.trim(),
  });
  paint();
});

$('#publish')?.addEventListener('click', async () => {
  const g = guildId();
  try {
    await api(`/api/tickets/${g}/panel`, {
      method: 'PATCH',
      body: {
        channelId: $('#panelChannel').value,
        title: $('#panelTitle').value,
        description: $('#panelDesc').value,
        color: $('#panelColor').value,
        image: $('#panelImage').value,
        buttons,
      },
    });
    toast('Panel publicado');
  } catch (e) { toast(`Error: ${e.message}`); }
});

async function loadTickets() {
  const g = guildId();
  const data = await api(`/api/tickets/${g}`);
  const list = $('#ticketList');
  list.innerHTML = data.tickets.length ? '' : '<p class="empty">Sin tickets.</p>';
  for (const t of data.tickets) {
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = `<div><strong>#${t.name}</strong><small>${t.status} · ${new Date(t.created_at).toLocaleString()}</small></div>`;
    list.append(el);
  }
  if (data.panel && !buttons.length) {
    buttons = JSON.parse(data.panel.buttons || '[]');
    paint();
  }
}

export function initTickets() { paint(); loadTickets(); }