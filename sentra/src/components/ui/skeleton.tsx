interface SkeletonProps {
  width?: string;
  height?: string;
  className?: string;
}

export function SkeletonText({
  width = "w-full",
  height = "h-4",
  className = "",
}: SkeletonProps) {
  return (
    <div
      className={`animate-pulse bg-slate-100 rounded ${width} ${height} ${className}`}
    />
  );
}

export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div className={`bg-white rounded-2xl border border-slate-200 p-5 ${className}`}>
      <div className="animate-pulse bg-slate-100 rounded h-4 w-1/3 mb-3" />
      <div className="animate-pulse bg-slate-100 rounded h-8 w-2/3" />
    </div>
  );
}