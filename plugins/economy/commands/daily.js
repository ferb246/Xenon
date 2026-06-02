const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nagroda-dzienna')
    .setDescription('Odbierz swoją dzienną nagrodę'),

  async execute(interaction) {
    const economyService = interaction.client.services.get('economy');

    try {
      const { profile, reward } = await economyService.claimDaily(interaction.user.id);

      const embed = createEmbed({
        color: colors.economy,
        title: '🎁 Dzienna nagroda',
        description: `Otrzymałeś **${formatGold(reward)}**!`,
        fields: [
          { name: 'Stan portfela', value: formatGold(profile.gold), inline: true },
        ],
        thumbnail: interaction.user.displayAvatarURL(),
      });

      await interaction.reply({ embeds: [embed] });
    } catch (err) {
      await interaction.reply({ content: `❌ ${err.message}`, flags: MessageFlags.Ephemeral });
    }
  },
};