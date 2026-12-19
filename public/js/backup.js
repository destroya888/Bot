import { api, toast, guildId } from './api.js';

const $ = s => document.querySelector(s);

async function refresh() {
  const g = guildId();
  const snap = await api(`/api/backup/${g}`);
  const box = $('#backupInfo');
  box.innerHTML = snap
    ? `<p class="empty">Último backup: ${new Date(snap.savedAt).toLocaleString()}<br>${snap.channels} canales · ${snap.roles} roles</p>`
    : '<p class="empty">Sin backups todavía.</p>';
}

$('#backupNow')?.addEventListener('click', async () => {
  await api(`/api/backup/${guildId()}`, { method: 'POST' });
  toast('Backup creado');
  refresh();
});

$('#restoreNow')?.addEventListener('click', async () => {
  const r = await api(`/api/backup/${guildId()}/restore`, { method: 'POST' });
  toast(`Restaurados ${r.created} canales`);
  refresh();
});

export function initBackup() { refresh(); }