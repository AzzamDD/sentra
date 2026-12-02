import { type FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Pencil, Plus, Search, Shield, Trash2, User, X } from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input from "../components/ui/input";
import Modal from "../components/ui/modal";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { api } from "../lib/api";

type Role = { id: number; nama: string; total_users: number; terkunci: boolean };
type Notice = { text: string; type: "success" | "error" } | null;

export default function RolePage() {
    const queryClient = useQueryClient();
    const { user, loading: userLoading } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [search, setSearch] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [nama, setNama] = useState("");
    const [formError, setFormError] = useState("");
    const [notice, setNotice] = useState<Notice>(null);

    useEffect(() => {
        if (!notice) return;
        const t = setTimeout(() => setNotice(null), 3000);
        return () => clearTimeout(t);
    }, [notice]);

    const { data: roles = [], isLoading, isError, error } = useQuery({
        queryKey: ["role"],
        queryFn: () => api<Role[]>("/role"),
        enabled: isAdmin,
    });

    const kata = search.trim().toLowerCase();
    const tampil = kata ? roles.filter((r) => r.nama.includes(kata)) : roles;

    const openForm = (r?: Role) => {
        setEditingId(r?.id ?? null);
        setNama(r?.nama ?? "");
        setFormError("");
        setFormOpen(true);
    };

    const closeForm = () => {
        setFormOpen(false);
        setEditingId(null);
        setNama("");
        setFormError("");
    };

    const saveMutation = useMutation({
        mutationFn: () =>
            api(editingId ? `/role/${editingId}` : "/role", {
                method: editingId ? "PUT" : "POST",
                body: { nama },
            }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["role"] });
            setNotice({ type: "success", text: editingId ? "Role diperbarui" : "Role ditambahkan" });
            closeForm();
        },
        onError: (err: Error) => setFormError(err.message),
    });

    const deleteMutation = useMutation({
        mutationFn: (r: Role) => api(`/role/${r.id}`, { method: "DELETE" }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["role"] });
            setNotice({ type: "success", text: "Role dihapus" });
        },
        onError: (err: Error) => setNotice({ type: "error", text: err.message }),
    });

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!nama.trim()) {
            setFormError("Nama role wajib diisi.");
            return;
        }
        setFormError("");
        saveMutation.mutate();
    };

    const handleDelete = (r: Role) => {
        if (!window.confirm(`Hapus role "${r.nama}"?`)) return;
        deleteMutation.mutate(r);
    };

    if (userLoading) return <SkeletonText height="h-24" />;

    if (!isAdmin) {
        return (
            <Card className="text-center py-10">
                <Shield className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500">Halaman ini khusus admin.</p>
            </Card>
        );
    }

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h1 className="text-lg font-semibold text-slate-800">Manage Roles</h1>

                <div className="relative w-full max-w-xs">
                    <Input
                        type="text"
                        variant="search"
                        icon={<Search className="w-4 h-4" />}
                        placeholder="Cari role..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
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
                        <Shield className="w-4 h-4 text-blue-700" />
                        <p className="text-base font-semibold text-slate-800">
                            <span className="text-blue-700">{tampil.length}</span>{" "}
                            {kata ? `hasil untuk "${search.trim()}"` : "Total Roles"}
                        </p>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">Lihat dan atur daftar role di sini.</p>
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

            <p className="text-sm font-semibold text-slate-800 mb-3">{kata ? "Hasil Pencarian" : "All Roles"}</p>

            {isLoading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                        <SkeletonText key={i} height="h-16" />
                    ))}
                </div>
            ) : isError ? (
                <p className="text-sm text-rose-600">{(error as Error).message}</p>
            ) : tampil.length === 0 ? (
                <Card className="text-center py-10">
                    <Shield className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">
                        {kata ? "Tidak ada role ditemukan" : "Belum ada role"}
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {tampil.map((r) => (
                        <Card key={r.id} className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                                    <Shield className="w-4 h-4 text-slate-400" />
                                </div>
                                <div className="flex items-center gap-2 min-w-0">
                                    <p className="text-sm font-semibold text-slate-800 capitalize truncate">{r.nama}</p>
                                    {r.terkunci && (
                                        <Badge color="slate">
                                            <Lock className="w-3 h-3" />
                                            Bawaan
                                        </Badge>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                <span className="hidden sm:flex items-center gap-1.5 text-sm text-slate-500">
                                    <User className="w-4 h-4 text-slate-400" />
                                    {r.total_users} Total User
                                </span>
                                {!r.terkunci && (
                                    <>
                                        <Button size="sm" variant="dark" onClick={() => openForm(r)}>
                                            Edit
                                            <Pencil className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="danger"
                                            disabled={r.total_users > 0 || deleteMutation.isPending}
                                            title={r.total_users > 0 ? "Role masih dipakai user" : undefined}
                                            onClick={() => handleDelete(r)}
                                        >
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
            {formOpen && (
                <Modal title={editingId ? "Edit Role" : "Add New Role"} onClose={closeForm}>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">Nama Role</label>
                            <Input
                                variant="outline"
                                value={nama}
                                maxLength={255}
                                onChange={(e) => setNama(e.target.value)}
                                placeholder="Role Name"
                                required
                            />
                            <p className="text-[11px] text-slate-400 mt-1.5">
                                Nama otomatis jadi huruf kecil dan harus unik. Contoh: manager, keeper.
                            </p>
                        </div>
                        {formError && <p className="text-sm text-rose-600">{formError}</p>}
                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button type="button" variant="secondary" onClick={closeForm} disabled={saveMutation.isPending}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={saveMutation.isPending}>
                                {saveMutation.isPending ? "Menyimpan..." : "Save Role"}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}

