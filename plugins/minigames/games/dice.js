/**
 * Rzut kostką (2-12) — dwie kości, przewidywanie wyniku.
 */

function dice(bet, prediction) {
  const roll1 = Math.floor(Math.random() * 6) + 1;
  const roll2 = Math.floor(Math.random() * 6) + 1;
  const sum = roll1 + roll2;

  let won = false;
  let multiplier = 0;

  if (prediction === 'under7' && sum < 7) { won = true; multiplier = 2; }
  else if (prediction === 'over7' && sum > 7) { won = true; multiplier = 2; }
  else if (prediction === '7' && sum === 7) { won = true; multiplier = 5; }
  else if (prediction === '2' && sum === 2) { won = true; multiplier = 10; }
  else if (prediction === '12' && sum === 12) { won = true; multiplier = 10; }

  const goldChange = won ? bet * multiplier : -bet;
  const xp = Math.floor(Math.abs(goldChange) / 15);
  return { roll1, roll2, sum, won, goldChange, multiplier, xp };
}

module.exports = { dice };