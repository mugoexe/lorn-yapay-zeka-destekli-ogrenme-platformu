import { Skeleton } from "@/components/ui/skeleton";

export default function StudyLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-36 rounded-xl" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-11 w-20 rounded-full" />
      </div>
      <Skeleton className="h-[380px] w-full rounded-2xl" />
      <Skeleton className="mx-auto h-14 max-w-xl rounded-full" />
    </div>
  );
}

