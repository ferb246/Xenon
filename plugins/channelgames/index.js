const ChannelGamesService = require('./services/ChannelGamesService');
const config = require('../../config/config');
const { resetQuizCommand } = require('./mini_games/quiz_fs');
const { startHangmanCommand, resetHangmanCommand } = require('./mini_games/wisielec');
const { resetCountingCommand } = require('./mini_games/liczenie');
const { joinCommand, resetCommand, startAutoRotate: startKoloFortunyAutoRotate } = require('./mini_games/kolo_fortuny');

module.exports = {
  name: 'channelgames',
  version: '1.0.0',
  commands: [
    resetQuizCommand,
    startHangmanCommand,
    resetHangmanCommand,
    resetCountingCommand,
    joinCommand,
    resetCommand,
  ],

  async load(client) {
    const service = new ChannelGamesService(config.dataDir);
    await service.init();
    client.services.set('channelgames', service);
    const { startAutoRotate } = require('./mini_games/wisielec');
    startAutoRotate(client);
    startKoloFortunyAutoRotate(client);
  },

  /**
   * Obsługa przycisków dla pluginu channelgames.
   * Deleguje do odpowiedniej mini gry na podstawie prefiksu customId.
   */
  async handleButton(interaction) {
    const [prefix] = interaction.customId.split(':');
    if (prefix === 'kolo_fortuny') {
      const service = interaction.client.services.get('channelgames');
      await service.handleKoloFortunyButton(interaction);
      return true;
    }
    return false;
  },

  /**
   * Obsługa modali dla pluginu channelgames.
   */
  async handleModal(interaction) {
    const [prefix] = interaction.customId.split(':');
    if (prefix === 'kolo_fortuny') {
      const service = interaction.client.services.get('channelgames');
      await service.handleKoloFortunyModal(interaction);
      return true;
    }
    return false;
  },
};