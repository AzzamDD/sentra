import { Fragment } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "./button";

interface PaginationProps {
  page: number;
  lastPage: number;
  total: number;
  onChange: (page: number) => void;
}

export default function Pagination({ page, lastPage, total, onChange }: PaginationProps) {
  if (lastPage <= 1) return null;

  // Tampilkan halaman pertama, terakhir, dan yang dekat dengan halaman sekarang
  const pages = Array.from({ length: lastPage }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === lastPage || Math.abs(p - page) <= 1
  );

  return (
    <div className="flex items-center justify-between px-5 py-4 border-t border-slate-100">
      <p className="text-xs text-slate-400">
        Halaman {page} dari {lastPage} · {total} data
      </p>

      <div className="flex items-center gap-1">
        <Button variant="icon" aria-label="Halaman sebelumnya" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="w-4 h-4" />
        </Button>

        {pages.map((p, i) => (
          <Fragment key={p}>
            {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-slate-300 text-sm">…</span>}
            <Button size="sm" variant={p === page ? "primary" : "secondary"} onClick={() => onChange(p)}>
              {p}
            </Button>
          </Fragment>
        ))}

        <Button variant="icon" aria-label="Halaman berikutnya" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

