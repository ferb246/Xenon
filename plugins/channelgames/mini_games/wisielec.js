/**
 * Wisielec — zgadywanie słowa litera po literze.
 * Mechanika:
 *   - Słowa losowane z walidacją przez polski Wiktionary
 *   - 7 etapów wisielca (ASCII) rysowany w embedzie
 *   - Embed wiadomości edytowany po każdym ruchu (poprawna/błędna litera)
 *   - Ranking top 5 — przypięta wiadomość aktualizowana po wygranej
 *   - Wygrana: +10 ⚡ (XP)
 *   - Błędna litera: cooldown 3s + reakcja ❌
 *   - Poprawna litera: reakcja ✅
 *   - Komenda /wisielec-reset (admin) — losuje nowe słowo
 *   - Nowe słowo co 10 minut (jeśli brak aktywnej gry)
 */

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const channels = require('../../../config/channels');
const createEmbed = require('../../../shared/ui/createEmbed');
const colors = require('../../../config/colors');
const logger = require('../../../shared/logger/Logger');

const MAX_LIVES = 7;
const WRONG_COOLDOWN_MS = 3 * 1000;
const REWARD_XP = 10;
const AUTO_ROTATE_MS = 10 * 60 * 1000;
const MIN_WORD_LEN = 3;
const MAX_WORD_LEN = 12;

const DICT_CACHE = new Map();
const CACHE_MAX = 5000;

const fallbackWords = [
  'dom', 'kot', 'pies', 'słońce', 'księżyc', 'woda', 'góra', 'las',
  'drzewo', 'kwiat', 'rzeka', 'morze', 'niebo', 'ziemia', 'deszcz',
  'śnieg', 'wiatr', 'ogień', 'kamień', 'droga', 'most', 'wieża',
  'okno', 'drzwi', 'stół', 'krzesło', 'lampa', 'książka', 'telefon',
  'komputer', 'samochód', 'rower', 'jabłko', 'gruszka', 'chleb', 'mleko',
  'serce', 'ręka', 'noga', 'głowa', 'oko', 'ucho', 'nos', 'usta',
  'pogoda', 'muzyka', 'film', 'gra', 'sen', 'praca',
  'miasto', 'wieś', 'ulica', 'kościół', 'szkoła',
  'lekarz', 'nauczyciel', 'kucharz', 'ogrodnik', 'kierowca',
  'żółw', 'ryba', 'ptak', 'wilk', 'niedźwiedź',
  'sarna', 'lis', 'zając', 'jaskółka', 'orzeł', 'bocian',
  'jabłoń', 'brzoza', 'sosna', 'dąb', 'klon', 'wierzba',
  'grzyb', 'trawa', 'liść', 'korzeń', 'nasiono',
  'buty', 'koszula', 'spodnie', 'czapka', 'kurtka',
  'talerz', 'kubek', 'garnek', 'patelnia', 'widelec',
  'guzik', 'sznurek', 'igła', 'nóż', 'nożyczki',
  'tarcza', 'młot', 'piła', 'śrubokręt', 'klucz',
  'obraz', 'ramka', 'lustro', 'świeca', 'wazon',
  'ogród', 'pole', 'sad', 'łąka', 'bagno',
  'wiosna', 'lato', 'jesień', 'zima', 'noc', 'dzień',
  'sobota', 'niedziela', 'poniedziałek', 'wtorek',
  'środa', 'czwartek', 'piątek', 'styczeń', 'luty',
  'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec',
  'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień',
  'pierścionek', 'naszyjnik', 'bransoletka', 'kolczyk',
  'gitara', 'fortepian', 'skrzypce', 'perkusja', 'trąbka',
  'piłka', 'rakieta', 'kij', 'bramka', 'boisko',
  'winda', 'schody', 'dach', 'ściana', 'podłoga',
  'sufit', 'parapet', 'okap', 'korytarz', 'piętro',
  'pociąg', 'autobus', 'tramwaj', 'metro', 'samolot',
  'statek', 'łódka', 'prom', 'helikopter', 'spadochron',
  'kompas', 'mapa', 'latarka', 'bateria', 'zegar',
  'radio', 'telewizor', 'pralka', 'lodówka', 'mikrofalówka',
  'kalkulator', 'długopis', 'ołówek', 'gumka', 'kartka',
  'torebka', 'plecak', 'walizka', 'kuferek', 'koszyk',
  'poduszka', 'koc', 'prześcieradło', 'firanka', 'dywan',
  'robot', 'automat', 'system', 'program',
  'algorytm', 'baza', 'dane', 'plik', 'katalog',
  'hasło', 'login', 'serwer', 'strona', 'internet',
  'poczta', 'list', 'paczka', 'kurier', 'adres',
  'komórka', 'tablet', 'laptop', 'ekran',
  'klawiatura', 'myszka', 'głośnik', 'słuchawki', 'mikrofon',
  'drukarka', 'skaner', 'kamera', 'projektor',
  'klimatyzator', 'wentylator', 'grzejnik', 'kuchenka', 'piekarnik',
  'zmywarka', 'ekspres', 'czajnik', 'toster', 'mikser',
];

