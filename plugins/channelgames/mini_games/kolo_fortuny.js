/**
 * 🎰 Koło Fortuny — mini gra kanałowa dla 3 graczy.
 *
 * Zasady (wzorowane na polskiej wersji Koła Fortuny):
 * - 3 graczy zbiera się w lobby na kanale #kolo_fortuny
 * - Bot tworzy tymczasowy kanał tekstowy i przenosi graczy
 * - Hasła to przysłowia, cytaty, nazwy filmów, zdania
 * - Tura: zakręć kołem → wybierz literę (lub kup samogłoskę / rozwiąż hasło)
 * - BANKRUT = utrata WSZYSTKICH punktów w grze (od początku)
 * - Błędne rozwiązanie = gracz odpada z rundy
 * - Gra trwa do odgadnięcia hasła (1 runda)
 * - Po odgadnięciu: nagrody, ranking, usunięcie kanału tymczasowego
 */

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ChannelType } = require('discord.js');
const channels = require('../../../config/channels');
const createEmbed = require('../../../shared/ui/createEmbed');
const { createButtons } = require('../../../shared/ui/createButtons');
const { createModal } = require('../../../shared/ui/createModal');
const colors = require('../../../config/colors');
const logger = require('../../../shared/logger/Logger');

// ============================================================
// STAŁE
// ============================================================

const VOWELS = ['A', 'Ą', 'E', 'Ę', 'I', 'O', 'Ó', 'U', 'Y'];
const VOWEL_COST = 100;
const REWARD_GOLD_WIN = 50;
const REWARD_XP_WIN = 10;
const REWARD_GOLD_LOSER = 5;
const REWARD_XP_LOSER = 2;
const TEMP_CHANNEL_CATEGORY_ID = null; // brak kategorii — tworzy na górze listy
const TEMP_CHANNEL_DELETE_AFTER_MS = 15 * 1000;
const MAX_PLAYERS = 3;
const GAME_TIMEOUT_MS = 30 * 60 * 1000;
const ANIMATION_FRAMES = ['🎰 **100**', '🎰 **500**', '🎰 **BANKRUT**', '🎰 **x2**', '🎰 **300**', '🎰 **PREZENT**', '🎰 **250**', '🎰 **KOLEJ**', '🎰 **750**', '🎰 **1000**'];

// ============================================================
// POLA KOŁA
// ============================================================

const WHEEL_SLOTS = [
  { label: '100', value: 100, weight: 12 },
  { label: '150', value: 150, weight: 12 },
  { label: '200', value: 200, weight: 12 },
  { label: '250', value: 250, weight: 10 },
  { label: '300', value: 300, weight: 8 },
  { label: '500', value: 500, weight: 6 },
  { label: '750', value: 750, weight: 4 },
  { label: '1000', value: 1000, weight: 3 },
  { label: '5000', value: 5000, weight: 3 },
  { label: 'BANKRUT', value: 'bankrut', weight: 8 },
  { label: 'KOLEJ', value: 'kolej', weight: 7 },
  { label: 'x2', value: 'x2', weight: 6 },
  { label: 'PREZENT', value: 'prezent', weight: 5 },
  { label: 'WYBIERZ', value: 'wybierz', weight: 4 },
];

function spinWheel() {
  const totalWeight = WHEEL_SLOTS.reduce(function (sum, s) { return sum + s.weight; }, 0);
  let r = Math.random() * totalWeight;
  for (const slot of WHEEL_SLOTS) {
    r -= slot.weight;
    if (r <= 0) return { ...slot };
  }
  return { ...WHEEL_SLOTS[WHEEL_SLOTS.length - 1] };
}

// ============================================================
// HASŁA — kategorie
// ============================================================

