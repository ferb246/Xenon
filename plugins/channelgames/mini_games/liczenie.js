/**
 * Gra liczenie — użytkownicy liczą po kolei od 1.
 * Ranking top 5 — przypięta wiadomość aktualizowana po każdej poprawnej liczbie.
 */

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const channels = require('../../../config/channels');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');
const logger = require('../../../shared/logger/Logger');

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
      title: '🔢 Liczenie — Ranking',
      description: 'Brak wyników. Zacznij liczyć!',
      footer: 'Xenon Bot • Liczenie',
    });
  }

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const lines = sorted.map(([userId, count], i) =>
    `${medals[i]} <@${userId}> — **${count}** ${count === 1 ? 'poprawna liczba' : count < 5 ? 'poprawne liczby' : 'poprawnych liczb'}`
  );

  return createEmbed({
    color: colors.info,
    title: '🔢 Liczenie — Ranking Top 5',
    description: lines.join('\n'),
    footer: 'Xenon Bot • Liczenie',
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
    logger.error(`Counting leaderboard error: ${err.message}`);
  }
}

async function handleMessage(message, { channelGames, economyService }) {
  const text = message.content.trim();
  const isNumber = /^\d+$/.test(text);

  if (!isNumber) {
    const penalty = text.length;
    try {
      await channelGames.setCountingCooldown(message.author.id, penalty);
      await message.delete().catch(() => {});
      const reply = await message.channel.send(`❌ <@${message.author.id}>, na tym kanale podawaj tylko liczby! Spowolnienie: **${penalty}s**`);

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
      logger.error(`Counting non-number error: ${err.message}`);
    }
    return true;
  }

  const number = parseInt(text, 10);
  const result = await channelGames.handleCounting(message.author.id, number);

  if (result.cooldown) return true;

  try {
    if (result.success) {
      await message.react('🪙').catch(() => {});
      await economyService.addGold(message.author.id, result.goldReward, 'Liczenie');

      // Aktualizuj ranking (przypięta wiadomość)
      if (result.countingState) {
        await updateLeaderboard(message.channel, result.countingState);
      }
    } else if (result.wrong) {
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
    logger.error(`Counting reply error: ${err.message}`);
  }
  return true;
}

async function handleCounting(state, saveState, userId, number) {
  const expected = state.current + 1;
  const now = Date.now();

  if (!state.userCooldowns) state.userCooldowns = {};
  if (!state.scores) state.scores = {};
  if (state.lastCorrectNumber === undefined) state.lastCorrectNumber = 0;

  const cooldownExpiry = state.userCooldowns[userId];
  if (cooldownExpiry && now < cooldownExpiry) {
    const remaining = Math.ceil((cooldownExpiry - now) / 1000);
    return { success: false, cooldown: true, remaining };
  }

  if (number !== expected) {
    const lastCorrect = state.lastCorrectNumber;
    const penalty = Math.abs(number - lastCorrect);

    state.userCooldowns[userId] = now + penalty * 1000;
    await saveState();

    return {
      success: false,
      wrong: true,
      penalty,
      cooldownUntil: now + penalty * 1000,
      message: `❌ <@${userId}> pomylił się o **${penalty}**! Prawidłowa liczba to **${expected}**.`,
    };
  }

  state.current = number;
  state.lastCorrectNumber = number;

  // Punkty gracza
  state.scores[userId] = (state.scores[userId] || 0) + 1;

  delete state.userCooldowns[userId];
  await saveState();

  return {
    success: true,
    goldReward: 1,
    emoji: '🪙',
    countingState: state, // przekaż stan do aktualizacji rankingu
  };
}

async function resetCounting(state, saveState) {
  state.current = 0;
  state.lastCorrectNumber = 0;
  state.userCooldowns = {};
  state.scores = {};
  state.leaderboardMessageId = null;
  await saveState();
}

async function setCountingCooldown(state, saveState, userId, seconds) {
  if (!state.userCooldowns) state.userCooldowns = {};
  state.userCooldowns[userId] = Date.now() + seconds * 1000;
  await saveState();
}

// === Command slashowy ===

const resetCountingCommand = {
  data: new SlashCommandBuilder()
    .setName('liczenie-reset')
    .setDescription('🔢 Zresetuj grę liczenie na kanale #liczenie (admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const service = interaction.client.services.get('channelgames');
    const state = service.getState();
    await resetCounting(state.counting, () => service._saveState());

    await interaction.reply({ content: '✅ Liczenie zostało zresetowane!', flags: MessageFlags.Ephemeral });

    const liczenieChannel = interaction.guild.channels.cache.get(channels.liczenie);
    if (liczenieChannel) {
      await liczenieChannel.send('🔄 Liczenie zostało zresetowane przez admina! Zaczynamy od **1**.');
    }
  },
};

module.exports = { handleMessage, handleCounting, resetCounting, setCountingCooldown, resetCountingCommand };