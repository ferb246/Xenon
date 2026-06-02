/**
 * Quiz FS — pytania i odpowiedzi z bazy quiz_fs.json.
 * Mechanika:
 *   - Pytanie trwa 1h (timer)
 *   - Poprawna odpowiedź: +10 🪙 +10 ⚡
 *   - Błędna odpowiedź: -2 🪙 + cooldown 15s
 *   - Pytania nie powtarzają się (reset po wyczerpaniu puli)
 *   - Ranking top 5 — przypięta wiadomość aktualizowana co pytanie
 *   - Po poprawnej odpowiedzi embed odlicza do następnego pytania (w minutach)
 */

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const quizBank = require('../quiz_fs.json');
const channels = require('../../../config/channels');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');
const logger = require('../../../shared/logger/Logger');

const QUESTION_DURATION_MS = 60 * 60 * 1000; // 1 godzina
const WRONG_COOLDOWN_MS = 15 * 1000;         // 15 sekund cooldown
const CORRECT_GOLD = 10;
const CORRECT_XP = 10;
const WRONG_GOLD_PENALTY = 2;

// === Odliczanie (countdown) ===

let quizCountdownInterval = null;

function startQuizCountdown(channel, questionMessageId, state) {
  clearQuizCountdown();
  quizCountdownInterval = setInterval(async () => {
    try {
      if (!state.currentQuestion || !state.timerEnd) {
        clearQuizCountdown();
        return;
      }
      const msg = await channel.messages.fetch(questionMessageId).catch(() => null);
      if (!msg) {
        clearQuizCountdown();
        return;
      }
      const embed = buildQuestionEmbedWithTime(state.currentQuestion, state.timerEnd);
      await msg.edit({ embeds: [embed] }).catch(() => {});
    } catch (_) {}
  }, 60_000);
}

/**
 * Odliczanie na embedzie po poprawnej odpowiedzi (edytuje embed z odliczaniem).
 */
function startWinnerCountdown(channel, winnerMessageId, userId, question, answer, timerEnd) {
  clearQuizCountdown();
  quizCountdownInterval = setInterval(async () => {
    try {
      if (!timerEnd || Date.now() > timerEnd) {
        clearQuizCountdown();
        return;
      }
      const msg = await channel.messages.fetch(winnerMessageId).catch(() => null);
      if (!msg) {
        clearQuizCountdown();
        return;
      }
      const embed = buildWinnerEmbedWithCountdown(userId, question, answer, timerEnd);
      await msg.edit({ embeds: [embed] }).catch(() => {});
    } catch (_) {}
  }, 60_000);
}

function clearQuizCountdown() {
  if (quizCountdownInterval) {
    clearInterval(quizCountdownInterval);
    quizCountdownInterval = null;
  }
}

// === Logika quizu ===

function pickQuestion(usedQuestions) {
  if (!Array.isArray(usedQuestions)) usedQuestions = [];
  if (usedQuestions.length >= quizBank.length) usedQuestions.length = 0;
  let idx;
  do { idx = Math.floor(Math.random() * quizBank.length); } while (usedQuestions.includes(idx));
  usedQuestions.push(idx);
  return { question: quizBank[idx], index: idx };
}

/**
 * Formatuje milisekundy na tekst w minutach.
 */
function formatTimeLeftMinutes(ms) {
  if (ms <= 0) return '0 minut';
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  if (minutes === 1) return '1 minutę';
  if (minutes < 5) return `${minutes} minuty`;
  return `${minutes} minut`;
}

function buildQuestionEmbed(question) {
  return createEmbed({
    color: colors.info,
    title: '📝 Pytanie Quizowe!',
    description: `**${question.pytanie}**\n\nOdpowiedz pisząc na kanale!\n⏰ Czas: **1 godzina**`,
    footer: `Poprawna odpowiedź: +${CORRECT_GOLD} 🪙 +${CORRECT_XP} ⚡ | Błąd: -${WRONG_GOLD_PENALTY} 🪙`,
  });
}

function buildQuestionEmbedWithTime(question, timerEnd) {
  const timeLeft = timerEnd - Date.now();
  const timeStr = formatTimeLeftMinutes(timeLeft);
  return createEmbed({
    color: colors.info,
    title: '📝 Pytanie Quizowe!',
    description: `**${question.pytanie}**\n\nOdpowiedz pisząc na kanale!`,
    footer: `⏰ Pozostało: ${timeStr} | +${CORRECT_GOLD} 🪙 +${CORRECT_XP} ⚡ | -${WRONG_GOLD_PENALTY} 🪙 za błąd`,
  });
}

