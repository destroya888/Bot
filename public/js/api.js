let csrf = '';

export async function boot() {
  const me = await fetch('/api/me').then(r => r.json());
  csrf = me.csrf;
  if (!me.user) return location.replace('/');
  const el = document.querySelector('[data-user]');
  if (el) {
    el.innerHTML = `<img class="avatar" alt="" src="https://cdn.discordapp.com/avatars/${me.user.id}/${me.user.avatar}.png?size=64"><span>${me.user.username}</span>`;
  }
  return me.user;
}

export async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: opts.body instanceof FormData
      ? { 'x-csrf': csrf }
      : { 'x-csrf': csrf, 'Content-Type': 'application/json' },
    body: opts.body instanceof FormData ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.status);
  return res.json().catch(() => ({}));
}

export const toast = (msg) => {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
};

export const guildId = () => new URLSearchParams(location.search).get('g') || localStorage.getItem('darkknes_guild');