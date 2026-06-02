const { SlashCommandBuilder } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ranking')
    .setDescription('Top 10 najbogatszych użytkowników'),

  async execute(interaction) {
    const economyService = interaction.client.services.get('economy');
    const leaderboard = await economyService.getLeaderboard(10);

    if (leaderboard.length === 0) {
      return interaction.reply({ content: 'Brak danych do wyświetlenia.', flags: require('discord.js').MessageFlags.Ephemeral });
    }

    const fields = leaderboard.map((entry, index) => {
      const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`;
      return {
        name: `${medal} <@${entry.userId}>`,
        value: formatGold(entry.gold),
        inline: false,
      };
    });

    const embed = createEmbed({
      color: colors.economy,
      title: '🏆 Ranking — Najbogatsi',
      fields,
      footer: 'Xenon Economy • Ranking',
    });

    await interaction.reply({ embeds: [embed] });
  },
};