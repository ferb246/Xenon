const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const createEmbed = require('../../../shared/ui/createEmbed');
const { Pagination } = require('../../../shared/ui/pagination');
const colors = require('../../../config/colors');

const ITEMS_PER_PAGE = 6;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ekwipunek')
    .setDescription('Sprawdź zawartość swojego ekwipunku')
    .addUserOption(option =>
      option.setName('uzytkownik')
        .setDescription('Użytkownik którego chcesz sprawdzić')
        .setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('uzytkownik') || interaction.user;
    const inventoryService = interaction.client.services.get('inventory');

    const inv = await inventoryService.getInventory(target.id);

    if (inv.items.length === 0) {
      const emptyEmbed = createEmbed({
        color: colors.info,
        title: `📦 Ekwipunek — ${target.displayName}`,
        description: 'Ekwipunek jest pusty. Odwiedź `/sklep` aby kupić przedmioty!',
        thumbnail: target.displayAvatarURL(),
      });
      return interaction.reply({ embeds: [emptyEmbed] });
    }

    const grouped = {};
    for (const item of inv.items) {
      if (!grouped[item.itemId]) {
        grouped[item.itemId] = { ...item, count: 0 };
      }
      grouped[item.itemId].count++;
    }

    const itemsList = Object.values(grouped);
    const pages = [];

    for (let i = 0; i < itemsList.length; i += ITEMS_PER_PAGE) {
      const chunk = itemsList.slice(i, i + ITEMS_PER_PAGE);
      const fields = chunk.map(item => ({
        name: `${item.name} ${item.count > 1 ? `x${item.count}` : ''}`,
        value: `Typ: \`${item.type}\` • Kategoria: \`${item.category}\``,
        inline: false,
      }));

      const embed = createEmbed({
        color: colors.info,
        title: `📦 Ekwipunek — ${target.displayName}`,
        description: `Przedmioty: **${inv.items.length}** sztuk, **${itemsList.length}** unikalnych`,
        fields,
        thumbnail: target.displayAvatarURL(),
        footer: `Strona ${Math.floor(i / ITEMS_PER_PAGE) + 1}/${Math.ceil(itemsList.length / ITEMS_PER_PAGE)}`,
      });
      pages.push(embed);
    }

    if (pages.length === 1) {
      return interaction.reply({ embeds: [pages[0]] });
    }

    const pagination = new Pagination({
      pages,
      filter: i => i.user.id === interaction.user.id,
      timeout: 60_000,
    });

    await pagination.start(interaction);
  },
};