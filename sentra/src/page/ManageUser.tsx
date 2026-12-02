import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Mail, Pencil, Phone, Plus, Search, Store, Trash2, User, Users, X } from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { PasswordInput, Select } from "../components/ui/input";
import Modal from "../components/ui/modal";
import Pagination from "../components/ui/Pagination";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { ALLOWED_TYPES, MAX_FILE_SIZE, api, uploadImage } from "../lib/api";

type Opsi = { id: number; nama: string };

type Pengguna = {
    id: number;
    nama: string;
    email: string;
    no_hp: string | null;
    foto: string | null;
    role_id: number | null;
    role?: Opsi | null;
    toko?: Opsi | null;
};

type PenggunaPage = { data: Pengguna[]; last_page: number; total: number };
type UserForm = {
    nama: string;
    no_hp: string;
    email: string;
    role_id: string;
    toko_id: string;
    password: string;
    konfirmasi: string;
    foto: string | null;
};
type Notice = { text: string; type: "success" | "error" } | null;

const PER_PAGE = 8;
const emptyForm: UserForm = { nama: "", no_hp: "", email: "", role_id: "", toko_id: "", password: "", konfirmasi: "", foto: null };
const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

export default function ManageUser() {
    const queryClient = useQueryClient();
    const { user, loading: userLoading } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");

    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<UserForm>(emptyForm);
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

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ["pengguna", "list", page, search],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
            if (search) params.set("search", search);
            return api<PenggunaPage>(`/pengguna?${params}`);
        },
        placeholderData: keepPreviousData,
        enabled: isAdmin,
    });

    const { data: roles = [] } = useQuery({
        queryKey: ["role"],
        queryFn: () => api<Opsi[]>("/role"),
        enabled: isAdmin && formOpen,
    });

    const roleDipilih = roles.find((r) => String(r.id) === form.role_id);
    const isKasir = roleDipilih?.nama === "kasir";

    const { data: tokoList = [] } = useQuery({
        queryKey: ["pengguna-toko-options", editingId],
        queryFn: () => api<Opsi[]>(`/pengguna/toko-options${editingId ? `?pengguna_id=${editingId}` : ""}`),
        enabled: isAdmin && formOpen && isKasir,
    });

    const list = data?.data ?? [];
    const total = data?.total ?? 0;
    const lastPage = data?.last_page ?? 1;

    const roleOptions = [
        { value: "", label: "Pilih role" },
        ...roles.map((r) => ({ value: String(r.id), label: r.nama })),
    ];
    const tokoOptions = [
        { value: "", label: "Tanpa toko" },
        ...tokoList.map((t) => ({ value: String(t.id), label: t.nama })),
    ];

    const openForm = (u?: Pengguna) => {
        setEditingId(u?.id ?? null);
        setForm(
            u
                ? {
                      nama: u.nama,
                      no_hp: u.no_hp ?? "",
                      email: u.email,
                      role_id: u.role_id ? String(u.role_id) : "",
                      toko_id: u.toko?.id ? String(u.toko.id) : "",
                      password: "",
                      konfirmasi: "",
                      foto: u.foto,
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

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleRoleChange = (v: string) => {
        const role = roles.find((r) => String(r.id) === v);
        setForm((prev) => ({ ...prev, role_id: v, toko_id: role?.nama === "kasir" ? prev.toko_id : "" }));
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
            queryClient.invalidateQueries({ queryKey: ["pengguna"] }),
            queryClient.invalidateQueries({ queryKey: ["pengguna-toko-options"] }),
            queryClient.invalidateQueries({ queryKey: ["role"] }),
            queryClient.invalidateQueries({ queryKey: ["toko"] }),
            queryClient.invalidateQueries({ queryKey: ["toko-operator"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        ]);
    };

    const saveMutation = useMutation({
        mutationFn: async () => {
            const foto = selectedFile ? await uploadImage(selectedFile, "avatars") : form.foto;
            const body: Record<string, unknown> = {
                nama: form.nama,
                email: form.email,
                no_hp: form.no_hp,
                foto,
                role_id: Number(form.role_id),
                toko_id: form.toko_id ? Number(form.toko_id) : null,
            };

            if (form.password) {
                body.password = form.password;
                body.password_confirmation = form.konfirmasi;
            }

            return api(editingId ? `/pengguna/${editingId}` : "/pengguna", {
                method: editingId ? "PUT" : "POST",
                body,
            });
        },
        onSuccess: async () => {
            await refreshData();
            setNotice({ type: "success", text: editingId ? "Akun diperbarui" : "Akun ditambahkan" });
            closeForm();
        },
        onError: (err: Error) => setFormError(err.message),
    });

    const deleteMutation = useMutation({
        mutationFn: (u: Pengguna) => api(`/pengguna/${u.id}`, { method: "DELETE" }),
        onSuccess: async () => {
            await refreshData();
            setNotice({ type: "success", text: "Akun dihapus" });
        },
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!form.role_id) return setFormError("Pilih role dulu.");
        if (!editingId && !form.password) return setFormError("Password wajib diisi.");
        if (form.password !== form.konfirmasi) return setFormError("Password dan konfirmasi tidak sama.");

        setFormError("");
        saveMutation.mutate();
    };

    const handleDelete = (u: Pengguna) => {
        if (!window.confirm(`Hapus akun "${u.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
        deleteMutation.mutate(u);
    };

    const displayedPhoto = previewUrl ?? form.foto;

    if (userLoading) return <SkeletonText height="h-24" />;

    if (!isAdmin) {
        return (
            <Card className="text-center py-10">
                <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500">Halaman ini khusus admin.</p>
            </Card>
        );
    }

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">Manage Users</h1>

                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari nama, email, role, toko..."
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
                        <Users className="w-4 h-4 text-blue-700" />
                        <p className="text-base font-semibold text-slate-800">
                            <span className="text-blue-700">{total}</span> {search ? `hasil untuk "${search}"` : "Total Users"}
                        </p>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">Lihat dan atur akun pengguna di sini.</p>
                </div>
                <Button onClick={() => openForm()}>
                    Add New
                    <Plus className="w-4 h-4" />
                </Button>
            </Card>

            {notice && (
                <p className={`mb-3 text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                    {notice.text}
                </p>
            )}

            <p className="text-sm font-semibold text-slate-800 mb-3">{search ? "Hasil Pencarian" : "All Users"}</p>

            {isLoading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                        <SkeletonText key={i} height="h-16" />
                    ))}
                </div>
            ) : isError ? (
                <p className="text-sm text-rose-600">{(error as Error).message}</p>
            ) : list.length === 0 ? (
                <Card className="text-center py-10">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {search ? `Tidak ada user dengan kata kunci "${search}"` : "Belum ada user"}
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {list.map((u) => (
                        <Card key={u.id} className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                    {u.foto ? (
                                        <img src={u.foto} alt={u.nama} className="w-full h-full object-cover" />
                                    ) : (
                                        <User className="w-5 h-5 text-slate-400" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-semibold text-slate-800 truncate">{u.nama}</p>
                                        <Badge color="blue">
                                            <span className="capitalize">{u.role?.nama ?? "Tanpa role"}</span>
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-400 flex items-center gap-1 truncate">
                                        <Mail className="w-3 h-3 shrink-0" />
                                        {u.email}
                                    </p>
                                    <p className="text-xs text-slate-400 flex items-center gap-1 truncate">
                                        <Phone className="w-3 h-3 shrink-0" />
                                        {u.no_hp || "-"}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                <span className="hidden sm:flex items-center gap-1.5 text-sm text-slate-500">
                                    <Store className="w-4 h-4 text-slate-400" />
                                    {u.toko?.nama ?? "-"}
                                </span>
                                <Button size="sm" variant="dark" onClick={() => openForm(u)}>
                                    Edit
                                    <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                {u.id !== user?.id && (
                                    <Button size="sm" variant="danger" disabled={deleteMutation.isPending} onClick={() => handleDelete(u)}>
                                        Hapus
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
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
                <Modal title={editingId ? "Edit User" : "Add New User"} size="lg" onClose={closeForm}>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-16 h-16 rounded-full border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden hover:border-blue-400 hover:bg-blue-50 transition shrink-0"
                                aria-label="Upload foto user"
                            >
                                {displayedPhoto ? (
                                    <img src={displayedPhoto} alt="Pratinjau user" className="w-full h-full object-cover" />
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
                            <p className="text-xs text-slate-400">Foto "{selectedFile.name}" akan diupload saat kamu klik Save User</p>
                        )}

                        <div>
                            <label className={labelClass}>Nama Lengkap</label>
                            <Input name="nama" variant="outline" value={form.nama} onChange={handleChange} maxLength={150} required />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className={labelClass}>Email</label>
                                <Input name="email" type="email" variant="outline" value={form.email} onChange={handleChange} required />
                            </div>
                            <div>
                                <label className={labelClass}>Nomor Telepon</label>
                                <Input name="no_hp" variant="outline" value={form.no_hp} onChange={handleChange} maxLength={30} />
                            </div>
                        </div>

                        <div>
                            <label className={labelClass}>Role</label>
                            <Select options={roleOptions} value={form.role_id} onChange={handleRoleChange} />
                        </div>

                        {isKasir && (
                            <div>
                                <label className={labelClass}>Toko</label>
                                <Select
                                    options={tokoOptions}
                                    value={form.toko_id}
                                    onChange={(v) => setForm((prev) => ({ ...prev, toko_id: v }))}
                                />
                                <p className="text-[11px] text-slate-400 mt-1.5">
                                    Hanya toko yang belum punya kasir yang muncul di sini.
                                </p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className={labelClass}>Password</label>
                                <PasswordInput
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    placeholder={editingId ? "Kosongkan jika tidak diubah" : "Minimal 8 karakter"}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Konfirmasi Password</label>
                                <PasswordInput
                                    name="konfirmasi"
                                    value={form.konfirmasi}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                />
                            </div>
                        </div>

                        {formError && <p className="text-sm text-rose-600">{formError}</p>}

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button type="button" variant="secondary" onClick={closeForm} disabled={saveMutation.isPending}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={saveMutation.isPending}>
                                {saveMutation.isPending ? "Menyimpan..." : "Save User"}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}

