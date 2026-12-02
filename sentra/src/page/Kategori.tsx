import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlignLeft,
    ArrowLeft,
    CheckCircle2,
    ImagePlus,
    Layers,
    Pencil,
    Plus,
    Search,
    Tags,
    Trash2,
    X,
} from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input from "../components/ui/input";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api";

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

type Category = {
    id: number;
    name: string;   
    tagline: string | null;
    foto: string | null;
    produk_count?: number;
};

type CategoryList = { items: Category[]; total: number };

type CategoryForm = {
    name: string;
    tagline: string;
    foto: string | null;
};

type View = "list" | "add" | "edit";

const emptyForm: CategoryForm = { name: "", tagline: "", foto: null };

const guideTips = [
    "Beri nama kategori yang singkat dan jelas, misalnya \"Minuman\"",
    "Tagline boleh dikosongkan, isinya penjelasan singkat tentang kategori",
    "Foto atau ikon bersifat opsional, ukuran maksimal 2MB",
    "Format foto yang didukung: JPG, PNG, WEBP, dan GIF",
    "Periksa kembali isi form sebelum menyimpan",
];

const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
    Accept: "application/json",
});

const fetchCategories = async (search: string): Promise<CategoryList> => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);

    const res = await fetch(`${API_URL}/kategori?${params}`, { headers: authHeaders() });
    if (!res.ok) throw new Error("Gagal memuat kategori");

    const json = await res.json();
    const items: Category[] = json.data ?? [];
    return { items, total: json.total ?? items.length };
};

