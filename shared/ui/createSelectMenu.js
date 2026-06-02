const { ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

/**
 * Tworzy select menu.
 * @param {Object} options
 * @param {string} options.id - Custom ID
 * @param {string} [options.placeholder] - Tekst placeholdera
 * @param {number} [options.minValues] - Minimalna ilość wyborów
 * @param {number} [options.maxValues] - Maksymalna ilość wyborów
 * @param {Array<Object>} options.options - Opcje [{ label, value, description, emoji }]
 * @returns {ActionRowBuilder}
 */
function createSelectMenu({ id, placeholder = 'Wybierz opcję...', minValues = 1, maxValues = 1, options }) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(id)
    .setPlaceholder(placeholder)
    .setMinValues(minValues)
    .setMaxValues(maxValues)
    .addOptions(options.map(opt => ({
      label: opt.label,
      value: opt.value,
      description: opt.description || null,
      emoji: opt.emoji || null,
    })));

  return new ActionRowBuilder().addComponents(menu);
}

module.exports = { createSelectMenu };