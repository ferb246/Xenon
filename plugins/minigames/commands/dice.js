const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kostki')
    .setDescription('Rzut dwiema kostkami (2-12)')
    .addIntegerOption(option =>
      option.setName('stawka')
        .setDescription('Twoja stawka w zakładzie')
        .setRequired(true)
        .setMinValue(config.minigames.minBet)
        .setMaxValue(config.minigames.maxBet))
    .addStringOption(option =>
      option.setName('typ')
        .setDescription('Wybierz typ zakładu')
        .setRequired(true)
        .addChoices(
          { name: 'Poniżej 7 (x2)', value: 'under7' },
          { name: 'Powyżej 7 (x2)', value: 'over7' },
          { name: 'Dokładnie 7 (x5)', value: '7' },
          { name: 'Dokładnie 2 (x10)', value: '2' },
          { name: 'Dokładnie 12 (x10)', value: '12' },
        )),

  async execute(interaction) {
    const bet = interaction.options.getInteger('stawka');
    const prediction = interaction.options.getString('typ');
    const minigameService = interaction.client.services.get('minigames');
    const economyService = interaction.client.services.get('economy');

    const remaining = minigameService.checkCooldown(interaction.user.id);
    if (remaining) {
      return interaction.reply({ content: `⏳ Poczekaj ${Math.ceil(remaining / 1000)}s.`, flags: MessageFlags.Ephemeral });
    }

    try { await economyService.removeGold(interaction.user.id, bet, 'kostki bet'); }
    catch { return interaction.reply({ content: '❌ Niewystarczająco złota.', flags: MessageFlags.Ephemeral }); }

    const result = minigameService.dice(bet, prediction);
    minigameService.setCooldown(interaction.user.id);

    if (result.won) {
      await economyService.addGold(interaction.user.id, result.goldChange, 'kostki win');
    }

    const predNames = { under7: 'Poniżej 7', over7: 'Powyżej 7', '7': 'Dokładnie 7', '2': 'Dokładnie 2', '12': 'Dokładnie 12' };

    const embed = createEmbed({
      color: result.won ? colors.success : colors.error,
      title: `🎲 ${result.roll1} + ${result.roll2} = **${result.sum}**`,
      description: result.won ? '🎉 WYGRAŁEŚ!' : '😢 PRZEGRAŁEŚ',
      fields: [
        { name: 'Twój typ', value: predNames[prediction], inline: true },
        { name: 'Stawka', value: formatGold(bet), inline: true },
        { name: result.won ? `Wygrana (x${result.multiplier})` : 'Strata', value: formatGold(Math.abs(result.goldChange)), inline: true },
        { name: 'XP', value: `${result.xp}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },
};