// Preserve the source spelling on screen. Only normalize the text sent to the reader.
const spoken: Record<string, string> = {
  RAG: "reg",
  LLM: "el el em",
  NLP: "en el pi",
  GPU: "ci pi yu",
  CPU: "si pi yu",
  SQL: "es kü el",
  PDF: "pe de fe",
  embedding: "embeding",
  prompt: "promt",
  chunk: "çank",
  deployment: "diployment",
  schema: "şema",
  function: "fankşın",
  calling: "koling",
  tool: "tuul",
  API: "ey pi ay",
  AI: "ey ay",
  HTTP: "ha te te pe",
  HTTPS: "ha te te pe se",
  URL: "u re le",
  JSON: "ceysın",
  GET: "get",
  POST: "post",
  client: "klayınt",
  server: "sörvır",
  backend: "bek end",
  frontend: "front end",
  endpoint: "end point",
  request: "rikuest",
  response: "rispons",
  header: "hedır",
  body: "badi",
  authentication: "otentikeyşın",
  authorization: "otorizeyşın",
  retry: "ri tray",
  timeout: "taym aut",
  idempotency: "aydımpotınsi",
  parsing: "parsing",
  exponential: "eksponenşıl",
  backoff: "bek of",
  structured: "strakçırd",
  output: "aut put",
  token: "tokın",
  bearer: "berır",
  key: "ki",
};
export function pronounce(text: string) {
  return text
    .replace(/(\d+)\s*sn\b/g, "$1 saniye")
    .replace(/→/g, ", ardından ")
    .replace(/\b[A-Za-z]+\b/g, (s) => spoken[s] ?? spoken[s.toLowerCase()] ?? s)
    .replace(/\s+/g, " ")
    .trim();
}
