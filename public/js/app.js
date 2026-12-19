import { boot, api, guildId, toast } from './api.js';
import { initCards } from './cards.js';
import { initLogs } from './logs.js';
import { initTickets } from './tickets.js';
import { initBackup } from './backup.js';

const $ = s => document.querySelector(s);

async function main() {
  await boot();

  const guilds = await api('/api/guilds');
  const picker = $('#guildPicker');
  picker.innerHTML = guilds.length ? '' : '<option value="">Sin servidores</option>';
  for (const g of guilds) {
    const o = document.createElement('option');
    o.value = g.id; o.textContent = `${g.name}${g.botAdmin ? '' : ' (sin admin)'}`;
    picker.append(o);
  }
  const stored = guildId();
  if (stored && guilds.some(g => g.id === stored)) picker.value = stored;
  else if (guilds[0]) { picker.value = guilds[0].id; localStorage.setItem('darkknes_guild', guilds[0].id); }

  picker.onchange = () => {
    localStorage.setItem('darkknes_guild', picker.value);
    location.reload();
  };

  const g = guildId();
  if (!g) return;
  const cfg = await api(`/api/guilds/${g}/settings`);

  const fill = (sel, items, value) => {
    const el = $(sel);
    if (!el) return;
    el.innerHTML = '<option value="">—</option>';
    for (const it of items) {
      const o = document.createElement('option');
      o.value = it.id; o.textContent = `#${it.name}`;
      el.append(o);
    }
    if (value) el.value = value;
  };
  fill('#welcomeChannel', cfg.channels, cfg.welcome_channel);
  fill('#leaveChannel', cfg.channels, cfg.leave_channel);
  fill('#logChannel', cfg.channels, cfg.log_channel);
  fill('#testChannel', cfg.channels, cfg.welcome_channel);
  fill('#purgeChannel', cfg.channels, cfg.welcome_channel);
  fill('#lockChannel', cfg.channels, cfg.welcome_channel);
  fill('#panelChannel', cfg.channels, cfg.tickets_enabled ? cfg.log_channel : '');

  $('#prefix').value = cfg.prefix || 'd.';
  $('#welcomeText').value = cfg.welcome_text || '';
  $('#leaveText').value = cfg.leave_text || '';
  $('#antiraid').checked = !!cfg.antiraid_enabled;

  $('#saveCfg')?.addEventListener('click', async () => {
    try {
      await api(`/api/guilds/${g}/settings`, {
        method: 'PATCH',
        body: {
          prefix: $('#prefix').value.trim() || 'd.',
          welcome_channel: $('#welcomeChannel').value || null,
          leave_channel: $('#leaveChannel').value || null,
          welcome_text: $('#welcomeText').value || null,
          leave_text: $('#leaveText').value || null,
          log_channel: $('#logChannel').value || null,
          antiraid_enabled: $('#antiraid').checked ? 1 : 0,
        },
      });
      toast('Configuración guardada');
    } catch (e) { toast(`Error: ${e.message}`); }
  });

  const tabs = document.querySelectorAll('[data-tab]');
  const show = name => {
    document.querySelectorAll('[data-page]').forEach(p => p.classList.toggle('hide', p.dataset.page !== name));
    tabs.forEach(t => t.classList.toggle('on', t.dataset.tab === name));
  };
  tabs.forEach(t => t.onclick = () => show(t.dataset.tab));

  initCards();
  initLogs();
  initTickets();
  initBackup();
}

main().catch(err => console.error(err));