function buildWinnerEmbed(userId, question, answer) {
  return createEmbed({
    color: '#FFD700',
    title: '🎉 Poprawna odpowiedź!',
    description: `<@${userId}> odpowiedział(a) poprawnie!\n\n**Pytanie:** ${question.pytanie}\n**Odpowiedź:** ${answer}\n\n+${CORRECT_GOLD} 🪙 +${CORRECT_XP} ⚡`,
    footer: 'Ranking aktualizowany po każdym pytaniu',
  });
}

function buildWinnerEmbedWithCountdown(userId, question, answer, timerEnd) {
  const minutes = Math.max(0, Math.ceil((timerEnd - Date.now()) / 60_000));
  const timeText = minutes > 0
    ? `Następne pytanie za **${minutes} ${minutes === 1 ? 'minutę' : minutes < 5 ? 'minuty' : 'minut'}**`
    : `Następne pytanie za chwilę...`;
  return createEmbed({
    color: '#FFD700',
    title: '🎉 Poprawna odpowiedź!',
    description: `<@${userId}> odpowiedział(a) poprawnie!\n\n**Pytanie:** ${question.pytanie}\n**Odpowiedź:** ${answer}\n\n+${CORRECT_GOLD} 🪙 +${CORRECT_XP} ⚡\n\n⏳ Oczekiwanie na następne pytanie...\n${timeText}`,
    footer: 'Ranking aktualizowany po każdym pytaniu',
  });
}

