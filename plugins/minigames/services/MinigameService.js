const config = require('../../../config/config');
const { coinflip } = require('../games/coinflip');
const { dice } = require('../games/dice');
const { slots } = require('../games/slots');
const { roulette } = require('../games/roulette');
const { blackjack } = require('../games/blackjack');
const { guess } = require('../games/guess');

class MinigameService {
  constructor() {
    this.cooldowns = new Map();
  }

  checkCooldown(userId) {
    const key = `${userId}:minigame`;
    const expiry = this.cooldowns.get(key);
    if (!expiry) return null;
    const remaining = expiry - Date.now();
    if (remaining <= 0) {
      this.cooldowns.delete(key);
      return null;
    }
    return remaining;
  }

  setCooldown(userId) {
    this.cooldowns.set(`${userId}:minigame`, Date.now() + config.minigames.cooldown);
  }

  // === Delegowanie do osobnych modułów gier ===

  coinflip(bet, choice) {
    return coinflip(bet, choice);
  }

  dice(bet, prediction) {
    return dice(bet, prediction);
  }

  slots(bet) {
    return slots(bet);
  }

  roulette(bet, choice, number = null) {
    return roulette(bet, choice, number);
  }

  blackjack(bet) {
    return blackjack(bet);
  }

  guess(bet, playerGuess) {
    return guess(bet, playerGuess);
  }
}

module.exports = MinigameService;