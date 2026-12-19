import { api, toast, guildId } from './api.js';

const $ = s => document.querySelector(s);

async function send(kind, body) {
  const g = guildId();
  try {
    await api(`/api/mod/${g}/${kind}`, { method: 'POST', body });
    toast(`${kind} aplicado`);
  } catch (e) { toast(`Error: ${e.message}`); }
}

$('#banBtn')?.addEventListener('click', () => send('ban', { userId: $('#targetId').value.trim(), reason: $('#reason').value }));
$('#unbanBtn')?.addEventListener('click', () => send('unban', { userId: $('#targetId').value.trim() }));
$('#kickBtn')?.addEventListener('click', () => send('kick', { userId: $('#targetId').value.trim(), reason: $('#reason').value }));
$('#muteBtn')?.addEventListener('click', () => send('mute', { userId: $('#targetId').value.trim(), minutes: Number($('#minutes').value) || 10, reason: $('#reason').value }));
$('#unmuteBtn')?.addEventListener('click', () => send('unmute', { userId: $('#targetId').value.trim() }));
$('#purgeBtn')?.addEventListener('click', () => send('purge', { channelId: $('#purgeChannel').value, amount: Number($('#amount').value) || 10 }));
$('#lockBtn')?.addEventListener('click', () => send('lock', { channelId: $('#lockChannel').value }));
$('#unlockBtn')?.addEventListener('click', () => send('unlock', { channelId: $('#lockChannel').value }));