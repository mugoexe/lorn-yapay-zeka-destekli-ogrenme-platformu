import { Skeleton } from "@/components/ui/skeleton";

export default function NotebookLoading() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid min-h-[70vh] gap-4 lg:grid-cols-12">
        <Skeleton className="h-full rounded-2xl lg:col-span-3" />
        <Skeleton className="h-full rounded-2xl lg:col-span-6" />
        <Skeleton className="h-full rounded-2xl lg:col-span-3" />
      </div>
    </div>
  );
}

