import { api, guildId } from './api.js';

const $ = s => document.querySelector(s);

export async function loadLogs(params = {}) {
  const g = guildId();
  const qs = new URLSearchParams(params).toString();
  const data = await api(`/api/logs/${g}${qs ? `?${qs}` : ''}`);

  const types = $('#logTypes');
  if (types && !types.dataset.done) {
    types.dataset.done = '1';
    types.innerHTML = '<button class="pill on" data-type="">Todos</button>';
    for (const t of data.types) {
      const b = document.createElement('button');
      b.className = 'pill'; b.dataset.type = t; b.textContent = t;
      types.append(b);
    }
    types.onclick = e => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      types.querySelectorAll('.pill').forEach(p => p.classList.remove('on'));
      btn.classList.add('on');
      loadLogs({ type: btn.dataset.type, q: $('#logSearch')?.value || '' });
    };
  }

  const list = $('#logList');
  list.innerHTML = data.rows.length ? '' : '<p class="empty">Sin resultados.</p>';
  for (const row of data.rows) {
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = `<div><span class="tag">${row.type}</span>
      <small>${new Date(row.created_at).toLocaleString()} · ${row.actor_tag || 'sistema'} → ${row.target_tag || row.target_id || '—'}</small>
      ${row.detail ? `<small>${row.detail}</small>` : ''}</div>`;
    list.append(el);
  }
}

$('#logSearch')?.addEventListener('input', e => loadLogs({ q: e.target.value }));
export function initLogs() { loadLogs(); }