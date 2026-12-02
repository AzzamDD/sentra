import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlertTriangle,
    Boxes,
    ChevronRight,
    ImagePlus,
    MapPin,
    Pencil,
    Plus,
    Search,
    Trash2,
    Warehouse as WarehouseIcon,
    X,
} from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input from "../components/ui/input";
import Modal from "../components/ui/modal";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { ALLOWED_TYPES, MAX_FILE_SIZE, api, uploadImage } from "../lib/api";

type Gudang = {
    id: number;
    nama: string;
    alamat: string | null;
    foto: string | null;
    no_hp: string | null;
    produk_count?: number;
    low_stock_count?: number;
};

type GudangPage = { data: Gudang[]; last_page: number; total: number };
type GudangForm = { nama: string; alamat: string; no_hp: string; foto: string | null };
type Notice = { text: string; type: "success" | "error" } | null;

const PER_PAGE = 8;
const emptyForm: GudangForm = { nama: "", alamat: "", no_hp: "", foto: null };
const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

export default function Warehouse() {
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
    const [form, setForm] = useState<GudangForm>(emptyForm);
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
        queryKey: ["gudang", "list", page, search],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
            if (search) params.set("search", search);
            return api<GudangPage>(`/gudang?${params}`);
        },
        placeholderData: keepPreviousData,
    });

    const gudangList = data?.data ?? [];
    const total = data?.total ?? 0;
    const lastPage = data?.last_page ?? 1;

    const openForm = (g?: Gudang) => {
        setEditingId(g?.id ?? null);
        setForm(g ? { nama: g.nama, alamat: g.alamat ?? "", no_hp: g.no_hp ?? "", foto: g.foto } : emptyForm);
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

    const saveMutation = useMutation({
        mutationFn: async () => {
            const foto = selectedFile ? await uploadImage(selectedFile, "gudang") : form.foto;
            const body = { nama: form.nama, alamat: form.alamat, no_hp: form.no_hp, foto };

            return api(editingId ? `/gudang/${editingId}` : "/gudang", {
                method: editingId ? "PUT" : "POST",
                body,
            });
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["gudang"] });
            setNotice({ type: "success", text: editingId ? "Gudang diperbarui" : "Gudang ditambahkan" });
            closeForm();
        },
        onError: (err: Error) => setFormError(err.message),
    });

    const deleteMutation = useMutation({
        mutationFn: (g: Gudang) => api(`/gudang/${g.id}`, { method: "DELETE" }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["gudang"] });
            setNotice({ type: "success", text: "Gudang dihapus" });
        },
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFormError("");
        saveMutation.mutate();
    };

    const handleDelete = (g: Gudang) => {
        if (!window.confirm(`Hapus gudang "${g.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
        deleteMutation.mutate(g);
    };

    const displayedPhoto = previewUrl ?? form.foto;

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">Manage Warehouses</h1>

                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari gudang atau alamat..."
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
                        <WarehouseIcon className="w-4 h-4 text-blue-700" />
                        <p className="text-base font-semibold text-slate-800">
                            <span className="text-blue-700">{total}</span>{" "}
                            {search ? `hasil untuk "${search}"` : "Total Warehouses"}
                        </p>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">Lihat dan atur daftar gudang di sini.</p>
                </div>
                {isAdmin && (
                    <Button onClick={() => openForm()}>
                        Add New
                        <Plus className="w-4 h-4" />
                    </Button>
                )}
            </Card>

            {notice && (
                <p className={`mb-3 text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                    {notice.text}
                </p>
            )}

            <p className="text-sm font-semibold text-slate-800 mb-3">{search ? "Hasil Pencarian" : "All Warehouses"}</p>

            {isLoading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                        <SkeletonText key={i} height="h-16" />
                    ))}
                </div>
            ) : isError ? (
                <p className="text-sm text-rose-600">Gagal memuat gudang. Coba muat ulang halaman.</p>
            ) : gudangList.length === 0 ? (
                <Card className="text-center py-10">
                    <WarehouseIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {search ? `Tidak ada gudang dengan kata kunci "${search}"` : "Belum ada gudang"}
                    </p>
                    <p className="text-xs text-slate-400">
                        {search
                            ? "Coba kata kunci lain atau hapus pencarian."
                            : isAdmin
                              ? 'Klik "Add New" untuk menambahkan gudang pertama.'
                              : "Belum ada gudang yang memasok toko kamu."}
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {gudangList.map((g) => (
                        <Card key={g.id} className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                    {g.foto ? (
                                        <img src={g.foto} alt={g.nama} className="w-full h-full object-cover" />
                                    ) : (
                                        <WarehouseIcon className="w-5 h-5 text-slate-400" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-semibold text-slate-800 truncate">{g.nama}</p>
                                        {!!g.low_stock_count && (
                                            <Badge color="rose">
                                                <AlertTriangle className="w-3 h-3" />
                                                {g.low_stock_count} Menipis
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-400 flex items-center gap-1 truncate">
                                        <MapPin className="w-3 h-3 shrink-0" />
                                        {g.alamat || "-"}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                <span className="hidden sm:flex items-center gap-1.5 text-sm text-slate-500">
                                    <Boxes className="w-4 h-4 text-slate-400" />
                                    {g.produk_count ?? 0} Products
                                </span>
                                <Button size="sm" onClick={() => navigate(`/warehouse/${g.id}`)}>
                                    Details
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Button>
                                {isAdmin && (
                                    <>
                                        <Button size="sm" variant="dark" onClick={() => openForm(g)}>
                                            Edit
                                            <Pencil className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button size="sm" variant="danger" onClick={() => handleDelete(g)}>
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
                <Modal title={editingId ? "Edit Warehouse" : "Add New Warehouse"} onClose={closeForm}>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden hover:border-blue-400 hover:bg-blue-50 transition shrink-0"
                                aria-label="Upload foto gudang"
                            >
                                {displayedPhoto ? (
                                    <img src={displayedPhoto} alt="Pratinjau gudang" className="w-full h-full object-cover" />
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
                                Foto "{selectedFile.name}" akan diupload saat kamu klik Save Warehouse
                            </p>
                        )}

                        <div>
                            <label className={labelClass}>Nama Gudang</label>
                            <Input name="nama" variant="outline" value={form.nama} onChange={handleChange} placeholder="Warehouse Name" required />
                        </div>

                        <div>
                            <label className={labelClass}>Nomor Telepon</label>
                            <Input name="no_hp" variant="outline" value={form.no_hp} onChange={handleChange} placeholder="Phone Number" />
                        </div>

                        <div>
                            <label className={labelClass}>Alamat</label>
                            <textarea
                                name="alamat"
                                rows={3}
                                value={form.alamat}
                                onChange={handleChange}
                                placeholder="Warehouse Address"
                                required
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm  text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/30 resize-none"
                            />
                        </div>

                        {formError && <p className="text-sm text-rose-600">{formError}</p>}

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button type="button" variant="secondary" onClick={closeForm} disabled={saveMutation.isPending}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={saveMutation.isPending}>
                                {saveMutation.isPending ? "Menyimpan..." : "Save Warehouse"}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}

