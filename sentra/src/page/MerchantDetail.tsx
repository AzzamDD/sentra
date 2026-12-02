import { type FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Boxes, ChevronLeft, MapPin, PackagePlus, Phone, Store, Trash2, UserCircle, Warehouse } from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { Select } from "../components/ui/input";
import Modal from "../components/ui/modal";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { api, rupiah } from "../lib/api";

type Opsi = { id: number; nama: string };

type Toko = {
    id: number;
    nama: string;
    alamat: string | null;
    foto: string | null;
    no_hp: string | null;
    gudang_id: number | null;
    operator?: Opsi | null;
    gudang?: Opsi | null;
};

type Produk = {
    id: number;
    nama: string;
    harga: number;
    thumbnail: string | null;
    kategori?: { id: number; name: string } | null;
};

type StokToko = { id: number; produk_id: number; stok: number; produk: Produk; gudang?: Opsi | null };
type StokGudang = { id: number; produk_id: number; stok: number; produk: Produk };
type Page<T> = { data: T[]; last_page: number; total: number };
type Notice = { text: string; type: "success" | "error" } | null;

const PER_PAGE = 8;
const BATAS_STOK_TOKO = 10; // sama dengan batas di DashboardController
const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

export default function MerchantDetail() {
    const { id } = useParams();
    const tokoId = Number(id);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [page, setPage] = useState(1);
    const [transferOpen, setTransferOpen] = useState(false);
    const [produkId, setProdukId] = useState("");
    const [jumlah, setJumlah] = useState("");
    const [formError, setFormError] = useState("");
    const [notice, setNotice] = useState<Notice>(null);

    useEffect(() => {
        if (!notice) return;
        const t = setTimeout(() => setNotice(null), 3000);
        return () => clearTimeout(t);
    }, [notice]);

    const { data: toko, isLoading: loadingToko, error: tokoError } = useQuery({
        queryKey: ["toko", "detail", tokoId],
        queryFn: () => api<Toko>(`/toko/${tokoId}`),
        retry: false,
    });

    const { data: stokData, isLoading: loadingStok } = useQuery({
        queryKey: ["stok-toko", tokoId, page],
        queryFn: () => api<Page<StokToko>>(`/stok-toko?toko_id=${tokoId}&page=${page}&per_page=${PER_PAGE}`),
        placeholderData: keepPreviousData,
        enabled: !!toko,
    });

    // Pilihan produk transfer = isi gudang pemasok toko ini
    const { data: gudangStok, isLoading: loadingGudangStok } = useQuery({
        queryKey: ["stok-gudang", toko?.gudang_id, "transfer"],
        queryFn: () => api<Page<StokGudang>>(`/stok-gudang?gudang_id=${toko?.gudang_id}&per_page=100`),
        enabled: isAdmin && transferOpen && !!toko?.gudang_id,
    });

    const stokList = stokData?.data ?? [];
    const total = stokData?.total ?? 0;
    const lastPage = stokData?.last_page ?? 1;

    const tersedia = (gudangStok?.data ?? []).filter((s) => s.stok > 0);
    const dipilih = tersedia.find((s) => s.produk_id === Number(produkId)) ?? null;
    const produkOptions = [
        {
            value: "",
            label: loadingGudangStok ? "Memuat produk..." : tersedia.length === 0 ? "Gudang kosong" : "Pilih produk",
        },
        ...tersedia.map((s) => ({ value: String(s.produk_id), label: `${s.produk.nama} (stok gudang: ${s.stok})` })),
    ];

    const openTransfer = (preset?: number) => {
        setProdukId(preset ? String(preset) : "");
        setJumlah("");
        setFormError("");
        setTransferOpen(true);
    };

    const closeTransfer = () => {
        setTransferOpen(false);
        setProdukId("");
        setJumlah("");
        setFormError("");
    };

    const refreshStok = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["stok-toko", tokoId] }),
            queryClient.invalidateQueries({ queryKey: ["stok-gudang"] }),
            queryClient.invalidateQueries({ queryKey: ["toko"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        ]);
    };

    const transferMutation = useMutation({
        mutationFn: () =>
            api("/stok-toko/transfer", {
                method: "POST",
                body: { toko_id: tokoId, produk_id: Number(produkId), jumlah: Number(jumlah) },
            }),
        onSuccess: async () => {
            await refreshStok();
            setNotice({ type: "success", text: "Stok berhasil dipindah dari gudang" });
            closeTransfer();
        },
        onError: (err: Error) => setFormError(err.message),
    });

    const deleteMutation = useMutation({
        mutationFn: (s: StokToko) => api(`/stok-toko/${s.id}`, { method: "DELETE" }),
        onSuccess: async () => {
            await refreshStok();
            setNotice({ type: "success", text: "Produk dihapus, stok kembali ke gudang" });
        },
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleTransfer = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const qty = Number(jumlah);

        if (!dipilih) {
            setFormError("Pilih produk dulu.");
            return;
        }
        if (!qty || qty < 1) {
            setFormError("Jumlah minimal 1.");
            return;
        }
        if (qty > dipilih.stok) {
            setFormError(`Jumlah melebihi stok gudang (tersedia ${dipilih.stok}).`);
            return;
        }

        setFormError("");
        transferMutation.mutate();
    };

    const handleDelete = (s: StokToko) => {
        const pesan = `Hapus "${s.produk.nama}" dari toko? ${s.stok} unit akan dikembalikan ke gudang.`;
        if (!window.confirm(pesan)) return;
        deleteMutation.mutate(s);
    };

    if (loadingToko) {
        return <SkeletonText height="h-24" />;
    }

    if (tokoError || !toko) {
        return (
            <div className="space-y-3">
                <p className="text-sm text-rose-600">{(tokoError as Error | null)?.message ?? "Toko tidak ditemukan"}</p>
                <Button variant="secondary" onClick={() => navigate("/merchant")}>
                    <ChevronLeft className="w-4 h-4" />
                    Kembali
                </Button>
            </div>
        );
    }

    return (
        <>
            <div className="mb-4">
                <Button size="sm" variant="secondary" onClick={() => navigate("/merchant")}>
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Manage Merchants
                </Button>
            </div>

            <Card className="mb-6 flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                    {toko.foto ? (
                        <img src={toko.foto} alt={toko.nama} className="w-full h-full object-cover" />
                    ) : (
                        <Store className="w-6 h-6 text-slate-400" />
                    )}
                </div>
                <div className="min-w-0">
                    <p className="text-base font-semibold text-slate-800">{toko.nama}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 mt-1">
                        <span className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5" />
                            {toko.no_hp || "-"}
                        </span>
                        <span className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            {toko.alamat || "-"}
                        </span>
                        <span className="flex items-center gap-1.5">
                            <UserCircle className="w-3.5 h-3.5" />
                            {toko.operator?.nama ?? "Belum ada kasir"}
                        </span>
                        <span className="flex items-center gap-1.5">
                            <Warehouse className="w-3.5 h-3.5" />
                            {toko.gudang?.nama ?? "Belum ada gudang pemasok"}
                        </span>
                    </div>
                </div>
            </Card>

            <div className="flex items-center justify-between gap-4 mb-3">
                <div className="flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-blue-700" />
                    <p className="text-base font-semibold text-slate-800">
                        <span className="text-blue-700">{total}</span> Total Products
                    </p>
                </div>
                {isAdmin && (
                    <Button size="sm" disabled={!toko.gudang_id} onClick={() => openTransfer()}>
                        <PackagePlus className="w-3.5 h-3.5" />
                        Transfer dari Gudang
                    </Button>
                )}
            </div>

            {isAdmin && !toko.gudang_id && (
                <p className="mb-3 text-sm text-amber-600">
                    Toko ini belum punya gudang pemasok. Atur dulu lewat Edit di halaman Manage Merchants.
                </p>
            )}

            {notice && (
                <p className={`mb-3 text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                    {notice.text}
                </p>
            )}

            {loadingStok ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                        <SkeletonText key={i} height="h-16" />
                    ))}
                </div>
            ) : stokList.length === 0 ? (
                <Card className="text-center py-10">
                    <Boxes className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">Belum ada produk di toko ini</p>
                    <p className="text-xs text-slate-400">
                        {isAdmin ? 'Klik "Transfer dari Gudang" untuk mengisi stok.' : "Hubungi admin untuk mengisi stok."}
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {stokList.map((s) => (
                        <Card key={s.id} className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                    {s.produk.thumbnail ? (
                                        <img src={s.produk.thumbnail} alt={s.produk.nama} className="w-full h-full object-cover" />
                                    ) : (
                                        <Boxes className="w-5 h-5 text-slate-400" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-800 truncate">{s.produk.nama}</p>
                                    <p className="text-xs text-blue-700 font-semibold">{rupiah(s.produk.harga)}</p>
                                    <p className="text-xs text-slate-400 truncate">
                                        {s.produk.kategori?.name ?? "-"}
                                        {s.gudang ? ` · asal: ${s.gudang.nama}` : ""}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                <Badge color={s.stok < BATAS_STOK_TOKO ? "rose" : "slate"}>
                                    {s.stok < BATAS_STOK_TOKO && <AlertTriangle className="w-3 h-3" />}
                                    {s.stok} Stock
                                </Badge>
                                {isAdmin && (
                                    <>
                                        <Button size="sm" variant="dark" disabled={!toko.gudang_id} onClick={() => openTransfer(s.produk_id)}>
                                            Add Stock
                                        </Button>
                                        <Button size="sm" variant="danger" onClick={() => handleDelete(s)}>
                                            Hapus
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

            {transferOpen && (
                <Modal title="Transfer dari Gudang" onClose={closeTransfer}>
                    <form onSubmit={handleTransfer} className="space-y-4">
                        <p className="text-xs text-slate-400">
                            Dari <span className="font-semibold text-slate-600">{toko.gudang?.nama}</span> ke{" "}
                            <span className="font-semibold text-slate-600">{toko.nama}</span>
                        </p>

                        <div>
                            <label className={labelClass}>Produk</label>
                            <Select
                                options={produkOptions}
                                value={produkId}
                                disabled={loadingGudangStok}
                                onChange={(v) => {
                                    setProdukId(v);
                                    setJumlah("");
                                }}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>Jumlah</label>
                            <Input
                                type="number"
                                variant="outline"
                                min={1}
                                max={dipilih?.stok}
                                value={jumlah}
                                disabled={!dipilih}
                                onChange={(e) => setJumlah(e.target.value)}
                                placeholder="0"
                            />
                            {dipilih && <p className="text-[11px] text-slate-400 mt-1.5">Maksimal {dipilih.stok} unit (stok gudang).</p>}
                        </div>

                        {formError && <p className="text-sm text-rose-600">{formError}</p>}

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button type="button" variant="secondary" onClick={closeTransfer} disabled={transferMutation.isPending}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={!dipilih || transferMutation.isPending}>
                                {transferMutation.isPending ? "Memindahkan..." : "Transfer"}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}