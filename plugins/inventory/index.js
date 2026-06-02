const InventoryService = require('./services/InventoryService');
const config = require('../../config/config');

module.exports = {
  name: 'inventory',
  version: '1.0.0',
  commands: [
    require('./commands/inventory'),
  ],

  async load(client) {
    const service = new InventoryService(config.dataDir);
    await service.init();
    client.services.set('inventory', service);
  },
};