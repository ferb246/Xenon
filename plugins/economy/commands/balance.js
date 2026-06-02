const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Sprawdź stan swojego portfela')
    .addUserOption(option =>
      option.setName('uzytkownik')
        .setDescription('Użytkownik którego chcesz sprawdzić')
        .setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('uzytkownik') || interaction.user;
    const economyService = interaction.client.services.get('economy');

    const profile = await economyService.getProfile(target.id);

    const embed = createEmbed({
      color: colors.economy,
      title: `💰 Portfel — ${target.displayName}`,
      fields: [
        { name: 'Złoto', value: formatGold(profile.gold), inline: true },
        { name: 'Łącznie zarobione', value: formatGold(profile.totalEarned), inline: true },
        { name: 'Łącznie wydane', value: formatGold(profile.totalSpent), inline: true },
      ],
      thumbnail: target.displayAvatarURL(),
    });

    await interaction.reply({ embeds: [embed] });
  },
};