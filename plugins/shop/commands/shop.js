const { SlashCommandBuilder, ComponentType, ButtonStyle, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { createButtons } = require('../../../shared/ui/createButtons');
const { createSelectMenu } = require('../../../shared/ui/createSelectMenu');
const { formatGold } = require('../../../shared/utils/formatters');
const colors = require('../../../config/colors');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sklep')
    .setDescription('Przeglądaj sklep z przedmiotami'),

  async execute(interaction) {
    const shopService = interaction.client.services.get('shop');
    const categories = await shopService.getCategories();

    if (categories.length === 0) {
      return interaction.reply({ content: '❌ Sklep jest pusty.', flags: MessageFlags.Ephemeral });
    }

    const selectMenu = createSelectMenu({
      id: `shop:category`,
      placeholder: 'Wybierz kategorię...',
      options: categories.map(cat => ({
        label: cat.name,
        value: cat.id,
        description: `${cat.items} przedmiotów`,
      })),
    });

    const embed = createEmbed({
      color: colors.shop,
      title: '🏪 Sklep Xenon',
      description: 'Wybierz kategorię z menu poniżej, aby zobaczyć dostępne przedmioty.',
      fields: categories.map(cat => ({
        name: cat.name,
        value: `${cat.items} przedmiotów`,
        inline: true,
      })),
    });

    const reply = await interaction.reply({
      embeds: [embed],
      components: [selectMenu],
      fetchReply: true,
    });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 60_000,
      filter: i => i.user.id === interaction.user.id,
    });

    collector.on('collect', async (i) => {
      const category = i.values[0];
      const items = await shopService.getItemsByCategory(category);

      const fields = items.map(item => ({
        name: `${item.name} — ${formatGold(item.price)}`,
        value: `${item.description}\nTyp: \`${item.type}\` • ID: \`${item.id}\``,
        inline: false,
      }));

      const categoryEmbed = createEmbed({
        color: colors.shop,
        title: `🏪 ${category.charAt(0).toUpperCase() + category.slice(1)}`,
        fields,
      });

      const buySelect = createSelectMenu({
        id: `shop:buy:${category}`,
        placeholder: 'Wybierz przedmiot do kupna...',
        options: items.map(item => ({
          label: `${item.name} (${formatGold(item.price)})`,
          value: item.id,
          description: item.description.substring(0, 100),
        })),
      });

      await i.update({ embeds: [categoryEmbed], components: [buySelect] });
    });

    const buyCollector = reply.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 60_000,
      filter: i => i.user.id === interaction.user.id && i.customId.startsWith('shop:buy:'),
    });

    buyCollector.on('collect', async (i) => {
      const itemId = i.values[0];
      const item = await shopService.getItem(itemId);

      if (!item) {
        return i.reply({ content: '❌ Ten przedmiot nie istnieje.', flags: MessageFlags.Ephemeral });
      }

      const confirmEmbed = createEmbed({
        color: colors.shop,
        title: '🛒 Potwierdzenie zakupu',
        description: `Czy na pewno chcesz kupić **${item.name}** za **${formatGold(item.price)}**?`,
        fields: [
          { name: 'Opis', value: item.description, inline: false },
          { name: 'Typ', value: `\`${item.type}\``, inline: true },
          { name: 'Kategoria', value: `\`${item.category}\``, inline: true },
        ],
      });

      const buttons = createButtons([
        { id: `shop:confirm:${item.id}`, label: '✅ Kup', style: ButtonStyle.Success, emoji: '💰' },
        { id: `shop:cancel:${item.id}`, label: '❌ Anuluj', style: ButtonStyle.Secondary },
      ]);

      await i.update({ embeds: [confirmEmbed], components: [buttons] });
    });
  },
};