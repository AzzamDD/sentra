import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ClipboardList, Search, UserCircle, X } from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { Select } from "../components/ui/input";
import Modal from "../components/ui/modal";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { api } from "../lib/api";
import { formatTanggal } from "../lib/transaksi";

type LogItem = {
    id: number;
    aksi: string;
    model: string;
    model_id: number | null;
    deskripsi: string | null;
    data_lama: Record<string, unknown> | null;
    data_baru: Record<string, unknown> | null;
    created_at: string;
    pengguna?: { id: number; nama: string } | null;
};

type LogPage = { data: LogItem[]; last_page: number; total: number };
type Opsi = { model: string[]; aksi: string[]; pengguna: { id: number; nama: string }[] };

const PER_PAGE = 20;
const headClass = "px-5 py-3 font-medium";
const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

const labelAksi = (aksi: string) => aksi.replace(/_/g, " ");

const warnaAksi = (aksi: string): "emerald" | "rose" | "blue" =>
    aksi.startsWith("tambah") ? "emerald" : aksi.startsWith("hapus") ? "rose" : "blue";

export default function ActivityLogPage() {
    const { user, loading: userLoading } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [model, setModel] = useState("");
    const [aksi, setAksi] = useState("");
    const [penggunaId, setPenggunaId] = useState("");
    const [dari, setDari] = useState("");
    const [sampai, setSampai] = useState("");
    const [detail, setDetail] = useState<LogItem | null>(null);

    useEffect(() => {
        const t = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ["activity-log", "list", page, search, model, aksi, penggunaId, dari, sampai],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
            if (search) params.set("search", search);
            if (model) params.set("model", model);
            if (aksi) params.set("aksi", aksi);
            if (penggunaId) params.set("pengguna_id", penggunaId);
            if (dari) params.set("dari", dari);
            if (sampai) params.set("sampai", sampai);
            return api<LogPage>(`/activity-log?${params}`);
        },
        placeholderData: keepPreviousData,
        enabled: isAdmin,
    });

    const { data: opsi } = useQuery({
        queryKey: ["activity-log", "opsi"],
        queryFn: () => api<Opsi>("/activity-log/opsi"),
        enabled: isAdmin,
    });

    const list = data?.data ?? [];
    const total = data?.total ?? 0;
    const lastPage = data?.last_page ?? 1;
    const adaFilter = !!(search || model || aksi || penggunaId || dari || sampai);

    const modelOptions = [{ value: "", label: "Semua model" }, ...(opsi?.model ?? []).map((m) => ({ value: m, label: m }))];
    const aksiOptions = [{ value: "", label: "Semua aksi" }, ...(opsi?.aksi ?? []).map((a) => ({ value: a, label: labelAksi(a) }))];
    const penggunaOptions = [
        { value: "", label: "Semua pengguna" },
        ...(opsi?.pengguna ?? []).map((p) => ({ value: String(p.id), label: p.nama })),
    ];

    const ubahFilter = (set: (v: string) => void) => (v: string) => {
        set(v);
        setPage(1);
    };

    const resetFilter = () => {
        setSearchInput("");
        setSearch("");
        setModel("");
        setAksi("");
        setPenggunaId("");
        setDari("");
        setSampai("");
        setPage(1);
    };

    if (userLoading) return <SkeletonText height="h-24" />;

    if (!isAdmin) {
        return (
            <Card className="text-center py-10">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500">Halaman ini khusus admin.</p>
            </Card>
        );
    }

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-lg font-semibold text-slate-800">Activity Log</h1>
                    <p className="text-sm text-slate-400 mt-0.5">Semua perubahan data yang tercatat di sistem.</p>
                </div>

                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari deskripsi atau pengguna..."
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

            <Card className="mb-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <ClipboardList className="w-4 h-4 text-blue-700" />
                        <p className="text-base font-semibold text-slate-800">
                            <span className="text-blue-700">{total}</span> {adaFilter ? "aktivitas cocok" : "Total Aktivitas"}
                        </p>
                    </div>
                    {adaFilter && (
                        <Button size="sm" variant="secondary" onClick={resetFilter}>
                            Reset filter
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                        <label className={labelClass}>Model</label>
                        <Select options={modelOptions} value={model} onChange={ubahFilter(setModel)} />
                    </div>
                    <div>
                        <label className={labelClass}>Aksi</label>
                        <Select options={aksiOptions} value={aksi} onChange={ubahFilter(setAksi)} />
                    </div>
                    <div>
                        <label className={labelClass}>Pengguna</label>
                        <Select options={penggunaOptions} value={penggunaId} onChange={ubahFilter(setPenggunaId)} />
                    </div>
                    <div>
                        <label className={labelClass}>Dari tanggal</label>
                        <Input
                            type="date"
                            variant="outline"
                            value={dari}
                            max={sampai || undefined}
                            onChange={(e) => ubahFilter(setDari)(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Sampai tanggal</label>
                        <Input
                            type="date"
                            variant="outline"
                            value={sampai}
                            min={dari || undefined}
                            onChange={(e) => ubahFilter(setSampai)(e.target.value)}
                        />
                    </div>
                </div>
            </Card>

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
                    <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {adaFilter ? "Tidak ada aktivitas yang cocok dengan filter ini" : "Belum ada aktivitas tercatat"}
                    </p>
                </Card>
            ) : (
                <Card padded={false}>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide bg-slate-50">
                                    <th className={headClass}>Waktu</th>
                                    <th className={headClass}>Pengguna</th>
                                    <th className={headClass}>Aksi</th>
                                    <th className={headClass}>Deskripsi</th>
                                    <th className={headClass}>Detail</th>
                                </tr>
                            </thead>
                            <tbody>
                                {list.map((log) => (
                                    <tr key={log.id} className="border-t border-slate-100 hover:bg-slate-50 transition">
                                        <td className="px-5 py-3 text-slate-500 whitespace-nowrap">{formatTanggal(log.created_at)}</td>
                                        <td className="px-5 py-3 text-slate-600">
                                            <span className="flex items-center gap-1.5">
                                                <UserCircle className="w-3.5 h-3.5 text-slate-400" />
                                                {log.pengguna?.nama ?? "Akun dihapus"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3">
                                            <Badge color={warnaAksi(log.aksi)}>
                                                <span className="capitalize">{labelAksi(log.aksi)}</span>
                                            </Badge>
                                        </td>
                                        <td className="px-5 py-3 text-slate-700 max-w-sm truncate">{log.deskripsi || "-"}</td>
                                        <td className="px-5 py-3">
                                            <Button size="sm" variant="secondary" onClick={() => setDetail(log)}>
                                                Lihat
                                            </Button>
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
                <Modal title="Detail Aktivitas" size="lg" onClose={() => setDetail(null)}>
                    <div className="space-y-1.5 text-sm">
                        {[
                            ["Waktu", formatTanggal(detail.created_at)],
                            ["Pengguna", detail.pengguna?.nama ?? "Akun dihapus"],
                            ["Aksi", labelAksi(detail.aksi)],
                            ["Data", `${detail.model}${detail.model_id ? ` #${detail.model_id}` : ""}`],
                        ].map(([label, value]) => (
                            <p key={label}>
                                <span className="text-slate-400 w-24 inline-block">{label}:</span>
                                <span className="text-slate-700 font-medium capitalize">{value}</span>
                            </p>
                        ))}
                    </div>

                    {detail.deskripsi && <p className="text-sm text-slate-600 mt-3">{detail.deskripsi}</p>}

                    {detail.data_lama && (
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Sebelum</p>
                            <pre className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs    text-slate-600 overflow-x-auto">
                                {JSON.stringify(detail.data_lama, null, 2)}
                            </pre>
                        </div>
                    )}

                    {detail.data_baru && (
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Sesudah</p>
                            <pre className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-slate-600 overflow-x-auto">
                                {JSON.stringify(detail.data_baru, null, 2)}
                            </pre>
                        </div>
                    )}

                    <div className="flex justify-end pt-4">
                        <Button variant="secondary" onClick={() => setDetail(null)}>
                            Tutup
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}



 