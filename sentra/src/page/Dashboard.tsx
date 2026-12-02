import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    ChevronRight,
    Minus,
    Package,
    ShoppingBag,
    TrendingDown,
    TrendingUp,
    Trophy,
    UserRound,
    X,
} from "lucide-react";
import Badge from "../components/ui/badge";
import Button from "../components/ui/button";
import Card from "../components/ui/card";
import Input from "../components/ui/input";
import { SkeletonText } from "../components/ui/skeleton";
import { useUser } from "../context/UserContext";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api";

type DashboardStats = {
    total_user: number | null; 
    total_order: number;
    total_merchant: number;
    total_produk: number;
};

type DashboardGrowth = {
    total_order: number | null;
    revenue: number | null;
};

type LatestTransaksi = {
    id: number;
    nama_pelanggan: string | null;
    total_bayar: number;
    toko?: { id: number; nama: string };
    pengguna?: { id: number; nama: string };
    detail_transaksi?: {
        id: number;
        jumlah: number;
        sub_total: number;
        produk?: { nama: string };
    }[];
};

type RevenueTrendItem = {
    tanggal: string;
    revenue: number;
    jumlah_order: number;
};

type TopProductItem = {
    produk_id: number;
    nama: string;
    thumbnail: string | null;
    total_terjual: number;
    total_revenue: number;
};

type LowStockItem = {
    produk_id: number;
    produk_nama: string;
    lokasi_nama: string;
    lokasi_tipe: "toko" | "gudang";
    stok: number;
};

type DashboardSummary = {
    stats: DashboardStats;
    growth: DashboardGrowth;
    latestTransactions: LatestTransaksi[];
    revenueTrend: RevenueTrendItem[];
    topProducts: TopProductItem[];
    lowStock: LowStockItem[];
};

type Period = "7d" | "30d" | "90d" | "custom";
type CustomRange = { start: string; end: string };

const emptyStats: DashboardStats = { total_user: 0, total_order: 0, total_merchant: 0, total_produk: 0 };

const periodToQuery = (period: Period, customRange: CustomRange | null): string => {
    if (period === "custom" && customRange) {
        return `start_date=${customRange.start}&end_date=${customRange.end}`;
    }
    const days = { "7d": 7, "30d": 30, "90d": 90 }[period as "7d" | "30d" | "90d"] ?? 7;
    return `days=${days}`;
};

const fetchDashboardSummary = async (
    period: Period,
    customRange: CustomRange | null
): Promise<DashboardSummary> => {
    const res = await fetch(`${API_URL}/dashboard/summary?${periodToQuery(period, customRange)}`, {
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
            Accept: "application/json",
        },
    });

    if (!res.ok) throw new Error("Gagal memuat dashboard");

    const data = await res.json();
    return {
        stats: data.stats ?? emptyStats,
        growth: data.growth ?? { total_order: null, revenue: null },
        latestTransactions: Array.isArray(data.latestTransactions) ? data.latestTransactions : [],
        revenueTrend: Array.isArray(data.revenueTrend) ? data.revenueTrend : [],
        topProducts: Array.isArray(data.topProducts) ? data.topProducts : [],
        lowStock: Array.isArray(data.lowStock) ? data.lowStock : [],
    };
};

function GrowthBadge({ value }: { value: number | null }) {
    if (value === null) return null;

    const Icon = value === 0 ? Minus : value > 0 ? TrendingUp : TrendingDown;
    const color = value === 0 ? "slate" : value > 0 ? "emerald" : "rose";

    return (
        <div className="mt-1">
            <Badge color={color}>
                <Icon className="w-3 h-3" />
                {value > 0 && "+"}
                {value}%
            </Badge>
        </div>
    );
}

const avatarColors = [
    "bg-blue-100 text-blue-700",
    "bg-cyan-100 text-cyan-600",
    "bg-emerald-100 text-emerald-600",
    "bg-amber-100 text-amber-600",
];

