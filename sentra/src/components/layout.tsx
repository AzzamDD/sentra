import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useUser } from "../context/UserContext";
import Button from "./ui/button";
import {
  Home, Package, Tags, Warehouse as WarehouseIcon, Store,
  ShieldCheck, Users, Settings, Menu, X, ChevronRight, Activity, HandCoins
} from "lucide-react";

type Props = { children: React.ReactNode };

type MenuItem = {
  label: string;
  icon: typeof Home;
  path: string;
  adminOnly?: boolean;
};

const menuItems: MenuItem[] = [
  { label: "Dashboard", icon: Home, path: "/dashboard" },
  { label: "Product", icon: Package, path: "/produk" },
  { label: "Category", icon: Tags, path: "/kategori" },
  { label: "Warehouse", icon: WarehouseIcon, path: "/warehouse" },
  { label: "Merchant", icon: Store, path: "/merchant" },
  { label: "Transaction", icon: HandCoins, path: "/transaksi" },
];

const accountItems: MenuItem[] = [
  { label: "Roles", icon: ShieldCheck, path: "/role", adminOnly: true },
  { label: "Manage User", icon: Users, path: "/manageUser", adminOnly: true },
  { label: "Activity Log", icon: Activity, path: "/activity-log", adminOnly: true },
  { label: "Settings", icon: Settings, path: "/settings" },
];

function BrandLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 140" width="90" height="35" role="img" aria-label="sentra logo">
      <defs>
        <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="360" height="140" rx="16" fill="#FFFFFF" />
      <g transform="translate(20,10) scale(1.2)">
        <g stroke="url(#brand)" strokeWidth="4.5" strokeLinecap="round">
          <line x1="50" y1="50" x2="22" y2="22" />
          <line x1="50" y1="50" x2="78" y2="22" />
          <line x1="50" y1="50" x2="22" y2="78" />
          <line x1="50" y1="50" x2="78" y2="78" />
        </g>
        <g fill="url(#brand)">
          <circle cx="22" cy="22" r="8" />
          <circle cx="78" cy="22" r="8" />
          <circle cx="22" cy="78" r="8" />
          <circle cx="78" cy="78" r="8" />
        </g>
        <rect x="37" y="37" width="26" height="26" rx="8" fill="url(#brand)" />
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontFamily="'Inter','Segoe UI','Helvetica Neue',Arial,sans-serif" fontSize="20" fontWeight="700" fill="#FFFFFF">S</text>
      </g>
      <text x="160" y="84" textAnchor="start" fontFamily="'Inter','Segoe UI','Helvetica Neue',Arial,sans-serif" fontSize="52" fontWeight="600" letterSpacing="1" fill="#1D4ED8">sentra</text>
    </svg>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();
  const isActive = (path: string) => location.pathname === path;

  // Sesuaikan field & value ini sama struktur UserContext kalian
  // Kalau field-nya bukan "role", atau value admin-nya bukan string "admin", ganti di sini.
  const isAdmin = user?.role?.nama === "admin";

  // Filter menu sebelum di-render: item tanpa adminOnly selalu tampil,
  // item dengan adminOnly cuma tampil kalau isAdmin true.
  const visibleMenuItems = menuItems.filter((item) => !item.adminOnly || isAdmin);
  const visibleAccountItems = accountItems.filter((item) => !item.adminOnly || isAdmin);

  // Warna active state disamakan jadi satu keluarga (blue), sebelumnya campur
  // indigo (background/teks) dengan blue (garis indikator) di elemen yang sama.
  return (
    <nav className="flex-1 px-4 overflow-y-auto">
      <p className="px-2 text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2">Menu</p>
      <ul className="space-y-1 mb-6">
        {visibleMenuItems.map(({ label, icon: Icon, path }) => {
          const active = isActive(path);
          return (
            <li key={label} className="relative">
              <button
                onClick={() => { navigate(path); onNavigate?.(); }}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                {active && (
                  <span className="absolute -left-4 top-1/2 -translate-y-1/2 w-1 h-6 bg-linear-to-b from-blue-700 to-blue-800 rounded-full" />
                )}
                <Icon className="w-4.5 h-4.5" />
                {label}
              </button>
            </li>
          );
        })}
      </ul>

      {/* Section "Account Settings" cuma muncul kalau ada minimal 1 item yang visible,
          biar gak ada heading nganggur pas non-admin login dan semua item di bawahnya admin-only */}
      {visibleAccountItems.length > 0 && (
        <>
          <p className="px-2 text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2">Account Settings</p>
          <ul className="space-y-1">
            {visibleAccountItems.map(({ label, icon: Icon, path }) => {
              const active = isActive(path);
              return (
                <li key={label} className="relative">
                  <button
                    onClick={() => { navigate(path); onNavigate?.(); }}
                    aria-current={active ? "page" : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                      active ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                    }`}
                  >
                    {active && (
                      <span className="absolute -left-4 top-1/2 -translate-y-1/2 w-1 h-6 bg-linear-to-b from-blue-700 to-blue-800 rounded-full" />
                    )}
                    <Icon className="w-4.5 h-4.5" />
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </nav>
  );
}

export default function Layout({ children }: Props) {
  const { user } = useUser();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen w-full bg-slate-100 flex">
      <aside className="w-60 shrink-0 bg-white border-r border-slate-200 flex-col hidden lg:flex">
        <div className="flex items-center gap-2 px-6 py-6"><BrandLogo /></div>
        <Nav />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 flex flex-col">
            <div className="flex items-center justify-between px-6 py-6">
              <BrandLogo />
              {/* Sebelumnya: <button> manual dengan class diulang persis sama tombol "Open menu" di bawah.
                  Sekarang pakai Button variant="icon" biar gak duplikasi style. */}
              <Button variant="icon" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="w-4 h-4" />
              </Button>
            </div>
            <Nav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 flex items-center gap-3 px-4 sm:px-6 lg:px-8 py-3 bg-white/80 backdrop-blur supports-backdrop-filter:bg-white/60 border-b border-slate-200">
          <Button
            variant="icon"
            onClick={() => setOpen(true)}
            className="lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </Button>
          <div className="flex-1 min-w-0" />
          <div className="flex items-center gap-2">
            <img src={user?.foto || "/assets/wong.jpg"} alt="User avatar" className="w-9 h-9 rounded-full object-cover bg-slate-200" />
            <div className="hidden sm:block leading-tight">
              <p className="text-sm font-semibold text-slate-800">{user?.nama || "Loading..."}</p>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:block" />
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-8 pt-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}