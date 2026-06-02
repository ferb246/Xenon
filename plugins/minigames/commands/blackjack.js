const { SlashCommandBuilder, MessageFlags, ButtonStyle } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { createButtons } = require('../../../shared/ui/createButtons');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('Blackjack przeciwko krupierowi')
    .addIntegerOption(option =>
      option.setName('stawka')
        .setDescription('Twoja stawka w zakładzie')
        .setRequired(true)
        .setMinValue(config.minigames.minBet)
        .setMaxValue(config.minigames.maxBet)),

  async execute(interaction) {
    const bet = interaction.options.getInteger('stawka');
    const minigameService = interaction.client.services.get('minigames');
    const economyService = interaction.client.services.get('economy');

    const remaining = minigameService.checkCooldown(interaction.user.id);
    if (remaining) {
      return interaction.reply({ content: `⏳ Poczekaj ${Math.ceil(remaining / 1000)}s.`, flags: MessageFlags.Ephemeral });
    }

    try { await economyService.removeGold(interaction.user.id, bet, 'blackjack bet'); }
    catch { return interaction.reply({ content: '❌ Niewystarczająco złota.', flags: MessageFlags.Ephemeral }); }

    const result = minigameService.blackjack(bet);
    minigameService.setCooldown(interaction.user.id);

    if (result.goldChange > 0) {
      await economyService.addGold(interaction.user.id, result.goldChange, 'blackjack win');
    } else if (result.multiplier === 1) {
      await economyService.addGold(interaction.user.id, bet, 'blackjack push');
    }

    const playerCardsStr = result.playerCards.join(' + ');
    const dealerCardsStr = result.dealerCards.join(' + ');

    let resultText;
    if (result.multiplier === 1) resultText = '🤝 REMIS — Zwrot stawki!';
    else if (result.won) resultText = result.playerSum === 21 && result.dealerSum !== 21 ? '🎉 BLACKJACK!' : '🎉 WYGRAŁEŚ!';
    else resultText = '😢 PRZEGRAŁEŚ';

    const embed = createEmbed({
      color: result.won ? colors.success : colors.error,
      title: '🃏 Blackjack',
      fields: [
        { name: '🎴 Twoje karty', value: `${playerCardsStr} = **${result.playerSum}**`, inline: true },
        { name: '🏠 Karty krupiera', value: `${dealerCardsStr} = **${result.dealerSum}**`, inline: true },
        { name: 'Wynik', value: resultText, inline: false },
        { name: 'Stawka', value: formatGold(bet), inline: true },
        { name: result.goldChange >= 0 ? 'Wygrana' : 'Strata', value: formatGold(Math.abs(result.goldChange)), inline: true },
        { name: 'XP', value: `${result.xp}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },
};