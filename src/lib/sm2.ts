export type Sm2Rating = 0 | 1 | 2 | 3; // 0: Repeat, 1: Hard, 2: Okay, 3: Easy

export const MIN_EASE_FACTOR = 1.3;
export const DEFAULT_EASE_FACTOR = 2.5;
const FIVE_MINUTES_DAYS = 5 / (24 * 60);

export interface Sm2State {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
}

export interface Sm2Result extends Sm2State {
  rating: Sm2Rating;
  nextReviewAt: Date;
  intervalLabel: string;
}

export const INITIAL_SM2_STATE: Sm2State = {
  easeFactor: DEFAULT_EASE_FACTOR,
  intervalDays: 0,
  repetitions: 0,
};

export function formatSm2IntervalLabel(intervalDays: number): string {
  if (intervalDays < 0.05) {
    return "≤ 5 dk";
  }
  if (intervalDays < 1) {
    const hours = Math.max(1, Math.round(intervalDays * 24));
    return `${hours} saat`;
  }
  const roundedDays = Math.round(intervalDays);
  if (roundedDays < 7) {
    return `${roundedDays} gün`;
  }
  if (roundedDays < 30) {
    const weeks = Math.max(1, Math.round(roundedDays / 7));
    return `${weeks} hafta`;
  }
  if (roundedDays < 365) {
    const months = Math.max(1, Math.round(roundedDays / 30));
    return `${months} ay`;
  }
  const years = Math.max(1, Math.round(roundedDays / 365));
  return `${years} yıl`;
}

export function calculateSm2(
  prev: Partial<Sm2State> | null | undefined,
  rating: Sm2Rating,
  now: Date = new Date(),
): Sm2Result {
  const prevEase = Math.max(MIN_EASE_FACTOR, prev?.easeFactor ?? DEFAULT_EASE_FACTOR);
  const prevInterval = Math.max(0, prev?.intervalDays ?? 0);
  const prevReps = Math.max(0, prev?.repetitions ?? 0);

  let easeFactor = prevEase;
  let intervalDays = 0;
  let repetitions = prevReps;

  if (rating === 0) {
    // Tekrar Et (Repeat): Sıfırla ve 5 dakika sonrasına planla
    repetitions = 0;
    intervalDays = FIVE_MINUTES_DAYS;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((prevEase - 0.2).toFixed(2)));
  } else if (rating === 1) {
    // Zor (Hard): Muhafazakâr artış, kolaylık katsayısında hafif düşüş
    repetitions = prevReps + 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((prevEase - 0.15).toFixed(2)));
    if (prevReps === 0) {
      intervalDays = 1;
    } else if (prevReps === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * 1.2));
    }
  } else if (rating === 2) {
    // İyi (Okay): Standart SM-2 ilerlemesi
    repetitions = prevReps + 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number(prevEase.toFixed(2)));
    if (prevReps === 0) {
      intervalDays = 3;
    } else if (prevReps === 1) {
      intervalDays = 7;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * easeFactor));
    }
  } else {
    // Kolay (Easy): Hızlandırılmış aralık + kolaylık bonusu
    repetitions = prevReps + 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((prevEase + 0.15).toFixed(2)));
    if (prevReps === 0) {
      intervalDays = 7;
    } else if (prevReps === 1) {
      intervalDays = 14;
    } else {
      intervalDays = Math.max(2, Math.round(prevInterval * easeFactor * 1.3));
    }
  }

  const nextReviewMs =
    rating === 0
      ? now.getTime() + 5 * 60 * 1000
      : now.getTime() + Math.round(intervalDays * 24 * 60 * 60 * 1000);

  return {
    rating,
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt: new Date(nextReviewMs),
    intervalLabel: formatSm2IntervalLabel(intervalDays),
  };
}

export function previewSm2Intervals(
  prev: Partial<Sm2State> | null | undefined,
  now: Date = new Date(),
): Record<Sm2Rating, string> {
  return {
    0: calculateSm2(prev, 0, now).intervalLabel,
    1: calculateSm2(prev, 1, now).intervalLabel,
    2: calculateSm2(prev, 2, now).intervalLabel,
    3: calculateSm2(prev, 3, now).intervalLabel,
  };
}