export default function Dashboard() {
    const navigate = useNavigate();
    const { user } = useUser();
    const isAdmin = user?.role?.nama === "admin";

    const [selectedTrx, setSelectedTrx] = useState<LatestTransaksi | null>(null);
    const [period, setPeriod] = useState<Period>("7d");
    const [customRange, setCustomRange] = useState<CustomRange | null>(null);
    const [customDraft, setCustomDraft] = useState<CustomRange>({ start: "", end: "" });
    const [showCustomPicker, setShowCustomPicker] = useState(false);

    const { data, isLoading, isFetching, isError } = useQuery({
        queryKey: ["dashboard-summary", period, customRange],
        queryFn: () => fetchDashboardSummary(period, customRange),
        enabled: period !== "custom" || !!customRange,
        placeholderData: keepPreviousData,
    });

    const stats = data?.stats ?? emptyStats;
    const growth = data?.growth ?? { total_order: null, revenue: null };
    const latestTrx = data?.latestTransactions ?? [];
    const revenueTrend = data?.revenueTrend ?? [];
    const topProducts = data?.topProducts ?? [];
    const lowStock = data?.lowStock ?? [];

    const handlePeriodClick = (p: Period) => {
        setPeriod(p);
        if (p !== "custom") {
            setShowCustomPicker(false);
            setCustomRange(null);
        } else {
            setShowCustomPicker(true);
        }
    };

    const applyCustomRange = () => {
        if (!customDraft.start || !customDraft.end) return;
        if (customDraft.start > customDraft.end) return; // rentang tidak valid
        setCustomRange({ ...customDraft });
        setShowCustomPicker(false);
    };

    const statCards = [
        { label: "Total User", value: stats.total_user ?? 0, icon: UserRound, growthValue: null as number | null, adminOnly: true },
        { label: "Total Order", value: stats.total_order, icon: ShoppingBag, growthValue: growth.total_order, adminOnly: false },
        { label: "Total Merchant", value: stats.total_merchant, icon: Building2, growthValue: null as number | null, adminOnly: false },
        { label: "Total Product", value: stats.total_produk, icon: Package, growthValue: null as number | null, adminOnly: false },
    ].filter((c) => isAdmin || !c.adminOnly);

    const formattedTrend = revenueTrend.map((item) => ({
        ...item,
        label: new Date(item.tanggal).toLocaleDateString("id-ID", { weekday: "short", day: "numeric" }),
    }));

    const periodLabel =
        period === "custom" && customRange
            ? `${customRange.start} → ${customRange.end}`
            : { "7d": "7 Hari", "30d": "30 Hari", "90d": "90 Hari" }[period as "7d" | "30d" | "90d"];

    return (
        <>
            <header className="mb-6">
                <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
                {isError && (
                    <p className="mt-2 text-sm text-rose-600">
                        Gagal memuat data dashboard. Coba muat ulang halaman.
                    </p>
                )}
            </header>

            <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {statCards.map(({ label, value, icon: Icon, growthValue }) => (
                        <Card key={label} variant="stat" className="flex items-center justify-between">
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1">
                                    {label}
                                </p>
                                <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
                                    {isLoading ? (
                                        <SkeletonText width="w-10" height="h-8" />
                                    ) : (
                                        value.toLocaleString("id-ID")
                                    )}
                                </div>
                                {!isLoading && <GrowthBadge value={growthValue} />}
                            </div>
                            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-blue-700 shadow-md">
                                <Icon className="w-5 h-5 text-white" strokeWidth={2.5} />
                            </div>
                        </Card>
                    ))}
                </div>

                <Card>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <h2 className="text-base font-semibold text-slate-800">Tren Revenue</h2>
                            {isFetching && !isLoading && (
                                <span className="text-[11px] text-slate-400">memuat...</span>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            {(["7d", "30d", "90d", "custom"] as Period[]).map((p) => (
                                <Button
                                    key={p}
                                    size="sm"
                                    variant={period === p ? "primary" : "secondary"}
                                    onClick={() => handlePeriodClick(p)}
                                >
                                    {p === "custom" ? "Custom" : p.replace("d", "H")}
                                </Button>
                            ))}
                        </div>
                    </div>

                    {showCustomPicker && (
                        <div className="flex flex-wrap items-end gap-3 mb-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <div className="w-44">
                                <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Dari</label>
                                <Input
                                    type="date"
                                    variant="outline"
                                    value={customDraft.start}
                                    max={customDraft.end || undefined}
                                    onChange={(e) => setCustomDraft((d) => ({ ...d, start: e.target.value }))}
                                />
                            </div>
                            <div className="w-44">
                                <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Sampai</label>
                                <Input
                                    type="date"
                                    variant="outline"
                                    value={customDraft.end}
                                    min={customDraft.start || undefined}
                                    onChange={(e) => setCustomDraft((d) => ({ ...d, end: e.target.value }))}
                                />
                            </div>
                            <Button
                                size="sm"
                                onClick={applyCustomRange}
                                disabled={!customDraft.start || !customDraft.end}
                            >
                                Terapkan
                            </Button>
                        </div>
                    )}

                    {!isLoading && (
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-slate-400">{periodLabel}</span>
                            <span className="text-xs text-slate-400">
                                Total: Rp{" "}
                                {formattedTrend.reduce((s, d) => s + d.revenue, 0).toLocaleString("id-ID")}
                            </span>
                        </div>
                    )}

                    {isLoading ? (
                        <SkeletonText height="h-64" />
                    ) : (
                        <ResponsiveContainer width="100%" height={260}>
                            <AreaChart data={formattedTrend}>
                                <defs>
                                    <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#1d4ed8" stopOpacity={0.28} />
                                        <stop offset="60%" stopColor="#1e40af" stopOpacity={0.12} />
                                        <stop offset="100%" stopColor="#1e40af" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis
                                    dataKey="label"
                                    tick={{ fontSize: 12, fill: "#94a3b8" }}
                                    axisLine={{ stroke: "#e2e8f0" }}
                                />
                                <YAxis
                                    tick={{ fontSize: 12, fill: "#94a3b8" }}
                                    axisLine={{ stroke: "#e2e8f0" }}
                                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                />
                                <Tooltip
                                    formatter={(value: any) => {
                                        const numericValue = Number(Array.isArray(value) ? value[0] : value ?? 0);
                                        return [`Rp ${numericValue.toLocaleString("id-ID")}`, "Revenue"];
                                    }}
                                    labelStyle={{ color: "#1e293b", fontWeight: 600 }}
                                    contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13 }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="#1d4ed8"
                                    strokeWidth={2.5}
                                    fill="url(#areaFill)"
                                    dot={{ r: 3, fill: "#1d4ed8" }}
                                    activeDot={{ r: 5, fill: "#1e40af", stroke: "#fff", strokeWidth: 2 }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </Card>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <Card>
                        <div className="flex items-center gap-2 mb-4">
                            <Trophy className="w-4 h-4 text-amber-500" />
                            <h2 className="text-base font-semibold text-slate-800">Top Product Terlaris</h2>
                        </div>

                        {isLoading ? (
                            <div className="space-y-3">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <SkeletonText key={i} height="h-10" />
                                ))}
                            </div>
                        ) : topProducts.length === 0 ? (
                            <p className="text-sm text-slate-400 text-center py-8">Belum ada data penjualan</p>
                        ) : (
                            <div className="space-y-1">
                                {topProducts.map((p, i) => (
                                    <div
                                        key={p.produk_id}
                                        className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-slate-50 transition"
                                    >
                                        <Badge variant="rank" color="blue">{i + 1}</Badge>
                                        <div className="w-9 h-9 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                            {p.thumbnail ? (
                                                <img src={p.thumbnail} alt={p.nama} loading="lazy" className="w-full h-full object-cover" />
                                            ) : (
                                                <Package className="w-4 h-4 text-slate-400" />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-medium text-slate-700 truncate">{p.nama}</p>
                                            <p className="text-xs text-slate-400">{p.total_terjual} terjual</p>
                                        </div>
                                        <span className="text-sm font-semibold text-slate-700 shrink-0">
                                            Rp {p.total_revenue.toLocaleString("id-ID")}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    <Card>
                        <div className="flex items-center gap-2 mb-4">
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                            <h2 className="text-base font-semibold text-slate-800">Stok Menipis</h2>
                            {!isLoading && lowStock.length > 0 && (
                                <span className="ml-auto">
                                    <Badge color="rose">{lowStock.length}</Badge>
                                </span>
                            )}
                        </div>

                        {isLoading ? (
                            <div className="space-y-3">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <SkeletonText key={i} height="h-10" />
                                ))}
                            </div>
                        ) : lowStock.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 py-8">
                                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                                <p className="text-sm font-medium text-slate-400">Semua stok aman</p>
                            </div>
                        ) : (
                            <div className="space-y-1 max-h-72 overflow-y-auto">
                                {lowStock.map((item, i) => (
                                    <div
                                        key={`${item.lokasi_tipe}-${item.produk_id}-${i}`}
                                        className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-slate-50 transition"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-medium text-slate-700 truncate">{item.produk_nama}</p>
                                            <p className="text-xs text-slate-400 capitalize">
                                                {item.lokasi_tipe} · {item.lokasi_nama}
                                            </p>
                                        </div>
                                        <Badge color="rose">Sisa {item.stok}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>

                <div>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-base font-semibold text-slate-800">Latest Transaction</h2>
                        <Button size="sm" variant="secondary" onClick={() => navigate("/transaksi")}>
                            Lihat Semua
                        </Button>
                    </div>

                    <Card padded={false}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-left text-xs text-slate-400 uppercase tracking-wide bg-slate-50">
                                        <th className="px-5 py-3 font-medium">ID</th>
                                        <th className="px-5 py-3 font-medium">Pelanggan</th>
                                        <th className="px-5 py-3 font-medium">Toko</th>
                                        <th className="px-5 py-3 font-medium">Kasir</th>
                                        <th className="px-5 py-3 font-medium">Total</th>
                                        <th className="px-5 py-3 font-medium text-right">Detail</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {isLoading ? (
                                        Array.from({ length: 5 }).map((_, i) => (
                                            <tr key={i} className="border-t border-slate-100">
                                                {Array.from({ length: 6 }).map((__, j) => (
                                                    <td key={j} className="px-5 py-3">
                                                        <SkeletonText />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))
                                    ) : latestTrx.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center">
                                                <div className="flex flex-col items-center gap-2">
                                                    <ShoppingBag className="w-8 h-8 text-slate-200" />
                                                    <p className="text-sm font-medium text-slate-400">Belum ada transaksi</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        latestTrx.map((t) => (
                                            <tr
                                                key={t.id}
                                                className="border-t border-slate-100 hover:bg-blue-50/40 transition-colors duration-150"
                                            >
                                                <td className="px-5 py-3 font-medium text-slate-700">#{t.id}</td>
                                                <td className="px-5 py-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <div
                                                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${avatarColors[t.id % avatarColors.length]}`}
                                                        >
                                                            {t.nama_pelanggan ? t.nama_pelanggan.trim().charAt(0).toUpperCase() : "?"}
                                                        </div>
                                                        <span className="text-slate-700 font-medium">
                                                            {t.nama_pelanggan || <span className="text-slate-300 font-normal">Guest</span>}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3 text-slate-500">{t.toko?.nama ?? "—"}</td>
                                                <td className="px-5 py-3 text-slate-500">{t.pengguna?.nama ?? "—"}</td>
                                                <td className="px-5 py-3 font-semibold text-slate-700">
                                                    Rp {Number(t.total_bayar).toLocaleString("id-ID")}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <Button size="sm" onClick={() => setSelectedTrx(t)}>
                                                        Detail
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex items-center gap-2 px-5 py-4 border-t border-slate-100">
                            <ShoppingBag className="w-4 h-4 text-slate-400" />
                            <span className="text-sm text-slate-500">Grand Total:</span>
                            <span className="text-sm font-semibold text-blue-700">
                                Rp {latestTrx.reduce((s, t) => s + Number(t.total_bayar), 0).toLocaleString("id-ID")}
                            </span>
                        </div>
                    </Card>
                </div>

                {selectedTrx && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
                        onClick={() => setSelectedTrx(null)}
                    >
                        <div
                            className="w-full max-w-md bg-white rounded-2xl shadow-xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
                                <h2 className="text-lg font-bold text-slate-800">Transaksi #{selectedTrx.id}</h2>
                                <Button variant="icon" aria-label="Tutup" onClick={() => setSelectedTrx(null)}>
                                    <X className="w-4 h-4" />
                                </Button>
                            </div>

                            <div className="px-6 py-4 space-y-1.5 text-sm">
                                {[
                                    ["Pelanggan", selectedTrx.nama_pelanggan || "—"],
                                    ["Toko", selectedTrx.toko?.nama ?? "—"],
                                    ["Kasir", selectedTrx.pengguna?.nama ?? "—"],
                                ].map(([label, value]) => (
                                    <p key={label}>
                                        <span className="text-slate-400 w-24 inline-block">{label}:</span>
                                        <span className="text-slate-700 font-medium">{value}</span>
                                    </p>
                                ))}
                            </div>

                            <div className="px-6 border-t border-slate-100 pt-3 pb-2 space-y-2">
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Item</p>
                                {selectedTrx.detail_transaksi?.map((d) => (
                                    <div key={d.id} className="flex justify-between text-sm">
                                        <span className="text-slate-600">
                                            {d.produk?.nama ?? "Produk"} <span className="text-slate-400">×{d.jumlah}</span>
                                        </span>
                                        <span className="text-slate-700 font-medium">
                                            Rp {Number(d.sub_total).toLocaleString("id-ID")}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="px-6 border-t border-slate-100 pt-3 pb-5 text-right">
                                <p className="text-base font-bold text-slate-800">
                                    Total: Rp {Number(selectedTrx.total_bayar).toLocaleString("id-ID")}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}