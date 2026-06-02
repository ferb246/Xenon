const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('start')
    .setDescription('🏠 Panel startowy bota — przyciski do wszystkich funkcji (admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const embed = createEmbed({
      color: colors.primary,
      title: '🏠 Xenon Bot — Panel Główny',
      description: [
        'Witaj w **Xenon Economy Bot**!',
        '',
        'Użyj przycisków poniżej aby szybko przejść do wybranych funkcji.',
        'Pamiętaj, że niektóre komendy wymagają odpowiednich kanałów!',
      ].join('\n'),
      fields: [
        { name: '💰 Ekonomia', value: 'Sprawdź portfel, przelewy, nagrody', inline: true },
        { name: '📊 Poziomy', value: 'Sprawdź swój poziom i XP', inline: true },
        { name: '🏪 Sklep', value: 'Kupuj przedmioty za złoto', inline: true },
        { name: '📦 Ekwipunek', value: 'Zobacz swoje przedmioty', inline: true },
        { name: '🎮 Minigry', value: '6 gier — orzeł/reszka, kostki, automaty, ruletka, blackjack, zgadnij', inline: true },
        { name: '🏆 Ranking', value: 'Top 10 najbogatszych', inline: true },
      ],
      footer: 'Xenon Economy Bot • Panel Admina',
    });

    // Wiersz 1 — Ekonomia i XP
    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('start:balance')
        .setLabel('💰 Portfel')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('💰'),
      new ButtonBuilder()
        .setCustomId('start:przelew')
        .setLabel('💸 Przelew')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('💸'),
      new ButtonBuilder()
        .setCustomId('start:dzienna')
        .setLabel('🎁 Nagroda Dzienna')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('🎁'),
      new ButtonBuilder()
        .setCustomId('start:poziom')
        .setLabel('📊 Poziom')
        .setStyle(ButtonStyle.Success)
        .setEmoji('📊'),
      new ButtonBuilder()
        .setCustomId('start:ranking')
        .setLabel('🏆 Ranking')
        .setStyle(ButtonStyle.Success)
        .setEmoji('🏆'),
    );

    // Wiersz 2 — Sklep i Ekwipunek
    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('start:sklep')
        .setLabel('🏪 Sklep')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('🏪'),
      new ButtonBuilder()
        .setCustomId('start:ekwipunek')
        .setLabel('📦 Ekwipunek')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('📦'),
      new ButtonBuilder()
        .setCustomId('start:minigry')
        .setLabel('🎮 Minigry')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('🎮'),
      new ButtonBuilder()
        .setCustomId('start:audyt')
        .setLabel('📋 Audyt')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('📋'),
    );

    const reply = await interaction.reply({
      embeds: [embed],
      components: [row1, row2],
      fetchReply: true,
    });

    // Collector do obsługi przycisków
    const collector = reply.createMessageComponentCollector({
      time: 120_000,
      filter: i => i.user.id === interaction.user.id,
    });

    collector.on('collect', async (i) => {
      const action = i.customId.split(':')[1];

      // Zbieramy odpowiednie serwisy
      const economy = interaction.client.services.get('economy');
      const xp = interaction.client.services.get('xp');
      const inventory = interaction.client.services.get('inventory');

      try {
        switch (action) {
          case 'balance': {
            const profile = await economy.getProfile(i.user.id);
            const balEmbed = createEmbed({
              color: colors.economy,
              title: `💰 Portfel — ${i.user.displayName}`,
              fields: [
                { name: 'Złoto', value: `${profile.gold} 🪙`, inline: true },
                { name: 'Zarobione', value: `${profile.totalEarned} 🪙`, inline: true },
                { name: 'Wydane', value: `${profile.totalSpent} 🪙`, inline: true },
              ],
              thumbnail: i.user.displayAvatarURL(),
            });
            return i.reply({ embeds: [balEmbed], flags: MessageFlags.Ephemeral });
          }
          case 'przelew':
            return i.reply({ content: 'Użyj komendy `/przelew` aby przelać złoto.', flags: MessageFlags.Ephemeral });
          case 'dzienna': {
            try {
              const { reward } = await economy.claimDaily(i.user.id);
              return i.reply({ content: `🎁 Otrzymałeś ${reward} 🪙 dziennej nagrody!`, flags: MessageFlags.Ephemeral });
            } catch (e) {
              return i.reply({ content: `❌ ${e.message}`, flags: MessageFlags.Ephemeral });
            }
          }
          case 'poziom': {
            const profile = await xp.getProfile(i.user.id);
            const needed = xp.xpNeededForLevel(profile.level);
            return i.reply({ content: `📊 Poziom **${profile.level}** | XP: ${profile.xp}/${needed}`, flags: MessageFlags.Ephemeral });
          }
          case 'ranking': {
            const lb = await economy.getLeaderboard(10);
            const text = lb.map((e, idx) => `${idx + 1}. <@${e.userId}> — ${e.gold} 🪙`).join('\n');
            return i.reply({ content: `🏆 **Ranking najbogatszych:**\n${text}`, flags: MessageFlags.Ephemeral });
          }
          case 'sklep':
            return i.reply({ content: 'Użyj komendy `/sklep` aby przeglądać sklep.', flags: MessageFlags.Ephemeral });
          case 'ekwipunek': {
            const inv = await inventory.getInventory(i.user.id);
            if (inv.items.length === 0) return i.reply({ content: '📦 Ekwipunek jest pusty.', flags: MessageFlags.Ephemeral });
            const items = inv.items.map(it => `${it.name}`).join(', ');
            return i.reply({ content: `📦 **Ekwipunek:** ${items}`, flags: MessageFlags.Ephemeral });
          }
          case 'minigry':
            return i.reply({
              content: '🎮 **Dostępne minigry:**\n`/orzel-reszka` • `/kostki` • `/automaty` • `/ruletka` • `/blackjack` • `/zgadnij`',
              flags: MessageFlags.Ephemeral,
            });
          case 'audyt':
            return i.reply({ content: 'Użyj komendy `/audyt` aby zobaczyć logi.', flags: MessageFlags.Ephemeral });
        }
      } catch (err) {
        return i.reply({ content: `❌ Błąd: ${err.message}`, flags: MessageFlags.Ephemeral });
      }
    });
  },
};