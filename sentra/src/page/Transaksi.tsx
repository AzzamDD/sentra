import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Printer, Receipt, Search, Trash2, X } from "lucide-react";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { Select } from "../components/ui/input";
import Modal from "../components/ui/modal";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { api, rupiah } from "../lib/api";
import { cetakStruk, formatTanggal, type Transaksi } from "../lib/transaksi";

type Opsi = { id: number; nama: string };
type TransaksiPage = { data: Transaksi[]; last_page: number; total: number };
type Notice = { text: string; type: "success" | "error" } | null;

const PER_PAGE = 10;
const headClass = "px-5 py-3 font-medium";

export default function TransaksiPage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [tokoFilter, setTokoFilter] = useState("");
    const [detail, setDetail] = useState<Transaksi | null>(null);
    const [notice, setNotice] = useState<Notice>(null);

    useEffect(() => {
        const t = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    useEffect(() => {
        if (!notice) return;
        const t = setTimeout(() => setNotice(null), 3000);
        return () => clearTimeout(t);
    }, [notice]);

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ["transaksi", "list", page, search, tokoFilter],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
            if (search) params.set("search", search);
            if (isAdmin && tokoFilter) params.set("toko_id", tokoFilter);
            return api<TransaksiPage>(`/transaksi?${params}`);
        },
        placeholderData: keepPreviousData,
    });

    const { data: tokoData } = useQuery({
        queryKey: ["toko", "dropdown"],
        queryFn: () => api<{ data: Opsi[] }>("/toko?per_page=100"),
        enabled: isAdmin,
    });

    const list = data?.data ?? [];
    const total = data?.total ?? 0;
    const lastPage = data?.last_page ?? 1;

    useEffect(() => {
        if (data && list.length === 0 && page > 1) setPage(page - 1);
    }, [data, list.length, page]);

    const tokoOptions = [
        { value: "", label: "Semua toko" },
        ...(tokoData?.data ?? []).map((t) => ({ value: String(t.id), label: t.nama })),
    ];

    const batalMutation = useMutation({
        mutationFn: (t: Transaksi) => api(`/transaksi/${t.id}`, { method: "DELETE" }),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["transaksi"] }),
                queryClient.invalidateQueries({ queryKey: ["stok-toko"] }),
                queryClient.invalidateQueries({ queryKey: ["toko"] }),
                queryClient.invalidateQueries({ queryKey: ["toko-performance"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
            ]);
            setNotice({ type: "success", text: "Transaksi dibatalkan, stok dikembalikan ke toko" });
        },
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleBatal = (t: Transaksi) => {
        if (!window.confirm(`Batalkan transaksi #${t.id}? Stok akan dikembalikan ke toko.`)) return;
        setDetail(null);
        batalMutation.mutate(t);
    };

    const handleCetak = (t: Transaksi) => {
        if (!cetakStruk(t)) {
            setNotice({ type: "error", text: "Popup diblokir browser. Izinkan popup untuk cetak struk." });
        }
    };

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">Transaksi</h1>

                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari ID, pelanggan, toko..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                    {searchInput && (
                        <button
                            type="button"
                            onClick={() => setSearchInput("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                            aria-label="Hapus pencarian"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </header>

            <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-blue-700" />
                    <p className="text-base font-semibold text-slate-800">
                        <span className="text-blue-700">{total}</span>{" "}
                        {search ? `hasil untuk "${search}"` : "Total Transaksi"}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    {isAdmin && (
                        <div className="w-48">
                            <Select
                                options={tokoOptions}
                                value={tokoFilter}
                                onChange={(v) => {
                                    setTokoFilter(v);
                                    setPage(1);
                                }}
                            />
                        </div>
                    )}
                    <Button onClick={() => navigate("/transaksi/baru")}>
                        Buat Transaksi
                        <Plus className="w-4 h-4" />
                    </Button>
                </div>
            </Card>

            {notice && (
                <p className={`mb-3 text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                    {notice.text}
                </p>
            )}

            {isLoading ? (
                <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                        <SkeletonText key={i} height="h-12" />
                    ))}
                </div>
            ) : isError ? (
                <p className="text-sm text-rose-600">{(error as Error).message}</p>
            ) : list.length === 0 ? (
                <Card className="text-center py-10">
                    <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {search ? `Tidak ada transaksi dengan kata kunci "${search}"` : "Belum ada transaksi"}
                    </p>
                </Card>
            ) : (
                <Card padded={false}>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide bg-slate-50">
                                    <th className={headClass}>ID</th>
                                    <th className={headClass}>Pelanggan</th>
                                    <th className={headClass}>Toko</th>
                                    <th className={headClass}>Kasir</th>
                                    <th className={headClass}>Waktu</th>
                                    <th className={headClass}>Total</th>
                                    <th className={headClass}>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {list.map((t) => (
                                    <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50 transition">
                                        <td className="px-5 py-3 font-medium text-slate-700">#{t.id}</td>
                                        <td className="px-5 py-3 text-slate-600">{t.nama_pelanggan || "-"}</td>
                                        <td className="px-5 py-3 text-slate-500">{t.toko?.nama ?? "-"}</td>
                                        <td className="px-5 py-3 text-slate-500">{t.pengguna?.nama ?? "-"}</td>
                                        <td className="px-5 py-3 text-slate-500 whitespace-nowrap">{formatTanggal(t.created_at)}</td>
                                        <td className="px-5 py-3 font-semibold text-slate-700">{rupiah(t.total_bayar)}</td>
                                        <td className="px-5 py-3">
                                            <div className="flex items-center gap-2">
                                                <Button size="sm" onClick={() => setDetail(t)}>
                                                    Detail
                                                </Button>
                                                <Button size="sm" variant="dark" onClick={() => handleCetak(t)}>
                                                    <Printer className="w-3.5 h-3.5" />
                                                    Struk
                                                </Button>
                                                {isAdmin && (
                                                    <Button size="sm" variant="danger" disabled={batalMutation.isPending} onClick={() => handleBatal(t)}>
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                        Batalkan
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {lastPage > 1 && (
                        <div className="border-t border-slate-100">
                            <Pagination page={page} lastPage={lastPage} total={total} onChange={setPage} />
                        </div>
                    )}
                </Card>
            )}

            {detail && (
                <Modal title={`Transaksi #${detail.id}`} size="lg" onClose={() => setDetail(null)}>
                    <div className="space-y-1.5 text-sm">
                        {[
                            ["Pelanggan", detail.nama_pelanggan || "-"],
                            ["No HP", detail.no_hp || "-"],
                            ["Toko", detail.toko?.nama ?? "-"],
                            ["Kasir", detail.pengguna?.nama ?? "-"],
                            ["Waktu", formatTanggal(detail.created_at)],
                        ].map(([label, value]) => (
                            <p key={label}>
                                <span className="text-slate-400 w-24 inline-block">{label}:</span>
                                <span className="text-slate-700 font-medium">{value}</span>
                            </p>
                        ))}
                    </div>

                    <div className="border-t border-slate-100 mt-4 pt-3 space-y-2">
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Item</p>
                        {detail.detail_transaksi?.map((d) => (
                            <div key={d.id} className="flex justify-between text-sm">
                                <span className="text-slate-600">
                                    {d.produk?.nama ?? `Produk #${d.produk_id}`} <span className="text-slate-400">×{d.jumlah}</span>
                                </span>
                                <span className="text-slate-700 font-medium">{rupiah(d.sub_total)}</span>
                            </div>
                        ))}
                    </div>

                    <div className="border-t border-slate-100 mt-4 pt-3 space-y-1 text-sm">
                        <div className="flex justify-between text-slate-500">
                            <span>Subtotal</span>
                            <span>{rupiah(detail.sub_total)}</span>
                        </div>
                        <div className="flex justify-between text-slate-500">
                            <span>PPN</span>
                            <span>{rupiah(detail.pajak)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-slate-800 text-base pt-1 border-t border-slate-100">
                            <span>Total</span>
                            <span>{rupiah(detail.total_bayar)}</span>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4">
                        <Button variant="secondary" onClick={() => setDetail(null)}>
                            Tutup
                        </Button>
                        <Button variant="dark" onClick={() => handleCetak(detail)}>
                            <Printer className="w-4 h-4" />
                            Cetak Struk
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

