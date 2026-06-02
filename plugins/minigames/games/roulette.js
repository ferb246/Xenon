/**
 * Ruletka — zakłady na kolory, dziesiątki, parzyste/nieparzyste, konkretne liczby.
 */

const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const BLACKS = [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35];

function roulette(bet, choice, number = null) {
  const result = Math.floor(Math.random() * 37); // 0-36
  let won = false;
  let multiplier = 0;

  if (choice === 'number' && number !== null) {
    won = result === number;
    multiplier = 36;
  } else if (choice === 'red') {
    won = REDS.includes(result);
    multiplier = 2;
  } else if (choice === 'black') {
    won = BLACKS.includes(result);
    multiplier = 2;
  } else if (choice === 'green') {
    won = result === 0;
    multiplier = 14;
  } else if (choice === 'even') {
    won = result !== 0 && result % 2 === 0;
    multiplier = 2;
  } else if (choice === 'odd') {
    won = result % 2 === 1;
    multiplier = 2;
  } else if (choice === 'low') {
    won = result >= 1 && result <= 18;
    multiplier = 2;
  } else if (choice === 'high') {
    won = result >= 19 && result <= 36;
    multiplier = 2;
  } else if (choice === 'dozen1') {
    won = result >= 1 && result <= 12;
    multiplier = 3;
  } else if (choice === 'dozen2') {
    won = result >= 13 && result <= 24;
    multiplier = 3;
  } else if (choice === 'dozen3') {
    won = result >= 25 && result <= 36;
    multiplier = 3;
  }

  const goldChange = won ? bet * multiplier : -bet;
  const xp = Math.floor(Math.abs(goldChange) / 20);
  return { result, won, goldChange, multiplier, xp, color: result === 0 ? 'green' : result % 2 === 1 ? 'red' : 'black' };
}

module.exports = { roulette };