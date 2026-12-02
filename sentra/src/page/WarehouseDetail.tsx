import { type FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlertTriangle,
    ArrowLeft,
    ArrowLeftRight,
    Boxes,
    ChevronRight,
    History,
    MapPin,
    Package2,
    Phone,
    Plus,
    Search,
    Trash2,
    Warehouse as WarehouseIcon,
    X,
} from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { Select } from "../components/ui/input";
import Modal from "../components/ui/modal";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { api, rupiah } from "../lib/api";

type Kategori = { id: number; name: string };

type Produk = {
    id: number;
    nama: string;
    harga: number;
    thumbnail: string | null;
    kategori?: Kategori | null;
};

type StokItem = {
    id: number;
    gudang_id: number;
    produk_id: number;
    stok: number;
    stok_minimum: number;
    produk?: Produk;
};

type StokPage = { data: StokItem[]; last_page: number; total: number };

type GudangInfo = {
    id: number;
    nama: string;
    alamat: string | null;
    foto: string | null;
    no_hp: string | null;
    ringkasan: { total_stok: number; nilai_stok: number; menipis: number };
};

type Transfer = {
    id: number;
    jumlah: number;
    catatan: string | null;
    created_at: string;
    produk?: { nama: string };
    gudang_asal?: { nama: string };
    gudang_tujuan?: { nama: string };
    user?: { nama: string };
};

type SortKey = "default" | "low_first" | "stok_desc" | "stok_asc" | "nama_asc";
type Notice = { text: string; type: "success" | "error" } | null;
type ModalState =
    | { type: "assign" | "history" }
    | { type: "detail" | "stok" | "transfer" | "min"; item: StokItem }
    | null;

const PER_PAGE = 10;
const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";
const selectClass =
    "text-sm text-slate-600 border border-slate-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";
const isLow = (s: StokItem) => s.stok_minimum > 0 && s.stok <= s.stok_minimum;

