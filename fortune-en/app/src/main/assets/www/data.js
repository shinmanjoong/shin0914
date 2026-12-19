/* Static content: Saju tables, daily reading texts, tarot deck, US lottery games. */
"use strict";

// ---------- Saju (Four Pillars) ----------
const ELEMENTS = ["Wood", "Fire", "Earth", "Metal", "Water"];
const ELEMENT_INFO = {
  Wood: { color: "Green", hex: "#3fae6a", numbers: [3, 8], direction: "East", season: "spring", emoji: "🌳" },
  Fire: { color: "Red", hex: "#e2533f", numbers: [2, 7], direction: "South", season: "summer", emoji: "🔥" },
  Earth: { color: "Yellow", hex: "#d9a43a", numbers: [5, 10], direction: "Center", season: "late summer", emoji: "⛰️" },
  Metal: { color: "White / Gold", hex: "#b9b4c9", numbers: [4, 9], direction: "West", season: "autumn", emoji: "⚔️" },
  Water: { color: "Blue / Black", hex: "#3d7fd6", numbers: [1, 6], direction: "North", season: "winter", emoji: "💧" },
};

// 10 Heavenly Stems (천간), Korean reading + element + yin/yang
const STEMS = [
  { ko: "갑", rom: "Gap", hanja: "甲", element: "Wood", yang: true, image: "a tall tree" },
  { ko: "을", rom: "Eul", hanja: "乙", element: "Wood", yang: false, image: "a flowering vine" },
  { ko: "병", rom: "Byeong", hanja: "丙", element: "Fire", yang: true, image: "the sun" },
  { ko: "정", rom: "Jeong", hanja: "丁", element: "Fire", yang: false, image: "a candle flame" },
  { ko: "무", rom: "Mu", hanja: "戊", element: "Earth", yang: true, image: "a mountain" },
  { ko: "기", rom: "Gi", hanja: "己", element: "Earth", yang: false, image: "a garden field" },
  { ko: "경", rom: "Gyeong", hanja: "庚", element: "Metal", yang: true, image: "a sword" },
  { ko: "신", rom: "Sin", hanja: "辛", element: "Metal", yang: false, image: "a jewel" },
  { ko: "임", rom: "Im", hanja: "壬", element: "Water", yang: true, image: "the ocean" },
  { ko: "계", rom: "Gye", hanja: "癸", element: "Water", yang: false, image: "spring rain" },
];

// 12 Earthly Branches (지지)
const BRANCHES = [
  { ko: "자", rom: "Ja", hanja: "子", animal: "Rat", emoji: "🐀", element: "Water" },
  { ko: "축", rom: "Chuk", hanja: "丑", animal: "Ox", emoji: "🐂", element: "Earth" },
  { ko: "인", rom: "In", hanja: "寅", animal: "Tiger", emoji: "🐅", element: "Wood" },
  { ko: "묘", rom: "Myo", hanja: "卯", animal: "Rabbit", emoji: "🐇", element: "Wood" },
  { ko: "진", rom: "Jin", hanja: "辰", animal: "Dragon", emoji: "🐉", element: "Earth" },
  { ko: "사", rom: "Sa", hanja: "巳", animal: "Snake", emoji: "🐍", element: "Fire" },
  { ko: "오", rom: "O", hanja: "午", animal: "Horse", emoji: "🐎", element: "Fire" },
  { ko: "미", rom: "Mi", hanja: "未", animal: "Goat", emoji: "🐐", element: "Earth" },
  { ko: "신", rom: "Sin", hanja: "申", animal: "Monkey", emoji: "🐒", element: "Metal" },
  { ko: "유", rom: "Yu", hanja: "酉", animal: "Rooster", emoji: "🐓", element: "Metal" },
  { ko: "술", rom: "Sul", hanja: "戌", animal: "Dog", emoji: "🐕", element: "Earth" },
  { ko: "해", rom: "Hae", hanja: "亥", animal: "Pig", emoji: "🐖", element: "Water" },
];

