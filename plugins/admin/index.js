const AdminService = require('./services/AdminService');
const config = require('../../config/config');

module.exports = {
  name: 'admin',
  version: '1.0.0',
  commands: [
    require('./commands/audit'),
    require('./commands/setbalance'),
    require('./commands/givexp'),
    require('./commands/start'),
  ],

  async load(client) {
    const service = new AdminService(config.dataDir);
    await service.init();
    client.services.set('admin', service);
  },
};