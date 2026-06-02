const JSONProvider = require('../../../core/providers/JSONProvider');
const channels = require('../../../config/channels');
const liczenie = require('../mini_games/liczenie');
const lancuchSlow = require('../mini_games/lancuch_slow');
const quizFs = require('../mini_games/quiz_fs');
const wisielec = require('../mini_games/wisielec');
const koloFortuny = require('../mini_games/kolo_fortuny');

const CHANNEL_LICZENIE = channels.liczenie;
const CHANNEL_LANCUCH = channels.lancuch_slow;
const CHANNEL_QUIZ = channels.quiz_fs;
const CHANNEL_WISIELEC = channels.wisielec;
const CHANNEL_KOLO_FORTUNY = channels.kolo_fortuny;

class ChannelGamesService {
  constructor(dataDir) {
    this.db = new JSONProvider('channel_games', dataDir);
    this.state = {
      counting: { current: 0, lastCorrectNumber: 0, userCooldowns: {}, scores: {}, leaderboardMessageId: null },
      wordChain: { lastWord: null, recentWords: [], scores: {}, leaderboardMessageId: null },
      quiz: {
        currentQuestion: null,
        questionMessageId: null,
        winnerMessageId: null,
        leaderboardMessageId: null,
        usedQuestions: [],
        userCooldowns: {},
        timerEnd: null,
        scores: {},
      },
      hangman: { word: null, guessed: [], lives: 7, gameActive: false, usedWords: [], userCooldowns: {}, scores: {}, leaderboardMessageId: null, wordMessageId: null, timerEnd: null },
      koloFortuny: { lobby: [], games: {}, scores: {}, leaderboardMessageId: null, userCooldowns: {} },
    };
  }

  async init() {
    await this.db.init();
    const saved = await this.db.get('state');
    if (saved) this.state = { ...this.state, ...saved };
  }

  async _saveState() {
    await this.db.set('state', this.state);
  }

  getState() {
    return this.state;
  }

  /**
   * Obsługa wiadomości na kanałach gier.
   * Sprawdza kanał i deleguje do odpowiedniej mini gry.
   * Zwraca true jeśli wiadomość została obsłużona.
   */
  async handleMessage(message, services) {
    const channelId = message.channelId;

    if (CHANNEL_LICZENIE && channelId === CHANNEL_LICZENIE) {
      return liczenie.handleMessage(message, { channelGames: this, ...services });
    }

    if (CHANNEL_LANCUCH && channelId === CHANNEL_LANCUCH) {
      return lancuchSlow.handleMessage(message, { channelGames: this, ...services });
    }

    if (CHANNEL_QUIZ && channelId === CHANNEL_QUIZ) {
      return quizFs.handleMessage(message, { channelGames: this, ...services });
    }

    if (CHANNEL_WISIELEC && channelId === CHANNEL_WISIELEC) {
      return wisielec.handleMessage(message, { channelGames: this, ...services });
    }

    // Koło Fortuny — tylko slash + przyciski, nie używamy message-based input
    if (CHANNEL_KOLO_FORTUNY && channelId === CHANNEL_KOLO_FORTUNY) {
      return true;
    }

    return false;
  }

  // === Delegacje do modułów ===

  async handleCounting(userId, number) {
    return liczenie.handleCounting(this.state.counting, () => this._saveState(), userId, number);
  }

  async setCountingCooldown(userId, seconds) {
    return liczenie.setCountingCooldown(this.state.counting, () => this._saveState(), userId, seconds);
  }

  async handleWordChain(userId, word) {
    return lancuchSlow.handleWordChain(this.state.wordChain, () => this._saveState(), userId, word);
  }

  async setWordChainCooldown(userId, seconds) {
    return lancuchSlow.setWordChainCooldown(this.state.wordChain, () => this._saveState(), userId, seconds);
  }

  async handleQuizAnswer(userId, answer) {
    return quizFs.handleQuizAnswer(this.state.quiz, () => this._saveState(), userId, answer);
  }

  async handleHangmanGuess(userId, letter) {
    return wisielec.handleHangmanGuess(this.state.hangman, () => this._saveState(), userId, letter);
  }

  // === Delegacje do Koła Fortuny ===

  async handleKoloFortunyButton(interaction) {
    return koloFortuny.handleButton(interaction, this.state.koloFortuny, () => this._saveState(), interaction.client);
  }

  async handleKoloFortunyModal(interaction) {
    return koloFortuny.handleModal(interaction, this.state.koloFortuny, () => this._saveState(), interaction.client);
  }
}

module.exports = ChannelGamesService;