import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
export const PAGE_SIZE = 20;
export function Pager({
  page,
  count,
  onChange,
}: {
  page: number;
  count: number;
  onChange: (index: number) => void;
}) {
  if (count <= PAGE_SIZE) return null;
  const pages = Math.ceil(count / PAGE_SIZE);
  return (
    <nav aria-label="Kart sayfaları" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-auto text-ink-muted" aria-live="polite">
        {page * PAGE_SIZE + 1}–{Math.min(count, (page + 1) * PAGE_SIZE)} / {count} kart
      </span>
      <Button
        size="icon"
        aria-label="Önceki sayfa"
        variant="secondary"
        disabled={!page}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={18} />
      </Button>
      <select
        aria-label="Kart sayfası"
        className="rounded-lg bg-card p-2 text-ink"
        value={page}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {Array.from({ length: pages }, (_, i) => (
          <option key={i} value={i}>
            {i + 1} / {pages}
          </option>
        ))}
      </select>
      <Button
        size="icon"
        aria-label="Sonraki sayfa"
        variant="secondary"
        disabled={page + 1 >= pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight size={18} />
      </Button>
    </nav>
  );
}
