export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4"
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col border border-neutral-200 bg-white"
        >
          <div className="wish-skeleton aspect-[3/4] w-full" />
          <div className="flex flex-col gap-3 p-3.5 sm:p-4">
            <div className="space-y-1.5">
              <div className="wish-skeleton h-4 w-4/5" />
              <div className="wish-skeleton h-4 w-2/5" />
            </div>
            <div className="wish-skeleton h-9 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
