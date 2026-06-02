const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('zgadnij')
    .setDescription('Zgadnij wylosowaną liczbę (1-100)')
    .addIntegerOption(option =>
      option.setName('stawka')
        .setDescription('Twoja stawka w zakładzie')
        .setRequired(true)
        .setMinValue(config.minigames.minBet)
        .setMaxValue(config.minigames.maxBet))
    .addIntegerOption(option =>
      option.setName('liczba')
        .setDescription('Wpisz swoją liczbę (1-100)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)),

  async execute(interaction) {
    const bet = interaction.options.getInteger('stawka');
    const guess = interaction.options.getInteger('liczba');
    const minigameService = interaction.client.services.get('minigames');
    const economyService = interaction.client.services.get('economy');

    const remaining = minigameService.checkCooldown(interaction.user.id);
    if (remaining) {
      return interaction.reply({ content: `⏳ Poczekaj ${Math.ceil(remaining / 1000)}s.`, flags: MessageFlags.Ephemeral });
    }

    try { await economyService.removeGold(interaction.user.id, bet, 'zgadnij bet'); }
    catch { return interaction.reply({ content: '❌ Niewystarczająco złota.', flags: MessageFlags.Ephemeral }); }

    const result = minigameService.guess(bet, guess);
    minigameService.setCooldown(interaction.user.id);

    if (result.won) {
      await economyService.addGold(interaction.user.id, result.goldChange, 'zgadnij win');
    }

    let diffText;
    if (result.diff === 0) diffText = '🎯 TRAFIONY! (x10)';
    else if (result.diff <= 5) diffText = `🔥 Blisko! (różnica ${result.diff}, x5)`;
    else if (result.diff <= 15) diffText = `👍 Całkiem blisko (różnica ${result.diff}, x3)`;
    else if (result.diff <= 30) diffText = `👌 Nieźle (różnica ${result.diff}, x1.5)`;
    else diffText = `❌ Daleko (różnica ${result.diff})`;

    const embed = createEmbed({
      color: result.won ? colors.success : colors.error,
      title: '🔢 Zgadnij liczbę',
      fields: [
        { name: 'Wylosowana liczba', value: `**${result.secret}**`, inline: true },
        { name: 'Twój typ', value: `${result.guess}`, inline: true },
        { name: 'Rezultat', value: diffText, inline: false },
        { name: 'Stawka', value: formatGold(bet), inline: true },
        { name: result.won ? 'Wygrana' : 'Strata', value: formatGold(Math.abs(result.goldChange)), inline: true },
        { name: 'XP', value: `${result.xp}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },
};