// Day of the month on which each month's solar term (절기: 소한, 입춘, 경칩 … 대설) begins, 1900–2099.
// Day = TERM_BASE[month - 1] + one digit of TERM_OFFSETS (12 digits per year, January first).
// Generated from an astronomical calendar (East Asian time); the solar month changes on that day.
const TERM_BASE = [4, 3, 4, 4, 4, 4, 6, 6, 6, 7, 6, 6];
const TERM_OFFSETS =
  "212122122221212122222222222223222222223233233222322122122221212122222222222222222222223233233222322122122221212122222222" +
  "222222222222223233233222322122122221212122222222212122222222222223223222222122122121212122222221212122222222222223223222" +
  "222122122121212122222221212122222222222223223222222122122121212122222221212122222222222223222222222122122111212122122221" +
  "212122222222222223222222222122122111212122122221212122222222222222222222222122122111212122122221212122222222222222222222" +
  "222122122111212122122221212122222222222222222222222112122111212122122121212122222222212122222222221112112111112122122121" +
  "212122222222212122222222221112112111112122122121212122222221212122222222221112112111112122122121212122122221212122222222" +
  "221112111111112122122111212122122221212122222222221112111111112122122111212122122221212122222222221111111111112122122111" +
  "212122122221212122222222221111111111112112122111212122122221212122222222221011111111112112112111212122122121212122222222" +
  "221011111111112112112111212122122121212122222222211011111111111112112111112122122121212122122221211011111111111112111111" +
  "112122122121212122122221211011111111111112111111112122122111212122122221211011111111111111111111112122122111212122122221" +
  "211011111111111111111111112122122111212122122221211011111111111111111111112112112111212122122221211011111111111011111111" +
  "112112112111212122122121211011111111111011111111112112112111212122122121211011111111101011111111111112112111112122122121" +
  "211011011111101011111111111112111111112122122121211011011110101011111111111111111111112122122111211011011110101011111111" +
  "111111111111112122122111211011011110101011111111111111111111112112112111211011011110101011111111111111111111112112112111" +
  "211011011110101011111111111011111111112112112111211011011010101011111111111011111111112112112111211011011010101011011111" +
  "101011111111111112111111111011011010101011011111101011111111111111111111111011011010101011011110101011111111111111111111" +
  "111011011000101011011110101011111111111111111111111011011000101011011110101011111111111111111111111001001000101011011110" +
  "101011111111111111111111111001001000101011011010101011111111111011111111111001001000101011011010101011011111111011111111" +
  "111001001000101011011010101011011111101011111111110001000000001011011010101011011111101011111111110000000000001011011010" +
  "101011011110101011111111110000000000001011011000101011011110101011111111110000000000001011001000101011011110101011111111";

const DAY_MASTER_TEXT = {
  Wood: "You grow toward the light. Patient, principled and generous, you do best when you have room to expand.",
  Fire: "You bring warmth and visibility. Expressive and passionate, you light up a room and inspire others.",
  Earth: "You are the steady ground others build on. Reliable and caring, you turn ideas into something real.",
  Metal: "You cut to what matters. Decisive and fair, you hold high standards and keep your word.",
  Water: "You flow around obstacles. Curious and perceptive, you understand people and adapt quickly.",
};

/* Relationship of today's element to your Day Master (the stem of your day pillar). */
const RELATIONS = {
  companion: {
    name: "Companion day", base: 72,
    overall: "Today mirrors your own energy. You feel like yourself, confident and clear about what you want.",
    love: "Shared interests spark connection. Plan something you both enjoy rather than something new.",
    money: "Hold steady. Avoid splitting costs or lending money today; keep accounts simple.",
    work: "Team up with peers. A colleague with a similar style could become an ally.",
    health: "Good stamina. Channel extra energy into a workout instead of stubbornness.",
    tip: "Listen before you push your own plan.",
  },
  resource: {
    name: "Support day", base: 86,
    overall: "Energy flows toward you. Help, advice and good timing arrive when you ask for them.",
    love: "Let someone take care of you. Accepting kindness deepens trust.",
    money: "A good day to research, compare and plan rather than spend on impulse.",
    work: "Learn something, ask a mentor, or read the fine print. Study pays off.",
    health: "Rest restores you quickly. An early night is worth more than an extra task.",
    tip: "Say yes to an offer of help.",
  },
  output: {
    name: "Expression day", base: 78,
    overall: "Your ideas want out. Create, speak up and share what you have been holding back.",
    love: "Say how you feel. Small, honest words land better than grand gestures.",
    money: "Your skills are your asset today. Pitch, post or sell something you made.",
    work: "Presentations, writing and brainstorming go well. Avoid over-promising.",
    health: "You may spend energy fast. Eat on time and stay hydrated.",
    tip: "Finish one creative thing before starting another.",
  },
  wealth: {
    name: "Wealth day", base: 82,
    overall: "Opportunities you can actually grab appear today. Practical moves bring results.",
    love: "Attraction is strong. Be the one who makes plans and follows through.",
    money: "Favorable for deals, negotiation and organizing finances. Check details twice.",
    work: "Results-oriented day. Close tasks, send invoices, ask for what you are owed.",
    health: "Don't skip meals while chasing goals.",
    tip: "Act on the opportunity, but read the terms.",
  },
  officer: {
    name: "Challenge day", base: 62,
    overall: "Responsibility and pressure arrive together. Discipline turns today's test into respect.",
    love: "Keep expectations realistic and avoid power struggles over small things.",
    money: "Watch for fees, fines and deadlines. Pay bills before they become problems.",
    work: "Rules and authority matter today. Follow procedure and document your work.",
    health: "Stress shows up in the body. Stretch, breathe and take short breaks.",
    tip: "Do the hardest task first.",
  },
};

