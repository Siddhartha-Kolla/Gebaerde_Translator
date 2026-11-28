/**
 * Spaced repetition for the vocabulary cards. A simplified SM-2: every card has an interval in days.
 * A card you know moves further into the future each time, a card you miss comes back soon.
 */

export type Grade = 'again' | 'good' | 'easy';

export type Schedule = {
  /** Growth of the interval. Cards that are hard for you grow more slowly. */
  ease: number;
  /** Days until the next review. 0 while the card is new or was just missed. */
  interval: number;
  /** Correct answers in a row. */
  reps: number;
  /** How often the card was missed. */
  lapses: number;
  /** When the card is due, in milliseconds since 1970. */
  due: number;
};

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
const START_EASE = 2.5;
const MIN_EASE = 1.3;
/** A missed card comes back in the same session after this long. */
const RETRY_AFTER = 10 * MINUTE;

export function newSchedule(now: number): Schedule {
  return { ease: START_EASE, interval: 0, reps: 0, lapses: 0, due: now };
}

export function review(schedule: Schedule, grade: Grade, now: number): Schedule {
  if (grade === 'again') {
    return {
      ease: Math.max(MIN_EASE, schedule.ease - 0.2),
      interval: 0,
      reps: 0,
      lapses: schedule.lapses + 1,
      due: now + RETRY_AFTER,
    };
  }

  const reps = schedule.reps + 1;
  let interval: number;
  let ease = schedule.ease;

  if (grade === 'good') {
    interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.max(schedule.interval + 1, Math.round(schedule.interval * ease));
  } else {
    interval = reps === 1 ? 3 : Math.max(schedule.interval + 2, Math.round(schedule.interval * ease * 1.3));
    ease += 0.15;
  }

  return { ease, interval, reps, lapses: schedule.lapses, due: now + interval * DAY };
}

export function isDue(schedule: Schedule, now: number): boolean {
  return schedule.due <= now;
}

/** The cards for one practice session: the ones that are due, most overdue first. */
export function dueSession<T extends { schedule: Schedule }>(cards: T[], now: number, limit = 20): T[] {
  return cards
    .filter((card) => isDue(card.schedule, now))
    .sort((a, b) => a.schedule.due - b.schedule.due)
    .slice(0, limit);
}

/** "in 3 Tagen", "morgen", "heute" for a short status line. */
export function describeDue(schedule: Schedule, now: number): string {
  if (isDue(schedule, now)) return schedule.reps === 0 && schedule.lapses === 0 ? 'Neu' : 'Fällig';
  const days = Math.ceil((schedule.due - now) / DAY);
  if (days <= 0) return 'Heute';
  if (days === 1) return 'Morgen';
  return `In ${days} Tagen`;
}
