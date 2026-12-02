import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    ArrowLeft,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    FileText,
    ImagePlus,
    Layers,
    Package,
    Pencil,
    Plus,
    Search,
    Sparkles,
    Tag,
    Trash2,
    X,
} from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input from "../components/ui/input";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api";

const PER_PAGE = 15;
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

type Kategori = { id: number; name: string };

type ProdukData = {
    id: number;
    nama: string;
    thumbnail: string | null;
    deskripsi: string | null;
    harga: number;
    kategori_id: number | null; 
    is_popular: boolean;
    kategori?: Kategori | null;
};

type ProdukForm = {
    nama: string;
    harga: string;
    kategori_id: string;
    is_popular: boolean;
    deskripsi: string;
    thumbnail: string | null;
};

type ProdukPage = { data: ProdukData[]; last_page: number; total: number };
type ViewMode = "list" | "add" | "edit";
type SortKey = "default" | "harga_asc" | "harga_desc" | "nama_asc";

const emptyForm: ProdukForm = {
    nama: "",
    harga: "",
    kategori_id: "",
    is_popular: false,
    deskripsi: "",
    thumbnail: null,
};

const guideTips = [
    "Gunakan foto yang jelas dan berkualitas tinggi untuk hasil terbaik",
    "Pastikan nama produk relevan dan deskriptif",
    "Pilih kategori produk yang paling sesuai",
    "Ukuran foto maksimal 2MB untuk proses unggah",
    "Periksa kembali semua data sebelum menyimpan",
];

const selectClass =
    "text-sm text-slate-600 border border-slate-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";

const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
    Accept: "application/json",
});

const fetchProduk = async (
    page: number,
    search: string,
    kategoriId: string,
    sort: SortKey
): Promise<ProdukPage> => {
    const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
    if (search) params.set("search", search);
    if (kategoriId !== "all") params.set("kategori_id", kategoriId);
    if (sort !== "default") params.set("sort", sort);

    const res = await fetch(`${API_URL}/produk?${params}`, { headers: authHeaders() });
    if (!res.ok) throw new Error("Gagal memuat produk");

    const json = await res.json();
    if (Array.isArray(json)) return { data: json, last_page: 1, total: json.length };
    return { data: json.data ?? [], last_page: json.last_page ?? 1, total: json.total ?? 0 };
};

const fetchKategoriDropdown = async (): Promise<Kategori[]> => {
    const res = await fetch(`${API_URL}/kategori?per_page=100`, { headers: authHeaders() });
    if (!res.ok) throw new Error("Gagal memuat kategori");

    const json = await res.json();
    return Array.isArray(json) ? json : (json.data ?? []);
};