function buildLeaderboardEmbed(scores) {
  const sorted = Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  if (sorted.length === 0) {
    return createEmbed({
      color: colors.info,
      title: '🏆 Ranking Quiz FS — Top 5',
      description: 'Brak wyników. Bądź pierwszy! 🏆',
      footer: 'Xenon Bot • Quiz FS',
    });
  }

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const lines = sorted.map(([userId, count], i) =>
    `${medals[i]} <@${userId}> — **${count}** ${count === 1 ? 'odpowiedź' : count < 5 ? 'odpowiedzi' : 'odpowiedzi'}`
  );

  return createEmbed({
    color: '#FFD700',
    title: '🏆 Ranking Quiz FS — Top 5',
    description: lines.join('\n'),
    footer: 'Xenon Bot • Quiz FS',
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
    logger.error(`Quiz leaderboard error: ${err.message}`);
  }
}

function handleQuizAnswer(state, saveState, userId, answer) {
  if (!state.currentQuestion) return { success: false };
  if (state.timerEnd && Date.now() > state.timerEnd) return { success: false, expired: true };

  if (!state.userCooldowns) state.userCooldowns = {};
  const now = Date.now();
  const cooldownExpiry = state.userCooldowns[userId];
  if (cooldownExpiry && now < cooldownExpiry) {
    const remaining = Math.ceil((cooldownExpiry - now) / 1000);
    return { success: false, cooldown: true, remaining };
  }

  const cleanedAnswer = answer.toLowerCase().trim();
  const question = state.currentQuestion;
  const isCorrect = question.odpowiedzi.some(a => {
    const cleaned = a.toLowerCase().trim();
    return (
      cleanedAnswer === cleaned ||
      (cleanedAnswer === 'fs' && cleaned.includes('farming simulator')) ||
      (cleanedAnswer === 'farming' && cleaned.includes('farming simulator')) ||
      (cleaned.length > 2 && cleaned.includes(cleanedAnswer))
    );
  });

  if (isCorrect) {
    if (!state.scores) state.scores = {};
    state.scores[userId] = (state.scores[userId] || 0) + 1;
    const result = {
      success: true, correct: true,
      goldReward: CORRECT_GOLD, xpReward: CORRECT_XP,
      question, userId,
      winnerEmbed: buildWinnerEmbed(userId, question, answer),
    };
    state.currentQuestion = null;
    // timerEnd zostaje — liczy do następnego pytania
    saveState();
    return result;
  }

  state.userCooldowns[userId] = now + WRONG_COOLDOWN_MS;
  saveState();
  return {
    success: true, correct: false,
    goldPenalty: WRONG_GOLD_PENALTY,
    cooldown: true, cooldownMs: WRONG_COOLDOWN_MS,
    message: `❌ Zła odpowiedź! Tracisz **${WRONG_GOLD_PENALTY} 🪙**. Spróbuj ponownie za **15s**.`,
  };
}

function setQuizQuestion(state, question) {
  state.currentQuestion = { pytanie: question.pytanie, odpowiedzi: question.odpowiedzi };
  state.timerEnd = Date.now() + QUESTION_DURATION_MS;
  if (!state.userCooldowns) state.userCooldowns = {};
  if (!state.usedQuestions) state.usedQuestions = [];
}

function resetQuizState(state) {
  state.currentQuestion = null;
  state.questionMessageId = null;
  state.winnerMessageId = null;
  state.usedQuestions = [];
  state.userCooldowns = {};
  state.timerEnd = null;
  state.scores = {};
}

// === Obsługa wiadomości ===

async function handleMessage(message, { channelGames, economyService, xpService }) {
  const text = message.content.trim();
  const quizState = channelGames.getState().quiz;

  // Sprawdź czy timer minął — jeśli tak, usuń stare wiadomości i wylosuj nowe pytanie
  if (quizState.timerEnd && Date.now() > quizState.timerEnd && !quizState.currentQuestion) {
    clearQuizCountdown();
    try {
      if (quizState.questionMessageId) {
        const oldMsg = await message.channel.messages.fetch(quizState.questionMessageId).catch(() => null);
        if (oldMsg) await oldMsg.delete().catch(() => {});
      }
      if (quizState.winnerMessageId) {
        const oldWinner = await message.channel.messages.fetch(quizState.winnerMessageId).catch(() => null);
        if (oldWinner) await oldWinner.delete().catch(() => {});
      }
    } catch (_) {}

    const { question } = pickQuestion(quizState.usedQuestions);
    setQuizQuestion(quizState, question);
    await channelGames._saveState();

    const embed = buildQuestionEmbed(question);
    const sent = await message.channel.send({ embeds: [embed] }).catch(() => null);
    if (sent) {
      quizState.questionMessageId = sent.id;
      quizState.winnerMessageId = null;
      await channelGames._saveState();
      startQuizCountdown(message.channel, sent.id, quizState);
    }

    // Aktualizuj ranking
    await updateLeaderboard(message.channel, quizState);
    await channelGames._saveState();
  }

  // Sprawdź cooldown gracza — jeśli trwa, usuń wiadomość i powiadom
  if (quizState.userCooldowns && quizState.userCooldowns[message.author.id] && Date.now() < quizState.userCooldowns[message.author.id]) {
    const remaining = Math.ceil((quizState.userCooldowns[message.author.id] - Date.now()) / 1000);
    try {
      await message.delete().catch(() => {});
      const reply = await message.channel.send(`❌ <@${message.author.id}>, masz cooldown! Spróbuj za **${remaining}s**`).catch(() => null);
      if (reply) {
        let timeLeft = remaining;
        const cd = setInterval(async () => {
          timeLeft--;
          if (timeLeft <= 0) {
            clearInterval(cd);
            try { await reply.delete(); } catch (_) {}
            return;
          }
          try { await reply.edit(`⏳ <@${message.author.id}>, możesz pisać za **${timeLeft}s**`); } catch (_) {}
        }, 1000);
      }
    } catch (_) {}
    return true;
  }

  const result = await channelGames.handleQuizAnswer(message.author.id, text);
  if (!result.success) return true;

  try {
    if (result.correct) {
      // Usuń wiadomość gracza
      await message.delete().catch(() => {});

      // Usuń pytanie
      if (quizState.questionMessageId) {
        const qMsg = await message.channel.messages.fetch(quizState.questionMessageId).catch(() => null);
        if (qMsg) await qMsg.delete().catch(() => {});
      }

      // Zatrzymaj odliczanie pytanu
      clearQuizCountdown();

      // Wyślij JEDNĄ wiadomość z wynikiem + odliczaniem
      const timerEnd = quizState.timerEnd || (Date.now() + QUESTION_DURATION_MS);
      const winnerWithCountdown = buildWinnerEmbedWithCountdown(
        message.author.id, result.question, result.question.odpowiedzi[0], timerEnd
      );
      const winnerSent = await message.channel.send({ embeds: [winnerWithCountdown] }).catch(() => null);
      quizState.winnerMessageId = winnerSent ? winnerSent.id : null;
      quizState.questionMessageId = null;
      await channelGames._saveState();

      // Dodaj nagrody
      await economyService.addGold(message.author.id, result.goldReward, 'Quiz');
      await xpService.addXp(message.author.id, result.xpReward, 'Quiz');

      // Aktualizuj ranking (pin)
      await updateLeaderboard(message.channel, quizState);
      await channelGames._saveState();

      // Odliczanie co 60s na tym embedzie (edytuje wiadomość)
      if (winnerSent) {
        startWinnerCountdown(message.channel, winnerSent.id, message.author.id, result.question, result.question.odpowiedzi[0], timerEnd);
      }

    } else if (result.cooldown) {
      await message.delete().catch(() => {});
      const reply = await message.channel.send(result.message).catch(() => null);
      if (reply) {
        let remaining = Math.ceil(result.cooldownMs / 1000);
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
    }
  } catch (err) {
    logger.error(`Quiz reply error: ${err.message}`);
  }
  return true;
}

/**
 * Inicjalizuje ranking przy starcie bota.
 * Jeśli ranking już istnieje — nie robi nic.
 * Jeśli nie — wyślij i przypnij na kanale.
 */
async function initLeaderboard(client) {
  try {
    const service = client.services.get('channelgames');
    if (!service) return;
    const state = service.getState();
    const quizState = state.quiz;

    // Jeśli ranking już istnieje — nie rób nic
    if (quizState.leaderboardMessageId) return;

    const guild = client.guilds.cache.first();
    if (!guild) return;
    const quizChannel = guild.channels.cache.get(channels.quiz_fs);
    if (!quizChannel) return;

    const embed = buildLeaderboardEmbed(quizState.scores || {});
    const sent = await quizChannel.send({ embeds: [embed] }).catch(() => null);
    if (sent) {
      await sent.pin().catch(() => {});
      quizState.leaderboardMessageId = sent.id;
      await service._saveState();
    }
  } catch (err) {
    logger.error(`Quiz init leaderboard error: ${err.message}`);
  }
}

const resetQuizCommand = {
  data: new SlashCommandBuilder()
    .setName('quiz-reset')
    .setDescription('📝 Resetuj pytanie quizowe (admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const service = interaction.client.services.get('channelgames');
    const state = service.getState();
    const quizState = state.quiz;
    const quizChannel = interaction.guild.channels.cache.get(channels.quiz_fs);

    // Usuń TYLKO wiadomość z pytaniem i odliczaniem (NIE ranking)
    if (quizChannel) {
      try {
        if (quizState.questionMessageId) {
          const msg = await quizChannel.messages.fetch(quizState.questionMessageId).catch(() => null);
          if (msg) await msg.delete().catch(() => {});
        }
        if (quizState.winnerMessageId) {
          const msg = await quizChannel.messages.fetch(quizState.winnerMessageId).catch(() => null);
          if (msg) await msg.delete().catch(() => {});
        }
      } catch (_) {}
    }

    clearQuizCountdown();

    // Resetuj tylko pytanie (NIE ranking)
    quizState.currentQuestion = null;
    quizState.questionMessageId = null;
    quizState.winnerMessageId = null;
    quizState.usedQuestions = [];
    quizState.userCooldowns = {};
    quizState.timerEnd = null;
    await service._saveState();

    // Wylosuj i wyślij nowe pytanie
    if (quizChannel) {
      const { question } = pickQuestion(quizState.usedQuestions);
      setQuizQuestion(quizState, question);
      const embed = buildQuestionEmbed(question);
      const qSent = await quizChannel.send({ embeds: [embed] }).catch(() => null);
      if (qSent) {
        quizState.questionMessageId = qSent.id;
        await service._saveState();
        startQuizCountdown(quizChannel, qSent.id, quizState);
      }
    }

    await interaction.reply({ content: '✅ Pytanie quizowe zresetowane. Nowe pytanie wysłane!', flags: MessageFlags.Ephemeral });
  },
};

module.exports = {
  handleMessage,
  handleQuizAnswer,
  setQuizQuestion,
  resetQuizState,
  pickQuestion,
  buildQuestionEmbed,
  buildQuestionEmbedWithTime,
  buildWinnerEmbed,
  buildWinnerEmbedWithCountdown,
  buildLeaderboardEmbed,
  formatTimeLeftMinutes,
  updateLeaderboard,
  initLeaderboard,
  startQuizCountdown,
  startWinnerCountdown,
  clearQuizCountdown,
  resetQuizCommand,
  QUESTION_DURATION_MS,
  WRONG_COOLDOWN_MS,
  CORRECT_GOLD,
  CORRECT_XP,
  WRONG_GOLD_PENALTY,
};
