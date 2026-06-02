const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

/**
 * Prosta paginacja embedów z przyciskami nawigacji.
 */
class Pagination {
  constructor({ pages, filter, timeout = 60_000 }) {
    this.pages = pages;
    this.filter = filter;
    this.timeout = timeout;
    this.currentPage = 0;
  }

  _buildRow() {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('pag:prev')
        .setLabel('◀ Poprzednia')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(this.currentPage === 0),
      new ButtonBuilder()
        .setCustomId('pag:next')
        .setLabel('Następna ▶')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(this.currentPage === this.pages.length - 1),
      new ButtonBuilder()
        .setCustomId('pag:close')
        .setLabel('✕ Zamknij')
        .setStyle(ButtonStyle.Danger),
    );
    return row;
  }

  async start(interaction) {
    const msg = await interaction.reply({
      embeds: [this.pages[0]],
      components: [this._buildRow()],
      fetchReply: true,
      ephemeral: true,
    });

    const collector = msg.createMessageComponentCollector({
      filter: this.filter,
      time: this.timeout,
    });

    collector.on('collect', async (i) => {
      if (i.customId === 'pag:prev' && this.currentPage > 0) {
        this.currentPage--;
      } else if (i.customId === 'pag:next' && this.currentPage < this.pages.length - 1) {
        this.currentPage++;
      } else if (i.customId === 'pag:close') {
        collector.stop();
        return i.update({ embeds: [this.pages[this.currentPage]], components: [] });
      }

      await i.update({
        embeds: [this.pages[this.currentPage]],
        components: [this._buildRow()],
      });
    });

    collector.on('end', async () => {
      try {
        await msg.edit({ components: [] });
      } catch {
        // ignore if already deleted
      }
    });
  }
}

module.exports = { Pagination };