const JSONProvider = require('../../../core/providers/JSONProvider');
const AuditLogger = require('../../../shared/logger/AuditLogger');

/**
 * Kategorie sklepu z przedmiotami.
 * W przyszłości można przenieść do JSON/bazy dla dynamicznego zarządzania.
 */
const DEFAULT_ITEMS = [
  { id: 'lucky_amulet', name: '🍀 Szczęśliwy Amulet', description: 'Zwiększa szansę w minigrach o 5%', price: 500, type: 'booster', category: 'boosters' },
  { id: 'xp_boost', name: '⚡ XP Boost', description: 'Podwaja XP na 30 minut', price: 300, type: 'booster', category: 'boosters' },
  { id: 'gold_ring', name: '💍 Złoty Pierścień', description: 'Symbol statusu, +10 gold/h passive', price: 1000, type: 'permanent', category: 'cosmetics' },
  { id: 'fishing_rod', name: '🎣 Wędka', description: 'Pozwala łowić ryby (minigra)', price: 200, type: 'tool', category: 'tools' },
  { id: 'pickaxe', name: '⛏️ Kilof', description: 'Pozwala kopać w kopalni (minigra)', price: 350, type: 'tool', category: 'tools' },
  { id: 'lucky_coin', name: '🪙 Moneta Szczęścia', description: 'Gwarantuje wygraną w coinflip (jednorazowe)', price: 150, type: 'consumable', category: 'consumables' },
  { id: 'health_potion', name: '❤️ Mikstura Zdrowia', description: 'Przywraca zdrowie w blackjacku', price: 100, type: 'consumable', category: 'consumables' },
  { id: 'mystery_box', name: '🎁 Tajemnicza Skrzynia', description: 'Zawiera losowy przedmiot!', price: 250, type: 'lootbox', category: 'specials' },
];

class ShopService {
  constructor(dataDir) {
    this.db = new JSONProvider('shop_items', dataDir);
    this.audit = new AuditLogger(new JSONProvider('audit', dataDir));
  }

  async init() {
    await this.db.init();
    await this.audit.db.init();

    // Inicjalizacja domyślnych przedmiotów jeśli nie istnieją
    const existing = await this.db.getAll();
    if (Object.keys(existing).length === 0) {
      for (const item of DEFAULT_ITEMS) {
        await this.db.set(item.id, item);
      }
    }
  }

  /**
   * Pobiera wszystkie przedmioty w sklepie.
   */
  async getAllItems() {
    const all = await this.db.getAll();
    return Object.values(all);
  }

  /**
   * Pobiera przedmioty wg kategorii.
   */
  async getItemsByCategory(category) {
    const all = await this.getAllItems();
    return all.filter(item => item.category === category);
  }

  /**
   * Pobiera kategorie.
   */
  async getCategories() {
    const all = await this.getAllItems();
    const cats = [...new Set(all.map(item => item.category))];
    return cats.map(c => ({
      id: c,
      name: c.charAt(0).toUpperCase() + c.slice(1),
      items: all.filter(i => i.category === c).length,
    }));
  }

  /**
   * Pobiera pojedynczy przedmiot.
   */
  async getItem(itemId) {
    return this.db.get(itemId);
  }

  /**
   * Zapisuje przedmiot (admin).
   */
  async setItem(itemData) {
    await this.db.set(itemData.id, itemData);
    return itemData;
  }
}

module.exports = ShopService;