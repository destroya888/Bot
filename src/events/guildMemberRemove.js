import { settings } from '../db.js';
import { renderStatic, renderAnimated } from '../utils/cardRenderer.js';
import { db } from '../db.js';
import { log } from '../systems/logger.js';

export default {
  guildMemberRemove: async (client, member) => {
    const cfg = settings.get(member.guild.id);
    log(member.guild.id, 'member.leave', { target: { id: member.id, tag: member.user.tag } });
    if (!cfg.leave_channel) return;

    const channel = client.channels.cache.get(cfg.leave_channel);
    if (!channel) return;

    const card = cfg.leave_card ? db.prepare('SELECT * FROM cards WHERE id=?').get(cfg.leave_card) : null;
    const file = card ? await renderStatic(member, card) : null;

    const msg = await channel.send({
      content: cfg.leave_text?.replace(/\{user\}/gi, member.user.username) || undefined,
      files: file ? [{ attachment: file, name: 'card.png' }] : undefined,
    }).catch(() => null);

    if (msg && card?.gif_path) {
      renderAnimated(member, card)
        .then(gif => msg.edit({ files: [{ attachment: gif, name: 'card.gif' }] }))
        .catch(() => {});
    }
  },
};