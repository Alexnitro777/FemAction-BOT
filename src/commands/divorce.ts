import { EmbedBuilder, MessageFlags } from 'discord.js';
import type { UtilityCommand } from '../types.js';
import { deleteMarriage, getMarriage, getPartnerId } from '../lib/marriageStore.js';

const command: UtilityCommand = {
  name: 'развенчаться',
  description: 'Расторгнуть брак с выбранным пользователем.',
  executeSlash: async (interaction) => {
    if (!interaction.guildId) {
      await interaction.reply({
        content: 'Эта команда доступна только на сервере.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const target = interaction.options.getUser('пользователь', true);
    const initiator = interaction.user;

    const record = getMarriage(interaction.guildId, initiator.id);
    if (!record || getPartnerId(record, initiator.id) !== target.id) {
      await interaction.reply({
        content: `Вы не состоите в браке с <@${target.id}>.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    deleteMarriage(interaction.guildId, initiator.id, target.id);

    const embed = new EmbedBuilder()
      .setColor(0x888888)
      .setTitle('💔 Брак расторгнут')
      .setDescription(`<@${initiator.id}> и <@${target.id}> больше не в браке.`);

    await interaction.reply({ embeds: [embed] });
  },
};

export default command;
