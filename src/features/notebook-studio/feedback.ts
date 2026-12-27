import { fold } from "@/server/documents/turkish";

export const key = (s: string) =>
  fold(s.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr"))
    .replace(/[.?!]+$/, "")
    .replace(/(\d),(\d)/g, "$1.$2");

// The same exact-answer and partial-credit rules apply to a Studio choice and a practice task.
export function scoreAnswer(expected: string[], input: string[], aliases: string[] = []) {
  const chosen = new Set(input.map(key));
  if (!expected.length) return 0;
  if (expected.length === 1 && chosen.size === 1 && aliases.some((s) => chosen.has(key(s))))
    return 1;
  const hits = expected.filter((s) => chosen.has(key(s))).length;
  return Math.max(0, (2 * hits - chosen.size) / expected.length);
}
export function correctPick(question: { answer: number }, choice?: number) {
  return choice !== undefined && scoreAnswer([String(question.answer)], [String(choice)]) === 1;
}
export function reviewTip(context: string, expected: string, submitted: string) {
  const mistake = key(expected + " " + submitted),
    cue = key(context);
  if (/hangi kod|http|forbidden|unauthorized/.test(cue + " " + mistake))
    return {
      category: "Konu",
      tip: /kimlik|izin|yetki/.test(cue)
        ? "Önce kimliğin doğrulanıp doğrulanmadığına bak. Ardından kullanıcının işlem iznini kontrol et."
        : "Durum adını ve açıklamasını aynı kodla eşleştir.",
    };
  if (
    /\d+\s*(?:kg|km|metre|gram|cm|tl|ml|dakika|saat|°c|%|puan|sn|saniye)\b|%\s*\d+|yuzde puan|birim/.test(
      mistake + " " + cue,
    )
  )
    return {
      category: "Birim",
      tip: /yuzde|%/.test(mistake + " " + cue)
        ? "Oran farkını yüzde puanla, göreli değişimi yüzdeyle ifade et."
        : "Değeri ve birimini birlikte oku. İki değeri karşılaştırmadan önce aynı birime çevir.",
    };
  if (/\b(?:ancak|haric|istisna|yalniz|yasak|degil(?:dir)?|\w+maz|\w+mez)\b/.test(cue))
    return {
      category: "İstisna",
      tip: "Genel kuralın hangi koşulda değiştiğini bul. Bu koşulu çıkardığında sonuç değişiyor mu?",
    };
  if (/hesap|toplam|ortalama|ranj|[×÷=]|islem sirasi|adim/.test(cue))
    return {
      category: "İşlem",
      tip: "Verilen değerleri ve aranan sonucu ayır. Önce işlem sırasını, sonra sonucu kontrol et.",
    };
  return {
    category: "Konu",
    tip: "Tanımın ayırt edici ifadesini bul. Seçtiğin yanıt hangi sözcükle uyuşmuyor?",
  };
}
export function unclear(guess: string, answer: string) {
  const g = key(guess),
    a = key(answer);
  return (
    /^(?:bilmiyorum|emin degilim|belki|sanirim)\b| veya /.test(g) ||
    guess.includes("?") ||
    (g.length >= 2 &&
      g !== a &&
      (a.startsWith(g) || g.split(" ").includes(a) || a.split(" ").includes(g))) ||
    (/^\d+$/.test(g) && a.startsWith(g + " "))
  );
}
