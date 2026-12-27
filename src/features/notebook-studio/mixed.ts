import type { Attempt } from "@/server/ai/schemas/studio";
import { correctPick, key } from "./feedback";
export function passed(a: Attempt, i: number, q: { answer: number }) {
  const r = a.responses?.[i];
  return r ? r.score === 1 : correctPick(q, a.answers[i]);
}
export function dueIndices(a: Attempt, now = Date.now()) {
  return Object.entries(a.history ?? {})
    .filter(([, v]) => v.due !== null && v.due <= now)
    .map(([i]) => Number(i));
}
export function recordResult(
  a: Attempt,
  i: number,
  score: number,
  concept: string,
  skill: string,
  answer: string,
  now = Date.now(),
) {
  const previous = a.history?.[i];
  const delayed = !!(previous?.due && previous.due <= now);
  const target = key(answer);
  const history = (a.history ??= {});
  history[i] = {
    concept,
    skill,
    first: previous?.first ?? score,
    last: score,
    tries: (previous?.tries ?? 0) + 1,
    due: score < 1 ? now + 86400000 : delayed ? null : (previous?.due ?? null),
    delayed: (previous?.delayed ?? 0) + Number(delayed),
    retained: (previous?.retained ?? 0) + Number(delayed && score === 1),
    repeated: (previous?.repeated ?? 0) + Number(previous?.target === target && previous.last < 1),
    target,
  };
}
