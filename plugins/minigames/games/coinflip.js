/**
 * Orzeł / Reszka — prosta gra o złoto.
 */

function coinflip(bet, choice) {
  const outcomes = ['heads', 'tails'];
  const result = outcomes[Math.floor(Math.random() * 2)];
  const won = result === choice;
  const xp = Math.floor(bet / 10);
  return { result, won, goldChange: won ? bet : -bet, xp };
}

module.exports = { coinflip };