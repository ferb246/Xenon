/**
 * Blackjack — klasyczna gra karciana przeciwko dealerowi.
 */

function drawCard() {
  const value = Math.floor(Math.random() * 13) + 1;
  return Math.min(value, 10);
}

function blackjack(bet) {
  const playerCards = [drawCard(), drawCard()];
  const dealerCards = [drawCard(), drawCard()];
  const playerSum = playerCards.reduce((a, b) => a + b, 0);
  const dealerSum = dealerCards.reduce((a, b) => a + b, 0);

  let won = false;
  let multiplier = 0;

  if (playerSum === 21 && dealerSum !== 21) {
    // Blackjack
    won = true;
    multiplier = 2.5;
  } else if (dealerSum === 21 && playerSum !== 21) {
    won = false;
  } else if (playerSum > 21) {
    won = false;
  } else if (dealerSum > 21) {
    won = true;
    multiplier = 2;
  } else if (playerSum > dealerSum) {
    won = true;
    multiplier = 2;
  } else if (playerSum < dealerSum) {
    won = false;
  } else {
    // Remis — zwrot stawki
    multiplier = 1;
  }

  const goldChange = multiplier === 1 ? 0 : won ? Math.floor(bet * multiplier) : -bet;
  const xp = Math.floor(Math.abs(goldChange) / 25);
  return { playerCards, dealerCards, playerSum, dealerSum, won, goldChange, multiplier, xp };
}

module.exports = { blackjack };