const PHRASES = {
  przysłowie: [
    'APETYT ROŚNIE W MIARĘ JEDZENIA',
    'CO NAGLE TO PO DIABLE',
    'GŁUPI MA SZCZĘŚCIE',
    'KTO POD KIM DOŁKI KOPIE TEN SAM W NIE WPADA',
    'NIE CZASZKI MNIEJ WAŻNE NIŻ SERCE',
    'PRAWDA CIĘ WYJMIE Z KAŻDEJ OPALI',
    'BEZ PRACY NIE MA KOŁACZY',
    'CUDZE CHWALIĆ SWOJE ZNAĆ',
    'CZAS TO PIENIĄDZ',
    'DAROWANEMU KONIOWI NIE PATRZY SIĘ W ZĘBY',
    'GORZEJ SIĘ PRACUJE NIŻ SIĘ MYŚLI',
    'JAK KTOŚ NIE MA CO ROBIC TO WCALE NIE ROBIC',
    'JAK KROPLA DRĄŻY SKAŁĘ',
    'JAK SIĘ KOGOŚ NIE LUBI TO SIĘ NIE LUBI',
    'KONIEC KOŃCÓW NAJLEPSZY',
    'KUĆ ŻELAZO PÓKI GORĄCE',
    'LEPIEJ PÓŹNO NIŻ WCALE',
    'MIARKA SIĘ PRZEBIERA',
    'MOCNO TRZYMAJ SIĘ SWOICH',
    'NA RYBY NIE MA JAK ICH NIE MA',
    'NAJPIERW PRACA POTEM PRZYJEMNOŚĆ',
    'NIE BIERZ SIĘ ZA COŚ CZEGO NIE ROZUMIESZ',
    'NIE CHWAL DNIA PRZED ZACHODEM SŁOŃCA',
    'NIE DA SIĘ NIE DA ALE DA SIĘ',
    'NIE MA NIEWIARY TYLKO ZŁA WIARA',
    'NIE MA TEGO ZŁEGO CO BY NA DOBRE NIE WYSZŁO',
    'NIE WSZYSTKO ZŁOTO CO SIĘ ŚWIECI',
    'NIE ZRABIAJ ŻEBY CIĘ NIE ZRABIALI',
    'NIECHCE SIĘ NIE CHCE ALE TRZEBA',
    'OD PRZYMIERZU DO PRZYMIERZU',
    'PALIĆ SIĘ ZACZYNA OD PIERWSZEJ ISKRY',
    'POCZEKAJMY A ZOBACZYMY',
    'POKÓJ NAM WSZYSTKIM POTRZEBNY',
    'RZECZYWISTOŚĆ PRZEWYŻSZA FIKCJĘ',
    'SŁOWA NIE SĄ WAŻNE LICZĄ SIĘ CZYNY',
    'SPOKÓJ NIE JEST DLA TCHÓRZY',
    'SZCZĘŚCIE SPRZYJA ODWAŻNYM',
    'TO JUŻ BYŁO',
    'TRUDNO ZOSTAĆ BOHATEREM',
    'W NOCY WSZYSTKIE KOTY SZARE',
    'WALCZYĆ DO KOŃCA',
    'WARTO BYĆ DOBRYM CZŁOWIEKIEM',
    'ŻYCIE JEST PIĘKNE',
    'ŻYCIE NIE JEST SPRAWIEDLIWE',
    'CZYM SKORUPKA NAPRAWA ZA MŁODU NASIĄKNIE',
    'GORSZY NIŻ DIABEŁ GO MAŁOWAĆ',
    'JAK CIĘ KRZYWDZĄ TAK SIĘ BROŃ',
    'KOWAL SWOJEGO SZCZĘŚCIA',
    'LEPIEJ Z MĄDRYM ZGUBIĆ NIŻ Z GŁUPIM ZNALEŹĆ',
    'MIŁOŚĆ CIERPLIWA JEST',
    'NA ZŁAMANIE KARKU',
    'NIE MA NIC ZA DARMO',
    'NIE WYWOŁUJ WILKA Z LASU',
    'OSTRZONE NOŻE MAJĄ KROTKIE ŻYCIE',
    'PATRZEĆ NA ŚWIAT PRZEZ RÓŻOWE OKULARY',
    'PRAWDA JAK OLIWA NA WIERZCH WYPŁYWA',
    'RAZ NA WODZIE RAZ POD WODĄ',
    'SZYCIE W RĘKAWIE',
    'TRAWA JEST ZAWSZE ZIELONA U SĄSIADA',
    'UCZYĆ SIĘ NA BŁĘDACH',
    'WIELKIEGO NIE UDAJ',
    'Z DUCHAMI NIE MA ŻARTÓW',
    'Z JAKIM PRZYSZEDŁ TAKI ZOSTAŁ',
    'ŻYCIE SĄ TO CHWILE',
  ],
  film: [
    'GONE WITH THE WIND',
    'STAR WARS',
    'PULP FICTION',
    'FORREST GUMP',
    'KRYMINALNE ZADRAPANIA',
    'OJCIEC CHRZESTNY',
    'LOT NAD KUKUŁCZYM GNIAZDEM',
    'ZWYCZAJNI LUDZIE',
    'WŁADCA PIERŚCIENI',
    'HARRY POTTER I KAMIEŃ FILOZOFICZNY',
    'SZEKSPIR W KOCHANIU',
    'PARK JURAJSKI',
    'INDYJANA JONES I POSZUKIWACZE ZAGINONEJ ARKI',
    'MATRIX',
    'MILCZENIE OWIEC',
    'SŁONECZNY WŁÓCZĘGA',
    'GLADIATOR',
    'BEN HUR',
    'TITANIC',
    'AVATAR',
    'SZUKAJĄC NEMO',
    'KROL LEW',
    'PIĘKNA I BESTIA',
    'ZAKLĘCI',
    'SHREK',
    'EPOKA LODOWCOWA',
    'TOY STORY',
    'SZYBCY I WŚCIEKLI',
    'MISSION IMPOSSIBLE',
    'JAMES BOND',
    'CASABLANCA',
    'KOSZMAR Z ULICY WIĄZÓW',
    'PODZIEMNY KRĄG',
    'SOK Z ŻUKA',
    'OJCIEC CHRZESTNY DRUGI',
    'TERMINATOR',
    'RAMBO PIERWSZA KREW',
    'CZŁOWIEK Z BLIZNĄ',
    'ZABÓJCZA BROŃ',
    'ZIELONA MILA',
    'SKAZANI NA SHAWSHANK',
    'NIKE',
    'AMADEUSZ',
    'MAD MAX NA DRODZE GNIEBIOSA',
    'CZARNOBYL',
    'GRA O TRON',
    'DOM Z PAPIERU',
    'BRACTWO PIERŚCIENIA',
    'DWIE WIEŻE',
    'POWRÓT KRÓLA',
    'ILUMINACJA',
    'PSY',
    'SEKS MISJA',
    'VANILLA SKY',
    'DZIEŃ ŚWIRA',
    'UPADŁY',
  ],
  cytat: [
    'BYĆ ALBO NIE BYĆ OTO JEST PYTANIE',
    'NIC CO LUDZKIE NIE JEST MI OBCE',
    'CARPE DIEM CHWYTAJ DZIEŃ',
    'JA JESTEM DROGĄ PRAWDĄ I ŻYCIEM',
    'KOCHAJ BLIŹNIEGO SWEGO JAK SIEBIE SAMEGO',
    'NIE MA NIC NOWEGO POD SŁOŃCEM',
    'WIEDZA JEST POTĘGĄ',
    'WOLNOŚĆ NIE JEST DAREM JEST PRAWEM',
    'CZŁOWIEK JEST TYM CO MYŚLI',
    'MYŚLĘ WIĘC JESTEM',
    'BYŁ SOBIE RAZ',
    'TO CO ROBIŁEM PRZEZ CAŁY DZIEŃ TO NIE TWOJE SPRAWY',
    'NIE SĄDZĄC BYCIE SĄDZONY',
    'NAJWAŻNIEJSZE JEST NIEWIDOCZNE DLA OCZU',
    'CZYŃ CO CHCESZ ALE NIE RAN INNYCH',
    'SZUKAJCIE A ZNAJDZIECIE',
    'PUKAJCIE A OTWORZĄ WAM',
    'BŁOGOSŁAWIENI CISI ALBOWIEM ONI POSIĄDĄ ZIEMIĘ',
    'MIŁOŚĆ ZAWSZE ZNAJDZIE DROGĘ',
    'NIC DWA RAZY SIĘ NIE ZDARZA',
    'JEDNO ŻYCIE JEDNA SZANSA',
    'NIE MNIEJ WAŻNE JAK COŚ POWIEDZIEĆ JAK TO ZROBIĆ',
    'KIEDY PADA DESZCZ PATRZ W NIEBO',
    'JUTRO BĘDZIE LEPIEJ',
    'NIE MA RZECZY NIEMOŻLIWYCH',
    'TRZEBA MARZYĆ BY MÓC SIĘGNĄĆ GWIAZD',
    'PRAWDZIWA SIŁA JEST W SERCU',
    'UCZ SIĘ JAKBYŚ MIAŁ ŻYĆ WIECZNIE',
    'NIE ZMARNUJ ŻYCIA',
    'KAŻDY JEST KOWALEM SWOJEGO LOSU',
    'ŚWIAT JEST PEŁEN CUDÓW',
    'GDZIE NIE MA DROGI WYBIERAMY NOWĄ',
    'NA DNIE ZNAJDUJEMY SKARBY',
    'BĄDŹ SOBĄ NIE UDAWAJ',
    'SŁOŃCE ZAWSZE WSTANIE',
  ],
  zdanie: [
    'DZISIAJ JEST PIĘKNY DZIEŃ',
    'CZAS LECZY RANY',
    'ŻYCIE JEST PIĘKNE',
    'WSZYSTKO BĘDZIE DOBRZE',
    'NIC NIE JEST WIECZNE',
    'PAMIĘTAJ O UŚMIECHU',
    'WARTO RYZYKOWAĆ',
    'MARZENIA SIĘ SPEŁNIAJĄ',
    'PRAWDA ZAWSZE WYJEDZIE NA WIERZCH',
    'SZUKAJ SZCZĘŚCIA W MAŁYCH RZECZACH',
    'RODZINA JEST NAJWAŻNIEJSZA',
    'PRZYJAŹŃ NIE ZNA GRANIC',
    'KAŻDY DZIEŃ TO NOWA SZANSA',
    'NIE PODDAWAJ SIĘ NIGDY',
    'PODĄŻAJ ZA SWOIM SERCIEM',
    'WIERZ W SIEBIE',
    'BĄDŹ DOBRY DLA INNYCH',
    'ŚWIAT JEST TWOIM DOMEM',
    'NIC NIE JEST DOSKONAŁE',
    'LUBIĘ CIĘ',
    'KOCHAM CIĘ NAD ŻYCIE',
    'JESTEŚ MOJĄ NADZIEJĄ',
    'WIECZNA MIŁOŚĆ ISTNIEJE',
    'NIE ZAPOMNIJ O MNIE',
    'RADOŚĆ JEST W NAS',
    'ŚMIECH TO ZDROWIE',
    'SPOKÓJ JEST CENNY',
    'DOBRO POWRACA',
    'WARTO BYĆ SOBĄ',
    'UŚMIECHNIJ SIĘ',
  ],
};

