import { Skeleton } from "@/components/ui/skeleton";

export default function TestLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-32 rounded-xl" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-11 w-28 rounded-full" />
      </div>
      {Array.from({ length: 3 }).map((_, idx) => (
        <Skeleton key={idx} className="h-56 w-full rounded-2xl" />
      ))}
    </div>
  );
}

