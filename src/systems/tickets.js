import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ChannelType, PermissionsBitField } from 'discord.js';
import { db } from '../db.js';
import { E } from '../utils/emojis.js';
import { log } from './logger.js';

export const panel = {
  get: guildId => db.prepare('SELECT * FROM ticket_panels WHERE guild_id=?').get(guildId),
  save: (guildId, data) => db.prepare(`
    INSERT INTO ticket_panels (guild_id, channel_id, message_id, title, description, color, image, buttons, updated_at)
    VALUES (@guild_id, @channel_id, @message_id, @title, @description, @color, @image, @buttons, @updated_at)
    ON CONFLICT(guild_id) DO UPDATE SET channel_id=@channel_id, message_id=@message_id, title=@title,
      description=@description, color=@color, image=@image, buttons=@buttons, updated_at=@updated_at
  `).run({ ...data, guild_id: guildId, updated_at: Date.now() }),
};

export function buildPanel(cfg) {
  const embed = new EmbedBuilder()
    .setAuthor({ name: 'Darkknes · Tickets' })
    .setTitle(cfg.title || 'Soporte')
    .setDescription(cfg.description || 'Abre un ticket con el botón que corresponda.')
    .setColor(cfg.color || '#a855f7')
    .setFooter({ text: 'Abre un ticket / Open a ticket' });
  if (cfg.image) embed.setImage(cfg.image);

  const buttons = JSON.parse(cfg.buttons || '[]').slice(0, 5);
  const row = new ActionRowBuilder().addComponents(buttons.map((b, i) =>
    new ButtonBuilder()
      .setCustomId(`ticket:${i}`)
      .setLabel(b.label)
      .setStyle(ButtonStyle[b.style] ?? ButtonStyle.Secondary)
      .setEmoji(b.emoji || '🎫')));
  return { embed, row };
}

export async function open(interaction, index) {
  const cfg = panel.get(interaction.guild.id);
  const button = JSON.parse(cfg?.buttons || '[]')[index] || { label: 'Soporte', base: 'Ticket' };
  const n = (db.prepare('SELECT COUNT(*) c FROM tickets WHERE guild_id=?').get(interaction.guild.id).c || 0) + 1;
  const name = `${(button.base || button.label || 'Ticket').replace(/\s+/g, '-').toLowerCase()}-${n}`;

  const channel = await interaction.guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: button.category || null,
    topic: `Ticket de ${interaction.user.tag} · ${button.label}`,
    permissionOverwrites: [
      { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
      { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] },
    ],
  });

  db.prepare('INSERT INTO tickets (guild_id, channel_id, number, name, opener_id, button, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(interaction.guild.id, channel.id, n, name, interaction.user.id, button.label, Date.now());
  log(interaction.guild.id, 'ticket.open', { actor: interaction.user, detail: name });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket_close').setLabel('Cerrar').setEmoji('🔒').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('ticket_claim').setLabel('Tomar').setEmoji('🙋').setStyle(ButtonStyle.Success));

  await channel.send({
    content: `${E.cute} <@${interaction.user.id}> abrió **${button.label}**.`,
    embeds: [new EmbedBuilder().setColor('#a855f7')
      .setDescription(button.welcome || 'Describe tu caso con detalle. Un staff te atiende en breve.')],
    components: [row],
  });

  await interaction.reply({ content: `${E.money} Ticket creado: ${channel}`, ephemeral: true });
  return channel;
}

export async function close(interaction) {
  const row = db.prepare('SELECT * FROM tickets WHERE channel_id=? AND status=?').get(interaction.channel.id, 'open');
  if (!row) return interaction.reply({ content: `${E.bored} Esto no es un ticket abierto.`, ephemeral: true });
  db.prepare('UPDATE tickets SET status=?, closed_at=?, closed_by=? WHERE id=?')
    .run('closed', Date.now(), interaction.user.id, row.id);
  log(interaction.guild.id, 'ticket.close', { actor: interaction.user, detail: row.name });
  await interaction.reply({ embeds: [{ color: 0xed4245, description: `${E.sad} Ticket cerrado. Se elimina en 10s.` }] });
  setTimeout(() => interaction.channel.delete().catch(() => {}), 10000);
}