export default function Kategori() {
    const queryClient = useQueryClient();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [view, setView] = useState<View>("list");
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<CategoryForm>(emptyForm);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");

    useEffect(() => {
        const t = setTimeout(() => setSearch(searchInput.trim()), 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    const { data, isLoading, isError } = useQuery({
        queryKey: ["kategori", search],
        queryFn: () => fetchCategories(search),
        placeholderData: keepPreviousData,
    });

    const categories = data?.items ?? [];
    const total = data?.total ?? 0;

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const handleFormChange = (e: ChangeEvent<HTMLInputElement>) => {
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

    const openEdit = (category: Category) => {
        setEditingId(category.id);
        setForm({ name: category.name, tagline: category.tagline ?? "", foto: category.foto });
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
        formData.append("folder", "kategori");

        const res = await fetch(`${API_URL}/upload/image`, {
            method: "POST",
            headers: authHeaders(), // jangan isi Content-Type, browser yang mengaturnya
            body: formData,
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Gagal upload foto");
        return data.url as string;
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            const fotoUrl = selectedFile ? await uploadPhoto(selectedFile) : form.foto;

            const isEdit = editingId !== null;
            const res = await fetch(isEdit ? `${API_URL}/kategori/${editingId}` : `${API_URL}/kategori`, {
                method: isEdit ? "PUT" : "POST",
                headers: { ...authHeaders(), "Content-Type": "application/json" },
                body: JSON.stringify({ name: form.name, tagline: form.tagline, foto: fotoUrl }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.message || "Gagal menyimpan kategori");
                return;
            }

            await queryClient.invalidateQueries({ queryKey: ["kategori"] }); 
            closeForm();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Tidak dapat terhubung ke server");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (cat: Category) => {
        const pesan = cat.produk_count
            ? `Hapus kategori "${cat.name}"? ${cat.produk_count} produk akan menjadi tanpa kategori.`
            : `Hapus kategori "${cat.name}"?`;
        if (!window.confirm(pesan)) return;

        setError("");
        const res = await fetch(`${API_URL}/kategori/${cat.id}`, {
            method: "DELETE",
            headers: authHeaders(),
        });

        if (!res.ok) {
            setError("Gagal menghapus kategori");
            return;
        }
        await queryClient.invalidateQueries({ queryKey: ["kategori"] });
    };

    const headerTitle =
        view === "list" ? "Manage Categories" : view === "add" ? "Add New Category" : "Edit Category";
    const displayedPhoto = previewUrl ?? form.foto;

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">{headerTitle}</h1>

                {view === "list" && (
                    <div className="relative w-full max-w-xs">
                        <Input
                            type="text"
                            variant="search"
                            icon={<Search className="w-4 h-4" />}
                            placeholder="Cari kategori atau tagline..."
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
                <>
                    <Card className="mb-6 flex items-start justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <Tags className="w-4 h-4 text-blue-700" />
                                <p className="text-base font-semibold text-slate-800">
                                    <span className="text-blue-700">{total}</span>{" "}
                                    {search ? `hasil untuk "${search}"` : "Total Category"}
                                </p>
                            </div>
                            <p className="text-sm text-slate-400 mt-1">Lihat dan atur daftar kategori di sini.</p>
                            {categories.length < total && (
                                <p className="text-xs text-slate-400 mt-1">
                                    Menampilkan {categories.length} dari {total} kategori
                                </p>
                            )}
                        </div>
                        {isAdmin && (
                            <Button onClick={openAdd}>
                                Add New
                                <Plus className="w-4 h-4" />
                            </Button>
                        )}
                    </Card>

                    <p className="text-sm font-semibold text-slate-800 mb-3">
                        {search ? "Hasil Pencarian" : "All Categories"}
                    </p>

                    {error && <p className="mb-3 text-sm text-rose-600">{error}</p>}

                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((i) => (
                                <SkeletonText key={i} height="h-16" />
                            ))}
                        </div>
                    ) : isError ? (
                        <p className="text-sm text-rose-600">Gagal memuat kategori. Coba muat ulang halaman.</p>
                    ) : categories.length === 0 ? (
                        <Card className="text-center py-10">
                            <Layers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-medium text-slate-500">
                                {search ? `Tidak ada kategori dengan kata kunci "${search}"` : "Belum ada kategori"}
                            </p>
                            <p className="text-xs text-slate-400">
                                {search
                                    ? "Coba kata kunci lain atau hapus pencarian."
                                    : isAdmin
                                      ? 'Klik "Add New" untuk menambahkan kategori pertama.'
                                      : "Kategori akan muncul setelah admin menambahkannya."}
                            </p>
                        </Card>
                    ) : (
                        <div className="space-y-3">
                            {categories.map((cat) => (
                                <Card key={cat.id} className="flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                            {cat.foto ? (
                                                <img src={cat.foto} alt={cat.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <Layers className="w-5 h-5 text-slate-400" />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-800 truncate">{cat.name}</p>
                                            <p className="text-xs text-slate-400 truncate">{cat.tagline || "-"}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0">
                                        <Badge color="slate">{cat.produk_count ?? 0} produk</Badge>
                                        {isAdmin && (
                                            <>
                                                <Button size="sm" variant="dark" onClick={() => openEdit(cat)}>
                                                    Edit
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button size="sm" variant="danger" onClick={() => handleDelete(cat)}>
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
                </>
            ) : (
                <div>
                    <Button size="sm" variant="secondary" onClick={closeForm} className="mb-6">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Manage Categories
                    </Button>

                    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                        <Card className="lg:col-span-2">
                            <h2 className="text-sm font-semibold text-slate-800 mb-6">Complete The Form</h2>

                            <div className="flex items-start justify-between mb-8">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden hover:border-blue-400 hover:bg-blue-50 transition shrink-0"
                                    aria-label="Upload category icon"
                                >
                                    {displayedPhoto ? (
                                        <img src={displayedPhoto} alt="Pratinjau ikon kategori" className="w-full h-full object-cover" />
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
                                <p className="text-xs text-slate-400 -mt-6 mb-6">
                                    Foto "{selectedFile.name}" akan diupload saat kamu klik Save Category
                                </p>
                            )}

                            <div className="space-y-5 mb-6">
                                <div className="flex items-center gap-3">
                                    <Tags className="w-4 h-4 text-slate-400 shrink-0" />
                                    <Input
                                        name="name"
                                        type="text"
                                        variant="underline"
                                        value={form.name}
                                        onChange={handleFormChange}
                                        placeholder="Category Name"
                                        required
                                    />
                                </div>

                                <div className="flex items-center gap-3">
                                    <AlignLeft className="w-4 h-4 text-slate-400 shrink-0" />
                                    <Input
                                        name="tagline"
                                        type="text"
                                        variant="underline"
                                        value={form.tagline}
                                        onChange={handleFormChange}
                                        placeholder="Category Tagline"
                                    />
                                </div>
                            </div>

                            {error && <p className="mb-4 text-sm text-rose-600">{error}</p>}

                            <div className="flex items-center justify-end gap-3">
                                <Button type="button" variant="secondary" onClick={closeForm} disabled={submitting}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={submitting}>
                                    {submitting ? "Menyimpan..." : "Save Category"}
                                </Button>
                            </div>
                        </Card>

                        <Card>
                            <p className="text-sm font-semibold text-slate-800 mb-3">Quick Guide to Adding Categories</p>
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
        </>
    );
}