async function isWordValid(word) {
  const key = word.toLowerCase().trim();
  if (DICT_CACHE.has(key)) return DICT_CACHE.get(key);
  try {
    const url = 'https://pl.wiktionary.org/w/api.php?action=query&titles=' + encodeURIComponent(key) + '&format=json';
    const res = await fetch(url);
    const data = await res.json();
    const pages = (data.query && data.query.pages) || {};
    const pageIds = Object.keys(pages);
    const exists = pageIds.length > 0 && !pageIds.includes('-1');
    if (DICT_CACHE.size >= CACHE_MAX) {
      const firstKey = DICT_CACHE.keys().next().value;
      DICT_CACHE.delete(firstKey);
    }
    DICT_CACHE.set(key, exists);
    return exists;
  } catch (e) {
    return true;
  }
}

async function fetchRandomPolishWord(state) {
  const used = (state && state.usedWords) || [];
  for (let attempt = 0; attempt < 30; attempt++) {
    const candidate = fallbackWords[Math.floor(Math.random() * fallbackWords.length)];
    if (used.includes(candidate)) continue;
    if (candidate.length < MIN_WORD_LEN || candidate.length > MAX_WORD_LEN) continue;
    const valid = await isWordValid(candidate);
    if (valid) return candidate;
  }
  let pick;
  do {
    pick = fallbackWords[Math.floor(Math.random() * fallbackWords.length)];
  } while (used.includes(pick) && used.length < fallbackWords.length);
  return pick;
}

function getHangmanDrawing(lives) {
  const stages = [
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '  O   |',
      ' /|\\  |',
      ' / \\  |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '  O   |',
      ' /|\\  |',
      ' /    |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '  O   |',
      ' /|\\  |',
      '      |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '  O   |',
      ' /|   |',
      '      |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '  O   |',
      '  |   |',
      '      |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '  O   |',
      '      |',
      '      |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '      |',
      '      |',
      '      |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
    [
      '\`\`\`',
      '  +---+',
      '  |   |',
      '      |',
      '      |',
      '      |',
      '      |',
      '=========',
      '\`\`\`',
    ].join('\n'),
  ];
  const idx = Math.max(0, Math.min(MAX_LIVES, MAX_LIVES - lives));
  return stages[idx];
}

