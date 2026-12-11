import { EmbedBuilder, MessageFlags } from 'discord.js';
import type { UtilityCommand } from '../types.js';
import { getMarriage, getPartnerId } from '../lib/marriageStore.js';

function formatMarriageDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} дн.`);
  if (hours > 0) parts.push(`${hours} ч.`);
  if (minutes > 0 || parts.length === 0) parts.push(`${minutes} мин.`);
  return parts.join(' ');
}

const command: UtilityCommand = {
  name: 'брак',
  description: 'Показать информацию о браке пользователя.',
  executeSlash: async (interaction) => {
    if (!interaction.guildId) {
      await interaction.reply({
        content: 'Эта команда доступна только на сервере.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const target = interaction.options.getUser('пользователь') ?? interaction.user;
    const record = getMarriage(interaction.guildId, target.id);

    if (!record) {
      await interaction.reply({
        content: `<@${target.id}> не состоит в браке.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const partnerId = getPartnerId(record, target.id);
    const unixSeconds = Math.floor(record.marriedAt / 1000);
    const duration = formatMarriageDuration(Date.now() - record.marriedAt);

    const embed = new EmbedBuilder()
      .setColor(0xff7fa5)
      .setTitle('💍 Информация о браке')
      .setThumbnail(target.displayAvatarURL())
      .setDescription(`<@${target.id}> в браке с <@${partnerId}>`)
      .addFields(
        { name: '📅 Дата заключения', value: `<t:${unixSeconds}:D>`, inline: true },
        { name: '⏳ В браке', value: duration, inline: true }
      );

    await interaction.reply({ embeds: [embed] });
  },
};

export default command;
