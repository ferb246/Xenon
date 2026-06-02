const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('audyt')
    .setDescription('Pokaż logi audytowe (tylko admin)')
    .addUserOption(option =>
      option.setName('uzytkownik')
        .setDescription('Opcjonalnie: filtr po użytkowniku')
        .setRequired(false))
    .addStringOption(option =>
      option.setName('akcja')
        .setDescription('Opcjonalnie: filtr po typie akcji')
        .setRequired(false)
        .addChoices(
          { name: 'Zmiana golda', value: 'gold_change' },
          { name: 'Przelew (wysłał)', value: 'transfer_out' },
          { name: 'Przelew (otrzymał)', value: 'transfer_in' },
          { name: 'Daily', value: 'daily' },
          { name: 'XP', value: 'xp_gain' },
          { name: 'Zakup', value: 'buy' },
        ))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const userId = interaction.options.getUser('uzytkownik')?.id;
    const action = interaction.options.getString('akcja');
    const adminService = interaction.client.services.get('admin');

    const logs = await adminService.getAuditLogs({ userId, action, limit: 15 });

    if (logs.length === 0) {
      return interaction.reply({ content: 'Brak logów spełniających kryteria.', flags: MessageFlags.Ephemeral });
    }

    const fields = logs.map(log => ({
      name: `${log.action} — ${new Date(log.timestamp).toLocaleString('pl-PL')}`,
      value: `<@${log.userId}> ${log.details}${log.goldChange ? `\n💰 ${log.goldChange > 0 ? '+' : ''}${log.goldChange}` : ''}${log.xpChange ? `\n⚡ ${log.xpChange} XP` : ''}`,
      inline: false,
    }));

    const embed = createEmbed({
      color: colors.admin,
      title: '📋 Logi audytowe',
      description: userId ? `Filtrowane dla <@${userId}>` : 'Ostatnie 15 wpisów',
      fields: fields.slice(0, 10),
      footer: `Łącznie: ${logs.length} wpisów`,
    });

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};