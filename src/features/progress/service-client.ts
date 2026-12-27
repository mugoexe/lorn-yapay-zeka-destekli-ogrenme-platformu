export type Topic = {
  id: string;
  title: string;
  weak: number;
  seen: number;
  accuracy: number | null;
  questions: number;
};
export function priority(t: Topic) {
  const difficulty = t.seen ? t.weak / t.seen : 0;
  const missed = t.accuracy === null ? 0 : 1 - t.accuracy / 100;
  return Math.max(difficulty, missed);
}
export function practicePath(t: Topic) {
  return (
    "/sets/" +
    t.id +
    (t.weak ? "/study?focus=weak" : t.accuracy !== null && t.accuracy < 70 ? "/learn" : "/study")
  );
}