function buildHangmanEmbed(state, opts) {
  opts = opts || {};
  const title = opts.title;
  const color = opts.color;
  const footer = opts.footer;
  const w = state.word || '';
  const guessed = state.guessed || [];
  const lives = state.lives != null ? state.lives : MAX_LIVES;
  const used = guessed.length > 0
    ? guessed.map(function (l) { return l.toUpperCase(); }).join(', ')
    : '—';
  const display = w
    ? w.split('').map(function (l) { return guessed.includes(l) ? '**' + l.toUpperCase() + '**' : '＿'; }).join(' ')
    : '\\_ \\_ \\_';
  const drawing = getHangmanDrawing(lives);
  const livesStr = '❤️'.repeat(lives) + '🖤'.repeat(MAX_LIVES - lives);
  const lines = [
    drawing,
    '**Hasło (' + w.length + ' liter):** ' + display,
    '**Życia:** ' + livesStr + ' (' + lives + '/' + MAX_LIVES + ')',
    '**Użyte litery:** ' + used,
  ];
  if (footer) {
    lines.push('');
    lines.push(footer);
  }
  return createEmbed({
    color: color || colors.minigames,
    title: title || '🎯 Wisielec',
    description: lines.join('\n'),
    footer: 'Za wygraną: +' + REWARD_XP + ' ⚡ | Błędna litera: cooldown ' + (WRONG_COOLDOWN_MS / 1000) + 's',
  });
}



// === Ranking (leaderboard) ===

function buildLeaderboardEmbed(scores) {
  const sorted = Object.entries(scores || {})
    .sort(function (a, b) { return b[1] - a[1]; })
    .slice(0, 5);

  if (sorted.length === 0) {
    return createEmbed({
      color: colors.info,
      title: '🏆 Wisielec — Ranking',
      description: 'Brak wyników. Bądź pierwszy! 🏆',
      footer: 'Xenon Bot • Wisielec',
    });
  }

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const lines = sorted.map(function (entry, i) {
    const userId = entry[0];
    const count = entry[1];
    const word = count === 1 ? 'wygrana' : (count < 5 ? 'wygrane' : 'wygranych');
    return medals[i] + ' <@' + userId + '> — **' + count + '** ' + word;
  });

  return createEmbed({
    color: '#FFD700',
    title: '🏆 Wisielec — Ranking Top 5',
    description: lines.join('\n'),
    footer: 'Xenon Bot • Wisielec',
  });
}

async function updateLeaderboard(channel, state) {
  if (!state.scores) state.scores = {};
  const embed = buildLeaderboardEmbed(state.scores);

  try {
    if (state.leaderboardMessageId) {
      const msg = await channel.messages.fetch(state.leaderboardMessageId).catch(function () { return null; });
      if (msg) {
        await msg.edit({ embeds: [embed] }).catch(function () {});
        return;
      }
    }
    const sent = await channel.send({ embeds: [embed] }).catch(function () { return null; });
    if (sent) {
      await sent.pin().catch(function () {});
      state.leaderboardMessageId = sent.id;
    }
  } catch (err) {
    logger.error('Hangman leaderboard error: ' + err.message);
  }
}

// === Edycja wiadomości gry ===

async function postOrEditGameMessage(channel, state) {
  if (!channel) return;
  const embed = buildHangmanEmbed(state, {
    title: state.gameActive ? '🎯 Wisielec' : '🎯 Wisielec — Nowa gra!',
  });

  try {
    if (state.wordMessageId) {
      const msg = await channel.messages.fetch(state.wordMessageId).catch(function () { return null; });
      if (msg) {
        await msg.edit({ embeds: [embed] }).catch(function () {});
        return;
      }
    }
    const sent = await channel.send({ embeds: [embed] }).catch(function () { return null; });
    if (sent) state.wordMessageId = sent.id;
  } catch (err) {
    logger.error('Hangman post message error: ' + err.message);
  }
}

async function startHangman(state, saveState, word) {
  const w = (word || await fetchRandomPolishWord(state)).toLowerCase();
  state.word = w;
  state.guessed = [];
  state.lives = MAX_LIVES;
  state.gameActive = true;
  state.timerEnd = Date.now() + AUTO_ROTATE_MS;
  if (!state.usedWords) state.usedWords = [];
  if (!state.usedWords.includes(w)) state.usedWords.push(w);
  if (state.usedWords.length > 200) state.usedWords = state.usedWords.slice(-200);
  await saveState();
  return { word: w, display: w.split('').map(function () { return '＿'; }).join(' ') };
}

// === Logika zgadywania (czysta) ===