function getRandomPhrase() {
  const categories = Object.keys(PHRASES);
  const category = categories[Math.floor(Math.random() * categories.length)];
  const phrases = PHRASES[category];
  const phrase = phrases[Math.floor(Math.random() * phrases.length)];
  return { category, phrase };
}

// ============================================================
// FUNKCJE POMOCNICZE
// ============================================================

/**
 * Zwraca mapę: litera -> tablica indeksów wystąpień w haśle.
 */
function getLetterPositions(phrase) {
  const map = {};
  for (let i = 0; i < phrase.length; i++) {
    const ch = phrase[i];
    if (ch === ' ') continue;
    if (!map[ch]) map[ch] = [];
    map[ch].push(i);
  }
  return map;
}

/**
 * Sprawdza czy znak to samogłoska (polskie znaki).
 */
function isVowel(ch) {
  return VOWELS.includes(ch.toUpperCase());
}

/**
 * Sprawdza czy znak to spółgłoska.
 */
function isConsonant(ch) {
  return /^[A-ZĄĆĘŁŃÓŚŹŻ]$/i.test(ch) && !isVowel(ch);
}

// ============================================================
// BUDOWA EMBED
// ============================================================

/**
 * Buduje widok planszy z ukrytymi/odkrytymi literami.
 * Używa pogrubionej spacji jako separatora między wyrazami,
 * żeby Discord nie sklejał wyrazów w jedną linię.
 */
function buildBoardDisplay(phrase, revealed) {
  return phrase.split('').map(function (ch) {
    if (ch === ' ') return '** **';
    if (revealed.includes(ch)) return '**' + ch + '**';
    return '＿';
  }).join(' ');
}

/**
 * Embed gry (główny) — wyświetlany na tymczasowym kanale.
 */
function buildGameEmbed(game) {
  const board = buildBoardDisplay(game.phrase, game.revealed);
  const scoresLines = game.players.map(function (p, i) {
    const current = game.currentPlayerIndex === i ? '🔵 **' : '';
    const end = game.currentPlayerIndex === i ? '**' : '';
    const bankrut = p.bankrut ? ' 💀 [BANKRUT]' : '';
    const eliminated = p.eliminated ? ' ❌ [ODPADŁ]' : '';
    return current + '<@' + p.id + '> — **' + p.score + '** pkt' + (p.multiplier > 1 ? ' (x' + p.multiplier + ')' : '') + bankrut + eliminated + end;
  });

  const description = [
    '**Kategoria:** ' + game.category,
    '',
    '**Plansza:**',
    board,
    '',
    '**Punkty:**',
    scoresLines.join('\n'),
  ];

  let footerStr = 'Tura: <@' + game.players[game.currentPlayerIndex].id + '>';
  if (game.wheelResult) {
    const wr = game.wheelResult;
    if (wr.value === 'bankrut') footerStr += ' | 💥 BANKRUT! Punkty utracone!';
    else if (wr.value === 'kolej') footerStr += ' | ➡️ KOLEJ! Następny gracz!';
    else if (wr.value === 'x2') footerStr += ' | ✖️ Mnożnik x2!';
    else if (wr.value === 'prezent') footerStr += ' | 🎁 PREZENT! +200 pkt!';
    else if (wr.value === 'wybierz') footerStr += ' | ✋ WYBIERZ! Wybierz wartość!';
    else footerStr += ' | Wylosowano: **' + wr.label + '**';
  }

  return createEmbed({
    color: colors.minigames,
    title: '🎰 Koło Fortuny',
    description: description.join('\n'),
    footer: footerStr,
  });
}

/**
 * Embed rankingu (leaderboard) na kanale #kolo_fortuny.
 */