const WESTERN_SIGNS = [
  // [sign, symbol, start month, start day]
  ["Capricorn", "♑", 12, 22], ["Aquarius", "♒", 1, 20], ["Pisces", "♓", 2, 19], ["Aries", "♈", 3, 21],
  ["Taurus", "♉", 4, 20], ["Gemini", "♊", 5, 21], ["Cancer", "♋", 6, 21], ["Leo", "♌", 7, 23],
  ["Virgo", "♍", 8, 23], ["Libra", "♎", 9, 23], ["Scorpio", "♏", 10, 23], ["Sagittarius", "♐", 11, 22],
];

// ---------- Tarot: Major Arcana ----------
const TAROT = [
  { n: 0, name: "The Fool", sym: "🎒", up: "New beginnings, spontaneity, a leap of faith", rev: "Recklessness, hesitation, holding back", yes: true },
  { n: 1, name: "The Magician", sym: "🪄", up: "Skill, willpower, turning ideas into action", rev: "Scattered focus, untapped talent, trickery", yes: true },
  { n: 2, name: "The High Priestess", sym: "🌙", up: "Intuition, inner knowing, quiet wisdom", rev: "Ignoring your gut, secrets, confusion", yes: null },
  { n: 3, name: "The Empress", sym: "🌾", up: "Abundance, nurturing, creativity", rev: "Neglect, creative block, dependence", yes: true },
  { n: 4, name: "The Emperor", sym: "👑", up: "Structure, leadership, stability", rev: "Rigidity, control issues, lack of discipline", yes: true },
  { n: 5, name: "The Hierophant", sym: "🔑", up: "Tradition, guidance, learning from a mentor", rev: "Breaking convention, questioning rules", yes: null },
  { n: 6, name: "The Lovers", sym: "💞", up: "Love, harmony, an important choice", rev: "Imbalance, misalignment, indecision", yes: true },
  { n: 7, name: "The Chariot", sym: "🏇", up: "Determination, momentum, victory", rev: "Lack of direction, losing control", yes: true },
  { n: 8, name: "Strength", sym: "🦁", up: "Courage, patience, gentle power", rev: "Self-doubt, low energy, impatience", yes: true },
  { n: 9, name: "The Hermit", sym: "🏮", up: "Reflection, solitude, searching within", rev: "Isolation, loneliness, avoiding advice", yes: null },
  { n: 10, name: "Wheel of Fortune", sym: "🎡", up: "Change, luck, a turning point", rev: "Bad timing, resisting change", yes: true },
  { n: 11, name: "Justice", sym: "⚖️", up: "Fairness, truth, cause and effect", rev: "Unfairness, dishonesty, avoiding accountability", yes: null },
  { n: 12, name: "The Hanged Man", sym: "🙃", up: "Pause, surrender, a new perspective", rev: "Stalling, needless sacrifice", yes: false },
  { n: 13, name: "Death", sym: "🦋", up: "Endings that make room for something new", rev: "Resisting change, stagnation", yes: false },
  { n: 14, name: "Temperance", sym: "🍶", up: "Balance, moderation, patience", rev: "Excess, imbalance, haste", yes: true },
  { n: 15, name: "The Devil", sym: "⛓️", up: "Temptation, attachment, unhealthy habits", rev: "Breaking free, regaining control", yes: false },
  { n: 16, name: "The Tower", sym: "⚡", up: "Sudden upheaval, revelation, breakthrough", rev: "Avoiding disaster, fear of change", yes: false },
  { n: 17, name: "The Star", sym: "⭐", up: "Hope, healing, renewed faith", rev: "Discouragement, lost faith", yes: true },
  { n: 18, name: "The Moon", sym: "🌕", up: "Uncertainty, dreams, intuition", rev: "Clarity returning, fears released", yes: false },
  { n: 19, name: "The Sun", sym: "☀️", up: "Joy, success, warmth", rev: "Temporary clouds, delayed happiness", yes: true },
  { n: 20, name: "Judgement", sym: "📯", up: "Awakening, reckoning, a calling", rev: "Self-doubt, ignoring the call", yes: true },
  { n: 21, name: "The World", sym: "🌍", up: "Completion, fulfillment, wholeness", rev: "Unfinished business, delays", yes: true },
];

