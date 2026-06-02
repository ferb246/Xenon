const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('automaty')
    .setDescription('Automaty hazardowe 3x3')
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

    try { await economyService.removeGold(interaction.user.id, bet, 'automaty bet'); }
    catch { return interaction.reply({ content: '❌ Niewystarczająco złota.', flags: MessageFlags.Ephemeral }); }

    const result = minigameService.slots(bet);
    minigameService.setCooldown(interaction.user.id);

    if (result.won) {
      await economyService.addGold(interaction.user.id, result.goldChange, 'automaty win');
    }

    const gridDisplay = result.grid.map(row => row.join(' | ')).join('\n─────────────\n');

    const embed = createEmbed({
      color: result.won ? colors.success : colors.error,
      title: '🎰 Automaty',
      description: `\`\`\`${gridDisplay}\`\`\``,
      fields: [
        { name: 'Stawka', value: formatGold(bet), inline: true },
        { name: result.won ? 'Wygrana' : 'Strata', value: formatGold(Math.abs(result.goldChange)), inline: true },
        { name: 'XP', value: `${result.xp}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },
};