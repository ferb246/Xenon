const JSONProvider = require('../../../core/providers/JSONProvider');
const { v4: uuidv4 } = require('uuid');
const logger = require('../../../shared/logger/Logger');

class InventoryService {
  constructor(dataDir) {
    this.db = new JSONProvider('inventory', dataDir);
  }

  async init() {
    await this.db.init();
  }

  /**
   * Pobiera inventory użytkownika.
   */
  async getInventory(userId) {
    const inv = await this.db.get(userId);
    if (inv) return inv;

    const newInv = {
      userId,
      items: [],
      updatedAt: new Date().toISOString(),
    };
    await this.db.set(userId, newInv);
    return newInv;
  }

  /**
   * Dodaje przedmiot do inventory.
   */
  async addItem(userId, item) {
    const inv = await this.getInventory(userId);
    inv.items.push({
      instanceId: uuidv4(),
      itemId: item.id,
      name: item.name,
      type: item.type,
      category: item.category,
      acquiredAt: new Date().toISOString(),
    });
    inv.updatedAt = new Date().toISOString();
    await this.db.set(userId, inv);
    logger.debug(`Inventory: ${userId} received ${item.id}`);
    return inv;
  }

  /**
   * Usuwa przedmiot z inventory po instanceId.
   */
  async removeItem(userId, instanceId) {
    const inv = await this.getInventory(userId);
    const index = inv.items.findIndex(i => i.instanceId === instanceId);
    if (index === -1) throw new Error('Przedmiot nie znaleziony w ekwipunku.');
    const removed = inv.items.splice(index, 1)[0];
    inv.updatedAt = new Date().toISOString();
    await this.db.set(userId, inv);
    logger.debug(`Inventory: ${userId} removed ${removed.itemId}`);
    return removed;
  }

  /**
   * Sprawdza czy użytkownik ma dany przedmiot.
   */
  async hasItem(userId, itemId) {
    const inv = await this.getInventory(userId);
    return inv.items.some(i => i.itemId === itemId);
  }

  /**
   * Liczy ile sztuk danego przedmiotu ma użytkownik.
   */
  async countItem(userId, itemId) {
    const inv = await this.getInventory(userId);
    return inv.items.filter(i => i.itemId === itemId).length;
  }
}

module.exports = InventoryService;