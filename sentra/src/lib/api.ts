export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api";

export const MAX_FILE_SIZE = 2 * 1024 * 1024;
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
    Accept: "application/json",
});

export const rupiah = (n: number) => "Rp " + Number(n).toLocaleString("id-ID");
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
    const res = await fetch(`${API_URL}${path}`, {
        method: options.method ?? "GET",
        headers: { ...authHeaders(), ...(options.body ? { "Content-Type": "application/json" } : {}) },
        body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (res.status === 401) {
        localStorage.removeItem("token");
        window.location.assign("/login");
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Terjadi kesalahan");
    return data as T;
}

export async function uploadImage(file: File, folder: string): Promise<string> {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("folder", folder);

    const res = await fetch(`${API_URL}/upload/image`, {
        method: "POST",
        headers: authHeaders(),
        body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Gagal upload foto");
    return data.url as string;
}