const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('orzel-reszka')
    .setDescription('Orzeł czy Reszka? Zakład o złoto')
    .addIntegerOption(option =>
      option.setName('stawka')
        .setDescription('Twoja stawka w zakładzie')
        .setRequired(true)
        .setMinValue(config.minigames.minBet)
        .setMaxValue(config.minigames.maxBet))
    .addStringOption(option =>
      option.setName('wybor')
        .setDescription('Wybierz orła czy reszkę')
        .setRequired(true)
        .addChoices(
          { name: 'Orzeł', value: 'heads' },
          { name: 'Reszka', value: 'tails' },
        )),

  async execute(interaction) {
    const bet = interaction.options.getInteger('stawka');
    const choice = interaction.options.getString('wybor');
    const minigameService = interaction.client.services.get('minigames');
    const economyService = interaction.client.services.get('economy');

    const remaining = minigameService.checkCooldown(interaction.user.id);
    if (remaining) {
      return interaction.reply({ content: `⏳ Poczekaj ${Math.ceil(remaining / 1000)}s.`, flags: MessageFlags.Ephemeral });
    }

    try {
      await economyService.removeGold(interaction.user.id, bet, 'coinflip bet');
    } catch {
      return interaction.reply({ content: '❌ Niewystarczająco złota.', flags: MessageFlags.Ephemeral });
    }

    const result = minigameService.coinflip(bet, choice);
    minigameService.setCooldown(interaction.user.id);

    const choiceName = choice === 'heads' ? 'Orzeł' : 'Reszka';
    const resultName = result.result === 'heads' ? 'Orzeł' : 'Reszka';

    if (result.won) {
      await economyService.addGold(interaction.user.id, result.goldChange, 'coinflip win');
    }

    const embed = createEmbed({
      color: result.won ? colors.success : colors.error,
      title: result.won ? '🎉 WYGRAŁEŚ!' : '😢 PRZEGRAŁEŚ',
      description: `Wypadło: **${resultName}**\nTwój wybór: **${choiceName}**`,
      fields: [
        { name: 'Stawka', value: formatGold(bet), inline: true },
        { name: result.won ? 'Wygrana' : 'Strata', value: formatGold(Math.abs(result.goldChange)), inline: true },
        { name: 'XP', value: `${result.xp}`, inline: true },
      ],
      thumbnail: interaction.user.displayAvatarURL(),
    });

    await interaction.reply({ embeds: [embed] });
  },
};