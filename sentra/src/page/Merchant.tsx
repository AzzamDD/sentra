import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlertTriangle,
    BarChart3,
    Boxes,
    ChevronRight,
    ImagePlus,
    MapPin,
    Pencil,
    Plus,
    Search,
    Store,
    Trash2,
    UserCircle,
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
import { ALLOWED_TYPES, MAX_FILE_SIZE, api, rupiah, uploadImage } from "../lib/api";

type Opsi = { id: number; nama: string };

type Toko = {
    id: number;
    nama: string;
    alamat: string | null;
    foto: string | null;
    no_hp: string | null;
    operator_id: number | null;
    gudang_id: number | null;
    operator?: Opsi | null;
    gudang?: Opsi | null;
    stok_toko_count?: number;
};

type TokoPage = { data: Toko[]; last_page: number; total: number };
type Performance = { toko_id: number; nama: string; total_transaksi: number; total_revenue: number };
type TokoForm = { nama: string; alamat: string; no_hp: string; foto: string | null; gudang_id: string; operator_id: string };
type Notice = { text: string; type: "success" | "error" } | null;

const PER_PAGE = 8;
const emptyForm: TokoForm = { nama: "", alamat: "", no_hp: "", foto: null, gudang_id: "", operator_id: "" };
const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

export default function Merchant() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");

    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<TokoForm>(emptyForm);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [formError, setFormError] = useState("");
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

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const { data, isLoading, isError } = useQuery({
        queryKey: ["toko", "list", page, search],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
            if (search) params.set("search", search);
            return api<TokoPage>(`/toko?${params}`);
        },
        placeholderData: keepPreviousData,
    });

    const { data: performance = [], isLoading: loadingPerformance } = useQuery({
        queryKey: ["toko-performance"],
        queryFn: () => api<Performance[]>("/toko/performance"),
    });

    const { data: gudangData } = useQuery({
        queryKey: ["gudang", "dropdown"],
        queryFn: () => api<{ data: Opsi[] }>("/gudang?per_page=100"),
        enabled: isAdmin && formOpen,
    });

    const { data: operatorList = [] } = useQuery({
        queryKey: ["toko-operator", editingId],
        queryFn: () => api<Opsi[]>(`/toko/operator-options${editingId ? `?toko_id=${editingId}` : ""}`),
        enabled: isAdmin && formOpen,
    });

    const tokoList = data?.data ?? [];
    const total = data?.total ?? 0;
    const lastPage = data?.last_page ?? 1;
    const maxRevenue = Math.max(...performance.map((p) => p.total_revenue), 1);

    const gudangOptions = [
        { value: "", label: "Pilih gudang pemasok" },
        ...(gudangData?.data ?? []).map((g) => ({ value: String(g.id), label: g.nama })),
    ];
    const operatorOptions = [
        { value: "", label: "Tanpa kasir" },
        ...operatorList.map((o) => ({ value: String(o.id), label: o.nama })),
    ];

    const openForm = (t?: Toko) => {
        setEditingId(t?.id ?? null);
        setForm(
            t
                ? {
                      nama: t.nama,
                      alamat: t.alamat ?? "",
                      no_hp: t.no_hp ?? "",
                      foto: t.foto,
                      gudang_id: t.gudang_id ? String(t.gudang_id) : "",
                      operator_id: t.operator_id ? String(t.operator_id) : "",
                  }
                : emptyForm
        );
        setSelectedFile(null);
        setPreviewUrl(null);
        setFormError("");
        setFormOpen(true);
    };

    const closeForm = () => {
        setFormOpen(false);
        setEditingId(null);
        setForm(emptyForm);
        setSelectedFile(null);
        setPreviewUrl(null);
        setFormError("");
    };

    const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (file.size > MAX_FILE_SIZE) {
            setFormError("Ukuran foto maksimal 2MB");
            return;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
            setFormError("Format foto harus JPG, PNG, WEBP, atau GIF");
            return;
        }

        setFormError("");
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(file));
        setSelectedFile(file);
    };

    const refreshData = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["toko"] }),
            queryClient.invalidateQueries({ queryKey: ["toko-performance"] }),
            queryClient.invalidateQueries({ queryKey: ["toko-operator"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        ]);
    };

    const saveMutation = useMutation({
        mutationFn: async () => {
            const foto = selectedFile ? await uploadImage(selectedFile, "toko") : form.foto;
            const body = {
                nama: form.nama,
                alamat: form.alamat,
                no_hp: form.no_hp,
                foto,
                gudang_id: Number(form.gudang_id),
                operator_id: form.operator_id ? Number(form.operator_id) : null,
            };

            return api(editingId ? `/toko/${editingId}` : "/toko", {
                method: editingId ? "PUT" : "POST",
                body,
            });
        },
        onSuccess: async () => {
            await refreshData();
            setNotice({ type: "success", text: editingId ? "Toko diperbarui" : "Toko ditambahkan" });
            closeForm();
        },
        onError: (err: Error) => setFormError(err.message),
    });

    const deleteMutation = useMutation({
        mutationFn: (t: Toko) => api(`/toko/${t.id}`, { method: "DELETE" }),
        onSuccess: async () => {
            await refreshData();
            setNotice({ type: "success", text: "Toko dihapus" });
        },
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!form.gudang_id) {
            setFormError("Pilih gudang pemasok dulu.");
            return;
        }
        setFormError("");
        saveMutation.mutate();
    };

    const handleDelete = (t: Toko) => {
        if (!window.confirm(`Hapus toko "${t.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
        deleteMutation.mutate(t);
    };

    const displayedPhoto = previewUrl ?? form.foto;

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">Manage Merchants</h1>

                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari toko atau alamat..."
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

            <Card className="mb-6 flex items-start justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-blue-700" />
                        <p className="text-base font-semibold text-slate-800">
                            <span className="text-blue-700">{total}</span>{" "}
                            {search ? `hasil untuk "${search}"` : "Total Merchants"}
                        </p>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">Lihat dan atur daftar toko di sini.</p>
                </div>
                {isAdmin && (
                    <Button onClick={() => openForm()}>
                        Add New
                        <Plus className="w-4 h-4" />
                    </Button>
                )}
            </Card>

            <Card className="mb-6">
                <div className="flex items-center gap-2 mb-4">
                    <BarChart3 className="w-4 h-4 text-blue-700" />
                    <p className="text-base font-semibold text-slate-800">Performa Merchant</p>
                </div>

                {loadingPerformance ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                            <SkeletonText key={i} height="h-10" />
                        ))}
                    </div>
                ) : performance.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">Belum ada data transaksi untuk dibandingkan</p>
                ) : (
                    <div className="space-y-4">
                        {performance.map((p, i) => (
                            <div key={p.toko_id} className="flex items-center gap-3">
                                <Badge variant="rank">{i + 1}</Badge>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                        <p className="text-sm font-semibold text-slate-700 truncate">{p.nama}</p>
                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-xs text-slate-400">{p.total_transaksi} transaksi</span>
                                            <span className="text-sm font-bold text-blue-700">{rupiah(p.total_revenue)}</span>
                                        </div>
                                    </div>
                                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-700 rounded-full"
                                            style={{ width: `${(p.total_revenue / maxRevenue) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            {notice && (
                <p className={`mb-3 text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                    {notice.text}
                </p>
            )}

            <p className="text-sm font-semibold text-slate-800 mb-3">{search ? "Hasil Pencarian" : "All Merchants"}</p>

            {isLoading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                        <SkeletonText key={i} height="h-16" />
                    ))}
                </div>
            ) : isError ? (
                <p className="text-sm text-rose-600">Gagal memuat toko. Coba muat ulang halaman.</p>
            ) : tokoList.length === 0 ? (
                <Card className="text-center py-10">
                    <Store className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {search ? `Tidak ada toko dengan kata kunci "${search}"` : "Belum ada toko"}
                    </p>
                    <p className="text-xs text-slate-400">
                        {search
                            ? "Coba kata kunci lain atau hapus pencarian."
                            : isAdmin
                              ? 'Klik "Add New" untuk menambahkan toko pertama.'
                              : "Kamu belum ditugaskan ke toko mana pun. Hubungi admin."}
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {tokoList.map((t) => (
                        <Card key={t.id} className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                    {t.foto ? (
                                        <img src={t.foto} alt={t.nama} className="w-full h-full object-cover" />
                                    ) : (
                                        <Store className="w-5 h-5 text-slate-400" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-semibold text-slate-800 truncate">{t.nama}</p>
                                        {!t.gudang_id && (
                                            <Badge color="amber">
                                                <AlertTriangle className="w-3 h-3" />
                                                Belum ada gudang
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-400 flex items-center gap-1 truncate">
                                        <MapPin className="w-3 h-3 shrink-0" />
                                        {t.alamat || "-"}
                                    </p>
                                    {t.operator && (
                                        <p className="text-xs text-slate-400 flex items-center gap-1 truncate">
                                            <UserCircle className="w-3 h-3 shrink-0" />
                                            {t.operator.nama}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                <span className="hidden sm:flex items-center gap-1.5 text-sm text-slate-500">
                                    <Boxes className="w-4 h-4 text-slate-400" />
                                    {t.stok_toko_count ?? 0} Products
                                </span>
                                <Button size="sm" onClick={() => navigate(`/merchant/${t.id}`)}>
                                    Details
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Button>
                                {isAdmin && (
                                    <>
                                        <Button size="sm" variant="dark" onClick={() => openForm(t)}>
                                            Edit
                                            <Pencil className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button size="sm" variant="danger" onClick={() => handleDelete(t)}>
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

            {formOpen && (
                <Modal title={editingId ? "Edit Merchant" : "Add New Merchant"} size="lg" onClose={closeForm}>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden hover:border-blue-400 hover:bg-blue-50 transition shrink-0"
                                aria-label="Upload foto toko"
                            >
                                {displayedPhoto ? (
                                    <img src={displayedPhoto} alt="Pratinjau toko" className="w-full h-full object-cover" />
                                ) : (
                                    <ImagePlus className="w-5 h-5 text-slate-300" />
                                )}
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept={ALLOWED_TYPES.join(",")}
                                onChange={handlePhotoChange}
                                className="hidden"
                            />

                            <Button type="button" size="sm" variant="dark" onClick={() => fileInputRef.current?.click()}>
                                {displayedPhoto ? "Change Photo" : "Add Photo"}
                            </Button>
                        </div>

                        {selectedFile && (
                            <p className="text-xs text-slate-400">
                                Foto "{selectedFile.name}" akan diupload saat kamu klik Save Merchant
                            </p>
                        )}

                        <div>
                            <label className={labelClass}>Nama Toko</label>
                            <Input name="nama" variant="outline" value={form.nama} onChange={handleChange} placeholder="Merchant Name" required />
                        </div>

                        <div>
                            <label className={labelClass}>Nomor Telepon</label>
                            <Input name="no_hp" variant="outline" value={form.no_hp} onChange={handleChange} placeholder="Phone Number" />
                        </div>

                        <div>
                            <label className={labelClass}>Gudang Pemasok</label>
                            <Select
                                options={gudangOptions}
                                value={form.gudang_id}
                                onChange={(v) => setForm((prev) => ({ ...prev, gudang_id: v }))}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>Kasir</label>
                            <Select
                                options={operatorOptions}
                                value={form.operator_id}
                                onChange={(v) => setForm((prev) => ({ ...prev, operator_id: v }))}
                            />
                            <p className="text-[11px] text-slate-400 mt-1.5">
                                Hanya kasir yang belum memegang toko lain yang muncul di sini.
                            </p>
                        </div>

                        <div>
                            <label className={labelClass}>Alamat</label>
                            <textarea
                                name="alamat"
                                rows={3}
                                value={form.alamat}
                                onChange={handleChange}
                                placeholder="Merchant Address"
                                required
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/30 resize-none"
                            />
                        </div>

                        {formError && <p className="text-sm text-rose-600">{formError}</p>}

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button type="button" variant="secondary" onClick={closeForm} disabled={saveMutation.isPending}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={saveMutation.isPending}>
                                {saveMutation.isPending ? "Menyimpan..." : "Save Merchant"}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}