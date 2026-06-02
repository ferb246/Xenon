const JSONProvider = require('../../../core/providers/JSONProvider');
const config = require('../../../config/config');
const AuditLogger = require('../../../shared/logger/AuditLogger');
const logger = require('../../../shared/logger/Logger');

class EconomyService {
  constructor(dataDir) {
    this.db = new JSONProvider('economy', dataDir);
    this.audit = new AuditLogger(new JSONProvider('audit', dataDir));
  }

  async init() {
    await this.db.init();
    await this.audit.db.init();
  }

  /**
   * Pobiera profil ekonomiczny użytkownika, tworzy jeśli nie istnieje.
   */
  async getProfile(userId) {
    const profile = await this.db.get(userId);
    if (profile) return profile;

    const newProfile = {
      userId,
      gold: 0,
      totalEarned: 0,
      totalSpent: 0,
      lastDaily: null,
      createdAt: new Date().toISOString(),
    };
    await this.db.set(userId, newProfile);
    return newProfile;
  }

  /**
   * Dodaje golda użytkownikowi.
   */
  async addGold(userId, amount, reason = '') {
    const profile = await this.getProfile(userId);
    profile.gold += amount;
    profile.totalEarned += amount > 0 ? amount : 0;
    profile.totalSpent += amount < 0 ? Math.abs(amount) : 0;
    await this.db.set(userId, profile);

    await this.audit.log({
      userId,
      action: 'gold_change',
      details: `${amount > 0 ? '+' : ''}${amount} gold — ${reason}`,
      goldChange: amount,
    });

    logger.debug(`Economy: ${userId} gold ${amount > 0 ? '+' : ''}${amount} (${reason})`);
    return profile;
  }

  /**
   * Odejmuje golda (wymaga wystarczającej ilości).
   */
  async removeGold(userId, amount, reason = '') {
    const profile = await this.getProfile(userId);
    if (profile.gold < amount) {
      throw new Error('Niewystarczająca ilość złota.');
    }
    return this.addGold(userId, -amount, reason);
  }

  /**
   * Transfer golda między użytkownikami.
   */
  async transfer(fromId, toId, amount) {
    if (fromId === toId) throw new Error('Nie możesz przelać samemu sobie.');
    if (amount <= 0) throw new Error('Kwota musi być dodatnia.');

    const fromProfile = await this.getProfile(fromId);
    if (fromProfile.gold < amount) {
      throw new Error('Niewystarczająca ilość złota.');
    }

    // Odejmij od nadawcy
    fromProfile.gold -= amount;
    fromProfile.totalSpent += amount;
    await this.db.set(fromId, fromProfile);

    // Dodaj do odbiorcy
    const toProfile = await this.getProfile(toId);
    toProfile.gold += amount;
    toProfile.totalEarned += amount;
    await this.db.set(toId, toProfile);

    // Audit
    await this.audit.log({
      userId: fromId,
      action: 'transfer_out',
      details: `Przelew ${amount} gold → ${toId}`,
      goldChange: -amount,
      targetId: toId,
    });
    await this.audit.log({
      userId: toId,
      action: 'transfer_in',
      details: `Otrzymano ${amount} gold od ${fromId}`,
      goldChange: amount,
      targetId: fromId,
    });

    logger.debug(`Economy: Transfer ${amount} from ${fromId} to ${toId}`);
    return { fromProfile, toProfile };
  }

  /**
   * Daily reward.
   */
  async claimDaily(userId) {
    const profile = await this.getProfile(userId);
    const now = Date.now();

    if (profile.lastDaily) {
      const nextDaily = profile.lastDaily + 24 * 60 * 60 * 1000;
      if (now < nextDaily) {
        const remaining = nextDaily - now;
        throw new Error(`Daily odbierzesz za ${Math.ceil(remaining / 1000 / 60)} minut.`);
      }
    }

    const reward = Math.floor(
      Math.random() * (config.economy.dailyMax - config.economy.dailyMin + 1) + config.economy.dailyMin,
    );

    profile.gold += reward;
    profile.totalEarned += reward;
    profile.lastDaily = now;
    await this.db.set(userId, profile);

    await this.audit.log({
      userId,
      action: 'daily',
      details: `Daily reward: ${reward} gold`,
      goldChange: reward,
    });

    return { profile, reward };
  }

  /**
   * Zwraca leaderboard (top 10 najbogatszych).
   */
  async getLeaderboard(limit = 10) {
    const all = await this.db.getAll();
    const sorted = Object.values(all)
      .sort((a, b) => b.gold - a.gold)
      .slice(0, limit);

    return sorted;
  }
}

module.exports = EconomyService;