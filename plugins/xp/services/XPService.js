const JSONProvider = require('../../../core/providers/JSONProvider');
const AuditLogger = require('../../../shared/logger/AuditLogger');
const config = require('../../../config/config');
const logger = require('../../../shared/logger/Logger');

class XPService {
  constructor(dataDir) {
    this.db = new JSONProvider('xp', dataDir);
    this.audit = new AuditLogger(new JSONProvider('audit', dataDir));
  }

  async init() {
    await this.db.init();
    await this.audit.db.init();
  }

  /**
   * Pobiera profil XP użytkownika, tworzy jeśli nie istnieje.
   */
  async getProfile(userId) {
    const profile = await this.db.get(userId);
    if (profile) return profile;

    const newProfile = {
      userId,
      xp: 0,
      level: 1,
      totalXpEarned: 0,
      lastMessageXp: null,
      createdAt: new Date().toISOString(),
    };
    await this.db.set(userId, newProfile);
    return newProfile;
  }

  /**
   * Oblicza XP potrzebne do osiągnięcia danego poziomu.
   */
  xpNeededForLevel(level) {
    return level * config.xp.levelMultiplier;
  }

  /**
   * Dodaje XP użytkownikowi, awansuje jeśli potrzeba.
   * @returns {{ profile, leveledUp, newLevel }}
   */
  async addXp(userId, amount, reason = '') {
    const profile = await this.getProfile(userId);
    profile.xp += amount;
    profile.totalXpEarned += amount;

    let leveledUp = false;
    let newLevel = profile.level;

    // Sprawdź czy awansuje
    while (profile.xp >= this.xpNeededForLevel(newLevel)) {
      profile.xp -= this.xpNeededForLevel(newLevel);
      newLevel++;
      leveledUp = true;
    }

    profile.level = newLevel;
    await this.db.set(userId, profile);

    await this.audit.log({
      userId,
      action: 'xp_gain',
      details: `${amount} XP — ${reason}`,
      xpChange: amount,
    });

    logger.debug(`XP: ${userId} +${amount} XP (${reason})`);

    return { profile, leveledUp, newLevel };
  }

  /**
   * Zwraca leaderboard XP.
   */
  async getLeaderboard(limit = 10) {
    const all = await this.db.getAll();
    const sorted = Object.values(all)
      .sort((a, b) => (b.level - a.level) || (b.totalXpEarned - a.totalXpEarned))
      .slice(0, limit);

    return sorted;
  }
}

module.exports = XPService;