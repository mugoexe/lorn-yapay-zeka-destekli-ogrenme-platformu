import { PagePreview } from "./page-preview";
export interface Proof {
  context?: string;
  label?: string;
  claim?: string;
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  pageNumber: number;
  version?: string;
  pdf?: boolean;
  excerpt: string;
}
export function Evidence({ proof }: { proof: Proof }) {
  const exact = proof.claim
    ?.replace(/\[\d+\]/g, "")
    .replace(/\*\*/g, "")
    .trim();
  const quote = exact && exact.length > 12 && proof.excerpt.includes(exact) ? exact : proof.excerpt;
  const url =
    "/api/source/" +
    encodeURIComponent(proof.chunkId) +
    "?v=" +
    encodeURIComponent(proof.version ?? "") +
    "&p=" +
    proof.pageNumber;
  return (
    <div className="my-3 space-y-2 break-words rounded-xl border border-line bg-card p-4 text-sm">
      <p className="font-bold">
        {proof.sourceTitle}
        {proof.pdf ? " · Sayfa " + proof.pageNumber : ""}
      </p>
      <blockquote className="leading-relaxed text-ink-muted">{quote}</blockquote>
      {(proof.context || quote !== proof.excerpt) && (
        <details>
          <summary className="cursor-pointer font-semibold text-accent">
            Alıntının tamamını oku
          </summary>
          <p className="mt-2 whitespace-pre-line leading-relaxed">
            {proof.context ?? proof.excerpt}
          </p>
        </details>
      )}
      {proof.pdf && proof.version && (
        <>
          {proof.claim && (
            <PagePreview url={url} quote={proof.context ?? proof.excerpt} claim={proof.claim} />
          )}
          <a
            className="inline-block font-semibold text-accent underline"
            href={url + "#page=" + proof.pageNumber}
            target="_blank"
            rel="noopener noreferrer"
          >
            PDF’de sayfayı aç ↗
          </a>
        </>
      )}
      {!proof.version && <p>Eski alıntı · Belge sürümü doğrulanmadı.</p>}
    </div>
  );
}
