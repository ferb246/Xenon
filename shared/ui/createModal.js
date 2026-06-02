const { ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');

/**
 * Tworzy modal z polami tekstowymi.
 * @param {Object} options
 * @param {string} options.id - Custom ID modala
 * @param {string} options.title - Tytuł modala
 * @param {Array<Object>} options.fields - Pola formularza
 * @param {string} options.fields[].id - Custom ID pola
 * @param {string} options.fields[].label - Etykieta pola
 * @param {TextInputStyle} [options.fields[].style] - Styl (Short lub Paragraph)
 * @param {string} [options.fields[].placeholder] - Placeholder
 * @param {number} [options.fields[].minLength] - Min długość
 * @param {number} [options.fields[].maxLength] - Max długość
 * @param {boolean} [options.fields[].required] - Czy wymagane
 * @param {string} [options.fields[].value] - Domyślna wartość
 * @returns {ModalBuilder}
 */
function createModal({ id, title, fields }) {
  const modal = new ModalBuilder()
    .setCustomId(id)
    .setTitle(title);

  for (const field of fields) {
    const input = new TextInputBuilder()
      .setCustomId(field.id)
      .setLabel(field.label)
      .setStyle(field.style || TextInputStyle.Short)
      .setRequired(field.required !== undefined ? field.required : true);

    if (field.placeholder) input.setPlaceholder(field.placeholder);
    if (field.minLength) input.setMinLength(field.minLength);
    if (field.maxLength) input.setMaxLength(field.maxLength);
    if (field.value) input.setValue(field.value);

    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }

  return modal;
}

module.exports = { createModal };