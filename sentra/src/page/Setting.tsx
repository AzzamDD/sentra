import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, LogOut, Mail, Phone, User } from "lucide-react";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input, { PasswordInput } from "../components/ui/input";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";
import { ALLOWED_TYPES, MAX_FILE_SIZE, api, uploadImage } from "../lib/api";

type Notice = { text: string; type: "success" | "error" } | null;

const labelClass = "block text-xs font-medium text-slate-500 mb-1.5";

function Pesan({ notice }: { notice: Notice }) {
    if (!notice) return null;
    return <p className={`text-sm ${notice.type === "error" ? "text-rose-600" : "text-emerald-600"}` }>{notice.text}</p>;
}

export default function Setting() {
    const { user, loading, refreshUser } = useUser();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [form, setForm] = useState({ nama: "", email: "", no_hp: "" });
    const [foto, setFoto] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [profilNotice, setProfilNotice] = useState<Notice>(null);

    const [pwd, setPwd] = useState({ lama: "", baru: "", konfirmasi: "" });
    const [pwdNotice, setPwdNotice] = useState<Notice>(null);

    useEffect(() => {
        if (!user) return;
        setForm({ nama: user.nama, email: user.email, no_hp: user.no_hp ?? "" });
        setFoto(user.foto);
    }, [user]);

    useEffect(() => {
        if (!profilNotice) return;
        const t = setTimeout(() => setProfilNotice(null), 3000);
        return () => clearTimeout(t);
    }, [profilNotice]);

    useEffect(() => {
        if (!pwdNotice) return;
        const t = setTimeout(() => setPwdNotice(null), 3000);
        return () => clearTimeout(t);
    }, [pwdNotice]);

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
            setProfilNotice({ type: "error", text: "Ukuran foto maksimal 2MB" });
            return;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
            setProfilNotice({ type: "error", text: "Format foto harus JPG, PNG, WEBP, atau GIF" });
            return;
        }

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(file));
        setSelectedFile(file);
        setProfilNotice(null);
    };

    const profilMutation = useMutation({
        mutationFn: async () => {
            const fotoBaru = selectedFile ? await uploadImage(selectedFile, "avatars") : foto;
            return api("/profile", { method: "PUT", body: { ...form, foto: fotoBaru } });
        },
        onSuccess: async () => {
            await refreshUser();
            setSelectedFile(null);
            setPreviewUrl(null);
            setProfilNotice({ type: "success", text: "Profil diperbarui" });
        },
        onError: (err: Error) => setProfilNotice({ type: "error", text: err.message }),
    });

    const passwordMutation = useMutation({
        mutationFn: () =>
            api("/password", {
                method: "PUT",
                body: { old_password: pwd.lama, new_password: pwd.baru, new_password_confirmation: pwd.konfirmasi },
            }),
        onSuccess: () => {
            setPwd({ lama: "", baru: "", konfirmasi: "" });
            setPwdNotice({ type: "success", text: "Password diganti. Login di perangkat lain otomatis keluar." });
        },
        onError: (err: Error) => setPwdNotice({ type: "error", text: err.message }),
    });

    const handleProfilSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setProfilNotice(null);
        profilMutation.mutate();
    };

    const handlePasswordSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (pwd.baru.length < 8) return setPwdNotice({ type: "error", text: "Password baru minimal 8 karakter." });
        if (pwd.baru !== pwd.konfirmasi) return setPwdNotice({ type: "error", text: "Password baru dan konfirmasi tidak sama." });

        setPwdNotice(null);
        passwordMutation.mutate();
    };

    const handleLogout = async () => {
        try {
            await api("/logout", { method: "POST" });
        } catch {
        }
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.assign("/login");
    };

    const displayedPhoto = previewUrl ?? foto;

    if (loading || !user) return <SkeletonText height="h-24" />;

    return (
        <>
            <h1 className="text-lg font-semibold text-slate-800 mb-6">Settings</h1>

            <div className="space-y-6 max-w-3xl">
                <Card>
                    <h2 className="text-base font-semibold text-slate-800 mb-5">Profile Information</h2>

                    <form onSubmit={handleProfilSubmit} className="space-y-5">
                        <div className="flex items-start gap-5">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-20 h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden hover:border-blue-400 hover:bg-blue-50 transition shrink-0"
                                aria-label="Upload foto profil"
                            >
                                {displayedPhoto ? (
                                    <img src={displayedPhoto} alt="Foto profil" className="w-full h-full object-cover" />
                                ) : (
                                    <ImagePlus className="w-6 h-6 text-slate-300" />
                                )}
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept={ALLOWED_TYPES.join(",")}
                                onChange={handlePhotoChange}
                                className="hidden"
                            />

                            <div className="pt-2">
                                <Button type="button" size="sm" variant="dark" onClick={() => fileInputRef.current?.click()}>
                                    {displayedPhoto ? "Change Photo" : "Upload Photo"}
                                </Button>
                                <p className="text-xs text-slate-400 mt-2">
                                    {selectedFile
                                        ? `Foto "${selectedFile.name}" akan diupload saat kamu klik Save Changes`
                                        : "JPG, PNG, WEBP, atau GIF, maksimal 2MB"}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>Nama Lengkap</label>
                                <Input
                                    name="nama"
                                    icon={<User className="w-4 h-4" />}
                                    value={form.nama}
                                    onChange={handleFormChange}
                                    maxLength={150}
                                    required
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Email</label>
                                <Input
                                    name="email"
                                    type="email"
                                    icon={<Mail className="w-4 h-4" />}
                                    value={form.email}
                                    onChange={handleFormChange}
                                    required
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelClass}>Nomor Telepon</label>
                                <Input
                                    name="no_hp"
                                    icon={<Phone className="w-4 h-4" />}
                                    value={form.no_hp}
                                    onChange={handleFormChange}
                                    maxLength={30}
                                />
                            </div>
                        </div>

                        <Pesan notice={profilNotice} />

                        <div className="flex justify-end">
                            <Button type="submit" disabled={profilMutation.isPending}>
                                {profilMutation.isPending ? "Menyimpan..." : "Save Changes"}
                            </Button>
                        </div>
                    </form>
                </Card>

                <Card>
                    <h2 className="text-base font-semibold text-slate-800 mb-5">Change Password</h2>

                    <form onSubmit={handlePasswordSubmit} className="space-y-4">
                        <div>
                            <label className={labelClass}>Password Saat Ini</label>
                            <PasswordInput
                                value={pwd.lama}
                                onChange={(e) => setPwd((p) => ({ ...p, lama: e.target.value }))}
                                autoComplete="current-password"
                                required
                            />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>Password Baru</label>
                                <PasswordInput
                                    value={pwd.baru}
                                    onChange={(e) => setPwd((p) => ({ ...p, baru: e.target.value }))}
                                    autoComplete="new-password"
                                    placeholder="Minimal 8 karakter"
                                    required
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Konfirmasi Password Baru</label>
                                <PasswordInput
                                    value={pwd.konfirmasi}
                                    onChange={(e) => setPwd((p) => ({ ...p, konfirmasi: e.target.value }))}
                                    autoComplete="new-password"
                                    required
                                />
                            </div>
                        </div>

                        <Pesan notice={pwdNotice} />
                        <div className="flex justify-end">
                            <Button type="submit" disabled={passwordMutation.isPending}>
                                {passwordMutation.isPending ? "Menyimpan..." : "Update Password"}
                            </Button>
                        </div>
                    </form>
                </Card>

                <Card>
                    <h2 className="text-base font-semibold text-slate-800 mb-1">Account</h2>
                    <p className="text-xs text-slate-400 mb-4">Keluar dari akun ini di perangkat ini.</p>
                    <Button variant="danger" onClick={handleLogout}>
                        <LogOut className="w-4 h-4" />
                        Logout
                    </Button>
                </Card>
            </div>
        </>
    );
}

