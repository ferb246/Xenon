const fs = require('fs');
const path = require('path');
const logger = require('../shared/logger/Logger');

class PluginLoader {
  constructor(client) {
    this.client = client;
    this.plugins = new Map();
    this.pluginsDir = path.resolve(__dirname, '..', 'plugins');
  }

  async loadAll() {
    if (!fs.existsSync(this.pluginsDir)) {
      logger.warn(`Plugins directory not found: ${this.pluginsDir}`);
      return;
    }

    const folders = fs.readdirSync(this.pluginsDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);

    for (const folder of folders) {
      await this._loadPlugin(folder);
    }

    logger.info(`Loaded ${this.plugins.size} plugins: ${[...this.plugins.keys()].join(', ')}`);
  }

  async _loadPlugin(folder) {
    const pluginPath = path.join(this.pluginsDir, folder, 'index.js');
    if (!fs.existsSync(pluginPath)) {
      logger.warn(`Plugin "${folder}" has no index.js, skipping.`);
      return;
    }

    try {
      const plugin = require(pluginPath);

      if (this.plugins.has(plugin.name)) {
        logger.warn(`Duplicate plugin name "${plugin.name}" — skipping.`);
        return;
      }

      this.plugins.set(plugin.name, plugin);

      // Register commands
      if (plugin.commands && Array.isArray(plugin.commands)) {
        for (const cmd of plugin.commands) {
          this.client.commands.set(cmd.data.name, {
            execute: cmd.execute,
            plugin: plugin.name,
          });
          this.client.commandData.set(cmd.data.name, cmd.data.toJSON());
          logger.debug(`  Command /${cmd.data.name} registered from ${folder}`);
        }
      }

      // Register events
      if (plugin.events && Array.isArray(plugin.events)) {
        for (const event of plugin.events) {
          this.client.on(event.name, (...args) => event.execute(...args));
          logger.debug(`  Event "${event.name}" registered from ${folder}`);
        }
      }

      // Call plugin load hook
      if (typeof plugin.load === 'function') {
        await plugin.load(this.client);
      }

      logger.info(`Plugin "${plugin.name}" v${plugin.version} loaded.`);
    } catch (err) {
      logger.error(`Failed to load plugin "${folder}": ${err.message}`);
    }
  }

  get(name) {
    return this.plugins.get(name);
  }

  getAll() {
    return [...this.plugins.values()];
  }
}

module.exports = PluginLoader;