export default function WarehouseDetail() {
    const { id } = useParams();
    const gudangId = Number(id);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [kategori, setKategori] = useState("all");
    const [sort, setSort] = useState<SortKey>("default");
    const [modal, setModal] = useState<ModalState>(null);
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

    const gudangQuery = useQuery({
        queryKey: ["gudang", "detail", gudangId],
        queryFn: () => api<GudangInfo>(`/gudang/${gudangId}`),
        retry: false,
    });

    const stokQuery = useQuery({
        queryKey: ["stok-gudang", gudangId, page, search, kategori, sort],
        queryFn: () => {
            const params = new URLSearchParams({
                gudang_id: String(gudangId),
                page: String(page),
                per_page: String(PER_PAGE),
                sort,
            });
            if (search) params.set("search", search);
            if (kategori !== "all") params.set("kategori_id", kategori);
            return api<StokPage>(`/stok-gudang?${params}`);
        },
        placeholderData: keepPreviousData,
        enabled: gudangQuery.isSuccess, 
    });

    const { data: kategoriList = [] } = useQuery({
        queryKey: ["kategori-dropdown"],
        queryFn: async () => (await api<{ data: Kategori[] }>("/kategori?per_page=100")).data,
    });

    const refresh = () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: ["gudang"] }),
            queryClient.invalidateQueries({ queryKey: ["stok-gudang"] }),
            queryClient.invalidateQueries({ queryKey: ["stok-transfer"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        ]);

    const done = async (text: string) => {
        await refresh();
        setModal(null);
        setNotice({ type: "success", text });
    };

    const deleteMutation = useMutation({
        mutationFn: (s: StokItem) => api(`/stok-gudang/${s.id}`, { method: "DELETE" }),
        onSuccess: () => done("Produk dihapus dari gudang"),
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleDelete = (s: StokItem) => {
        const pesan = `Hapus "${s.produk?.nama ?? "produk"}" dari gudang ini? Stok ${s.stok} unit akan ikut dihapus.`;
        if (!window.confirm(pesan)) return;
        deleteMutation.mutate(s);
    };

    const changeKategori = (value: string) => {
        setKategori(value);
        setPage(1);
    };

    const changeSort = (value: SortKey) => {
        setSort(value);
        setPage(1);
    };

    const backButton = (
        <Button size="sm" variant="secondary" onClick={() => navigate("/warehouse")} className="mb-6">
            <ArrowLeft className="w-3.5 h-3.5" />
            Manage Warehouses
        </Button>
    );

    if (gudangQuery.isError) {
        return (
            <>
                {backButton}
                <Card className="text-center py-10">
                    <p className="text-sm text-rose-600">{gudangQuery.error.message}</p>
                </Card>
            </>
        );
    }

    const gudang = gudangQuery.data;
    if (!gudang) {
        return (
            <>
                {backButton}
                <SkeletonText height="h-40" />
            </>
        );
    }

    const stok = stokQuery.data?.data ?? [];
    const lastPage = stokQuery.data?.last_page ?? 1;
    const total = stokQuery.data?.total ?? 0;
    const { total_stok, nilai_stok, menipis } = gudang.ringkasan;

    return (
        <>
            {backButton}

            {notice && (
                <p className={`mb-4 text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                    {notice.text}
                </p>
            )}

            <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                        {gudang.foto ? (
                            <img src={gudang.foto} alt={gudang.nama} className="w-full h-full object-cover" />
                        ) : (
                            <WarehouseIcon className="w-5 h-5 text-slate-400" />
                        )}
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">{gudang.nama}</p>
                        <p className="text-xs text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {gudang.no_hp || "-"}
                        </p>
                        <p className="text-xs text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {gudang.alamat || "-"}
                        </p>
                    </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setModal({ type: "history" })}>
                    <History className="w-3.5 h-3.5" />
                    Riwayat Transfer
                </Button>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                <Card variant="stat">
                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5" />
                        Total Stok
                    </p>
                    <p className="text-xl font-bold text-slate-800 mt-1">
                        {total_stok.toLocaleString("id-ID")} <span className="text-xs font-medium text-slate-400">unit</span>
                    </p>
                </Card>
                <Card variant="stat" accentColor={menipis > 0 ? "border-rose-500" : "border-emerald-500"}>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Stok Menipis
                    </p>
                    <p className={`text-xl font-bold mt-1 ${menipis > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                        {menipis} <span className="text-xs font-medium text-slate-400">produk</span>
                    </p>
                </Card>
                <Card variant="stat">
                    <p className="text-xs text-slate-400">Nilai Stok</p>
                    <p className="text-xl font-bold text-blue-700 mt-1">{rupiah(nilai_stok)}</p>
                </Card>
            </div>

            <Card className="mb-4 flex items-start justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <Package2 className="w-4 h-4 text-blue-700" />
                        <p className="text-base font-semibold text-slate-800">
                            <span className="text-blue-700">{total}</span>{" "}
                            {search ? `hasil untuk "${search}"` : "Total Products"}
                        </p>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">Lihat dan atur stok produk di gudang ini.</p>
                </div>
                {isAdmin && (
                    <Button onClick={() => setModal({ type: "assign" })}>
                        Assign a Product
                        <Plus className="w-4 h-4" />
                    </Button>
                )}
            </Card>

            <div className="flex flex-wrap items-center gap-3 mb-4">
                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari produk atau kategori..."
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

                <select
                    value={kategori}
                    onChange={(e) => changeKategori(e.target.value)}
                    className={selectClass}
                    aria-label="Filter kategori"
                >
                    <option value="all">Semua Kategori</option>
                    {kategoriList.map((k) => (
                        <option key={k.id} value={k.id}>
                            {k.name}
                        </option>
                    ))}
                </select>

                <select
                    value={sort}
                    onChange={(e) => changeSort(e.target.value as SortKey)}
                    className={selectClass}
                    aria-label="Urutkan"
                >
                    <option value="default">Default</option>
                    <option value="low_first">Stok Menipis Dulu</option>
                    <option value="stok_desc">Stok Terbanyak</option>
                    <option value="stok_asc">Stok Tersedikit</option>
                    <option value="nama_asc">Nama A-Z</option>
                </select>

                {(kategori !== "all" || sort !== "default") && (
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                            changeKategori("all");
                            changeSort("default");
                        }}
                    >
                        Reset
                    </Button>
                )}
            </div>

            {stokQuery.isLoading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                        <SkeletonText key={i} height="h-16" />
                    ))}
                </div>
            ) : stokQuery.isError ? (
                <p className="text-sm text-rose-600">Gagal memuat produk gudang. Coba muat ulang halaman.</p>
            ) : stok.length === 0 ? (
                <Card className="text-center py-10">
                    <Package2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {search || kategori !== "all" ? "Tidak ada produk yang cocok" : "Belum ada produk di gudang ini"}
                    </p>
                    <p className="text-xs text-slate-400">
                        {isAdmin && !search && kategori === "all"
                            ? 'Klik "Assign a Product" untuk menambahkan produk.'
                            : "Coba ubah pencarian atau filter."}
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {stok.map((s) => (
                        <Card key={s.id} className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                    {s.produk?.thumbnail ? (
                                        <img src={s.produk.thumbnail} alt={s.produk.nama} className="w-full h-full object-cover" />
                                    ) : (
                                        <Package2 className="w-5 h-5 text-slate-400" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-semibold text-slate-800 truncate">{s.produk?.nama ?? "-"}</p>
                                        {isLow(s) && (
                                            <Badge color="rose">
                                                <AlertTriangle className="w-3 h-3" />
                                                Stok Menipis
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-blue-700 font-semibold">{rupiah(s.produk?.harga ?? 0)}</p>
                                </div>
                            </div>

                            <div className="hidden md:block text-sm text-slate-500">
                                <p className="flex items-center gap-1.5">
                                    <Boxes className="w-4 h-4 text-slate-400" />
                                    {s.stok} Stock
                                </p>
                                {isAdmin ? (
                                    <button
                                        type="button"
                                        onClick={() => setModal({ type: "min", item: s })}
                                        className="text-[11px] text-slate-400 underline hover:text-slate-600"
                                    >
                                        Min: {s.stok_minimum}
                                    </button>
                                ) : (
                                    <p className="text-[11px] text-slate-400">Min: {s.stok_minimum}</p>
                                )}
                            </div>

                            <p className="hidden lg:block text-sm text-slate-500 truncate max-w-36">
                                {s.produk?.kategori?.name ?? "-"}
                            </p>

                            <div className="flex items-center gap-2 shrink-0">
                                <Button size="sm" variant="secondary" onClick={() => setModal({ type: "detail", item: s })}>
                                    Details
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Button>
                                {isAdmin && (
                                    <>
                                        <Button
                                            size="sm"
                                            variant="dark"
                                            disabled={s.stok <= 0}
                                            onClick={() => setModal({ type: "transfer", item: s })}
                                        >
                                            Transfer
                                            <ArrowLeftRight className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button size="sm" onClick={() => setModal({ type: "stok", item: s })}>
                                            Add Stock
                                            <Plus className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="danger"
                                            aria-label={`Hapus ${s.produk?.nama ?? "produk"}`}
                                            onClick={() => handleDelete(s)}
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </>
                                )}
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {lastPage > 1 && (
                <Card padded={false} className="mt-4">
                    <Pagination page={page} lastPage={lastPage} total={total} onChange={setPage} />
                </Card>
            )}

            {modal?.type === "assign" && <AssignModal gudangId={gudangId} onClose={() => setModal(null)} onDone={done} />}
            {modal?.type === "stok" && <StockModal item={modal.item} onClose={() => setModal(null)} onDone={done} />}
            {modal?.type === "transfer" && (
                <TransferModal item={modal.item} gudangId={gudangId} onClose={() => setModal(null)} onDone={done} />
            )}
            {modal?.type === "min" && <MinStockModal item={modal.item} onClose={() => setModal(null)} onDone={done} />}
            {modal?.type === "detail" && (
                <DetailModal item={modal.item} gudangNama={gudang.nama} onClose={() => setModal(null)} />
            )}
            {modal?.type === "history" && <HistoryModal gudangId={gudangId} onClose={() => setModal(null)} />}
        </>
    );
}


type ModalProps = { onClose: () => void; onDone: (message: string) => void };

function AssignModal({ gudangId, onClose, onDone }: ModalProps & { gudangId: number }) {
    const [produkId, setProdukId] = useState("");
    const [stok, setStok] = useState("");
    const [stokMin, setStokMin] = useState("");
    const [error, setError] = useState("");

    const { data: produkList = [], isLoading } = useQuery({
        queryKey: ["produk-dropdown"],
        queryFn: async () => (await api<{ data: Produk[] }>("/produk?per_page=100")).data,
    });

    const selected = produkList.find((p) => p.id === Number(produkId));

    const mutation = useMutation({
        mutationFn: () =>
            api("/stok-gudang", {
                method: "POST",
                body: {
                    gudang_id: gudangId,
                    produk_id: Number(produkId),
                    stok: Number(stok) || 0,
                    stok_minimum: Number(stokMin) || 0,
                },
            }),
        onSuccess: () => onDone("Produk berhasil di-assign"),
        onError: (err: Error) => setError(err.message),
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setError("");
        mutation.mutate();
    };

    return (
        <Modal title="Assign a Product" onClose={onClose}>
            <form onSubmit={submit} className="space-y-4">
                <div>
                    <label className={labelClass}>Pilih Produk</label>
                    <Select
                        value={produkId}
                        onChange={setProdukId}
                        options={[
                            { value: "", label: isLoading ? "Memuat produk..." : "Pilih produk" },
                            ...produkList.map((p) => ({ value: String(p.id), label: p.nama })),
                        ]}
                    />
                    {selected && (
                        <p className="text-xs text-slate-500 mt-1.5">
                            {selected.kategori?.name ?? "-"} · {rupiah(selected.harga)}
                        </p>
                    )}
                </div>

                <div>
                    <label className={labelClass}>Stok Awal</label>
                    <Input type="number" min={0} variant="outline" value={stok} onChange={(e) => setStok(e.target.value)} placeholder="0" required />
                </div>

                <div>
                    <label className={labelClass}>Stok Minimum (untuk peringatan)</label>
                    <Input type="number" min={0} variant="outline" value={stokMin} onChange={(e) => setStokMin(e.target.value)} placeholder="0" />
                </div>

                {error && <p className="text-sm text-rose-600">{error}</p>}

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={!produkId || mutation.isPending}>
                        {mutation.isPending ? "Menyimpan..." : "Assign Product"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function StockModal({ item, onClose, onDone }: ModalProps & { item: StokItem }) {
    const [mode, setMode] = useState<"add" | "adjust">("add");
    const [amount, setAmount] = useState("");
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");

    const mutation = useMutation({
        mutationFn: (body: object) => api(`/stok-gudang/${item.id}`, { method: "PUT", body }),
        onSuccess: () => onDone(mode === "add" ? "Stok ditambahkan" : "Stok disesuaikan"),
        onError: (err: Error) => setError(err.message),
    });

    const changeMode = (m: "add" | "adjust") => {
        setMode(m);
        setAmount("");
        setReason("");
        setError("");
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setError("");

        const value = Number(amount);
        if (amount.trim() === "" || Number.isNaN(value) || value < 0) return setError("Masukkan angka yang valid (minimal 0).");
        if (mode === "add" && value === 0) return setError("Jumlah tambahan harus lebih dari 0.");
        if (mode === "adjust" && reason.trim() === "") return setError("Alasan penyesuaian wajib diisi saat opname.");
        if (mode === "adjust" && value === 0 && !window.confirm("Stok akhir 0 berarti stok dianggap habis total. Lanjutkan?")) return;

        mutation.mutate(mode === "add" ? { tambah: value } : { stok: value, alasan: reason.trim() });
    };

    return (
        <Modal title={mode === "add" ? "Add Stock" : "Adjust Stock (Opname)"} onClose={onClose} size="sm">
            <form onSubmit={submit} className="space-y-4">
                <div className="flex gap-2">
                    <Button type="button" size="sm" variant={mode === "add" ? "primary" : "secondary"} onClick={() => changeMode("add")}>
                        Tambah
                    </Button>
                    <Button type="button" size="sm" variant={mode === "adjust" ? "primary" : "secondary"} onClick={() => changeMode("adjust")}>
                        Opname
                    </Button>
                </div>

                <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-xs text-slate-500">Stok sistem saat ini</span>
                    <span className="text-sm font-semibold text-slate-800">{item.stok} unit</span>
                </div>

                <div>
                    <label className={labelClass}>
                        {mode === "add" ? "Jumlah Tambahan Stok" : "Jumlah Stok Akhir (hasil opname)"}
                    </label>
                    <Input type="number" min={0} variant="outline" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
                </div>

                {mode === "adjust" && (
                    <div>
                        <label className={labelClass}>Alasan Penyesuaian</label>
                        <Input variant="outline" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="mis. hasil stock opname" />
                    </div>
                )}

                {error && <p className="text-sm text-rose-600">{error}</p>}

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={mutation.isPending}>
                        {mutation.isPending ? "Menyimpan..." : mode === "add" ? "Tambah" : "Simpan"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function TransferModal({ item, gudangId, onClose, onDone }: ModalProps & { item: StokItem; gudangId: number }) {
    const [tujuan, setTujuan] = useState("");
    const [jumlah, setJumlah] = useState("");
    const [catatan, setCatatan] = useState("");
    const [error, setError] = useState("");

    const { data: gudangList = [] } = useQuery({
        queryKey: ["gudang", "dropdown"],
        queryFn: async () => (await api<{ data: { id: number; nama: string }[] }>("/gudang?per_page=100")).data,
    });

    const mutation = useMutation({
        mutationFn: () =>
            api("/stok-gudang/transfer", {
                method: "POST",
                body: {
                    produk_id: item.produk_id,
                    gudang_asal_id: gudangId,
                    gudang_tujuan_id: Number(tujuan),
                    jumlah: Number(jumlah),
                    catatan: catatan || null,
                },
            }),
        onSuccess: () => onDone("Transfer berhasil"),
        onError: (err: Error) => setError(err.message),
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setError("");

        const n = Number(jumlah);
        if (!tujuan) return setError("Pilih gudang tujuan.");
        if (!Number.isInteger(n) || n < 1) return setError("Jumlah transfer harus lebih dari 0.");
        if (n > item.stok) return setError(`Jumlah melebihi stok yang tersedia (${item.stok}).`);

        mutation.mutate();
    };

    return (
        <Modal title="Transfer Stok" onClose={onClose}>
            <form onSubmit={submit} className="space-y-4">
                <div className="bg-slate-50 rounded-lg p-3">
                    <p className="text-sm font-semibold text-slate-800 truncate">{item.produk?.nama}</p>
                    <p className="text-xs text-slate-400">Stok tersedia: {item.stok}</p>
                </div>

                <div>
                    <label className={labelClass}>Ke Gudang Tujuan</label>
                    <Select
                        value={tujuan}
                        onChange={setTujuan}
                        options={[
                            { value: "", label: "Pilih gudang tujuan" },
                            ...gudangList.filter((g) => g.id !== gudangId).map((g) => ({ value: String(g.id), label: g.nama })),
                        ]}
                    />
                </div>

                <div>
                    <label className={labelClass}>Jumlah Transfer</label>
                    <Input type="number" min={1} max={item.stok} variant="outline" value={jumlah} onChange={(e) => setJumlah(e.target.value)} placeholder="0" />
                </div>

                <div>
                    <label className={labelClass}>Catatan (opsional)</label>
                    <Input variant="outline" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Alasan transfer, no. referensi, dll" />
                </div>

                {error && <p className="text-sm text-rose-600">{error}</p>}

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={mutation.isPending}>
                        {mutation.isPending ? "Memproses..." : "Transfer"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function MinStockModal({ item, onClose, onDone }: ModalProps & { item: StokItem }) {
    const [value, setValue] = useState(String(item.stok_minimum));
    const [error, setError] = useState("");

    const mutation = useMutation({
        mutationFn: () => api(`/stok-gudang/${item.id}`, { method: "PUT", body: { stok_minimum: Number(value) || 0 } }),
        onSuccess: () => onDone("Stok minimum diperbarui"),
        onError: (err: Error) => setError(err.message),
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setError("");
        mutation.mutate();
    };

    return (
        <Modal title="Atur Stok Minimum" onClose={onClose} size="sm">
            <form onSubmit={submit} className="space-y-4">
                <p className="text-xs text-slate-400">
                    {item.produk?.nama}: badge "Stok Menipis" muncul kalau stok sama dengan atau di bawah angka ini. Isi 0 untuk mematikan peringatan.
                </p>

                <div>
                    <label className={labelClass}>Batas Minimum Stok</label>
                    <Input type="number" min={0} variant="outline" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" required />
                </div>

                {error && <p className="text-sm text-rose-600">{error}</p>}

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={mutation.isPending}>
                        {mutation.isPending ? "Menyimpan..." : "Simpan"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between">
            <span className="text-slate-400">{label}</span>
            <span className="font-semibold text-slate-700">{value}</span>
        </div>
    );
}

function DetailModal({ item, gudangNama, onClose }: { item: StokItem; gudangNama: string; onClose: () => void }) {
    const p = item.produk;

    return (
        <Modal title="Product Details" onClose={onClose}>
            <div className="flex items-start justify-between gap-4 mb-4">
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{p?.nama ?? "-"}</p>
                    <p className="text-sm text-slate-500">{p?.kategori?.name ?? "-"}</p>
                    <p className="text-lg font-bold text-blue-700 mt-1">{rupiah(p?.harga ?? 0)}</p>
                </div>
                <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                    {p?.thumbnail ? (
                        <img src={p.thumbnail} alt={p.nama} className="w-full h-full object-cover" />
                    ) : (
                        <Package2 className="w-6 h-6 text-slate-300" />
                    )}
                </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-3 text-sm">
                <Row label="Stock" value={`${item.stok} unit`} />
                <Row label="Stok Minimum" value={`${item.stok_minimum} unit`} />
                <Row label="Warehouse" value={gudangNama} />
            </div>
        </Modal>
    );
}

function HistoryModal({ gudangId, onClose }: { gudangId: number; onClose: () => void }) {
    const { data, isLoading } = useQuery({
        queryKey: ["stok-transfer", gudangId],
        queryFn: () => api<{ data: Transfer[] }>(`/stok-transfer?gudang_id=${gudangId}`),
    });

    const list = data?.data ?? [];

    return (
        <Modal title="Riwayat Transfer Stok" onClose={onClose} size="lg">
            {isLoading ? (
                <SkeletonText height="h-24" />
            ) : list.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">Belum ada riwayat transfer.</p>
            ) : (
                <div className="space-y-2.5">
                    {list.map((t) => (
                        <div key={t.id} className="border border-slate-200 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1.5 gap-3">
                                <p className="text-sm font-semibold text-slate-800 truncate">{t.produk?.nama ?? "-"}</p>
                                <p className="text-xs text-slate-400 shrink-0">{new Date(t.created_at).toLocaleString("id-ID")}</p>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <span className="font-medium text-rose-600">{t.gudang_asal?.nama ?? "-"}</span>
                                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" />
                                <span className="font-medium text-emerald-600">{t.gudang_tujuan?.nama ?? "-"}</span>
                                <span className="ml-auto font-semibold text-slate-700">{t.jumlah} unit</span>
                            </div>
                            {t.catatan && <p className="text-xs text-slate-400 mt-1.5 italic">"{t.catatan}"</p>}
                            {t.user && <p className="text-[11px] text-slate-400 mt-1">Oleh: {t.user.nama}</p>}
                        </div>
                    ))}
                </div>
            )}
        </Modal>
    );
}