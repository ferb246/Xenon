/**
 * Prosty manager cooldownów w pamięci (Map).
 */
class CooldownManager {
  constructor() {
    this.cooldowns = new Map();
  }

  /**
   * Sprawdza czy użytkownik ma cooldown.
   * @param {string} key - Klucz (np. `${userId}:daily`)
   * @returns {number|null} - Pozostały czas w ms, lub null jeśli brak cooldowna
   */
  check(key) {
    const expiry = this.cooldowns.get(key);
    if (!expiry) return null;

    const remaining = expiry - Date.now();
    if (remaining <= 0) {
      this.cooldowns.delete(key);
      return null;
    }
    return remaining;
  }

  /**
   * Ustawia cooldown dla użytkownika.
   * @param {string} key - Klucz
   * @param {number} duration - Czas w ms
   */
  set(key, duration) {
    this.cooldowns.set(key, Date.now() + duration);
  }

  /**
   * Czyści wszystkie cooldowny.
   */
  clear() {
    this.cooldowns.clear();
  }
}

// Singleton
const cooldownManager = new CooldownManager();

module.exports = cooldownManager;