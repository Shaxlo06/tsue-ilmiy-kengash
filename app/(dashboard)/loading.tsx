import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Yuklanmoqda">
      <Skeleton className="h-20 w-full" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 11 }, (_, i) => <Skeleton key={i} className="h-[72px]" />)}</div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