async function handleHangmanGuess(state, saveState, userId, letter) {
  if (!state.gameActive || !state.word) {
    return { success: false, message: '❌ Gra wisielec nie jest aktywna. Użyj `/wisielec-reset` (admin).' };
  }

  const guessed = String(letter || '').toLowerCase().trim();
  if (guessed.length !== 1 || !/^[a-ząćęłńóśźż]$/i.test(guessed)) {
    return { success: false, message: '❌ Podaj pojedynczą literę.' };
  }
  if (state.guessed.includes(guessed)) {
    return { success: false, message: '❌ Litera **' + guessed.toUpperCase() + '** była już zgadywana!' };
  }

  if (state.userCooldowns && state.userCooldowns[userId] && Date.now() < state.userCooldowns[userId]) {
    const remaining = Math.ceil((state.userCooldowns[userId] - Date.now()) / 1000);
    return { success: false, cooldown: true, remaining: remaining };
  }

  state.guessed.push(guessed);

  if (state.word.includes(guessed)) {
    const won = state.word.split('').every(function (l) { return state.guessed.includes(l); });
    await saveState();
    if (won) {
      // Wygrana — punkt do rankingu
      if (!state.scores) state.scores = {};
      state.scores[userId] = (state.scores[userId] || 0) + 1;
      state.gameActive = false;
      await saveState();
      return {
        success: true,
        won: true,
        message: '🎉 <@' + userId + '> odgadł hasło!',
        xpReward: REWARD_XP,
      };
    }
    return { success: true, won: false, message: '✅ Litera **' + guessed.toUpperCase() + '**!' };
  } else {
    state.lives--;
    if (!state.userCooldowns) state.userCooldowns = {};
    state.userCooldowns[userId] = Date.now() + WRONG_COOLDOWN_MS;
    if (state.lives <= 0) {
      state.gameActive = false;
      await saveState();
      return { success: false, dead: true, message: '💀 Koniec gry!' };
    }
    await saveState();
    return { success: false, message: '❌ Brak litery **' + guessed.toUpperCase() + '**!' };
  }
}

async function setHangmanCooldown(state, saveState, userId, seconds) {
  if (!state.userCooldowns) state.userCooldowns = {};
  state.userCooldowns[userId] = Date.now() + seconds * 1000;
  await saveState();
}

// === Obsługa wiadomości na kanale #wisielec ===