function buildLeaderboardEmbed(scores) {
  const sorted = Object.entries(scores || {})
    .sort(function (a, b) { return b[1] - a[1]; })
    .slice(0, 5);

  if (sorted.length === 0) {
    return createEmbed({
      color: colors.info,
      title: '🎰 Koło Fortuny — Ranking',
      description: 'Brak wyników. Bądź pierwszy! 🏆',
      footer: 'Xenon Bot • Koło Fortuny',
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
    title: '🎰 Koło Fortuny — Ranking Top 5',
    description: lines.join('\n'),
    footer: 'Xenon Bot • Koło Fortuny',
  });
}

/**
 * Embed lobby (kolejka).
 */
function buildLobbyEmbed(lobby) {
  const lines = lobby.map(function (userId, i) {
    return (i + 1) + '. <@' + userId + '>';
  });

  return createEmbed({
    color: colors.info,
    title: '🎰 Koło Fortuny — Lobby',
    description: 'Czekam na graczy **(' + lobby.length + '/' + MAX_PLAYERS + ')**\n\n' + lines.join('\n') + '\n\n' + (lobby.length < MAX_PLAYERS ? 'Użyj `/kolo-fortuny-dolacz` aby dołączyć!' : '✅ Wszyscy gracze gotowi! Tworzę kanał...'),
    footer: 'Xenon Bot • Koło Fortuny',
  });
}

/**
 * Embed końcowy — podsumowanie gry.
 */
function buildSummaryEmbed(game, winner) {
  const lines = game.players.map(function (p) {
    const isWinner = winner && p.id === winner.id;
    return (isWinner ? '🏆 **' : '') + '<@' + p.id + '> — **' + p.score + '** pkt' + (isWinner ? ' 🏆**' : '') + (p.eliminated ? ' [ODPADŁ]' : '') + (p.bankrut ? ' [BANKRUT]' : '');
  });

  let rewardsStr = '';
  if (winner) {
    rewardsStr = '\n\n🏆 **<@' + winner.id + '> wygrywa!**\n' +
      '+ ' + (REWARD_GOLD_WIN + Math.floor(winner.score / 10)) + ' 🪙\n' +
      '+ ' + REWARD_XP_WIN + ' ⚡';
  }

  return createEmbed({
    color: colors.success,
    title: '🎰 Koło Fortuny — Koniec gry!',
    description: '**Hasło:** ' + game.phrase + '\n\n**Wyniki:**\n' + lines.join('\n') + rewardsStr,
    footer: 'Kanał zostanie usunięty za ' + (TEMP_CHANNEL_DELETE_AFTER_MS / 1000) + 's',
  });
}

// ============================================================
// PRZYCISKI — zawsze aktywne, walidacja w backendzie
// ============================================================

function getGameButtons(game) {
  const gameId = game.channelId;
  const finished = game.finished;

  return [
    createButtons([
      {
        id: 'kolo_fortuny:spin:' + gameId,
        label: 'Zakręć kołem',
        style: 1,
        emoji: '🎰',
        disabled: finished,
      },
      {
        id: 'kolo_fortuny:letter:' + gameId,
        label: 'Wybierz literę',
        style: 2,
        emoji: '🔤',
        disabled: finished,
      },
      {
        id: 'kolo_fortuny:vowel:' + gameId,
        label: 'Kup samogłoskę (100)',
        style: 2,
        emoji: '🔊',
        disabled: finished,
      },
      {
        id: 'kolo_fortuny:solve:' + gameId,
        label: 'Rozwiąż hasło',
        style: 3,
        emoji: '💡',
        disabled: finished,
      },
    ]),
  ];
}

// ============================================================
// ZARZĄDZANIE STANEM GRY
// ============================================================

function createGameState(channelId, players, phrase, category) {
  const letterPositions = getLetterPositions(phrase);
  const revealed = [];

  for (let i = 0; i < phrase.length; i++) {
    const ch = phrase[i];
    if (ch === ' ') continue;
    if (!/^[A-ZĄĆĘŁŃÓŚŹŻ]$/i.test(ch)) {
      if (!revealed.includes(ch)) revealed.push(ch);
    }
  }

  return {
    channelId: channelId,
    phrase: phrase,
    category: category,
    letterPositions: letterPositions,
    revealed: revealed,
    players: players.map(function (p) {
      return {
        id: p.id,
        score: 0,
        multiplier: 1,
        eliminated: false,
        bankrut: false,
        pending: false,
      };
    }),
    currentPlayerIndex: Math.floor(Math.random() * players.length),
    wheelResult: null,
    awaitingLetter: false,
    finished: false,
    winner: null,
    messageId: null,
  };
}

// ============================================================
// LOGIKA GRY
// ============================================================

function findGameState(state, channelId) {
  return state.games[channelId] || null;
}

function handleSpin(state, channelId, userId) {
  const game = findGameState(state, channelId);
  if (!game) return { success: false, message: '❌ Gra nie istnieje.' };
  if (game.finished) return { success: false, message: '❌ Gra już się zakończyła.' };

  const player = game.players[game.currentPlayerIndex];
  if (!player || player.id !== userId) return { success: false, message: '❌ To nie Twoja tura!' };
  if (player.eliminated) return { success: false, message: '❌ Odpadłeś z rundy.' };

  if (game.awaitingLetter) return { success: false, message: '❌ Najpierw wybierz literę!' };

  const wheelResult = spinWheel();
  game.wheelResult = wheelResult;
  game.awaitingLetter = false;

  if (!game.pendingMultiplier) {
    player.multiplier = 1;
  }

  if (wheelResult.value === 'bankrut') {
    // BANKRUT resetuje punkty TYLKO aktualnemu graczowi
    player.score = 0;
    player.bankrut = true;
    game.wheelResult = null;
    nextTurn(game);
    return { success: true, result: 'bankrut', message: '💥 BANKRUT! <@' + userId + '> traci wszystkie punkty!' };
  }

  if (wheelResult.value === 'kolej') {
    game.wheelResult = null;
    nextTurn(game);
    return { success: true, result: 'kolej', message: '➡️ KOLEJ! Następny gracz!' };
  }

  if (wheelResult.value === 'x2') {
    player.multiplier = (player.multiplier || 1) * 2;
    game.pendingMultiplier = true;
    return { success: true, result: 'x2', message: '✖️ Mnożnik x2! Zakręć jeszcze raz!' };
  }

  if (wheelResult.value === 'prezent') {
    player.score += 200;
    game.wheelResult = null;
    return { success: true, result: 'prezent', message: '🎁 PREZENT! +200 pkt!' };
  }

  if (wheelResult.value === 'wybierz') {
    game.awaitingChoice = true;
    return { success: true, result: 'wybierz', message: '✋ WYBIERZ! Wybierz wartość spośród: 100, 200, 300, 500!' };
  }

  game.awaitingLetter = true;
  return { success: true, result: 'value', value: wheelResult.value, message: '🎰 Wylosowano **' + wheelResult.label + '**! Wybierz literę!' };
}

function handleConsonant(state, channelId, userId, letter) {
  const game = findGameState(state, channelId);
  if (!game) return { success: false, message: '❌ Gra nie istnieje.' };
  if (game.finished) return { success: false, message: '❌ Gra już się zakończyła.' };

  const player = game.players[game.currentPlayerIndex];
  if (!player || player.id !== userId) return { success: false, message: '❌ To nie Twoja tura!' };
  if (player.eliminated) return { success: false, message: '❌ Odpadłeś z rundy.' };
  if (!game.awaitingLetter) return { success: false, message: '❌ Najpierw zakręć kołem!' };

  const cleaned = letter.toUpperCase().trim();
  if (cleaned.length !== 1) return { success: false, message: '❌ Podaj pojedynczą literę.' };
  if (!isConsonant(cleaned)) return { success: false, message: '❌ To nie jest spółgłoska. Wybierz spółgłoskę.' };
  if (game.revealed.includes(cleaned)) return { success: false, message: '❌ Litera **' + cleaned + '** była już odkryta!' };

  const positions = game.letterPositions[cleaned];
  if (!positions) {
    game.awaitingLetter = false;
    game.wheelResult = null;
    player.multiplier = 1;
    game.pendingMultiplier = false;
    nextTurn(game);
    return { success: false, message: '❌ Brak litery **' + cleaned + '** w haśle! Kolejka przechodzi dalej.' };
  }

  game.revealed.push(cleaned);
  const count = positions.length;
  const wheelValue = (game.wheelResult.value === 'wybierz' ? game.pendingChoiceValue : game.wheelResult.value) || game.wheelResult.value;
  const points = wheelValue * count * player.multiplier;
  player.score += points;
  player.multiplier = 1;
  game.pendingMultiplier = false;
  game.awaitingLetter = false;
  game.wheelResult = null;

  const allLetters = Object.keys(game.letterPositions).filter(function (l) { return l !== ' '; });
  const allRevealed = allLetters.every(function (l) { return game.revealed.includes(l); });
  if (allRevealed) {
    game.finished = true;
    game.winner = player;
    return { success: true, won: true, player: player, message: '🎉 <@' + userId + '> odkrył ostatnią literę i wygrywa rundę! +**' + points + '** pkt!' };
  }

  return { success: true, message: '✅ Litera **' + cleaned + '** występuje **' + count + '** razy! +**' + points + '** pkt!' };
}

function handleVowelBuy(state, channelId, userId, letter) {
  const game = findGameState(state, channelId);
  if (!game) return { success: false, message: '❌ Gra nie istnieje.' };
  if (game.finished) return { success: false, message: '❌ Gra już się zakończyła.' };

  const player = game.players[game.currentPlayerIndex];
  if (!player || player.id !== userId) return { success: false, message: '❌ To nie Twoja tura!' };
  if (player.eliminated) return { success: false, message: '❌ Odpadłeś z rundy.' };
  if (player.score < VOWEL_COST) return { success: false, message: '❌ Nie masz wystarczająco punktów (potrzebne **' + VOWEL_COST + '**).' };

  const cleaned = letter.toUpperCase().trim();
  if (cleaned.length !== 1) return { success: false, message: '❌ Podaj pojedynczą literę.' };
  if (!isVowel(cleaned)) return { success: false, message: '❌ To nie jest samogłoska. Wybierz samogłoskę (A, Ą, E, Ę, I, O, Ó, U, Y).' };
  if (game.revealed.includes(cleaned)) return { success: false, message: '❌ Samogłoska **' + cleaned + '** była już odkryta!' };

  const positions = game.letterPositions[cleaned];
  if (!positions) {
    player.score -= VOWEL_COST;
    game.wheelResult = null;
    nextTurn(game);
    return { success: false, message: '❌ Brak samogłoski **' + cleaned + '** w haśle! Kolejka przechodzi dalej.' };
  }

  player.score -= VOWEL_COST;
  game.revealed.push(cleaned);

  const allLetters = Object.keys(game.letterPositions).filter(function (l) { return l !== ' '; });
  const allRevealed = allLetters.every(function (l) { return game.revealed.includes(l); });
  if (allRevealed) {
    game.finished = true;
    game.winner = player;
    return { success: true, won: true, player: player, message: '🎉 <@' + userId + '> odkrył samogłoskę **' + cleaned + '** i wygrywa rundę!' };
  }

  return { success: true, message: '✅ Samogłoska **' + cleaned + '** odkryta!' };
}

function handleSolve(state, channelId, userId, solution) {
  const game = findGameState(state, channelId);
  if (!game) return { success: false, message: '❌ Gra nie istnieje.' };
  if (game.finished) return { success: false, message: '❌ Gra już się zakończyła.' };

  const player = game.players[game.currentPlayerIndex];
  if (!player || player.id !== userId) return { success: false, message: '❌ To nie Twoja tura!' };
  if (player.eliminated) return { success: false, message: '❌ Odpadłeś z rundy.' };

  const cleaned = solution.toUpperCase().trim();

  if (cleaned === game.phrase) {
    game.finished = true;
    game.winner = player;

    if (!game.wheelResult) {
      player.score += 1000;
    } else {
      const wr = game.wheelResult;
      if (typeof wr.value === 'number') {
        player.score += wr.value;
      }
    }

    return { success: true, won: true, player: player, message: '🎉🎉🎉 <@' + userId + '> odgadł hasło! **' + game.phrase + '**' };
  }

  player.eliminated = true;

  const allEliminated = game.players.every(function (p) { return p.eliminated; });
  if (allEliminated) {
    game.finished = true;
    return { success: false, gameOver: true, message: '❌ Wszyscy odpadli! Nikt nie odgadł hasła: **' + game.phrase + '**' };
  }

  game.wheelResult = null;
  nextTurn(game);
  return { success: false, message: '❌ <@' + userId + '> podał błędne hasło! Odpadasz z rundy.' };
}

function nextTurn(game) {
  if (game.finished) return;
  const startIndex = game.currentPlayerIndex;
  let nextIndex = (startIndex + 1) % game.players.length;

  let attempts = 0;
  while (game.players[nextIndex].eliminated && attempts < game.players.length) {
    nextIndex = (nextIndex + 1) % game.players.length;
    attempts++;
  }

  if (game.players[nextIndex].eliminated) {
    game.finished = true;
    return;
  }

  game.currentPlayerIndex = nextIndex;
  game.awaitingLetter = false;
  game.awaitingChoice = false;
  game.wheelResult = null;
}

// ============================================================
// ANIMACJA KRĘCENIA KOŁEM
// ============================================================

async function playSpinAnimation(channel) {
  const frames = [];
  for (let i = 0; i < 5; i++) {
    const frame = ANIMATION_FRAMES[Math.floor(Math.random() * ANIMATION_FRAMES.length)];
    frames.push(frame);
  }

  // Pokaż ostatnią klatkę jako wynik (nie usuwaj jej — posłuży jako informacja)
  for (let i = 0; i < frames.length; i++) {
    const msg = await channel.send('🎰 **Koło się kręci...** ' + frames[i]).catch(function () { return null; });
    if (msg) {
      await sleep(400);
      await msg.delete().catch(function () {});
    }
  }
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

// ============================================================
// AKTUALIZACJA WIADOMOŚCI GRY
// ============================================================

async function updateGameMessage(channel, game) {
  if (!channel) return;
  const embed = buildGameEmbed(game);
  const buttons = getGameButtons(game);

  try {
    if (game.messageId) {
      const msg = await channel.messages.fetch(game.messageId).catch(function () { return null; });
      if (msg) {
        await msg.edit({ embeds: [embed], components: buttons }).catch(function () {});
        return;
      }
    }
    const sent = await channel.send({ embeds: [embed], components: buttons }).catch(function () { return null; });
    if (sent) {
      game.messageId = sent.id;
    }
  } catch (err) {
    logger.error('Kolo fortuny update message error: ' + err.message);
  }
}

// ============================================================
// AKTUALIZACJA RANKINGU (leaderboard)
// ============================================================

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
    logger.error('Kolo fortuny leaderboard error: ' + err.message);
  }
}

