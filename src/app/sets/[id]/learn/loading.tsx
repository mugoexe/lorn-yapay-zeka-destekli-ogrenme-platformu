import { Skeleton } from "@/components/ui/skeleton";

export default function LearnLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-32 rounded-xl" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-11 w-11 rounded-full" />
      </div>
      <Skeleton className="h-[340px] w-full rounded-2xl" />
    </div>
  );
}

