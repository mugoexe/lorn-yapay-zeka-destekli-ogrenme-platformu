import { evaluateWrittenAnswer } from "@/features/test-engine/evaluator";

export type QuestionType = "TRUE_FALSE" | "MULTIPLE_CHOICE" | "MATCHING" | "WRITTEN";
export type AnswerDirection = "TERM" | "DEFINITION" | "BOTH";

export interface TestSourceCard {
  id: string;
  term: string;
  definition: string;
  hint?: string | null;
}

export interface TestSetupConfig {
  questionCount: number;
  answerWith: AnswerDirection;
  includeTrueFalse: boolean;
  includeMultipleChoice: boolean;
  includeMatching: boolean;
  includeWritten: boolean;
}

export interface GeneratedTestQuestion {
  id: string;
  index: number;
  cardId: string;
  type: QuestionType;
  promptLabel: "Terim" | "Tanım";
  promptText: string;
  answerLabel: "Terim" | "Tanım";
  correctAnswer: string;
  pairedCandidate?: string; // TRUE_FALSE modunda gösterilen eşleşme adayı
  truePairAnswer?: string; // TRUE_FALSE modunda kartın gerçek doğru karşılığı (cevap anahtarı için)
  isTruePair?: boolean;
  options: string[]; // MULTIPLE_CHOICE ve MATCHING seçenekleri
}

export interface UserQuestionResponse {
  answer: string;
  dontKnow?: boolean;
}

export interface GradedQuestionDetail {
  questionId: string;
  cardId: string;
  type: QuestionType;
  promptText: string;
  correctAnswer: string;
  userAnswer: string;
  dontKnow: boolean;
  isCorrect: boolean;
  blank?: boolean;
  uncertain?: boolean;
}

export interface GradedTestSummary {
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  dontKnowCount: number;
  scorePercent: number;
  byType: Record<QuestionType, { total: number; correct: number }>;
  details: GradedQuestionDetail[];
}

