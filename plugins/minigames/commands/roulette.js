const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ruletka')
    .setDescription('Ruletka kasynowa')
    .addIntegerOption(option =>
      option.setName('stawka')
        .setDescription('Twoja stawka w zakładzie')
        .setRequired(true)
        .setMinValue(config.minigames.minBet)
        .setMaxValue(config.minigames.maxBet))
    .addStringOption(option =>
      option.setName('zaklad')
        .setDescription('Wybierz rodzaj zakładu')
        .setRequired(true)
        .addChoices(
          { name: '🔴 Czerwony (x2)', value: 'red' },
          { name: '⚫ Czarny (x2)', value: 'black' },
          { name: '🟢 Zielony/Zero (x14)', value: 'green' },
          { name: 'Parzysty (x2)', value: 'even' },
          { name: 'Nieparzysty (x2)', value: 'odd' },
          { name: 'Niski 1-18 (x2)', value: 'low' },
          { name: 'Wysoki 19-36 (x2)', value: 'high' },
          { name: 'Tuzin 1-12 (x3)', value: 'dozen1' },
          { name: 'Tuzin 13-24 (x3)', value: 'dozen2' },
          { name: 'Tuzin 25-36 (x3)', value: 'dozen3' },
        )),

  async execute(interaction) {
    const bet = interaction.options.getInteger('stawka');
    const choice = interaction.options.getString('zaklad');
    const minigameService = interaction.client.services.get('minigames');
    const economyService = interaction.client.services.get('economy');

    const remaining = minigameService.checkCooldown(interaction.user.id);
    if (remaining) {
      return interaction.reply({ content: `⏳ Poczekaj ${Math.ceil(remaining / 1000)}s.`, flags: MessageFlags.Ephemeral });
    }

    try { await economyService.removeGold(interaction.user.id, bet, 'ruletka bet'); }
    catch { return interaction.reply({ content: '❌ Niewystarczająco złota.', flags: MessageFlags.Ephemeral }); }

    const result = minigameService.roulette(bet, choice);
    minigameService.setCooldown(interaction.user.id);

    if (result.won) {
      await economyService.addGold(interaction.user.id, result.goldChange, 'ruletka win');
    }

    const choiceNames = {
      red: '🔴 Czerwony', black: '⚫ Czarny', green: '🟢 Zielony',
      even: 'Parzysty', odd: 'Nieparzysty', low: 'Niski (1-18)', high: 'Wysoki (19-36)',
      dozen1: 'Tuzin 1-12', dozen2: 'Tuzin 13-24', dozen3: 'Tuzin 25-36',
    };

    const embed = createEmbed({
      color: result.won ? colors.success : colors.error,
      title: `🎡 Wynik: **${result.result}** (${result.color})`,
      description: result.won ? '🎉 WYGRAŁEŚ!' : '😢 PRZEGRAŁEŚ',
      fields: [
        { name: 'Twój zakład', value: choiceNames[choice], inline: true },
        { name: 'Stawka', value: formatGold(bet), inline: true },
        { name: result.won ? `Wygrana (x${result.multiplier})` : 'Strata', value: formatGold(Math.abs(result.goldChange)), inline: true },
        { name: 'XP', value: `${result.xp}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },
};