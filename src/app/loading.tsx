import { MediaGridSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-10">
      <Skeleton className="aspect-[16/11] min-h-[380px] w-full rounded-2xl sm:aspect-[16/8] sm:min-h-[440px] lg:aspect-[21/9] lg:min-h-[500px]" />
      <div className="space-y-3.5">
        <Skeleton className="h-6 w-52 rounded-lg" />
        <MediaGridSkeleton count={7} />
      </div>
    </div>
  );
}