function createSeededRng(seedText: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export function getEnabledQuestionTypes(config: TestSetupConfig): QuestionType[] {
  const types: QuestionType[] = [];
  if (config.includeTrueFalse) types.push("TRUE_FALSE");
  if (config.includeMultipleChoice) types.push("MULTIPLE_CHOICE");
  if (config.includeMatching) types.push("MATCHING");
  if (config.includeWritten) types.push("WRITTEN");
  return types.length > 0 ? types : ["MULTIPLE_CHOICE"];
}

export function generateTestQuestions(
  cards: readonly TestSourceCard[],
  config: TestSetupConfig,
  seedKey?: string,
): GeneratedTestQuestion[] {
  if (cards.length === 0) {
    return [];
  }

  const rng = createSeededRng(
    seedKey ?? `${config.questionCount}:${config.answerWith}:${cards.map((c) => c.id).join("|")}`,
  );
  const boundedCount = Math.max(1, Math.min(cards.length, Math.floor(config.questionCount)));
  const selectedCards = shuffleArray(cards, rng).slice(0, boundedCount);
  const enabledTypes = getEnabledQuestionTypes(config);

  const matchingIndices: number[] = [];
  const questionTypes: QuestionType[] = selectedCards.map((_, idx) => {
    const qType = enabledTypes[idx % enabledTypes.length]!;
    if (qType === "MATCHING") {
      matchingIndices.push(idx);
    }
    return qType;
  });

  return selectedCards.map((card, idx) => {
    const qType = questionTypes[idx]!;
    // Matching grubunda tüm sorular aynı yönde olsun ki eşleştirme havuzu tutarlı kalsın
    const answerWithTerm =
      qType === "MATCHING"
        ? config.answerWith !== "DEFINITION"
        : config.answerWith === "TERM"
          ? true
          : config.answerWith === "DEFINITION"
            ? false
            : idx % 2 === 0;

    const promptLabel = answerWithTerm ? "Tanım" : "Terim";
    const answerLabel = answerWithTerm ? "Terim" : "Tanım";
    const promptText = answerWithTerm ? card.definition : card.term;
    const correctAnswer = answerWithTerm ? card.term : card.definition;

    const otherAnswers = Array.from(
      new Set(
        cards
          .filter((other) => other.id !== card.id)
          .map((other) => (answerWithTerm ? other.term : other.definition))
          .filter((val) => val.trim().toLowerCase() !== correctAnswer.trim().toLowerCase()),
      ),
    );

    if (qType === "TRUE_FALSE") {
      const canMakeFalse = otherAnswers.length > 0;
      const shouldBeTrue = !canMakeFalse || rng() < 0.5;
      const distractor = canMakeFalse
        ? (shuffleArray(otherAnswers, rng)[0] ?? correctAnswer)
        : correctAnswer;
      const pairedCandidate = shouldBeTrue ? correctAnswer : distractor;
      const actualTrue =
        pairedCandidate.trim().toLowerCase() === correctAnswer.trim().toLowerCase();

      return {
        id: `q-${idx + 1}-${card.id}`,
        index: idx + 1,
        cardId: card.id,
        type: "TRUE_FALSE",
        promptLabel,
        promptText,
        answerLabel,
        correctAnswer: actualTrue ? "TRUE" : "FALSE",
        pairedCandidate,
        truePairAnswer: correctAnswer,
        isTruePair: actualTrue,
        options: ["TRUE", "FALSE"],
      };
    }

    if (qType === "MULTIPLE_CHOICE") {
      const distractors = shuffleArray(otherAnswers, rng).slice(0, 3);
      const options = shuffleArray([correctAnswer, ...distractors], rng);
      return {
        id: `q-${idx + 1}-${card.id}`,
        index: idx + 1,
        cardId: card.id,
        type: "MULTIPLE_CHOICE",
        promptLabel,
        promptText,
        answerLabel,
        correctAnswer,
        options,
      };
    }

    if (qType === "MATCHING") {
      const poolFromMatching = matchingIndices.map((mIdx) => {
        const mCard = selectedCards[mIdx]!;
        return answerWithTerm ? mCard.term : mCard.definition;
      });
      const extraFromDeck = shuffleArray(otherAnswers, rng).slice(
        0,
        Math.max(0, 4 - poolFromMatching.length),
      );
      const uniquePool = Array.from(
        new Set([correctAnswer, ...poolFromMatching, ...extraFromDeck]),
      );
      return {
        id: `q-${idx + 1}-${card.id}`,
        index: idx + 1,
        cardId: card.id,
        type: "MATCHING",
        promptLabel,
        promptText,
        answerLabel,
        correctAnswer,
        options: shuffleArray(uniquePool, rng),
      };
    }

    return {
      id: `q-${idx + 1}-${card.id}`,
      index: idx + 1,
      cardId: card.id,
      type: "WRITTEN",
      promptLabel,
      promptText,
      answerLabel,
      correctAnswer,
      options: [],
    };
  });
}

export function gradeTestSubmission(
  questions: readonly GeneratedTestQuestion[],
  responses: Record<string, UserQuestionResponse | undefined>,
): GradedTestSummary {
  const byType: Record<QuestionType, { total: number; correct: number }> = {
    TRUE_FALSE: { total: 0, correct: 0 },
    MULTIPLE_CHOICE: { total: 0, correct: 0 },
    MATCHING: { total: 0, correct: 0 },
    WRITTEN: { total: 0, correct: 0 },
  };

  let correctCount = 0;
  let dontKnowCount = 0;

  const details: GradedQuestionDetail[] = questions.map((q) => {
    byType[q.type].total += 1;
    const resp = responses[q.id];
    const isDontKnow = Boolean(resp?.dontKnow) || !resp?.answer?.trim();

    if (isDontKnow) {
      dontKnowCount += 1;
      return {
        questionId: q.id,
        cardId: q.cardId,
        type: q.type,
        promptText: q.promptText,
        correctAnswer:
          q.type === "TRUE_FALSE"
            ? `${q.pairedCandidate ?? ""} (${q.correctAnswer === "TRUE" ? "Doğru" : "Yanlış"})`
            : q.correctAnswer,
        userAnswer: "",
        dontKnow: true,
        blank: !resp?.dontKnow,
        isCorrect: false,
      };
    }

    const rawAnswer = resp!.answer.trim();
    const written = q.type === "WRITTEN" ? evaluateWrittenAnswer(rawAnswer, q.correctAnswer) : null;
    const isCorrect = written ? written.correct : rawAnswer === q.correctAnswer.trim();

    if (isCorrect) {
      correctCount += 1;
      byType[q.type].correct += 1;
    }

    return {
      questionId: q.id,
      cardId: q.cardId,
      type: q.type,
      promptText: q.promptText,
      correctAnswer:
        q.type === "TRUE_FALSE"
          ? `${q.pairedCandidate ?? ""} (${q.correctAnswer === "TRUE" ? "Doğru" : "Yanlış"})`
          : q.correctAnswer,
      userAnswer: q.type === "TRUE_FALSE" ? (rawAnswer === "TRUE" ? "Doğru" : "Yanlış") : rawAnswer,
      dontKnow: false,
      uncertain: written?.matchKind === "semantic_tokens" || written?.matchKind === "typo_tolerant",
      isCorrect,
    };
  });

  const totalQuestions = questions.length;
  const wrongCount = Math.max(0, totalQuestions - correctCount - dontKnowCount);
  const scorePercent =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(1)) : 0;

  return {
    totalQuestions,
    correctCount,
    wrongCount,
    dontKnowCount,
    scorePercent,
    byType,
    details,
  };
}
