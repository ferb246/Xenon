/**
 * Łańcuch słów — gracze podają słowa, kolejne musi zaczynać się na ostatnią literę poprzedniego.
 * Słowa są walidowane online przez polski Wiktionary.
 * Ranking top 5 — przypięta wiadomość aktualizowana po każdym poprawnym słowie.
 */

const logger = require('../../../shared/logger/Logger');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');

const DICT_CACHE = new Map();
const CACHE_MAX = 5000;

/**
 * Sprawdza czy słowo istnieje w polskim słowniku (Wiktionary API).
 */
async function isWordValid(word) {
  const key = word.toLowerCase().trim();

  // Cache
  if (DICT_CACHE.has(key)) return DICT_CACHE.get(key);

  try {
    const url = `https://pl.wiktionary.org/w/api.php?action=query&titles=${encodeURIComponent(key)}&format=json`;
    const res = await fetch(url);
    const data = await res.json();

    const pages = data.query?.pages || {};
    const pageIds = Object.keys(pages);
    const exists = pageIds.length > 0 && !pageIds.includes('-1');

    if (DICT_CACHE.size >= CACHE_MAX) {
      const firstKey = DICT_CACHE.keys().next().value;
      DICT_CACHE.delete(firstKey);
    }
    DICT_CACHE.set(key, exists);

    return exists;
  } catch {
    return true;
  }
}

/**
 * Buduje embed rankingu top 5 graczy.
 */
function buildLeaderboardEmbed(scores) {
  const sorted = Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  if (sorted.length === 0) {
    return createEmbed({
      color: colors.info,
      title: '🔗 Łańcuch Słów — Ranking',
      description: 'Brak wyników. Zacznij pisać słowa!',
      footer: 'Xenon Bot • Łańcuch Słów',
    });
  }

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const lines = sorted.map(([userId, count], i) =>
    `${medals[i]} <@${userId}> — **${count}** ${count === 1 ? 'słowo' : count < 5 ? 'słowa' : 'słów'}`
  );

  return createEmbed({
    color: colors.info,
    title: '🔗 Łańcuch Słów — Ranking Top 5',
    description: lines.join('\n'),
    footer: 'Xenon Bot • Łańcuch Słów',
  });
}

/**
 * Aktualizuje (lub tworzy) przypięty embed rankingu na kanale.
 */
async function updateLeaderboard(channel, state) {
  if (!state.scores) state.scores = {};
  const embed = buildLeaderboardEmbed(state.scores);

  try {
    if (state.leaderboardMessageId) {
      // Próba edycji istniejącej wiadomości
      const msg = await channel.messages.fetch(state.leaderboardMessageId).catch(() => null);
      if (msg) {
        await msg.edit({ embeds: [embed] }).catch(() => {});
        return;
      }
    }

    // Wyślij nową wiadomość i przypnij
    const sent = await channel.send({ embeds: [embed] }).catch(() => null);
    if (sent) {
      await sent.pin().catch(() => {});
      state.leaderboardMessageId = sent.id;
    }
  } catch (err) {
    logger.error(`Word chain leaderboard error: ${err.message}`);
  }
}

/**
 * Obsługa wiadomości na kanale #lancuch_slow.
 * Zwraca true jeśli wiadomość została obsłużona.
 */
async function handleMessage(message, { channelGames, economyService, xpService }) {
  const text = message.content.trim();
  const isNumber = /^\d+$/.test(text);

  // Liczba → usuń wiadomość + spowolnienie = liczba znaków
  if (isNumber) {
    const penalty = text.length;
    try {
      await channelGames.setWordChainCooldown(message.author.id, penalty);
      await message.delete().catch(() => {});
      const reply = await message.channel.send(`❌ <@${message.author.id}>, na tym kanale podawaj tylko słowa! Spowolnienie: **${penalty}s**`);

      let remaining = penalty;
      const countdownInterval = setInterval(async () => {
        remaining--;
        if (remaining <= 0) {
          clearInterval(countdownInterval);
          try { await reply.delete(); } catch (_) {}
          return;
        }
        try {
          await reply.edit(`⏳ <@${message.author.id}>, możesz pisać za **${remaining}s**`);
        } catch (_) {}
      }, 1000);
    } catch (err) {
      logger.error(`Word chain number error: ${err.message}`);
    }
    return true;
  }

  if (text.length < 2) return true;
  const result = await channelGames.handleWordChain(message.author.id, text);

  // Cooldown — gracz musi poczekać, ignoruj wiadomość
  if (result.cooldown) return true;

  try {
    if (result.success) {
      // Poprawne słowo — tylko reakcje 🪙 + ⚡, bez reply
      await message.react('🪙').catch(() => {});
      await message.react('⚡').catch(() => {});
      await economyService.addGold(message.author.id, result.goldReward, 'Łańcuch słów');
      await xpService.addXp(message.author.id, result.xpReward, 'Łańcuch słów');

      // Aktualizuj ranking (przypięta wiadomość)
      await updateLeaderboard(message.channel, result.wordChainState);
    } else if (result.wrong) {
      // Błędne słowo — usuń wiadomość gracza + reply z odliczaniem
      await message.delete().catch(() => {});
      const penalty = result.penalty;
      const reply = await message.channel.send(result.message);

      let remaining = penalty;
      const countdownInterval = setInterval(async () => {
        remaining--;
        if (remaining <= 0) {
          clearInterval(countdownInterval);
          try { await reply.delete(); } catch (_) {}
          return;
        }
        try {
          await reply.edit(`⏳ <@${message.author.id}>, możesz pisać za **${remaining}s**`);
        } catch (_) {}
      }, 1000);
    }
  } catch (err) {
    logger.error(`Word chain reply error: ${err.message}`);
  }
  return true;
}

