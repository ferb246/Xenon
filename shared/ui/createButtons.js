const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

/**
 * Tworzy rząd przycisków.
 * @param {Array<Object>} buttons - Lista buttonów
 * @param {string} buttons[].id - Custom ID (prefix:akcja:parametr)
 * @param {string} buttons[].label - Tekst na przycisku
 * @param {ButtonStyle} [buttons[].style] - Styl przycisku
 * @param {string} [buttons[].emoji] - Emoji
 * @param {boolean} [buttons[].disabled] - Czy wyłączony
 * @returns {ActionRowBuilder}
 */
function createButtons(buttons) {
  const row = new ActionRowBuilder();
  for (const btn of buttons) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(btn.id)
        .setLabel(btn.label)
        .setStyle(btn.style || ButtonStyle.Primary)
        .setDisabled(btn.disabled || false)
        .setEmoji(btn.emoji || null),
    );
  }
  return row;
}

module.exports = { createButtons };