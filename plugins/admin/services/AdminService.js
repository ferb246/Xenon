const AuditLogger = require('../../../shared/logger/AuditLogger');
const JSONProvider = require('../../../core/providers/JSONProvider');
const logger = require('../../../shared/logger/Logger');

class AdminService {
  constructor(dataDir) {
    this.audit = new AuditLogger(new JSONProvider('audit', dataDir));
  }

  async init() {
    await this.audit.db.init();
  }

  /**
   * Pobiera logi audytowe z opcjonalnym filtrowaniem.
   */
  async getAuditLogs({ userId, action, limit = 50, offset = 0 } = {}) {
    return this.audit.getLogs({ userId, action, limit, offset });
  }

  /**
   * Resetuje profil użytkownika w danej kolekcji.
   */
  async resetProfile(dbProvider, userId) {
    await dbProvider.delete(userId);
    logger.info(`Admin: Reset profile for ${userId}`);
  }
}

module.exports = AdminService;