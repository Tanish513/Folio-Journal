/**
 * Hand-written collection of 52 gentle, editorial diary prompts.
 * Strictly static and human-authored — zero AI generation or model calls.
 */
export const DIARY_PROMPTS: readonly string[] = [
  'What detail from today would you want to remember five years from now?',
  'Describe a sound, smell, or shift in light that stopped you for a second today.',
  'What conversation stayed with you after it ended, and why?',
  'Write about a small kindness you noticed or received recently.',
  'What felt heavier than it needed to be today, and what felt unexpectedly light?',
  'If you could keep just one hour of this week in a jar, which hour would it be?',
  'What is something you changed your mind about lately?',
  'Describe the room you are sitting in right now as if painting it for a friend.',
  'Who crossed your mind today that you have not spoken to in a while?',
  'What quiet routine has been anchoring your days without asking for credit?',
  'Write down a half-formed thought you have not had time to finish yet.',
  'What did you notice on a walk or commute that you usually rush past?',
  'What are you looking forward to—even if it is small and ordinary?',
  'When did you last feel completely unhurried?',
  'Write a short note to yourself from a calmer version of today.',
  'What book, song, meal, or film has been keeping you company lately?',
  'What is one boundary that protected your energy this week?',
  'Describe a place where you always breathe a little deeper.',
  'What surprised you about your own reaction to something recent?',
  'What unfinished project or letter is still tugging gently at your sleeve?',
  'Write about a weather pattern or season change you can feel arriving.',
  'What is something you are learning slowly, and how does the pace feel?',
  'Recall a meal you shared recently—who was at the table and what did it taste like?',
  'What worry looks smaller tonight than it did this morning?',
  'If today were a chapter in a memoir, what would you title it and why?',
  'What made you laugh out loud, or smile quietly to yourself, in the last few days?',
  'Describe an object on your desk or shelf and the story attached to it.',
  'What question have you been carrying around without needing an immediate answer?',
  'Write about a moment today when you felt genuinely present.',
  'What part of your day deserves more patience than you usually give it?',
  'Who taught you a habit you still keep without realizing it?',
  'What does rest actually look like for you right now—not in theory, in practice?',
  'Describe the view from the nearest window at this exact hour.',
  'What small victory went uncelebrated recently?',
  'Write about a piece of advice you once ignored that now makes complete sense.',
  'What are three ordinary textures, flavours, or colours you enjoyed this week?',
  'If you wrote a postcard about this week to a close friend, what would fit on the back?',
  'What felt honest today, even if it was imperfect?',
  'Describe a time this month when slowing down led to a better outcome.',
  'What is something you would like to leave behind before next week begins?',
  'Write about a skill or craft you admire in someone close to you.',
  'What part of your morning or evening feels most like yours?',
  'Recall a childhood memory that unexpectedly resurfaced recently.',
  'What is one thing you are curious about right now, purely for the joy of knowing?',
  'Describe a moment when silence said more than words could.',
  'What have you outgrown gently, without needing a dramatic goodbye?',
  'Write about a street, park, café, or corner of your city that feels familiar.',
  'What gave you a flicker of creative energy in the last few days?',
  'If you did not have to optimize anything tomorrow, how would you spend the afternoon?',
  'What truth feels easier to write on paper than to say aloud?',
  'Describe the pace of your thoughts tonight—fast, steady, scattered, or still?',
  'What small promise to yourself felt good to keep lately?',
];

export function pickRandomDiaryPrompt(exclude?: string): string {
  const pool = exclude
    ? DIARY_PROMPTS.filter((p) => p !== exclude)
    : [...DIARY_PROMPTS];
  const list = pool.length > 0 ? pool : DIARY_PROMPTS;
  const idx = Math.floor(Math.random() * list.length);
  return list[idx];
}
