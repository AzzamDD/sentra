import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Minus, Plus, Printer, ShoppingCart, Trash2 } from "lucide-react";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { Select } from "../components/ui/input";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { api, rupiah } from "../lib/api";
import { cetakStruk, type Transaksi } from "../lib/transaksi";

type Opsi = { id: number; nama: string };
type ProdukTersedia = { id: number; nama: string; harga: number; stok: number };
type ProdukResponse = { ppn_persen: number; produk: ProdukTersedia[] };
type CartItem = { produk_id: number; nama: string; harga: number; stok: number; jumlah: number };

const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

export default function TransaksiBaru() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [adminTokoId, setAdminTokoId] = useState("");
    const [namaPelanggan, setNamaPelanggan] = useState("");
    const [noHp, setNoHp] = useState("");
    const [cart, setCart] = useState<CartItem[]>([]);
    const [produkId, setProdukId] = useState("");
    const [jumlah, setJumlah] = useState("1");
    const [error, setError] = useState("");
    const [selesai, setSelesai] = useState<Transaksi | null>(null);

    const { data: tokoData } = useQuery({
        queryKey: ["toko", "dropdown"],
        queryFn: () => api<{ data: Opsi[] }>("/toko?per_page=100"),
        enabled: isAdmin,
    });

    const tokoSiap = !isAdmin || !!adminTokoId;

    const { data, isLoading, error: produkError } = useQuery({
        queryKey: ["transaksi-produk", isAdmin ? adminTokoId : "kasir"],
        queryFn: () => api<ProdukResponse>(`/transaksi/produk-tersedia${isAdmin ? `?toko_id=${adminTokoId}` : ""}`),
        enabled: tokoSiap,
        retry: false,
    });

    const produkList = data?.produk ?? [];
    const ppn = data?.ppn_persen ?? 0;

    const subTotal = cart.reduce((sum, c) => sum + c.harga * c.jumlah, 0);
    const pajak = Math.floor((subTotal * ppn + 50) / 100);
    const total = subTotal + pajak;
    const tokoOptions = [
        { value: "", label: "Pilih toko" },
        ...(tokoData?.data ?? []).map((t) => ({ value: String(t.id), label: t.nama })),
    ];
    const produkOptions = [
        { value: "", label: isLoading ? "Memuat produk..." : produkList.length === 0 ? "Belum ada stok di toko ini" : "Pilih produk" },
        ...produkList.map((p) => ({ value: String(p.id), label: `${p.nama} — ${rupiah(p.harga)} (stok ${p.stok})` })),
    ];

    const tambahKeKeranjang = () => {
        const p = produkList.find((x) => String(x.id) === produkId);
        const qty = Number(jumlah);

        if (!p) return setError("Pilih produk dulu.");
        if (!Number.isInteger(qty) || qty < 1) return setError("Jumlah minimal 1.");

        const sudah = cart.find((c) => c.produk_id === p.id)?.jumlah ?? 0;
        if (sudah + qty > p.stok) return setError(`Stok ${p.nama} tinggal ${p.stok}.`);

        setCart((prev) =>
            sudah
                ? prev.map((c) => (c.produk_id === p.id ? { ...c, jumlah: c.jumlah + qty } : c))
                : [...prev, { produk_id: p.id, nama: p.nama, harga: p.harga, stok: p.stok, jumlah: qty }]
        );
        setProdukId("");
        setJumlah("1");
        setError("");
    };

    const ubahJumlah = (id: number, delta: number) =>
        setCart((prev) =>
            prev.map((c) => (c.produk_id === id ? { ...c, jumlah: Math.min(c.stok, Math.max(1, c.jumlah + delta)) } : c))
        );

    const hapusItem = (id: number) => setCart((prev) => prev.filter((c) => c.produk_id !== id));

    const ubahToko = (v: string) => {
        setAdminTokoId(v);
        setCart([]); 
        setProdukId("");
        setError("");
    };

    const simpanMutation = useMutation({
        mutationFn: () =>
            api<Transaksi>("/transaksi", {
                method: "POST",
                body: {
                    ...(isAdmin ? { toko_id: Number(adminTokoId) } : {}),
                    nama_pelanggan: namaPelanggan || null,
                    no_hp: noHp || null,
                    items: cart.map((c) => ({ produk_id: c.produk_id, jumlah: c.jumlah })),
                },
            }),
        onSuccess: async (hasil) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["transaksi"] }),
                queryClient.invalidateQueries({ queryKey: ["transaksi-produk"] }),
                queryClient.invalidateQueries({ queryKey: ["stok-toko"] }),
                queryClient.invalidateQueries({ queryKey: ["toko"] }),
                queryClient.invalidateQueries({ queryKey: ["toko-performance"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
            ]);
            setSelesai(hasil);
        },
        onError: (err: Error) => setError(err.message),
    });

    const handleSimpan = () => {
        if (isAdmin && !adminTokoId) return setError("Pilih toko dulu.");
        if (cart.length === 0) return setError("Keranjang masih kosong.");
        setError("");
        simpanMutation.mutate();
    };

    const handleCetak = () => {
        if (selesai && !cetakStruk(selesai)) {
            setError("Popup diblokir browser. Izinkan popup untuk cetak struk.");
        }
    };

    const buatLagi = () => {
        setSelesai(null);
        setCart([]);
        setNamaPelanggan("");
        setNoHp("");
        setProdukId("");
        setJumlah("1");
        setError("");
        simpanMutation.reset();
    };

    if (selesai) {
        return (
            <Card className="max-w-md mx-auto text-center space-y-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <div>
                    <p className="text-base font-semibold text-slate-800">Transaksi #{selesai.id} tersimpan</p>
                    <p className="text-sm text-slate-500 mt-1">Total {rupiah(selesai.total_bayar)}</p>
                </div>
                {error && <p className="text-sm text-rose-600">{error}</p>}
                <div className="flex flex-wrap justify-center gap-3">
                    <Button variant="dark" onClick={handleCetak}>
                        <Printer className="w-4 h-4" />
                        Cetak Struk
                    </Button>
                    <Button onClick={buatLagi}>Transaksi Baru</Button>
                    <Button variant="secondary" onClick={() => navigate("/transaksi")}>
                        Lihat Daftar
                    </Button>
                </div>
            </Card>
        );
    }

    return (
        <>
            <h1 className="text-lg font-semibold text-slate-800 mb-6">Buat Transaksi Baru</h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 max-w-5xl">
                <div className="lg:col-span-2 space-y-4">
                    <Card className="space-y-4">
                        <p className="text-sm font-semibold text-slate-800">Info Pelanggan</p>

                        {isAdmin && (
                            <div>
                                <label className={labelClass}>Toko</label>
                                <Select options={tokoOptions} value={adminTokoId} onChange={ubahToko} />
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Input
                                variant="outline"
                                placeholder="Nama pelanggan (opsional)"
                                maxLength={255}
                                value={namaPelanggan}
                                onChange={(e) => setNamaPelanggan(e.target.value)}
                            />
                            <Input
                                variant="outline"
                                placeholder="No HP (opsional)"
                                maxLength={20}
                                value={noHp}
                                onChange={(e) => setNoHp(e.target.value)}
                            />
                        </div>
                    </Card>

                    <Card className="space-y-4">
                        <p className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                            <ShoppingCart className="w-4 h-4" />
                            Tambah Produk
                        </p>

                        {produkError && <p className="text-sm text-rose-600">{(produkError as Error).message}</p>}

                        {isAdmin && !adminTokoId ? (
                            <p className="text-sm text-slate-400">Pilih toko dulu untuk melihat produknya.</p>
                        ) : isLoading ? (
                            <SkeletonText height="h-10" />
                        ) : (
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <Select options={produkOptions} value={produkId} onChange={setProdukId} />
                                </div>
                                <div className="w-20 shrink-0">
                                    <Input
                                        type="number"
                                        variant="outline"
                                        min={1}
                                        value={jumlah}
                                        onChange={(e) => setJumlah(e.target.value)}
                                    />
                                </div>
                                <Button type="button" variant="dark" onClick={tambahKeKeranjang}>
                                    Tambah
                                </Button>
                            </div>
                        )}

                        <div className="space-y-2">
                            {cart.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-6">Keranjang kosong</p>
                            ) : (
                                cart.map((c) => (
                                    <div
                                        key={c.produk_id}
                                        className="flex items-center justify-between gap-3 border border-slate-100 rounded-xl px-4 py-2.5"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-slate-700 truncate">{c.nama}</p>
                                            <p className="text-xs text-slate-400">
                                                {rupiah(c.harga)} / item &middot; Subtotal: {rupiah(c.harga * c.jumlah)}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <Button type="button" variant="icon" aria-label="Kurangi" onClick={() => ubahJumlah(c.produk_id, -1)}>
                                                <Minus className="w-3.5 h-3.5" />
                                            </Button>
                                            <span className="text-sm w-6 text-center font-medium">{c.jumlah}</span>
                                            <Button type="button" variant="icon" aria-label="Tambah" onClick={() => ubahJumlah(c.produk_id, 1)}>
                                                <Plus className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button type="button" variant="danger" size="sm" aria-label="Hapus" onClick={() => hapusItem(c.produk_id)}>
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </Card>
                </div>
                <Card className="h-fit space-y-4">
                    <p className="text-sm font-semibold text-slate-800">Ringkasan</p>
                    <div className="border-t border-slate-100 pt-3 space-y-1.5 text-sm">
                        <div className="flex justify-between text-slate-500">
                            <span>Subtotal</span>
                            <span>{rupiah(subTotal)}</span>
                        </div>
                        <div className="flex justify-between text-slate-500">
                            <span>PPN {ppn}%</span>
                            <span>{rupiah(pajak)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-slate-800 text-base pt-1 border-t border-slate-100">
                            <span>Total</span>
                            <span>{rupiah(total)}</span>
                        </div>
                    </div>
                    {error && <p className="text-sm text-rose-600">{error}</p>}

                    <Button className="w-full justify-center" disabled={cart.length === 0 || simpanMutation.isPending} onClick={handleSimpan}>
                        {simpanMutation.isPending ? "Menyimpan..." : "Simpan Transaksi"}
                    </Button>
                </Card>
            </div>
        </>
    );
}



