const { REST, Routes, MessageFlags } = require('discord.js');
const config = require('../config/config');
const logger = require('../shared/logger/Logger');
const channels = require('../config/channels');

class CommandManager {
  constructor(client) {
    this.client = client;
    this.rest = new REST({ version: '10' }).setToken(config.token);
  }

  /**
   * Rejestruje komendy slash w Discordzie (guild commands).
   * OVERWRITE — stare komendy są usuwane, nowe dodawane.
   * Czyści też globalne komendy jeśli jakieś zostały.
   */
  async deploy() {
    try {
      logger.info('Deploying slash commands...');

      // 1. Wyczyść globalne komendy (na wypadek starych rejestracji)
      try {
        await this.rest.put(
          Routes.applicationCommands(config.clientId),
          { body: [] },
        );
        logger.debug('Cleared global commands.');
      } catch (err) {
        logger.debug(`No global commands to clear (${err.message})`);
      }

      // 2. Zbuduj nową listę komend
      const body = [];
      for (const [name, data] of this.client.commandData) {
        body.push(data);
      }

      if (body.length === 0) {
        logger.warn('No commands to deploy.');
        return;
      }

      // 3. OVERWRITE guild commands — stare znikają, nowe są
      await this.rest.put(
        Routes.applicationGuildCommands(config.clientId, config.guildId),
        { body },
      );
      logger.info(`Deployed ${body.length} slash commands (old ones removed).`);
    } catch (err) {
      logger.error(`Failed to deploy commands: ${err.message}`);
    }
  }

  /**
   * Waliduje czy komenda może być wykonana w danym kanale.
   */
  validateChannel(pluginName, channelId) {
    const allowedChannel = channels[pluginName];
    if (!allowedChannel) return true;
    return channelId === allowedChannel;
  }

  /**
   * Bezpiecznie wysyła odpowiedź — nie crashuje przy Unknown interaction.
   */
  async safeReply(interaction, options) {
    try {
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(options);
      } else {
        await interaction.reply(options);
      }
    } catch (err) {
      if (err.code === 10062) {
        logger.warn(`Interaction expired for ${interaction.commandName}`);
      } else {
        logger.error(`Reply error: ${err.message}`);
      }
    }
  }

  /**
   * Handle interaction (wołane z eventu interactionCreate).
   */
  async handleInteraction(interaction) {
    if (!interaction.isChatInputCommand()) return;

    const cmd = this.client.commands.get(interaction.commandName);
    if (!cmd) {
      return this.safeReply(interaction, {
        content: '❌ Ta komenda nie istnieje.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // Walidacja kanału
    if (!this.validateChannel(cmd.plugin, interaction.channelId)) {
      const allowedChannel = channels[cmd.plugin];
      return this.safeReply(interaction, {
        content: `❌ Ta komenda może być używana tylko na kanale <#${allowedChannel}>.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      await cmd.execute(interaction);
    } catch (err) {
      logger.error(`Command /${interaction.commandName} error: ${err.message}`);
      this.safeReply(interaction, {
        content: '❌ Wystąpił błąd podczas wykonywania komendy.',
        flags: MessageFlags.Ephemeral,
      });
    }
  }
}

module.exports = CommandManager;