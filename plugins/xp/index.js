const XPService = require('./services/XPService');
const config = require('../../config/config');

module.exports = {
  name: 'xp',
  version: '1.0.0',
  commands: [
    require('./commands/rank'),
  ],

  async load(client) {
    const service = new XPService(config.dataDir);
    await service.init();
    client.services.set('xp', service);
  },
};