export default function Produk() {
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const fileInputRef = useRef<HTMLInputElement>(null);

    const [view, setView] = useState<ViewMode>("list");
    const [selectedProduct, setSelectedProduct] = useState<ProdukData | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<ProdukForm>(emptyForm);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [filterKategori, setFilterKategori] = useState("all");
    const [sortBy, setSortBy] = useState<SortKey>("default");

    useEffect(() => {
        const t = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const { data: produkPage, isLoading, isError } = useQuery({
        queryKey: ["produk", page, search, filterKategori, sortBy],
        queryFn: () => fetchProduk(page, search, filterKategori, sortBy),
        placeholderData: keepPreviousData, 
    });

    const { data: kategoriList = [] } = useQuery({
        queryKey: ["kategori-dropdown"],
        queryFn: fetchKategoriDropdown,
    });

    const products = produkPage?.data ?? [];
    const lastPage = produkPage?.last_page ?? 1;
    const totalRows = produkPage?.total ?? 0;


    const refreshData = () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: ["produk"] }),
            queryClient.invalidateQueries({ queryKey: ["kategori"] }),
        ]);

    const handleFilterChange = (value: string) => {
        setFilterKategori(value);
        setPage(1);
    };

    const handleSortChange = (value: SortKey) => {
        setSortBy(value);
        setPage(1);
    };

    const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (file.size > MAX_FILE_SIZE) {
            setError("Ukuran foto maksimal 2MB");
            return;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
            setError("Format foto harus JPG, PNG, WEBP, atau GIF");
            return;
        }

        setError("");
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(file));
        setSelectedFile(file);
    };

    const openAdd = () => {
        setEditingId(null);
        setForm(emptyForm);
        setSelectedFile(null);
        setPreviewUrl(null);
        setError("");
        setView("add");
    };

    const openEdit = (p: ProdukData) => {
        setEditingId(p.id);
        setForm({
            nama: p.nama,
            harga: String(p.harga),
            kategori_id: p.kategori_id ? String(p.kategori_id) : "",
            is_popular: p.is_popular,
            deskripsi: p.deskripsi ?? "",
            thumbnail: p.thumbnail,
        });
        setSelectedFile(null);
        setPreviewUrl(null);
        setError("");
        setView("edit");
    };

    const closeForm = () => {
        setView("list");
        setEditingId(null);
        setForm(emptyForm);
        setSelectedFile(null);
        setPreviewUrl(null);
        setError("");
    };

    const uploadPhoto = async (file: File): Promise<string> => {
        const formData = new FormData();
        formData.append("image", file);
        formData.append("folder", "produk");

        const res = await fetch(`${API_URL}/upload/image`, {
            method: "POST",
            headers: authHeaders(), 
            body: formData,
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Gagal upload foto");
        return data.url as string;
    };

    const saveMutation = useMutation({
        mutationFn: async (body: object) => {
            const isEdit = editingId !== null;
            const res = await fetch(isEdit ? `${API_URL}/produk/${editingId}` : `${API_URL}/produk`, {
                method: isEdit ? "PUT" : "POST",
                headers: { ...authHeaders(), "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Gagal menyimpan produk");
            return data;
        },
        onSuccess: async () => {
            await refreshData();
            closeForm();
        },
        onError: (err: Error) => setError(err.message),
    });

    const deleteMutation = useMutation({
        mutationFn: async (product: ProdukData) => {
            const res = await fetch(`${API_URL}/produk/${product.id}`, {
                method: "DELETE",
                headers: authHeaders(),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Gagal menghapus produk");
            return product;
        },
        onSuccess: async (product) => {
            await refreshData();
            if (products.length === 1 && page > 1) setPage((p) => p - 1); 
            if (selectedProduct?.id === product.id) setSelectedProduct(null);
        },
        onError: (err: Error) => setError(err.message),
    });

    const submitting = uploading || saveMutation.isPending;

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError("");

        const harga = Number(form.harga.replace(/[^0-9]/g, ""));
        if (!harga) {
            setError("Harga harus diisi dengan angka lebih dari 0");
            return;
        }

        try {
            let thumbnail = form.thumbnail;
            if (selectedFile) {
                setUploading(true);
                thumbnail = await uploadPhoto(selectedFile);
            }

            saveMutation.mutate({
                nama: form.nama,
                harga,
                kategori_id: Number(form.kategori_id),
                is_popular: form.is_popular,
                deskripsi: form.deskripsi,
                thumbnail,
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Gagal upload foto");
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = (product: ProdukData) => {
        if (!window.confirm(`Hapus produk "${product.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
        setError("");
        deleteMutation.mutate(product);
    };

    const displayedPhoto = previewUrl ?? form.thumbnail;

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">
                    {view === "list" ? "Manajemen Product" : view === "add" ? "Add New Product" : "Edit Product"}
                </h1>

                {view === "list" && (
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
                )}
            </header>

            {view === "list" ? (
                <Card padded={false}>
                    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                        <p className="text-base font-semibold text-slate-800">
                            {isLoading ? (
                                <span className="text-slate-400">Memuat data produk...</span>
                            ) : (
                                <>
                                    <span className="text-blue-700">{totalRows}</span>{" "}
                                    {search ? `hasil untuk "${search}"` : "Total Product"}
                                </>
                            )}
                        </p>
                        {isAdmin && (
                            <Button onClick={openAdd}>
                                Add Product
                                <Plus className="w-4 h-4" />
                            </Button>
                        )}
                    </div>

                    {error && <p className="px-5 py-3 text-sm text-rose-600 border-b border-slate-100">{error}</p>}

                    <div className="flex items-center gap-3 px-5 py-3 border-b border-slate-100 bg-slate-50/50">
                        <select
                            value={filterKategori}
                            onChange={(e) => handleFilterChange(e.target.value)}
                            className={selectClass}
                            aria-label="Filter kategori"
                        >
                            <option value="all">All Categories</option>
                            {kategoriList.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={sortBy}
                            onChange={(e) => handleSortChange(e.target.value as SortKey)}
                            className={selectClass}
                            aria-label="Urutkan"
                        >
                            <option value="default">Sort</option>
                            <option value="harga_asc">Harga Terendah</option>
                            <option value="harga_desc">Harga Tertinggi</option>
                            <option value="nama_asc">Nama A-Z</option>
                        </select>

                        {(filterKategori !== "all" || sortBy !== "default") && (
                            <Button
                                size="sm"
                                variant="secondary"
                                className="ml-auto"
                                onClick={() => {
                                    handleFilterChange("all");
                                    handleSortChange("default");
                                }}
                            >
                                Reset filter
                            </Button>
                        )}
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide bg-slate-50">
                                    <th className="px-5 py-3 font-medium">Product Name</th>
                                    <th className="px-5 py-3 font-medium">Price</th>
                                    <th className="px-5 py-3 font-medium">Kategori</th>
                                    <th className="px-5 py-3 font-medium">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isLoading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <tr key={i} className="border-t border-slate-100">
                                            <td className="px-5 py-3" colSpan={4}>
                                                <SkeletonText height="h-4" />
                                            </td>
                                        </tr>
                                    ))
                                ) : isError ? (
                                    <tr>
                                        <td colSpan={4} className="px-5 py-10 text-center text-sm text-rose-600">
                                            Gagal memuat produk. Coba muat ulang halaman.
                                        </td>
                                    </tr>
                                ) : products.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">
                                            {search ? `Tidak ada produk dengan kata kunci "${search}"` : "Belum ada produk"}
                                        </td>
                                    </tr>
                                ) : (
                                    products.map((p) => (
                                        <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50 transition">
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                                        {p.thumbnail ? (
                                                            <img src={p.thumbnail} alt={p.nama} loading="lazy" className="w-full h-full object-cover" />
                                                        ) : (
                                                            <Package className="w-4 h-4 text-slate-400" />
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className="font-medium text-slate-700 truncate">{p.nama}</span>
                                                        {p.is_popular && (
                                                            <Badge color="amber">
                                                                <Sparkles className="w-2.5 h-2.5" />
                                                                Populer
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3 text-slate-500">
                                                Rp {Number(p.harga).toLocaleString("id-ID")}
                                            </td>
                                            <td className="px-5 py-3 text-slate-500">{p.kategori?.name ?? "-"}</td>
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-2">
                                                    <Button size="sm" onClick={() => setSelectedProduct(p)}>
                                                        Detail
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    </Button>
                                                    {isAdmin && (
                                                        <>
                                                            <Button size="sm" variant="dark" onClick={() => openEdit(p)}>
                                                                Edit
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </Button>
                                                            <Button size="sm" variant="danger" onClick={() => handleDelete(p)}>
                                                                Hapus
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {!isLoading && <Pagination page={page} lastPage={lastPage} total={totalRows} onChange={setPage} />}
                </Card>
            ) : (
                <div className="max-w-6xl">
                    <Button size="sm" variant="secondary" onClick={closeForm} className="mb-6">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Manage Products
                    </Button>

                    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                        <Card className="lg:col-span-2">
                            <p className="text-sm font-semibold text-slate-800 mb-4">Complete The Form</p>

                            <div className="flex items-start justify-between gap-4 mb-2">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden hover:border-blue-400 hover:bg-blue-50 transition"
                                    aria-label="Upload product thumbnail"
                                >
                                    {displayedPhoto ? (
                                        <img src={displayedPhoto} alt="Pratinjau produk" className="w-full h-full object-cover" />
                                    ) : (
                                        <ImagePlus className="w-5 h-5 text-slate-400" />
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
                                <p className="text-xs text-slate-400 mb-3">
                                    Foto "{selectedFile.name}" akan diupload saat kamu klik simpan
                                </p>
                            )}

                            <div className="space-y-3 mt-3">
                                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <Sparkles className="w-4 h-4 text-slate-400 shrink-0" />
                                        <span className="text-sm font-semibold text-slate-800">Product Populer?</span>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={form.is_popular}
                                        onClick={() => setForm((prev) => ({ ...prev, is_popular: !prev.is_popular }))}
                                        className={`relative w-11 h-6 rounded-full transition ${form.is_popular ? "bg-blue-700" : "bg-slate-300"}`}
                                    >
                                        <span
                                            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.is_popular ? "translate-x-5" : "translate-x-0"}`}
                                        />
                                    </button>
                                </div>

                                <label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-400 transition">
                                    <Package className="w-4 h-4 text-slate-400 shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[11px] text-slate-400">Product Name</p>
                                        <Input
                                            name="nama"
                                            type="text"
                                            variant="underline"
                                            value={form.nama}
                                            onChange={handleChange}
                                            placeholder="Masukkan nama produk"
                                            required
                                        />
                                    </div>
                                </label>

                                <label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-400 transition">
                                    <Tag className="w-4 h-4 text-slate-400 shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[11px] text-slate-400">Product Price</p>
                                        <Input
                                            name="harga"
                                            type="text"
                                            inputMode="numeric"
                                            variant="underline"
                                            value={form.harga}
                                            onChange={handleChange}
                                            placeholder="Rp 0"
                                            required
                                        />
                                    </div>
                                </label>

                                <label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 cursor-pointer hover:border-blue-300 transition">
                                    <Layers className="w-4 h-4 text-slate-400 shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[11px] text-slate-400">Product Category</p>
                                        <select
                                            name="kategori_id"
                                            value={form.kategori_id}
                                            onChange={handleChange}
                                            required
                                            className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none appearance-none"
                                        >
                                            <option value="" disabled>
                                                Pilih kategori
                                            </option>
                                            {kategoriList.map((k) => (
                                                <option key={k.id} value={k.id}>
                                                    {k.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                                </label>

                                <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-400 transition">
                                    <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[11px] text-slate-400 mb-1">Product About</p>
                                        <textarea
                                            name="deskripsi"
                                            rows={3}
                                            value={form.deskripsi}
                                            onChange={handleChange}
                                            placeholder="Deskripsi singkat produk"
                                            className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none resize-none"
                                        />
                                    </div>
                                </label>
                            </div>

                            {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}

                            <div className="flex items-center justify-end gap-3 pt-5">
                                <Button type="button" variant="secondary" onClick={closeForm} disabled={submitting}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={submitting}>
                                    {submitting ? "Menyimpan..." : view === "add" ? "Create Now" : "Save Changes"}
                                </Button>
                            </div>
                        </Card>

                        <Card className="h-fit">
                            <p className="text-sm font-semibold text-slate-800 mb-3">Quick Guide to Adding Products</p>
                            <ul className="space-y-3">
                                {guideTips.map((tip) => (
                                    <li key={tip} className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                        <span className="text-xs text-slate-500 leading-relaxed">{tip}</span>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    </form>
                </div>
            )}

            {selectedProduct && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
                    onClick={() => setSelectedProduct(null)}
                >
                    <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
                        <Card>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold text-slate-800">Product Details</h2>
                                <Button variant="icon" aria-label="Tutup" onClick={() => setSelectedProduct(null)}>
                                    <X className="w-4 h-4" />
                                </Button>
                            </div>

                            <div className="rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <p className="text-base font-bold text-slate-800 truncate mb-3">{selectedProduct.nama}</p>
                                    <p className="text-base font-bold text-slate-800 mb-1">
                                        {selectedProduct.kategori?.name ?? "-"}
                                    </p>
                                    <p className="text-lg font-bold text-blue-700">
                                        Rp {Number(selectedProduct.harga).toLocaleString("id-ID")}
                                    </p>

                                    <div className="border-t border-slate-100 my-4" />

                                    <p className="text-sm text-slate-400 mb-1">Product About</p>
                                    <p className="text-base font-bold text-slate-800">{selectedProduct.deskripsi || "-"}</p>
                                </div>

                                <div className="shrink-0 w-24 h-24 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center">
                                    {selectedProduct.thumbnail ? (
                                        <img src={selectedProduct.thumbnail} alt={selectedProduct.nama} className="w-full h-full object-cover" />
                                    ) : (
                                        <Package className="w-8 h-8 text-slate-300" />
                                    )}
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>
            )}
        </>
    );
}