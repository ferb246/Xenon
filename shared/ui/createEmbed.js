const { EmbedBuilder } = require('discord.js');
const colors = require('../../config/colors');

/**
 * Tworzy spójny embed z domyślnym footerem i kolorem.
 * @param {Object} options
 * @param {number} [options.color] - Kolor embeda (hex lub dec)
 * @param {string} [options.title] - Tytuł
 * @param {string} [options.description] - Opis
 * @param {string} [options.thumbnail] - URL obrazka w miniaturce
 * @param {string} [options.image] - URL dużego obrazka
 * @param {Array<Object>} [options.fields] - Pola embeda [{ name, value, inline }]
 * @param {string} [options.footer] - Tekst stopki
 * @param {string} [options.timestamp] - Timestamp (ISO string)
 * @returns {EmbedBuilder}
 */
function createEmbed(options = {}) {
  const embed = new EmbedBuilder()
    .setColor(options.color || colors.primary)
    .setFooter({
      text: options.footer || 'Xenon Economy',
      iconURL: options.iconURL,
    })
    .setTimestamp(options.timestamp ? new Date(options.timestamp) : new Date());

  if (options.title) embed.setTitle(options.title);
  if (options.description) embed.setDescription(options.description);
  if (options.thumbnail) embed.setThumbnail(options.thumbnail);
  if (options.image) embed.setImage(options.image);
  if (options.fields) embed.addFields(options.fields);
  if (options.author) embed.setAuthor(options.author);

  return embed;
}

module.exports = createEmbed;