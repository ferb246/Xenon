const DatabaseProvider = require('../../core/DatabaseProvider');
const { v4: uuidv4 } = require('uuid');

class AuditLogger {
  constructor(dbProvider) {
    this.db = dbProvider;
  }

  /**
   * Loguje akcję audytową.
   * @param {Object} entry
   * @param {string} entry.userId - ID użytkownika
   * @param {string} entry.action - Nazwa akcji (np. 'transfer', 'buy', 'daily')
   * @param {string} entry.details - Opis akcji
   * @param {number} [entry.goldChange] - Zmiana golda
   * @param {number} [entry.xpChange] - Zmiana XP
   * @param {string} [entry.targetId] - ID celu (np. odbiorca transferu)
   * @param {string} [entry.itemId] - ID przedmiotu
   */
  async log(entry) {
    const auditEntry = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      userId: entry.userId,
      action: entry.action,
      details: entry.details || '',
      goldChange: entry.goldChange || 0,
      xpChange: entry.xpChange || 0,
      targetId: entry.targetId || null,
      itemId: entry.itemId || null,
    };

    const current = await this.db.get('audit') || [];
    current.push(auditEntry);

    // Keep last 1000 entries
    if (current.length > 1000) {
      current.splice(0, current.length - 1000);
    }

    await this.db.set('audit', current);
    return auditEntry;
  }

  /**
   * Pobiera logi audytowe z opcjonalnym filtrowaniem.
   */
  async getLogs({ userId, action, limit = 50, offset = 0 } = {}) {
    let logs = await this.db.get('audit') || [];

    if (userId) logs = logs.filter(e => e.userId === userId);
    if (action) logs = logs.filter(e => e.action === action);

    // Sortuj od najnowszych
    logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return logs.slice(offset, offset + limit);
  }
}

module.exports = AuditLogger;