/**
 * Slots (3x3 automaty) — losowanie symboli, sprawdzanie linii wygranych.
 */

const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '💎', '7️⃣', '⭐', '🔔'];

function checkLine(a, b, c, bet) {
  if (a === b && b === c) {
    if (a === '7️⃣') return bet * 50;
    if (a === '💎') return bet * 20;
    if (a === '⭐') return bet * 15;
    if (a === '🔔') return bet * 10;
    return bet * 5;
  }
  // 2 takie same
  if (a === b || b === c || a === c) {
    return Math.floor(bet * 0.5);
  }
  return 0;
}

function slots(bet) {
  const grid = [];
  for (let row = 0; row < 3; row++) {
    grid[row] = [];
    for (let col = 0; col < 3; col++) {
      grid[row].push(SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
    }
  }

  let totalWin = 0;

  // Poziome
  totalWin += checkLine(grid[0][0], grid[0][1], grid[0][2], bet);
  totalWin += checkLine(grid[1][0], grid[1][1], grid[1][2], bet);
  totalWin += checkLine(grid[2][0], grid[2][1], grid[2][2], bet);
  // Pionowe
  totalWin += checkLine(grid[0][0], grid[1][0], grid[2][0], bet);
  totalWin += checkLine(grid[0][1], grid[1][1], grid[2][1], bet);
  totalWin += checkLine(grid[0][2], grid[1][2], grid[2][2], bet);
  // Przekątne
  totalWin += checkLine(grid[0][0], grid[1][1], grid[2][2], bet);
  totalWin += checkLine(grid[0][2], grid[1][1], grid[2][0], bet);

  const won = totalWin > 0;
  const goldChange = won ? totalWin : -bet;
  const xp = Math.floor(Math.abs(goldChange) / 20);

  return { grid, won, goldChange, totalWin, xp };
}

module.exports = { slots };