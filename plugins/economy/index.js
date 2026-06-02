const EconomyService = require('./services/EconomyService');
const config = require('../../config/config');

module.exports = {
  name: 'economy',
  version: '1.0.0',
  commands: [
    require('./commands/balance'),
    require('./commands/transfer'),
    require('./commands/daily'),
    require('./commands/leaderboard'),
  ],

  async load(client) {
    const service = new EconomyService(config.dataDir);
    await service.init();
    client.services.set('economy', service);
  },
};