async function initLeaderboard(client) {
  try {
    const service = client.services.get('channelgames');
    if (!service) return;
    const state = service.getState().koloFortuny;
    if (state.leaderboardMessageId) return;
    const guild = client.guilds.cache.first();
    if (!guild) return;
    const channel = guild.channels.cache.get(channels.kolo_fortuny);
    if (!channel) return;
    const embed = buildLeaderboardEmbed(state.scores || {});
    const sent = await channel.send({ embeds: [embed] }).catch(function () { return null; });
    if (sent) {
      await sent.pin().catch(function () {});
      state.leaderboardMessageId = sent.id;
      await service._saveState();
    }
  } catch (err) {
    logger.error('Kolo fortuny init leaderboard error: ' + err.message);
  }
}

// ============================================================
// TWORZENIE KANAŁU TYMCZASOWEGO
// ============================================================

async function createTempChannel(guild, players) {
  const channelName = '🎰-kolo-fortuny-' + Date.now().toString(36);

  const permissionOverwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
    },
    {
      id: guild.members.me.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.EmbedLinks],
    },
  ];

  for (const p of players) {
    const member = await guild.members.fetch(p.id).catch(function () { return null; });
    if (member) {
      permissionOverwrites.push({
        id: member.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
      });
    }
  }

  try {
    const channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: TEMP_CHANNEL_CATEGORY_ID || null,
      permissionOverwrites: permissionOverwrites,
      topic: '🎰 Koło Fortuny — tymczasowy kanał gry',
    });

    return channel;
  } catch (err) {
    logger.error('Kolo fortuny create temp channel error: ' + err.message);
    return null;
  }
}

