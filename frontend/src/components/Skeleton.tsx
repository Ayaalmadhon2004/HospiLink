/**
 * Placeholders shaped like the content that is coming, so nothing jumps when it arrives.
 * Each block is a single `role="status"` with the label screen readers announce.
 */
export const Bone = ({ className = '' }: { className?: string }) => (
  <span aria-hidden="true" className={`skeleton block ${className}`} />
);

const WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'];
const width = (i: number): string => WIDTHS[i % WIDTHS.length] ?? 'w-1/2';

const range = (length: number): number[] => Array.from({ length }, (_, i) => i);

export const TableSkeleton = ({ label, rows = 6, columns = 5 }: { label: string; rows?: number; columns?: number }) => (
  <div role="status" aria-label={label} className="skeleton-group bg-white border border-line rounded-lg overflow-hidden">
    {range(rows + 1).map((row) => (
      <div key={row} className="flex gap-6 px-4 py-3.5 border-b border-line last:border-b-0">
        {range(columns).map((col) => (
          <div key={col} className="flex-1">
            <Bone className={row === 0 ? 'h-3 w-1/3' : `h-3.5 ${width(row + col)}`} />
          </div>
        ))}
      </div>
    ))}
  </div>
);

export const ListSkeleton = ({ label, rows = 3 }: { label: string; rows?: number }) => (
  <div role="status" aria-label={label} className="skeleton-group divide-y divide-gray-100">
    {range(rows).map((row) => (
      <div key={row} className="py-3 first:pt-0 space-y-2">
        <Bone className={`h-3.5 ${width(row)}`} />
        <Bone className={`h-3 ${width(row + 1)}`} />
      </div>
    ))}
  </div>
);

export const BarsSkeleton = ({ label, rows = 4 }: { label: string; rows?: number }) => (
  <div role="status" aria-label={label} className="skeleton-group space-y-5">
    {range(rows).map((row) => (
      <div key={row} className="space-y-2">
        <Bone className="h-3.5 w-1/4" />
        <Bone className="h-2 w-full" />
      </div>
    ))}
  </div>
);

/** A whole section before its first answer: toolbar, then a table. */
export const PageSkeleton = ({ label }: { label: string }) => (
  <div className="space-y-4">
    <div className="skeleton-group flex justify-between gap-4" aria-hidden="true">
      <Bone className="h-9 w-72 max-w-[60%]" />
      <Bone className="h-9 w-32" />
    </div>
    <TableSkeleton label={label} />
  </div>
);

/** A record page: identity block and two information panels. */
export const DetailSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="skeleton-group max-w-4xl mx-auto p-6 space-y-6">
    <div className="flex items-center gap-4 bg-white border border-line rounded-lg p-6">
      <Bone className="h-16 w-16" />
      <div className="flex-1 space-y-2">
        <Bone className="h-5 w-48" />
        <Bone className="h-3 w-24" />
      </div>
    </div>
    <div className="grid md:grid-cols-2 gap-6">
      {range(2).map((panel) => (
        <div key={panel} className="bg-white border border-line rounded-lg p-6 space-y-4">
          <Bone className="h-4 w-40" />
          {range(3).map((row) => (
            <Bone key={row} className={`h-3 ${width(row + panel)}`} />
          ))}
        </div>
      ))}
    </div>
  </div>
);
