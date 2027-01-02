// Daily fortune by birth animal. Same shape as daily-ko.js. Suggestions for today, never predictions.
export const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
export const BRANCHES = ["Ja", "Chuk", "In", "Myo", "Jin", "Sa", "O", "Mi", "Sin", "Yu", "Sul", "Hae"];
export const DAYS = {
  same: ["a day like you", "Today’s sign is the same as yours, so your usual self shows more strongly. Take on what you do well, and check once more for the mistake you always make."],
  pair: ["a day for two", "Today’s sign is the traditional partner of yours. It is a good day to share something you have been carrying alone. Think of one person you could ask."],
  trio: ["a day to join in", "Today’s sign belongs to the same group of three as yours. It is easier to match pace with people who want the same thing. Start with the work you do together."],
  clash: ["a day to stay loose", "Today’s sign sits directly across from yours, and plans may shift. Leave space between appointments and let a big decision wait a day."],
  rub: ["a day to soften words", "Today’s sign rubs against yours. Even a fair point can sound sharp, so read your message once more before you send it."],
  harm: ["a day to ask again", "Today’s sign and yours are easy to cross wires. Confirm dates and numbers in writing."],
  0: ["a day at your own pace", "Today shares your animal’s element. Skip the comparisons and finish one thing your way."],
  1: ["a day to speak up", "Your animal’s element feeds today’s. Put an idea into words or onto paper. It can be tiring, so keep the evening free."],
  2: ["a day for real results", "Your animal’s element manages today’s. Sorting, adding up and finishing all suit the day. Pick one job instead of several."],
  3: ["a day to hold steady", "Today’s element presses on your animal’s, and your list may feel heavy. Choose the one thing that must happen and let the rest wait."],
  4: ["a day to lean on someone", "Today’s element feeds your animal’s. Learn, rest and accept help. Be the first to say thank you."],
};
export const LINES = [
  ["You click with people who think like you.", "Say clearly which part is yours.", "Agree on how to split a bill first."],
  ["Let go of the need to win this one.", "Settle who does what before you begin.", "Set a rule before you lend money."],
  ["Share a meal with someone.", "Make something small and show it.", "Set a limit for food and fun."],
  ["Run the joke through your head first.", "Test a new method on a small scale.", "Watch out for mood shopping."],
  ["Someone would be glad to hear from you.", "Work that keeps you moving fits today.", "Write down what is coming in and going out."],
  ["Keeping a small promise goes a long way.", "Tidy up numbers and paperwork.", "Look for a subscription you no longer use."],
  ["If a request feels heavy, ask for time.", "Finish the most urgent thing first.", "Look at a big purchase again tomorrow."],
  ["One polite sentence will be remembered.", "Rules and deadlines make today easier.", "Check when your bills are due."],
  ["You may need some time alone.", "Study one thing in depth.", "Read to the end before you decide."],
  ["Listen to someone with more experience.", "Write up what you have learned.", "Put contracts and warranties somewhere safe."],
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STEMS = ["Gap", "Eul", "Byeong", "Jeong", "Mu", "Gi", "Gyeong", "Sin", "Im", "Gye"];
export const UI = {
  label: i => ANIMALS[i],
  stem: p => `${STEMS[p.stem]}-${BRANCHES[p.branch].toLowerCase()}`,
  date: (t, w) => `${WEEK[w]}, ${MONTHS[t.m - 1]} ${t.d}, ${t.y}`,
  today: (day, animal) => `Today is a ${day} day, the day of the ${animal}.`,
  title: (who, head) => `${who}: ${head}`,
  years: list => `Born in ${list.slice(0, -1).join(", ")} or ${list.at(-1)}`,
};