// ============================================================
// USUWANIE KANAŁU TYMCZASOWEGO
// ============================================================

function scheduleDeleteChannel(channel, delayMs) {
  setTimeout(async function () {
    try {
      await channel.delete('Koło Fortuny — koniec gry').catch(function () {});
    } catch (err) {
      logger.error('Kolo fortuny delete channel error: ' + err.message);
    }
  }, delayMs || TEMP_CHANNEL_DELETE_AFTER_MS);
}

// ============================================================
// ROZPOCZĘCIE GRY Z LOBBY
// ============================================================

async function startGameFromLobby(client, state, saveState) {
  const guild = client.guilds.cache.first();
  if (!guild) return;

  const lobby = state.lobby;
  if (lobby.length < MAX_PLAYERS) return;

  const players = lobby.splice(0, MAX_PLAYERS).map(function (id) { return { id: id }; });
  state.lobby = [];

  const { category, phrase } = getRandomPhrase();

  const channel = await createTempChannel(guild, players);
  if (!channel) {
    logger.error('Kolo fortuny: nie udało się stworzyć kanału tymczasowego');
    return;
  }

  const game = createGameState(channel.id, players, phrase, category);
  state.games[channel.id] = game;

  const embed = buildGameEmbed(game);
  const buttons = getGameButtons(game);
  const sent = await channel.send({ embeds: [embed], components: buttons }).catch(function () { return null; });
  if (sent) {
    game.messageId = sent.id;
  }

  const lobbyChannel = guild.channels.cache.get(channels.kolo_fortuny);
  if (lobbyChannel) {
    const lobbyEmbed = createEmbed({
      color: colors.success,
      title: '🎰 Koło Fortuny — Gra rozpoczęta!',
      description: 'Gra rozpoczyna się na kanale: <#' + channel.id + '>\n\nGracze: ' + players.map(function (p) { return '<@' + p.id + '>'; }).join(', '),
    });
    await lobbyChannel.send({ embeds: [lobbyEmbed] }).catch(function () {});
  }

  await channel.send('🎰 **Gra rozpoczyna się!**\n' + players.map(function (p) { return '<@' + p.id + '>'; }).join(', ')).catch(function () { return null; });

  // Automatyczne zakończenie gry po upływie limitu czasu (30 minut)
  game._timeout = setTimeout(async function () {
    if (game.finished) return;
    game.finished = true;
    const timeoutChannel = guild.channels.cache.get(channel.id);
    if (timeoutChannel) {
      await timeoutChannel.send('⏰ **Koniec czasu!** Gra trwała zbyt długo.').catch(function () {});
    }
    await endGame(client, state, saveState, channel.id, game);
  }, GAME_TIMEOUT_MS);

  await saveState();
}

