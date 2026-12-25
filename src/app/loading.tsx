import { MediaGridSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-10">
      <Skeleton className="h-[420px] w-full rounded-3xl sm:h-[480px]" />
      <div className="space-y-4">
        <Skeleton className="h-7 w-52 rounded-lg" />
        <MediaGridSkeleton count={6} />
      </div>
    </div>
  );
}
