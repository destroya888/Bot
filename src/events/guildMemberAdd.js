import { settings } from '../db.js';
import { onJoin } from '../systems/antiRaid.js';
import { enforce } from '../systems/gban.js';
import { renderStatic, renderAnimated } from '../utils/cardRenderer.js';
import { db } from '../db.js';
import { log } from '../systems/logger.js';

async function sendCard(client, member, channelId, cardId, text) {
  const channel = client.channels.cache.get(channelId);
  if (!channel) return;
  const card = cardId
    ? db.prepare('SELECT * FROM cards WHERE id=?').get(cardId)
    : null;

  const payload = card
    ? await renderStatic(member, card)
    : null;

  const message = await channel.send({
    content: text?.replace(/\{user\}/gi, `<@${member.id}>`) || undefined,
    files: payload ? [{ attachment: payload, name: 'card.png' }] : undefined,
  }).catch(() => null);

  if (message && card?.gif_path) {
    renderAnimated(member, card)
      .then(gif => message.edit({ files: [{ attachment: gif, name: 'card.gif' }] }))
      .catch(() => {});
  }
}

export default {
  guildMemberAdd: async (client, member) => {
    if (await enforce(member)) {
      log(member.guild.id, 'gban.enforce', { target: { id: member.id, tag: member.user.tag } });
      return;
    }
    await onJoin(member);

    const cfg = settings.get(member.guild.id);
    if (cfg.welcome_channel) {
      await sendCard(client, member, cfg.welcome_channel, cfg.welcome_card, cfg.welcome_text);
    }
    log(member.guild.id, 'member.join', { target: { id: member.id, tag: member.user.tag } });
  },
};