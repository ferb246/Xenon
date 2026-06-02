const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poziom')
    .setDescription('Sprawdź swój poziom i doświadczenie')
    .addUserOption(option =>
      option.setName('uzytkownik')
        .setDescription('Użytkownik którego chcesz sprawdzić')
        .setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('uzytkownik') || interaction.user;
    const xpService = interaction.client.services.get('xp');

    const profile = await xpService.getProfile(target.id);
    const xpNeeded = xpService.xpNeededForLevel(profile.level);
    const progress = Math.min((profile.xp / xpNeeded) * 100, 100);
    const progressBar = createProgressBar(progress);

    const embed = createEmbed({
      color: colors.xp,
      title: `📊 Poziom — ${target.displayName}`,
      fields: [
        { name: 'Poziom', value: `**${profile.level}**`, inline: true },
        { name: 'XP', value: `${profile.xp} / ${xpNeeded}`, inline: true },
        { name: 'Łącznie XP', value: `${profile.totalXpEarned}`, inline: true },
        { name: 'Postęp', value: progressBar, inline: false },
      ],
      thumbnail: target.displayAvatarURL(),
    });

    await interaction.reply({ embeds: [embed] });
  },
};

function createProgressBar(percent, length = 10) {
  const filled = Math.round((percent / 100) * length);
  const empty = length - filled;
  return '`' + '█'.repeat(filled) + '░'.repeat(empty) + '`' + ` ${percent.toFixed(1)}%`;
}