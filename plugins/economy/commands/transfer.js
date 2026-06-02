const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');
const cooldownManager = require('../../../shared/utils/cooldowns');
const config = require('../../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('przelew')
    .setDescription('Przelej złoto innemu użytkownikowi')
    .addUserOption(option =>
      option.setName('odbiorca')
        .setDescription('Odbiorca przelewu')
        .setRequired(true))
    .addIntegerOption(option =>
      option.setName('kwota')
        .setDescription('Ilość złota do przelania')
        .setRequired(true)
        .setMinValue(1)),

  async execute(interaction) {
    const target = interaction.options.getUser('odbiorca');
    const amount = interaction.options.getInteger('kwota');
    const economyService = interaction.client.services.get('economy');

    const cooldownKey = `${interaction.user.id}:transfer`;
    const remaining = cooldownManager.check(cooldownKey);
    if (remaining) {
      return interaction.reply({
        content: `⏳ Musisz poczekać ${Math.ceil(remaining / 1000)}s przed kolejnym przelewem.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (target.bot) {
      return interaction.reply({ content: '❌ Nie możesz przelać botowi.', flags: MessageFlags.Ephemeral });
    }

    try {
      const { fromProfile, toProfile } = await economyService.transfer(
        interaction.user.id,
        target.id,
        amount,
      );

      cooldownManager.set(cooldownKey, config.economy.transferCooldown);

      const embed = createEmbed({
        color: colors.success,
        title: '✅ Przelew wykonany',
        description: `Przelano **${formatGold(amount)}** do ${target.toString()}`,
        fields: [
          { name: 'Twój portfel', value: formatGold(fromProfile.gold), inline: true },
          { name: `Portfel ${target.displayName}`, value: formatGold(toProfile.gold), inline: true },
        ],
        thumbnail: interaction.user.displayAvatarURL(),
      });

      await interaction.reply({ embeds: [embed] });
    } catch (err) {
      await interaction.reply({ content: `❌ ${err.message}`, flags: MessageFlags.Ephemeral });
    }
  },
};