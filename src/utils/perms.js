import { PermissionsBitField } from 'discord.js';

const NEED = {
  ban: PermissionsBitField.Flags.BanMembers,
  kick: PermissionsBitField.Flags.KickMembers,
  mute: PermissionsBitField.Flags.ModerateMembers,
  purge: PermissionsBitField.Flags.ManageMessages,
  lock: PermissionsBitField.Flags.ManageChannels,
  config: PermissionsBitField.Flags.ManageGuild,
};

export function check(interaction, kind) {
  const flag = NEED[kind];
  if (!flag) return true;
  return interaction.member.permissions.has(flag);
}

export function checkMember(member, kind) {
  const flag = NEED[kind];
  return flag ? member.permissions.has(flag) : true;
}

export async function guard(ctx, kind, reply) {
  const member = ctx.member;
  if (!checkMember(member, kind)) {
    await reply({ embeds: [new (await import('./embeds.js')).fail('Te falta permiso para esto.')] });
    return false;
  }
  return true;
}