// ============================================================
// ZAKOŃCZENIE GRY
// ============================================================

async function endGame(client, state, saveState, channelId, game) {
  // UWAGA: Nie sprawdzamy game.finished tutaj, ponieważ handleSolve/handleConsonant
  // ustawiają game.finished = true przed wywołaniem endGame.

  const guild = client.guilds.cache.first();
  if (!guild) return;

  const channel = guild.channels.cache.get(channelId);
  if (!channel) return;

  const winner = game.winner;
  const summaryEmbed = buildSummaryEmbed(game, winner);
  await channel.send({ embeds: [summaryEmbed] }).catch(function () {});

  if (winner) {
    const economyService = client.services.get('economy');
    const xpService = client.services.get('xp');

    if (economyService) {
      await economyService.addGold(winner.id, REWARD_GOLD_WIN + Math.floor(winner.score / 10), 'Koło Fortuny');
    }
    if (xpService) {
      await xpService.addXp(winner.id, REWARD_XP_WIN, 'Koło Fortuny');
    }

    if (!state.scores) state.scores = {};
    state.scores[winner.id] = (state.scores[winner.id] || 0) + 1;

    for (const p of game.players) {
      if (p.id !== winner.id) {
        if (economyService) await economyService.addGold(p.id, REWARD_GOLD_LOSER, 'Koło Fortuny');
        if (xpService) await xpService.addXp(p.id, REWARD_XP_LOSER, 'Koło Fortuny');
      }
    }

    const lobbyChannel = guild.channels.cache.get(channels.kolo_fortuny);
    if (lobbyChannel) {
      await updateLeaderboard(lobbyChannel, state);
    }
  }

  delete state.games[channelId];
  scheduleDeleteChannel(channel, TEMP_CHANNEL_DELETE_AFTER_MS);
  await saveState();
}

// ============================================================
// OBSŁUGA INTERAKCJI (PRZYCISKI)
// ============================================================

async function handleButton(interaction, state, saveState, client) {
  const customId = interaction.customId;
  const parts = customId.split(':');
  if (parts.length < 3) return;

  const action = parts[1];
  const channelId = parts[2];
  const userId = interaction.user.id;

  const game = findGameState(state, channelId);
  if (!game) {
    await interaction.reply({ content: '❌ Ta gra już nie istnieje (kanał został usunięty).', flags: MessageFlags.Ephemeral }).catch(function () {});
    return;
  }

  const channel = interaction.channel;

  if (action === 'spin') {
    const result = handleSpin(state, channelId, userId);
    if (!result.success) {
      await interaction.reply({ content: result.message, flags: MessageFlags.Ephemeral }).catch(function () {});
      return;
    }

    await interaction.deferUpdate().catch(function () {});

    // Animacja kręcenia kołem
    await playSpinAnimation(channel);

    if (result.result === 'wybierz') {
      const modal = createModal({
        id: 'kolo_fortuny:choosevalue:' + channelId,
        title: '🎰 Wybierz wartość',
        fields: [
          {
            id: 'value',
            label: 'Wybierz wartość (100, 200, 300, 500)',
            style: 1,
            placeholder: '200',
            minLength: 1,
            maxLength: 3,
          },
        ],
      });
      await interaction.showModal(modal).catch(function () {});
      return;
    }

    await updateGameMessage(channel, game);
    const reply = await channel.send(result.message).catch(function () { return null; });
    if (reply) setTimeout(function () { reply.delete().catch(function () {}); }, 3000);

    if (result.result === 'bankrut' || result.result === 'kolej') {
      await updateGameMessage(channel, game);
    }

    await saveState();
    return;
  }

  if (action === 'letter') {
    const modal = createModal({
      id: 'kolo_fortuny:consonant:' + channelId,
      title: '🔤 Wybierz spółgłoskę',
      fields: [
        {
          id: 'letter',
          label: 'Podaj spółgłoskę (jedna litera)',
          style: 1,
          placeholder: 'K',
          minLength: 1,
          maxLength: 1,
        },
      ],
    });
    await interaction.showModal(modal).catch(function () {});
    return;
  }

  if (action === 'vowel') {
    const modal = createModal({
      id: 'kolo_fortuny:vowelinput:' + channelId,
      title: '🔊 Kup samogłoskę (100 pkt)',
      fields: [
        {
          id: 'vowel',
          label: 'Podaj samogłoskę (A, Ą, E, Ę, I, O, Ó, U, Y)',
          style: 1,
          placeholder: 'A',
          minLength: 1,
          maxLength: 1,
        },
      ],
    });
    await interaction.showModal(modal).catch(function () {});
    return;
  }

  if (action === 'solve') {
    const modal = createModal({
      id: 'kolo_fortuny:solveinput:' + channelId,
      title: '💡 Rozwiąż hasło',
      fields: [
        {
          id: 'solution',
          label: 'Podaj całe hasło',
          style: 2,
          placeholder: 'APETYT ROŚNIE W MIARĘ JEDZENIA',
          minLength: 1,
          maxLength: 200,
        },
      ],
    });
    await interaction.showModal(modal).catch(function () {});
    return;
  }
}

// ============================================================
// OBSŁUGA MODALI
// ============================================================

