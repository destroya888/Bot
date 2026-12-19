const buckets = new Map();

export function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'no_auth' });
  next();
}

export function csrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const token = req.get('x-csrf') || req.body?._csrf;
  if (!token || token !== req.session.csrf) return res.status(403).json({ error: 'csrf' });
  next();
}

export function rateLimit(max = 120, windowMs = 60000) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter(t => now - t < windowMs);
    hits.push(now);
    buckets.set(key, hits);
    if (hits.length > max) return res.status(429).json({ error: 'rate' });
    next();
  };
}

export function requireGuild(client) {
  return async (req, res, next) => {
    const guild = client.guilds.cache.get(req.params.guildId);
    if (!guild) return res.status(404).json({ error: 'guild' });
    const member = await guild.members.fetch(req.session.user.id).catch(() => null);
    if (!member) return res.status(403).json({ error: 'not_member' });
    const ok = member.permissions.has(8n) || member.id === guild.ownerId;
    if (!ok) return res.status(403).json({ error: 'no_perms' });
    req.guild = guild;
    req.member = member;
    next();
  };
}