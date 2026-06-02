const channels = require('../config/channels');
const logger = require('../shared/logger/Logger');

const IMAGE_CHANNELS = [channels.memsy, channels.galeria_farm].filter(Boolean);

module.exports = {
  name: 'messageReactionAdd',
  once: false,
  async execute(reaction, user, client) {
    if (user.bot) return;

    if (reaction.partial) {
      try {
        await reaction.fetch();
      } catch {
        return;
      }
    }

    const message = reaction.message;
    if (!message.guild) return;

    const economyService = client.services.get('economy');
    const xpService = client.services.get('xp');
    if (!economyService || !xpService) return;

    if (message.author.id === user.id) return;

    const channelId = message.channelId;

    // === #memsy / #galeria_farm — 15 XP dla autora za reakcję ===
    if (IMAGE_CHANNELS.includes(channelId)) {
      try {
        await xpService.addXp(message.author.id, 15, 'Reakcja na obrazek');
        logger.debug(`Reaction: ${user.id} → ${message.author.id}'s image → +15xp`);
      } catch (err) {
        logger.error(`Image channel reaction error: ${err.message}`);
      }
      return;
    }

    // === Reszta kanałów — 5 XP dla autora za reakcję ===
    try {
      await xpService.addXp(message.author.id, 5, 'Reakcja na wiadomość');
      logger.debug(`Reaction: ${user.id} → ${message.author.id}'s message → +5xp`);
    } catch (err) {
      logger.error(`Reaction reward error: ${err.message}`);
    }
  },
};
