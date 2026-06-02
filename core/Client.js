const { Client, Collection, GatewayIntentBits, Partials } = require('discord.js');
const fs = require('fs');
const path = require('path');
const PluginLoader = require('./PluginLoader');
const CommandManager = require('./CommandManager');
const logger = require('../shared/logger/Logger');

class XenonClient extends Client {
  constructor() {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessageReactions,
      ],
      partials: [Partials.Message, Partials.Channel, Partials.User, Partials.Reaction],
    });

    // Mapy na komendy i ich definicje
    this.commands = new Collection();
    this.commandData = new Collection();

    // Service registry — pluginy rejestrują tu swoje serwisy
    this.services = new Map();

    // Inicjalizacja managerów
    this.pluginLoader = new PluginLoader(this);
    this.commandManager = new CommandManager(this);
  }

  async start(token) {
    logger.info('Starting Xenon bot...');

    // Załaduj core eventy z events/
    await this._loadCoreEvents();

    // Załaduj pluginy
    await this.pluginLoader.loadAll();

    await this.login(token);
    await this.commandManager.deploy();

    logger.info('Xenon bot is ready.');
  }

  async _loadCoreEvents() {
    const eventsDir = path.resolve(__dirname, '..', 'events');
    if (!fs.existsSync(eventsDir)) return;

    const eventFiles = fs.readdirSync(eventsDir).filter(f => f.endsWith('.js'));

    for (const file of eventFiles) {
      const event = require(path.join(eventsDir, file));
      const method = event.once ? 'once' : 'on';
      this[method](event.name, (...args) => event.execute(...args, this));
      logger.debug(`Core event "${event.name}" registered.`);
    }
  }
}

module.exports = XenonClient;