import type { GeneratedTestQuestion } from "@/features/test-engine/generator";

interface TestPrintSheetProps {
  setTitle: string;
  questions: readonly GeneratedTestQuestion[];
}

export function TestPrintSheet({ setTitle, questions }: TestPrintSheetProps) {
  return (
    <section aria-label="Yazdırılabilir sınav kağıdı" className="hidden text-black print:block">
      <div className="mb-6 border-b-2 border-black pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">
              LORN — Yazdırılabilir Değerlendirme Sınavı
            </p>
            <h1 className="mt-1 text-2xl font-extrabold">{setTitle}</h1>
          </div>
          <div className="text-right text-xs">
            <p>Soru Sayısı: {questions.length}</p>
            <p className="mt-2">Ad Soyad: ___________________________</p>
            <p className="mt-2">Tarih / Puan: _____________ / ______</p>
          </div>
        </div>
      </div>

      <ol className="space-y-5 text-sm">
        {questions.map((q) => (
          <li key={q.id} className="break-inside-avoid border-b border-gray-300 pb-4">
            <p className="font-bold">
              {q.index}. ({q.promptLabel}) {q.promptText}
            </p>

            {q.type === "TRUE_FALSE" ? (
              <div className="mt-2 space-y-1 pl-4">
                <p>Önerilen Karşılık: {q.pairedCandidate}</p>
                <p>( ) Doğru &nbsp;&nbsp;&nbsp;&nbsp; ( ) Yanlış</p>
              </div>
            ) : q.type === "MULTIPLE_CHOICE" || q.type === "MATCHING" ? (
              <div className="mt-2 grid grid-cols-2 gap-1.5 pl-4">
                {q.options.map((opt, idx) => (
                  <p key={opt}>
                    {String.fromCharCode(65 + idx)}) {opt}
                  </p>
                ))}
              </div>
            ) : (
              <div className="mt-4 pl-4">
                <p>Yanıt: ______________________________________________________________</p>
              </div>
            )}
          </li>
        ))}
      </ol>

      {questions[0]?.correctAnswer && (
        <div className="break-before-page pt-6">
          <h2 className="border-b-2 border-black pb-2 text-lg font-extrabold">
            Cevap Anahtarı — {setTitle}
          </h2>
          <ol className="mt-4 grid grid-cols-2 gap-2 text-xs">
            {questions.map((q) => (
              <li key={`ans-${q.id}`}>
                <strong>{q.index}.</strong>{" "}
                {q.type === "TRUE_FALSE"
                  ? q.correctAnswer === "TRUE"
                    ? "Doğru"
                    : `Yanlış (Doğrusu: ${q.truePairAnswer ?? ""})`
                  : q.correctAnswer}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
