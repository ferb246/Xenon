const logger = require('../shared/logger/Logger');
const { initLeaderboard } = require('../plugins/channelgames/mini_games/quiz_fs');
const { initLeaderboard: initHangmanLeaderboard } = require('../plugins/channelgames/mini_games/wisielec');

module.exports = {
  name: 'clientReady',
  once: true,
  async execute(client) {
    logger.info(`✅ Bot zalogowany jako ${client.user.tag}`);
    logger.info(`   Serwery: ${client.guilds.cache.size}`);
    logger.info(`   Użytkownicy: ${client.users.cache.size}`);

    client.user.setActivity('Xenon Economy', { type: 3 }); // WATCHING

    // Inicjalizuj rankingi (wyślij pin jeśli nie istnieją)
    try {
      await initLeaderboard(client);
    } catch (err) {
      logger.error(`Quiz leaderboard init error: ${err.message}`);
    }

    try {
      await initHangmanLeaderboard(client);
    } catch (err) {
      logger.error(`Hangman leaderboard init error: ${err.message}`);
    }
  },
};
