const noise = new Set(
  "bir nasıl nedir nelerdir neden hangi için olan nedir veya ile daha göre hakkında anlat açıklayın açıkla nasıl olur ne bu ve mi mı mu mü".split(
    " ",
  ),
);
export function words(text: string) {
  const formula = /[=+*/]/.test(text);
  return (
    text
      .normalize("NFC")
      .toLocaleLowerCase("tr")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).filter((w) => !noise.has(w) && (w.length > 1 || /[0-9]/.test(w) || formula));
}
export const fold = (word: string) =>
  word
    .replace(/ı/g, "i")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u");
// Exact educational synonyms also work when the local embedding model is offline.
const concepts = new Map<string, string>();
for (const group of [
  ["yürek", "kalp"],
  ["alyuvar", "eritrosit"],
  ["akyuvar", "lökosit"],
  ["bellek", "hafıza"],
  ["yanıt", "cevap"],
  ["sözcük", "kelime"],
  ["süreç", "proses"],
  ["olasılık", "ihtimal"],
  ["neden", "sebep"],
  ["görev", "işlev", "fonksiyon"],
  ["şehir", "kent"],
  ["ısıölçer", "termometre"],
  ["ivme", "akselerasyon"],
  ["yöntem", "metot"],
  ["öğrenci", "talebe"],
  ["kitaplık", "kütüphane"],
  ["bilgisayar", "kompüter"],
  ["sınav", "imtihan"],
  ["ölçüt", "kriter"],
]) {
  for (const word of group) concepts.set(fold(word), "$" + fold(group[0]!));
}
export function tokens(text: string) {
  const terms: string[] = [];
  for (const w of words(text)) {
    const flat = fold(w);
    const concept = concepts.get(flat);
    if (concept) terms.push(concept);
    terms.push(w, "~" + flat);
    if (w.length >= 5) terms.push("#" + flat.slice(0, 5));
    if (w.length >= 4) terms.push("@" + flat.slice(0, 4));
  }
  if (text.includes("="))
    for (const [formula] of text.matchAll(
      /\b[a-z0-9]{1,16}\s*=\s*[a-z0-9]{1,16}\s*[*\/+-]\s*[a-z0-9]{1,16}\b/gi,
    ))
      terms.push("=" + formula.replace(/\s/g, "").toLowerCase());
  return terms;
}
export function lexicalMatches(text: string, query: string) {
  const terms = new Set(tokens(text));
  return tokens(query).filter((t) => terms.has(t) && !t.startsWith("@")).length;
}
