const MinigameService = require('./services/MinigameService');

module.exports = {
  name: 'minigames',
  version: '1.0.0',
  commands: [
    require('./commands/coinflip'),
    require('./commands/dice'),
    require('./commands/slots'),
    require('./commands/roulette'),
    require('./commands/blackjack'),
    require('./commands/guess'),
  ],

  async load(client) {
    const service = new MinigameService();
    client.services.set('minigames', service);
  },
};