export interface DailyQuote {
  id: number;
  text: string;
  author: string;
  theme: string;
}

/**
 * Curated collection of timeless literary, philosophical, and journaling wisdom.
 * Indexed deterministically by calendar date so every day opens with a fresh epigraph.
 */
export const DAILY_QUOTES: readonly DailyQuote[] = [
  {
    id: 1,
    text: 'How we spend our days is, of course, how we spend our lives.',
    author: 'Annie Dillard',
    theme: 'Attention',
  },
  {
    id: 2,
    text: 'You have power over your mind—not outside events. Realize this, and you will find strength.',
    author: 'Marcus Aurelius',
    theme: 'Clarity',
  },
  {
    id: 3,
    text: 'I write entirely to find out what I’m thinking, what I’m looking at, what I see and what it means.',
    author: 'Joan Didion',
    theme: 'Reflection',
  },
  {
    id: 4,
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant',
    theme: 'Habits',
  },
  {
    id: 5,
    text: 'Attention is the beginning of devotion.',
    author: 'Mary Oliver',
    theme: 'Presence',
  },
  {
    id: 6,
    text: 'Live the questions now. Perhaps you will then gradually, without noticing it, live along some distant day into the answer.',
    author: 'Rainer Maria Rilke',
    theme: 'Patience',
  },
  {
    id: 7,
    text: 'Luck is what happens when preparation meets opportunity.',
    author: 'Seneca',
    theme: 'Craft',
  },
  {
    id: 8,
    text: 'Write hard and clear about what hurts.',
    author: 'Ernest Hemingway',
    theme: 'Honesty',
  },
  {
    id: 9,
    text: 'To pay attention, this is our endless and proper work.',
    author: 'Mary Oliver',
    theme: 'Attention',
  },
  {
    id: 10,
    text: 'The best time to plant a tree was twenty years ago. The second best time is now.',
    author: 'Chinese Proverb',
    theme: 'Beginnings',
  },
  {
    id: 11,
    text: 'Happiness of your life depends upon the quality of your thoughts.',
    author: 'Marcus Aurelius',
    theme: 'Perspective',
  },
  {
    id: 12,
    text: 'Keep a notebook. Travel with it, eat with it, sleep with it. Slap into it every stray thought that flutters up into your brain.',
    author: 'Jack London',
    theme: 'Reflection',
  },
  {
    id: 13,
    text: 'It is not that we have a short time to live, but that we waste much of it.',
    author: 'Seneca',
    theme: 'Time',
  },
  {
    id: 14,
    text: 'Quiet the mind, and the soul will speak.',
    author: 'Ma Jaya Sati Bhagavati',
    theme: 'Stillness',
  },
  {
    id: 15,
    text: 'Small deeds done are better than great deeds planned.',
    author: 'Peter Marshall',
    theme: 'Momentum',
  },
  {
    id: 16,
    text: 'Fill your paper with the breathings of your heart.',
    author: 'William Wordsworth',
    theme: 'Reflection',
  },
  {
    id: 17,
    text: 'First say to yourself what you would be; and then do what you have to do.',
    author: 'Epictetus',
    theme: 'Intent',
  },
  {
    id: 18,
    text: 'Rest is not idleness, and to lie sometimes on the grass under trees is by no means a waste of time.',
    author: 'John Lubbock',
    theme: 'Rest',
  },
  {
    id: 19,
    text: 'We write to taste life twice, in the moment and in retrospect.',
    author: 'Anaïs Nin',
    theme: 'Memory',
  },
  {
    id: 20,
    text: 'Finish each day and be done with it. You have done what you could.',
    author: 'Ralph Waldo Emerson',
    theme: 'Grace',
  },
  {
    id: 21,
    text: 'Nothing is worth more than this day.',
    author: 'Johann Wolfgang von Goethe',
    theme: 'Presence',
  },
  {
    id: 22,
    text: 'Simplicity is about subtracting the obvious and adding the meaningful.',
    author: 'John Maeda',
    theme: 'Clarity',
  },
  {
    id: 23,
    text: 'One must still have chaos in oneself to be able to give birth to a dancing star.',
    author: 'Friedrich Nietzsche',
    theme: 'Creativity',
  },
  {
    id: 24,
    text: 'Do what you can, with what you have, where you are.',
    author: 'Theodore Roosevelt',
    theme: 'Agency',
  },
  {
    id: 25,
    text: 'The scariest moment is always just before you start.',
    author: 'Stephen King',
    theme: 'Beginnings',
  },
  {
    id: 26,
    text: 'Adopt the pace of nature: her secret is patience.',
    author: 'Ralph Waldo Emerson',
    theme: 'Patience',
  },
  {
    id: 27,
    text: 'What lies behind us and what lies before us are tiny matters compared to what lies within us.',
    author: 'Henry Stanley Haskins',
    theme: 'Resilience',
  },
  {
    id: 28,
    text: 'A walk about the park or a quiet hour with a pen restores what haste unravels.',
    author: 'Michel de Montaigne',
    theme: 'Stillness',
  },
  {
    id: 29,
    text: 'Act as if what you do makes a difference. It does.',
    author: 'William James',
    theme: 'Agency',
  },
  {
    id: 30,
    text: 'There is no greater agony than bearing an untold story inside you.',
    author: 'Maya Angelou',
    theme: 'Reflection',
  },
  {
    id: 31,
    text: 'Waste no more time arguing about what a good person should be. Be one.',
    author: 'Marcus Aurelius',
    theme: 'Integrity',
  },
  {
    id: 32,
    text: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
    theme: 'Habits',
  },
  {
    id: 33,
    text: 'In the midst of winter, I found there was, within me, an invincible summer.',
    author: 'Albert Camus',
    theme: 'Resilience',
  },
  {
    id: 34,
    text: 'Slow down and remember this: most things make no difference. Being busy is a form of laziness.',
    author: 'Tim Ferriss',
    theme: 'Focus',
  },
  {
    id: 35,
    text: 'It does not matter how slowly you go as long as you do not stop.',
    author: 'Confucius',
    theme: 'Momentum',
  },
  {
    id: 36,
    text: 'Every morning we are born again. What we do today is what matters most.',
    author: 'Buddha',
    theme: 'Renewal',
  },
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Converts a YYYY-MM-DD calendar date to a deterministic UTC day index.
 * Returns 0 if the date string is malformed.
 */
export function getDayNumberFromIso(isoDate: string): number {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(utcMs)) return 0;
  return Math.floor(utcMs / MS_PER_DAY);
}

/**
 * Returns a deterministic inspirational quote for the given calendar date,
 * refreshing automatically every day and supporting manual cycling via offset.
 */
export function getQuoteForDate(isoDate: string, offset = 0): DailyQuote {
  const total = DAILY_QUOTES.length;
  const dayNum = getDayNumberFromIso(isoDate);
  const safeOffset = Number.isFinite(offset) ? Math.trunc(offset) : 0;
  const index = (((dayNum + safeOffset) % total) + total) % total;
  return DAILY_QUOTES[index];
}

/**
 * Formats a quote cleanly for insertion into Today's reflection prompt field.
 */
export function formatQuoteAsPrompt(quote: DailyQuote): string {
  return `Reflect on: “${quote.text}” — ${quote.author}`;
}
