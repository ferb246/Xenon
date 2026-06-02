/**
 * Zgadnij liczbę (1-100) — im bliżej, tym większa wygrana.
 */

function guess(bet, playerGuess) {
  const secret = Math.floor(Math.random() * 100) + 1;
  const diff = Math.abs(secret - playerGuess);
  let won = false;
  let multiplier = 0;

  if (playerGuess === secret) {
    won = true;
    multiplier = 10;
  } else if (diff <= 5) {
    won = true;
    multiplier = 5;
  } else if (diff <= 15) {
    won = true;
    multiplier = 3;
  } else if (diff <= 30) {
    won = true;
    multiplier = 1.5;
  }

  const goldChange = won ? Math.floor(bet * multiplier) : -bet;
  const xp = Math.floor(Math.abs(goldChange) / 15);
  return { secret, guess: playerGuess, diff, won, goldChange, multiplier, xp };
}

module.exports = { guess };