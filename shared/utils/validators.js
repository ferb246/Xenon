/**
 * Waliduje czy wartość jest dodatnią liczbą całkowitą.
 */
function isPositiveInt(value) {
  return Number.isInteger(value) && value > 0;
}

/**
 * Waliduje kwotę (min, max).
 */
function validateAmount(amount, min, max) {
  if (!isPositiveInt(amount)) return 'Kwota musi być dodatnią liczbą całkowitą.';
  if (amount < min) return `Minimalna kwota to ${min}.`;
  if (amount > max) return `Maksymalna kwota to ${max}.`;
  return null;
}

/**
 * Waliduje ID użytkownika Discorda (snowflake).
 */
function isValidSnowflake(id) {
  return /^\d{17,19}$/.test(id);
}

module.exports = { isPositiveInt, validateAmount, isValidSnowflake };