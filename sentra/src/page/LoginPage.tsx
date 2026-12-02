import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import Button from "../components/ui/button";
import Input, { PasswordInput } from "../components/ui/input";
import BrandLogo from "../components/BrandLogo";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api";

export default function LoginPage() {
  // Pakai refreshUser, hapus setUser yang gak lengkap
  const { refreshUser } = useUser();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Login gagal");
        setLoading(false);
        return;
      }
      // 1. Simpan token dulu
      localStorage.setItem("token", data.token);
      // 2. Panggil refreshUser() untuk ambil data user LENGKAP + ROLE 
      await refreshUser();
      // 3. Baru pindah ke dashboard
      navigate("/dashboard");
    } catch (err) {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-xl border-4 border-slate-900 overflow-hidden flex flex-col md:flex-row">
        <div className="w-full md:w-[45%] px-8 py-10 md:px-12 md:py-14 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-10">
            <BrandLogo />
          </div>

          <h1 className="text-2xl font-bold text-slate-900 mb-1">Welcome Back!</h1>
          <p className="text-sm text-slate-500 mb-8">keep up the spirit of living the day!</p>

          {error && (
            <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email
              </label>
              <Input
                id="email"
                type="email"
                variant="outline"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Masukkan Email"
                className="placeholder-slate-400"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <PasswordInput
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan Password"
                className="placeholder-slate-400"
              />
            </div>

            <Button type="submit" variant="primary" disabled={loading} className="w-full justify-center">
              {loading ? "Memproses..." : "Login"}
            </Button>
          </form>
        </div>

        <div className="w-full md:w-[55%] bg-blue-100 flex items-center justify-center p-6 md:p-10">
          <div className="relative w-full max-w-md aspect-4/4">
            <img src="/assets/gambar.png" className="w-full h-full object-contain" />
          </div>
        </div>
      </div>
    </div>
  );
}