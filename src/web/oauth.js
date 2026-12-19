import { Router } from 'express';
import { db } from '../db.js';
import { config } from '../config.js';

export const auth = Router();

const scopes = ['identify', 'guilds'];
const authorizeUrl = new URL('https://discord.com/oauth2/authorize');
authorizeUrl.searchParams.set('client_id', config.clientId);
authorizeUrl.searchParams.set('response_type', 'code');
authorizeUrl.searchParams.set('redirect_uri', `${config.publicUrl}/auth/callback`);
authorizeUrl.searchParams.set('scope', scopes.join(' '));
authorizeUrl.searchParams.set('prompt', 'consent');

auth.get('/login', (req, res) => {
  req.session.state = Math.random().toString(36).slice(2);
  authorizeUrl.searchParams.set('state', req.session.state);
  res.redirect(authorizeUrl.toString());
});

auth.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  if (!code || state !== req.session.state) return res.redirect('/?error=state');

  const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${config.publicUrl}/auth/callback`,
    }),
  });

  if (!tokenRes.ok) return res.redirect('/?error=token');
  const token = await tokenRes.json();

  const userRes = await fetch('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!userRes.ok) return res.redirect('/?error=user');
  const user = await userRes.json();

  db.prepare(`INSERT INTO users (id, username, avatar, access_token, refresh_token, created_at)
    VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
    username=excluded.username, avatar=excluded.avatar,
    access_token=excluded.access_token, refresh_token=excluded.refresh_token`)
    .run(user.id, user.username, user.avatar, token.access_token, token.refresh_token ?? null, Date.now());

  req.session.user = { id: user.id, username: user.username, avatar: user.avatar };
  req.session.token = token.access_token;
  req.session.guilds = null;
  res.redirect('/dashboard.html');
});

auth.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});