/**
 * Formatuje golda z wykropkowaniem.
 * @param {number} amount
 * @returns {string}
 */
function formatGold(amount) {
  return amount.toLocaleString('pl-PL') + ' 🪙';
}

/**
 * Formatuje czas w milisekundach na czytelny string.
 * @param {number} ms
 * @returns {string}
 */
function formatTime(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

/**
 * Formatuje procent na string.
 */
function formatPercent(value) {
  return (value * 100).toFixed(1) + '%';
}

module.exports = { formatGold, formatTime, formatPercent };