const ShopService = require('./services/ShopService');
const InventoryService = require('../../plugins/inventory/services/InventoryService');
const EconomyService = require('../../plugins/economy/services/EconomyService');
const config = require('../../config/config');
const logger = require('../../shared/logger/Logger');
const createEmbed = require('../../shared/ui/createEmbed');
const { formatGold } = require('../../shared/utils/formatters');
const colors = require('../../config/colors');

module.exports = {
  name: 'shop',
  version: '1.0.0',
  commands: [
    require('./commands/shop'),
  ],

  async load(client) {
    const service = new ShopService(config.dataDir);
    await service.init();
    client.services.set('shop', service);
  },

  async handleButton(interaction) {
    const [prefix, action, itemId] = interaction.customId.split(':');

    if (action === 'confirm') {
      const shopService = interaction.client.services.get('shop');
      const inventoryService = interaction.client.services.get('inventory');
      const economyService = interaction.client.services.get('economy');

      const item = await shopService.getItem(itemId);
      if (!item) {
        return interaction.update({ content: '❌ Ten przedmiot nie istnieje.', embeds: [], components: [] });
      }

      try {
        await economyService.removeGold(interaction.user.id, item.price, `Kupno: ${item.name}`);
        await inventoryService.addItem(interaction.user.id, item);

        const successEmbed = createEmbed({
          color: colors.success,
          title: '✅ Zakup udany!',
          description: `Kupiłeś **${item.name}** za **${formatGold(item.price)}**.`,
        });

        await interaction.update({ embeds: [successEmbed], components: [] });
        logger.info(`Shop: ${interaction.user.id} bought ${item.id} for ${item.price}`);
      } catch (err) {
        await interaction.update({
          content: `❌ ${err.message}`,
          embeds: [],
          components: [],
        });
      }
    }

    if (action === 'cancel') {
      const cancelEmbed = createEmbed({
        color: colors.error,
        title: '❌ Zakup anulowany',
        description: 'Transakcja została anulowana.',
      });
      await interaction.update({ embeds: [cancelEmbed], components: [] });
    }
  },
};