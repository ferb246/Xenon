const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('daj-xp')
    .setDescription('Dodaj punkty doświadczenia użytkownikowi (admin)')
    .addUserOption(option =>
      option.setName('uzytkownik')
        .setDescription('Wybierz użytkownika')
        .setRequired(true))
    .addIntegerOption(option =>
      option.setName('ilosc')
        .setDescription('Ilość punktów doświadczenia')
        .setRequired(true)
        .setMinValue(1))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const target = interaction.options.getUser('uzytkownik');
    const amount = interaction.options.getInteger('ilosc');
    const xpService = interaction.client.services.get('xp');

    const { profile, leveledUp, newLevel } = await xpService.addXp(target.id, amount, 'Admin daj-xp');

    const embed = createEmbed({
      color: colors.admin,
      title: '⚡ Dodano XP',
      description: `Dodano **${amount} XP** dla <@${target.id}>`,
      fields: [
        { name: 'Nowy poziom', value: leveledUp ? `**${newLevel}** 🎉` : `${profile.level}`, inline: true },
        { name: 'Aktualne XP', value: `${profile.xp}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};