require('dotenv').config();
const path = require('path');

module.exports = {
  token: process.env.TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,

  dataDir: path.resolve(process.env.DATA_DIR || './data'),

  economy: {
    dailyMin: 50,
    dailyMax: 200,
    transferCooldown: 10_000, // 10s
  },

  xp: {
    messageXpMin: 10,
    messageXpMax: 25,
    xpCooldown: 60_000, // 1 minuta między XP za wiadomości
    levelMultiplier: 100, // XP needed = level * multiplier
  },

  minigames: {
    minBet: 10,
    maxBet: 10_000,
    cooldown: 5_000, // 5s między grami
  },

  logging: {
    level: 'info',
    maxFiles: '7d',
    maxSize: '10m',
  },
};