async function handleMessage(message, ctx) {
  const channelGames = ctx.channelGames;
  const xpService = ctx.xpService;
  const state = channelGames.getState().hangman;
  const text = message.content.trim();

  // Jeśli tekst nie jest pojedynczą literą — usuń i nałóż cooldown
  if (text.length !== 1 || !/^[a-ząćęłńóśźż]$/i.test(text)) {
    if (text.length > 0) {
      const penalty = Math.min(Math.max(text.length, 1), 10);
      try {
        await channelGames.setHangmanCooldown(message.author.id, penalty);
        await message.delete().catch(function () {});
        const reply = await message.channel.send('❌ <@' + message.author.id + '>, na kanale wisielec podawaj **pojedyncze litery**! Spowolnienie: **' + penalty + 's**').catch(function () { return null; });
        if (reply) {
          let remaining = penalty;
          const tick = setInterval(async function () {
            remaining--;
            if (remaining <= 0) {
              clearInterval(tick);
              try { await reply.delete(); } catch (e) {}
              return;
            }
            try { await reply.edit('⏳ <@' + message.author.id + '>, możesz pisać za **' + remaining + 's**'); } catch (e) {}
          }, 1000);
        }
      } catch (err) {
        logger.error('Hangman non-letter error: ' + err.message);
      }
    }
    return true;
  }

  const result = await channelGames.handleHangmanGuess(message.author.id, text);
  if (!result) return true;

  // Cooldown — usuń wiadomość
  if (result.cooldown) {
    try {
      await message.delete().catch(function () {});
      const remaining = result.remaining || 1;
      const reply = await message.channel.send('⏳ <@' + message.author.id + '>, cooldown **' + remaining + 's**').catch(function () { return null; });
      if (reply) {
        let r = remaining;
        const tick = setInterval(async function () {
          r--;
          if (r <= 0) {
            clearInterval(tick);
            try { await reply.delete(); } catch (e) {}
            return;
          }
          try { await reply.edit('⏳ <@' + message.author.id + '>, możesz pisać za **' + r + 's**'); } catch (e) {}
        }, 1000);
      }
    } catch (err) {
      logger.error('Hangman cooldown error: ' + err.message);
    }
    return true;
  }

  try {
    if (result.dead) {
      // Koniec gry — wisielec pełny
      const embed = buildHangmanEmbed(state, {
        title: '💀 Koniec gry!',
        color: '#FF0000',
        footer: 'Nikt nie odgadł hasła. Hasło: **' + state.word + '**',
      });
      const channel = message.channel;
      if (state.wordMessageId) {
        const msg = await channel.messages.fetch(state.wordMessageId).catch(function () { return null; });
        if (msg) await msg.edit({ embeds: [embed] }).catch(function () {});
        else await channel.send({ embeds: [embed] }).catch(function () {});
      } else {
        await channel.send({ embeds: [embed] }).catch(function () {});
      }
      try { await message.react('❌').catch(function () {}); } catch (e) {}
      // Losuj nowe słowo po 5s
      setTimeout(async function () {
        try {
          await startHangman(state, function () { return channelGames._saveState(); }, null);
          await postOrEditGameMessage(channel, state);
        } catch (e) {
          logger.error('Hangman auto-restart error: ' + e.message);
        }
      }, 5000);
      return true;
    }

    if (result.won) {
      // Wygrana — dodaj XP, ranking, edytuj embed
      try { await xpService.addXp(message.author.id, result.xpReward, 'Wisielec'); } catch (e) {}
      try { await message.react('🎉').catch(function () {}); } catch (e) {}
      try { await message.react('⚡').catch(function () {}); } catch (e) {}

      const embed = buildHangmanEmbed(state, {
        title: '🎉 Odgadnięte hasło!',
        color: '#FFD700',
        footer: '<@' + message.author.id + '> zdobył **+' + REWARD_XP + ' ⚡**!',
      });
      const channel = message.channel;
      if (state.wordMessageId) {
        const msg = await channel.messages.fetch(state.wordMessageId).catch(function () { return null; });
        if (msg) await msg.edit({ embeds: [embed] }).catch(function () {});
      } else {
        await channel.send({ embeds: [embed] }).catch(function () {});
      }
      // Aktualizuj ranking
      await updateLeaderboard(channel, state);
      await channelGames._saveState();
      // Losuj nowe słowo po 5s
      setTimeout(async function () {
        try {
          await startHangman(state, function () { return channelGames._saveState(); }, null);
          await postOrEditGameMessage(channel, state);
        } catch (e) {
          logger.error('Hangman auto-restart error: ' + e.message);
        }
      }, 5000);
      return true;
    }

    if (result.success) {
      // Poprawna litera — reakcja + edytuj embed
      try { await message.react('✅').catch(function () {}); } catch (e) {}
      await postOrEditGameMessage(message.channel, state);
    } else {
      // Błędna litera — reakcja ❌ + usuń + edytuj embed (dorysuj część)
      try { await message.react('❌').catch(function () {}); } catch (e) {}
      await postOrEditGameMessage(message.channel, state);
    }
  } catch (err) {
    logger.error('Hangman reply error: ' + err.message);
  }
  return true;
}

// === Inicjalizacja rankingu przy starcie bota ===

async function initLeaderboard(client) {
  try {
    const service = client.services.get('channelgames');
    if (!service) return;
    const state = service.getState().hangman;
    if (state.leaderboardMessageId) return;
    const guild = client.guilds.cache.first();
    if (!guild) return;
    const channel = guild.channels.cache.get(channels.wisielec);
    if (!channel) return;
    const embed = buildLeaderboardEmbed(state.scores || {});
    const sent = await channel.send({ embeds: [embed] }).catch(function () { return null; });
    if (sent) {
      await sent.pin().catch(function () {});
      state.leaderboardMessageId = sent.id;
      await service._saveState();
    }
  } catch (err) {
    logger.error('Hangman init leaderboard error: ' + err.message);
  }
}