/**
 * Główna funkcja obsługująca słowo w łańcuchu.
 * Zwraca obiekt z info o wyniku.
 */
async function handleWordChain(state, saveState, userId, word) {
  const cleaned = word.toLowerCase().trim();
  const now = Date.now();

  // Inicjalizacja struktur
  if (!state.userCooldowns) state.userCooldowns = {};
  if (!state.scores) state.scores = {};

  // Sprawdź cooldown użytkownika
  const cooldownExpiry = state.userCooldowns[userId];
  if (cooldownExpiry && now < cooldownExpiry) {
    const remaining = Math.ceil((cooldownExpiry - now) / 1000);
    return { success: false, cooldown: true, remaining };
  }

  // Minimalna długość
  if (cleaned.length < 2) {
    const penalty = cleaned.length || 1;
    state.userCooldowns[userId] = now + penalty * 1000;
    await saveState();
    return {
      success: false,
      wrong: true,
      penalty,
      message: `❌ Słowo musi mieć minimum 2 litery. Spowolnienie: **${penalty}s**`,
    };
  }

  // Zakaz powtarzania słów pod rząd
  if (state.lastWord && cleaned === state.lastWord) {
    const penalty = cleaned.length;
    state.userCooldowns[userId] = now + penalty * 1000;
    await saveState();
    return {
      success: false,
      wrong: true,
      penalty,
      message: `❌ Słowo **${cleaned}** nie może się powtórzyć! Spowolnienie: **${penalty}s**`,
    };
  }

  // Sprawdź czy słowo zaczyna się na ostatnią literę poprzedniego
  if (state.lastWord) {
    const lastLetter = state.lastWord.slice(-1);
    if (cleaned[0] !== lastLetter) {
      const penalty = cleaned.length;
      state.userCooldowns[userId] = now + penalty * 1000;
      await saveState();
      return {
        success: false,
        wrong: true,
        penalty,
        message: `❌ Słowo musi zaczynać się na literę **${lastLetter.toUpperCase()}**! (ostatnia litera: **${state.lastWord}**)`,
      };
    }
  }

  // Sprawdź słowo w słowniku online
  const valid = await isWordValid(cleaned);
  if (!valid) {
    const penalty = cleaned.length;
    state.userCooldowns[userId] = now + penalty * 1000;
    await saveState();
    return {
      success: false,
      wrong: true,
      penalty,
      message: `❌ Słowo **${cleaned}** nie istnieje w słowniku języka polskiego! Spowolnienie: **${penalty}s**`,
    };
  }

  // Sprawdź czy słowo jest w ostatnich 3 poprawnych (max powtórzenie co 3 słowa)
  if (state.recentWords && state.recentWords.includes(cleaned)) {
    const penalty = cleaned.length;
    state.userCooldowns[userId] = now + penalty * 1000;
    await saveState();
    return {
      success: false,
      wrong: true,
      penalty,
      message: `❌ Słowo **${cleaned}** zostało użyte zbyt wcześnie! Poczekaj aż padną **3 inne słowa**. Spowolnienie: **${penalty}s**`,
    };
  }

  // === POPRAWNE SŁOWO ===
  state.lastWord = cleaned;
  if (!state.recentWords) state.recentWords = [];
  state.recentWords.push(cleaned);
  if (state.recentWords.length > 3) {
    state.recentWords = state.recentWords.slice(-3);
  }

  // Punkty gracza
  state.scores[userId] = (state.scores[userId] || 0) + 1;

  // Usuń cooldown jeśli istniał
  delete state.userCooldowns[userId];
  await saveState();

  return {
    success: true,
    goldReward: 1,
    xpReward: 1,
    wordChainState: state, // przekaż stan do aktualizacji rankingu
  };
}

async function resetWordChain(state, saveState) {
  state.lastWord = null;
  state.recentWords = [];
  state.userCooldowns = {};
  state.scores = {};
  state.leaderboardMessageId = null;
  await saveState();
}

async function setWordChainCooldown(state, saveState, userId, seconds) {
  if (!state.userCooldowns) state.userCooldowns = {};
  state.userCooldowns[userId] = Date.now() + seconds * 1000;
  await saveState();
}

module.exports = { handleMessage, handleWordChain, resetWordChain, setWordChainCooldown };