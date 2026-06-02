const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const JSONProvider = require('../../../core/providers/JSONProvider');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ustaw-balans')
    .setDescription('Ustaw ilość złota użytkownikowi (admin)')
    .addUserOption(option =>
      option.setName('uzytkownik')
        .setDescription('Wybierz użytkownika')
        .setRequired(true))
    .addIntegerOption(option =>
      option.setName('kwota')
        .setDescription('Nowa ilość złota na koncie')
        .setRequired(true)
        .setMinValue(0))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const target = interaction.options.getUser('uzytkownik');
    const amount = interaction.options.getInteger('kwota');
    const economyService = interaction.client.services.get('economy');

    const profile = await economyService.getProfile(target.id);
    profile.gold = amount;
    const db = new JSONProvider('economy', config.dataDir);
    await db.init();
    await db.set(target.id, profile);

    const embed = createEmbed({
      color: colors.admin,
      title: '💰 Zmiana balansu',
      description: `Ustawiono balans <@${target.id}> na **${formatGold(amount)}**`,
    });

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};