const SPREADS = [
  { id: "daily", name: "Card of the day", positions: ["Today's message"] },
  { id: "three", name: "Past · Present · Future", positions: ["Past", "Present", "Future"] },
  { id: "yesno", name: "Yes or no", positions: ["Answer"] },
  { id: "love", name: "You · Them · The relationship", positions: ["You", "Them", "The relationship"] },
];

// ---------- US lottery games ----------
// main: pick `count` distinct numbers from 1..max. bonus: separate ball. digits: Pick N (0-9, repeats allowed).
// Rules last checked December 2026. Games change; always confirm with your state lottery.
const LOTTO_GAMES = [
  {
    id: "powerball", group: "Multi-state", name: "Powerball",
    main: { count: 5, max: 69, label: "White balls" }, bonus: { count: 1, max: 26, label: "Powerball", color: "red" },
    price: "$2 per play", draws: "Mon, Wed, Sat",
    note: "Add Power Play to multiply non-jackpot prizes.",
  },
  {
    id: "megamillions", group: "Multi-state", name: "Mega Millions",
    main: { count: 5, max: 70, label: "White balls" }, bonus: { count: 1, max: 24, label: "Mega Ball", color: "gold" },
    price: "$5 per play", draws: "Tue, Fri",
    note: "Every play includes a 2X–10X multiplier on non-jackpot prizes (since April 2025).",
  },
  {
    id: "millionaire", group: "Multi-state", name: "Millionaire for Life",
    main: { count: 5, max: 58, label: "White balls" }, bonus: { count: 1, max: 5, label: "Millionaire Ball", color: "green" },
    price: "$5 per play", draws: "Every night",
    note: "Launched February 2026, replacing Lucky for Life and Cash4Life in participating states. Top prize: $1 million a year for life.",
  },
  {
    id: "lottoamerica", group: "Multi-state", name: "Lotto America",
    main: { count: 5, max: 52, label: "White balls" }, bonus: { count: 1, max: 10, label: "Star Ball", color: "red" },
    price: "$1 per play", draws: "Mon, Wed, Sat",
    note: "Add All Star Bonus for $1 to multiply non-jackpot prizes. Sold in a smaller group of states.",
  },
  {
    id: "superlotto", group: "California", name: "SuperLotto Plus",
    main: { count: 5, max: 47, label: "Numbers" }, bonus: { count: 1, max: 27, label: "Mega number", color: "gold" },
    price: "$1 per play", draws: "Wed, Sat", note: "California only.",
  },
  {
    id: "lottotexas", group: "Texas", name: "Lotto Texas",
    main: { count: 6, max: 54, label: "Numbers" }, bonus: null,
    price: "$1 per play", draws: "Mon, Wed, Sat", note: "Texas only. Extra! add-on available.",
  },
  {
    id: "floridalotto", group: "Florida", name: "Florida Lotto",
    main: { count: 6, max: 53, label: "Numbers" }, bonus: null,
    price: "$2 per play", draws: "Wed, Sat", note: "Florida only. Add Double Play for $1 more per play.",
  },
  {
    id: "nylotto", group: "New York", name: "New York Lotto",
    main: { count: 6, max: 59, label: "Numbers" }, bonus: null,
    price: "$1 for two plays", draws: "Wed, Sat", note: "New York only. A Bonus number is drawn for second prize; you don't pick it.",
  },
  {
    id: "pick3", group: "Daily games (most states)", name: "Pick 3",
    digits: 3, price: null, draws: null,
    note: "Called Pick 3, Daily 3, Cash 3 or Play 3 depending on the state. Bet types and draw times vary by state.",
  },
  {
    id: "pick4", group: "Daily games (most states)", name: "Pick 4",
    digits: 4, price: null, draws: null,
    note: "Called Pick 4, Daily 4, Cash 4 or Play 4 depending on the state. Bet types and draw times vary by state.",
  },
];