// === Auto-rotate co 10 minut (jeśli brak aktywnej gry) ===

let autoRotateInterval = null;
function startAutoRotate(client) {
  stopAutoRotate();
  autoRotateInterval = setInterval(async function () {
    try {
      const service = client.services.get('channelgames');
      if (!service) return;
      const state = service.getState().hangman;
      const guild = client.guilds.cache.first();
      if (!guild) return;
      const channel = guild.channels.cache.get(channels.wisielec);
      if (!channel) return;

      // Jeśli gra aktywna — pomiń (nie przerywaj)
      if (state.gameActive && state.word) return;

      // Jeśli ostatnia gra zakończona dawniej niż 30s temu — daj czas na reakcję
      if (state.timerEnd && Date.now() - state.timerEnd < 30 * 1000 && state.timerEnd > 0) return;

      await startHangman(state, function () { return service._saveState(); }, null);
      await postOrEditGameMessage(channel, state);
    } catch (err) {
      logger.error('Hangman auto-rotate error: ' + err.message);
    }
  }, AUTO_ROTATE_MS);
}

function stopAutoRotate() {
  if (autoRotateInterval) {
    clearInterval(autoRotateInterval);
    autoRotateInterval = null;
  }
}

// === Komendy slashowe ===

const startHangmanCommand = {
  data: new SlashCommandBuilder()
    .setName('wisielec-start')
    .setDescription('🎯 Uruchom grę wisielec — losuje słowo ze słownika (admin)')
    .addStringOption(function (opt) {
      return opt.setName('haslo')
        .setDescription('Opcjonalne własne hasło (3-12 liter)')
        .setRequired(false);
    })
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const word = interaction.options.getString('haslo');
    const service = interaction.client.services.get('channelgames');
    const state = service.getState().hangman;
    const save = function () { return service._saveState(); };
    const result = await startHangman(state, save, word ? word.toLowerCase().trim() : null);
    await interaction.reply({ content: '✅ Wisielec uruchomiony! Hasło: **' + result.word.length + '** liter.', flags: MessageFlags.Ephemeral });
    const channel = interaction.guild.channels.cache.get(channels.wisielec);
    if (channel) {
      // Usuń starą wiadomość gry
      if (state.wordMessageId) {
        const old = await channel.messages.fetch(state.wordMessageId).catch(function () { return null; });
        if (old) await old.delete().catch(function () {});
        state.wordMessageId = null;
      }
      await postOrEditGameMessage(channel, state);
      await service._saveState();
    }
  },
};

const resetHangmanCommand = {
  data: new SlashCommandBuilder()
    .setName('wisielec-reset')
    .setDescription('🎯 Zresetuj grę wisielec — losuje nowe słowo (admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const service = interaction.client.services.get('channelgames');
    const state = service.getState().hangman;
    const save = function () { return service._saveState(); };
    const channel = interaction.guild.channels.cache.get(channels.wisielec);

    // Usuń starą wiadomość gry
    if (channel && state.wordMessageId) {
      const old = await channel.messages.fetch(state.wordMessageId).catch(function () { return null; });
      if (old) await old.delete().catch(function () {});
      state.wordMessageId = null;
    }


    const result = await startHangman(state, save, null);
    await interaction.reply({ content: '✅ Wisielec zresetowany! Nowe słowo: **' + result.word.length + '** liter.', flags: MessageFlags.Ephemeral });
    if (channel) {
      await postOrEditGameMessage(channel, state);
      await service._saveState();
    }
  },
};

module.exports = {
  handleMessage,
  handleHangmanGuess,
  setHangmanCooldown,
  startHangman,
  fetchRandomPolishWord,
  isWordValid,
  buildHangmanEmbed,
  buildLeaderboardEmbed,
  updateLeaderboard,
  initLeaderboard,
  startAutoRotate,
  stopAutoRotate,
  startHangmanCommand,
  resetHangmanCommand,
  REWARD_XP,
  AUTO_ROTATE_MS,
  MAX_LIVES,
};