async function handleModal(interaction, state, saveState, client) {
  const customId = interaction.customId;
  const parts = customId.split(':');
  if (parts.length < 3) return;

  const action = parts[1];
  const channelId = parts[2];
  const userId = interaction.user.id;

  const game = findGameState(state, channelId);
  if (!game) {
    await interaction.reply({ content: '❌ Ta gra już nie istnieje.', flags: MessageFlags.Ephemeral }).catch(function () {});
    return;
  }

  const channel = interaction.channel;

  if (action === 'choosevalue') {
    const valueStr = interaction.fields.getTextInputValue('value');
    const value = parseInt(valueStr, 10);
    if (![100, 200, 300, 500].includes(value)) {
      await interaction.reply({ content: '❌ Wybierz poprawną wartość: 100, 200, 300 lub 500.', flags: MessageFlags.Ephemeral }).catch(function () {});
      return;
    }

    game.wheelResult = { label: String(value), value: value };
    game.pendingChoiceValue = value;
    game.awaitingLetter = true;
    game.awaitingChoice = false;

    await interaction.deferUpdate().catch(function () {});
    await updateGameMessage(channel, game);
    const reply = await channel.send('✋ Wybrano wartość **' + value + '**! Wybierz literę!').catch(function () { return null; });
    if (reply) setTimeout(function () { reply.delete().catch(function () {}); }, 3000);
    await saveState();
    return;
  }

  if (action === 'consonant') {
    const letter = interaction.fields.getTextInputValue('letter');
    const result = handleConsonant(state, channelId, userId, letter);

    await interaction.deferUpdate().catch(function () {});

    if (result.won) {
      await endGame(client, state, saveState, channelId, game);
      return;
    }

    await updateGameMessage(channel, game);
    const reply = await channel.send(result.message).catch(function () { return null; });
    if (reply) setTimeout(function () { reply.delete().catch(function () {}); }, 5000);
    await saveState();
    return;
  }

  if (action === 'vowelinput') {
    const vowel = interaction.fields.getTextInputValue('vowel');
    const result = handleVowelBuy(state, channelId, userId, vowel);

    await interaction.deferUpdate().catch(function () {});

    if (result.won) {
      await endGame(client, state, saveState, channelId, game);
      return;
    }

    await updateGameMessage(channel, game);
    const reply = await channel.send(result.message).catch(function () { return null; });
    if (reply) setTimeout(function () { reply.delete().catch(function () {}); }, 5000);
    await saveState();
    return;
  }

  if (action === 'solveinput') {
    const solution = interaction.fields.getTextInputValue('solution');
    const result = handleSolve(state, channelId, userId, solution);

    await interaction.deferUpdate().catch(function () {});

    if (result.gameOver) {
      const reply = await channel.send(result.message).catch(function () { return null; });
      if (reply) setTimeout(function () { reply.delete().catch(function () {}); }, 5000);
      game.finished = true;
      await endGame(client, state, saveState, channelId, game);
      return;
    }

    if (result.won) {
      await endGame(client, state, saveState, channelId, game);
      return;
    }

    await updateGameMessage(channel, game);
    const reply = await channel.send(result.message).catch(function () { return null; });
    if (reply) setTimeout(function () { reply.delete().catch(function () {}); }, 5000);
    await saveState();
    return;
  }
}

// ============================================================
// OBSŁUGA WIADOMOŚCI (lobby + delegacja)
// ============================================================

async function handleMessage(message, ctx) {
  return false;
}

// ============================================================
// KOMENDY SLASH
// ============================================================

const joinCommand = {
  data: new SlashCommandBuilder()
    .setName('kolo-fortuny-dolacz')
    .setDescription('🎰 Dołącz do kolejki gry Koło Fortuny (wymaganych 3 graczy)'),

  async execute(interaction) {
    const service = interaction.client.services.get('channelgames');
    const state = service.getState().koloFortuny;
    const save = function () { return service._saveState(); };

    const userId = interaction.user.id;
    const lobbyChannelId = channels.kolo_fortuny;

    if (!lobbyChannelId || interaction.channelId !== lobbyChannelId) {
      await interaction.reply({ content: '❌ Tę komendę można użyć tylko na kanale <#' + lobbyChannelId + '>.', flags: MessageFlags.Ephemeral }).catch(function () {});
      return;
    }

    if (state.lobby.includes(userId)) {
      await interaction.reply({ content: '❌ Już jesteś w kolejce!', flags: MessageFlags.Ephemeral }).catch(function () {});
      return;
    }

    if (state.lobby.length >= MAX_PLAYERS) {
      await interaction.reply({ content: '❌ Kolejka jest już pełna (' + MAX_PLAYERS + '/' + MAX_PLAYERS + '). Poczekaj na następną grę.', flags: MessageFlags.Ephemeral }).catch(function () {});
      return;
    }

    for (const gameId of Object.keys(state.games)) {
      const game = state.games[gameId];
      if (game.players.some(function (p) { return p.id === userId; })) {
        await interaction.reply({ content: '❌ Jesteś już w grze na kanale <#' + gameId + '>.', flags: MessageFlags.Ephemeral }).catch(function () {});
        return;
      }
    }

    state.lobby.push(userId);
    await save();

    await interaction.reply({ content: '✅ Dołączyłeś do kolejki! (' + state.lobby.length + '/' + MAX_PLAYERS + ')', flags: MessageFlags.Ephemeral }).catch(function () {});

    const channel = interaction.channel;
    const embed = buildLobbyEmbed(state.lobby);
    const msg = await channel.send({ embeds: [embed] }).catch(function () { return null; });

    if (state.lobby.length >= MAX_PLAYERS) {
      await startGameFromLobby(interaction.client, state, save);
    }

    if (msg) {
      setTimeout(function () { msg.delete().catch(function () {}); }, 10000);
    }
  },
};

const resetCommand = {
  data: new SlashCommandBuilder()
    .setName('kolo-fortuny-reset')
    .setDescription('🎰 Zresetuj stan gry Koło Fortuny (admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const service = interaction.client.services.get('channelgames');
    const state = service.getState().koloFortuny;

    state.lobby = [];

    for (const channelId of Object.keys(state.games)) {
      const game = state.games[channelId];
      game.finished = true;
      const channel = interaction.guild.channels.cache.get(channelId);
      if (channel) {
        await channel.send('🔄 Gra została zresetowana przez admina.').catch(function () {});
        scheduleDeleteChannel(channel, 5000);
      }
    }

    state.games = {};
    state.scores = {};
    state.leaderboardMessageId = null;

    await service._saveState();
    await interaction.reply({ content: '✅ Koło Fortuny zresetowane!', flags: MessageFlags.Ephemeral }).catch(function () {});
  },
};

// ============================================================
// AUTO-RESTART (przywracanie rankingu)
// ============================================================

function startAutoRotate(client) {
  setTimeout(function () {
    initLeaderboard(client).catch(function () {});
  }, 5000);
}

function stopAutoRotate() {
  // Nie ma potrzeby — auto jest jednorazowe
}

// ============================================================
// EKSPORT
// ============================================================

module.exports = {
  handleMessage,
  handleButton,
  handleModal,
  startGameFromLobby,
  initLeaderboard,
  startAutoRotate,
  stopAutoRotate,
  joinCommand,
  resetCommand,
  buildLeaderboardEmbed,
  updateLeaderboard,
  TEMP_CHANNEL_DELETE_AFTER_MS,
};