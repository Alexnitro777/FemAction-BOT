import { EmbedBuilder, MessageFlags } from 'discord.js';
import type { UtilityCommand } from '../types.js';
import { deleteMarriage, getMarriage, getPartnerId } from '../lib/marriageStore.js';
import { logMarriageEvent } from '../lib/marriageLog.js';
import { syncMarriageRolesForUsers } from '../lib/marriageRoles.js';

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

    const deleted = deleteMarriage(interaction.guildId, initiator.id, target.id);
    if (!deleted) {
      await interaction.reply({
        content: `Вы не состоите в браке с <@${target.id}>.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0x888888)
      .setTitle('💔 Брак расторгнут')
      .setDescription(`<@${initiator.id}> и <@${target.id}> больше не в браке.`);

    await interaction.reply({ embeds: [embed] });
    await logMarriageEvent(interaction.client, {
      type: 'divorced',
      initiatorId: initiator.id,
      partnerId: target.id,
      divorcedAt: Date.now(),
    });
    if (interaction.guild) {
      await syncMarriageRolesForUsers(
        interaction.guild,
        [initiator.id, target.id],
        'divorced'
      );
    }
  },
};

export default command;
