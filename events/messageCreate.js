const channels = require('../config/channels');
const cooldownManager = require('../shared/utils/cooldowns');
const logger = require('../shared/logger/Logger');

const CHANNEL_POGADUCHY = channels.pogaduchy;
const IMAGE_CHANNELS = [channels.memsy, channels.galeria_farm].filter(Boolean);

module.exports = {
  name: 'messageCreate',
  once: false,
  async execute(message, client) {
    if (message.author.bot || !message.guild) return;

    const economyService = client.services.get('economy');
    const xpService = client.services.get('xp');
    const channelGames = client.services.get('channelgames');

    // === #POMADUCHY — nagroda za długość wiadomości ===
    if (CHANNEL_POGADUCHY && message.channelId === CHANNEL_POGADUCHY) {
      const cooldownKey = `${message.author.id}:messageReward`;
      if (cooldownManager.check(cooldownKey)) return;

      const text = message.content.trim();
      if (text.length === 0) return;

      let goldReward, xpReward;
      if (text.length <= 15) { goldReward = 1; xpReward = 1; }
      else if (text.length <= 25) { goldReward = 2; xpReward = 2; }
      else { goldReward = 3; xpReward = 3; }

      cooldownManager.set(cooldownKey, 60_000);

      try {
        await economyService.addGold(message.author.id, goldReward, 'Pogaduchy');
        await xpService.addXp(message.author.id, xpReward, 'Pogaduchy');
        logger.debug(`Reward: ${message.author.id} +${goldReward}g +${xpReward}xp (#pogaduchy)`);
        // Reakcja 🪙 za wiadomość
        await message.react('🪙').catch(() => {});
        const profile = await xpService.getProfile(message.author.id);
        if (profile) {
          const needed = xpService.xpNeededForLevel(profile.level);
          if (profile.xp >= needed) {
            await message.channel.send(`🎉 Gratulacje <@${message.author.id}>! Awansowałeś na **poziom ${profile.level}**!`);
          }
        }
      } catch (err) {
        logger.error(`Pogaduchy reward error: ${err.message}`);
      }
      return;
    }

    // === #MEMSY / #GALERIA_FARM — tylko obrazki ===
    if (IMAGE_CHANNELS.includes(message.channelId)) {
      const hasImage = message.attachments.some(a => a.contentType?.startsWith('image/'));
      const hasImageEmbed = message.embeds.some(e => e.image || e.thumbnail);

      if (!hasImage && !hasImageEmbed) {
        try {
          await message.delete();
          const warning = await message.channel.send(`❌ <@${message.author.id}>, na tym kanale można wysyłać tylko obrazki!`);
          setTimeout(() => warning.delete().catch(() => {}), 5000);
        } catch (err) {
          logger.error(`Image channel delete error: ${err.message}`);
        }
        return;
      }

      const cooldownKey = `${message.author.id}:messageReward`;
      if (cooldownManager.check(cooldownKey)) return;
      cooldownManager.set(cooldownKey, 60_000);

      try {
        await economyService.addGold(message.author.id, 5, 'Obrazek - kanał graficzny');
        await xpService.addXp(message.author.id, 5, 'Obrazek - kanał graficzny');
        await message.react('🪙').catch(() => {});
        await message.react('💰').catch(() => {});
      } catch (err) {
        logger.error(`Image channel reward error: ${err.message}`);
      }
      return;
    }

    // === KANAŁY GIER ===
    if (channelGames) {
      const handled = await channelGames.handleMessage(message, { economyService, xpService });
      if (handled) return;
    }
  },
};