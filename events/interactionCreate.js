/**
 * Mapowanie prefiksów customId na nazwy pluginów.
 * Używane gdy prefiks customId nie odpowiada bezpośrednio nazwie pluginu.
 */
const PREFIX_PLUGIN_MAP = {
  'kolo_fortuny': 'channelgames',
};

function resolvePlugin(client, prefix) {
  const pluginName = PREFIX_PLUGIN_MAP[prefix] || prefix;
  return client.pluginLoader.get(pluginName);
}

module.exports = {
  name: 'interactionCreate',
  once: false,
  async execute(interaction, client) {
    // Slash commands → CommandManager
    if (interaction.isChatInputCommand()) {
      await client.commandManager.handleInteraction(interaction);
      return;
    }

    // Button interactions → delegate by customId prefix
    if (interaction.isButton()) {
      const [prefix] = interaction.customId.split(':');

      // Panel startowy — przekaż do tej samej komendy co wywołała
      if (prefix === 'start') {
        return; // Obsłużone już przez collector w komendzie /start
      }

      const plugin = resolvePlugin(client, prefix);
      if (plugin && plugin.handleButton) {
        await plugin.handleButton(interaction);
      }
      return;
    }

    // Select Menu interactions
    if (interaction.isStringSelectMenu()) {
      const [prefix] = interaction.customId.split(':');
      const plugin = resolvePlugin(client, prefix);
      if (plugin && plugin.handleSelectMenu) {
        await plugin.handleSelectMenu(interaction);
      }
      return;
    }

    // Modal Submit interactions
    if (interaction.isModalSubmit()) {
      const [prefix] = interaction.customId.split(':');
      const plugin = resolvePlugin(client, prefix);
      if (plugin && plugin.handleModal) {
        await plugin.handleModal(interaction);
      }
      return;
    }
  },
};