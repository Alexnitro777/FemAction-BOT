import {
  ApplicationIntegrationType,
  ChannelType,
  InteractionContextType,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  type RESTPostAPIApplicationCommandsJSONBody,
} from 'discord.js';
import { config } from '../config.js';
import { loadActions } from './loadActions.js';
import helpCommand from '../commands/help.js';
import statisticsCommand from '../commands/statistics.js';
import backfillCommand from '../commands/backfill.js';
import postCommand from '../commands/post.js';
import leaderboardCommand from '../commands/leaderboard.js';
import marryCommand from '../commands/marry.js';
import divorceCommand from '../commands/divorce.js';
import marriageCommand from '../commands/marriage.js';
import marriagesCommand from '../commands/marriages.js';

async function deploy() {
  const { actions } = await loadActions();
  const body: RESTPostAPIApplicationCommandsJSONBody[] = [];

  for (const action of actions.values()) {
    const builder = new SlashCommandBuilder()
      .setName(action.name)
      .setDescription(action.description)
      .setIntegrationTypes(
        ApplicationIntegrationType.GuildInstall,
        ApplicationIntegrationType.UserInstall,
      )
      .setContexts(
        InteractionContextType.Guild,
        InteractionContextType.BotDM,
        InteractionContextType.PrivateChannel,
      );

    if (!action.noTarget) {
      builder.addUserOption((opt) =>
        opt
          .setName('цель')
          .setDescription('Кого затронуть действием')
          .setRequired(action.requireTarget ?? false)
      );
    }

    body.push(builder.toJSON());
  }

  body.push(
    new SlashCommandBuilder()
      .setName(helpCommand.name)
      .setDescription(helpCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(statisticsCommand.name)
      .setDescription(statisticsCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .addUserOption((opt) =>
        opt
          .setName('цель')
          .setDescription('Чью статистику показать (по умолчанию — твою)')
          .setRequired(false)
      )
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(marryCommand.name)
      .setDescription(marryCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .addUserOption((opt) =>
        opt
          .setName('пользователь')
          .setDescription('Кому сделать предложение')
          .setRequired(true)
      )
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(divorceCommand.name)
      .setDescription(divorceCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .addUserOption((opt) =>
        opt
          .setName('пользователь')
          .setDescription('С кем расторгнуть брак')
          .setRequired(true)
      )
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(marriageCommand.name)
      .setDescription(marriageCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .addUserOption((opt) =>
        opt
          .setName('пользователь')
          .setDescription('Чей брак посмотреть (по умолчанию — ваш)')
          .setRequired(false)
      )
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(marriagesCommand.name)
      .setDescription(marriagesCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(leaderboardCommand.name)
      .setDescription(leaderboardCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(backfillCommand.name)
      .setDescription(backfillCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
      .toJSON()
  );

  body.push(
    new SlashCommandBuilder()
      .setName(postCommand.name)
      .setDescription(postCommand.description)
      .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
      .setContexts(InteractionContextType.Guild)
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
      .addStringOption((opt) =>
        opt
          .setName('название')
          .setDescription('Какой embed отправить')
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addChannelOption((opt) =>
        opt
          .setName('канал')
          .setDescription('Канал назначения (по умолчанию — текущий)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false)
      )
      .toJSON()
  );

  const rest = new REST({ version: '10' }).setToken(config.token);

  try {
    // Всегда регистрируем глобально — это нужно чтобы команды не дублировались
    // когда бот установлен и на сервер (GuildInstall), и в ЛС (UserInstall).
    // Серверные (guildId) команды + User App = дублирование в Discord.
    await rest.put(Routes.applicationCommands(config.clientId), { body });
    console.log(
      `Зарегистрировано ${body.length} глобальных команд (обновление до часа).`
    );
  } catch (err) {
    console.error('Ошибка регистрации команд:', err);
    process.exitCode = 1;
  }
}

deploy().catch((err) => {
  console.error('Ошибка деплоя:', err);
  process.exit(1);
});
