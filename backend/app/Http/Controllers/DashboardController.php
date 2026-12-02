<?php
namespace App\Http\Controllers;
use App\Models\DetailTransaksi;
use App\Models\Pengguna;
use App\Models\Produk;
use App\Models\StokGudang;
use App\Models\StokToko;
use App\Models\Toko;
use App\Models\Transaksi;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    private const BATAS_STOK_TOKO = 10;
    public function summary(Request $request)
    {
        $validated = $request->validate([
            'days'       => 'nullable|integer|in:7,30,90',
            'start_date' => 'nullable|date',
            'end_date'   => 'nullable|date|after_or_equal:start_date',
        ]);

        $tokoIds = $this->tokoIds($request);
        $gudangIds = $this->gudangIds($tokoIds);

        if (isset($validated['start_date'], $validated['end_date'])) {
            $startDate = Carbon::parse($validated['start_date'])->startOfDay();
            $endDate = Carbon::parse($validated['end_date'])->endOfDay();
            $periodDays = (int) $startDate->diffInDays($endDate->copy()->startOfDay()) + 1;

            if ($periodDays > 366) {
                return response()->json(['message' => 'Range maksimal 366 hari.'], 422);
            }

            $cacheSuffix = 'custom_' . $startDate->format('Ymd') . '_' . $endDate->format('Ymd');
        } else {
            $periodDays = (int) ($validated['days'] ?? 7);
            $endDate = Carbon::now()->endOfDay();
            $startDate = Carbon::now()->subDays($periodDays - 1)->startOfDay();
            $cacheSuffix = (string) $periodDays;
        }

        $scope = $tokoIds === null ? 'admin' : 'toko_' . implode('-', $tokoIds);
        $cacheKey = "dashboard_summary_{$scope}_{$cacheSuffix}";
        $this->registerSummaryCacheKey($cacheKey);

        $data = $this->cacheRememberSafe($cacheKey, 30, function () use ($tokoIds, $gudangIds, $startDate, $endDate, $periodDays) {

            $transaksi = fn() => Transaksi::query()
                ->when($tokoIds !== null, fn($q) => $q->whereIn('toko_id', $tokoIds));

            $stats = [
                'total_user'     => $tokoIds === null ? Pengguna::count() : null,
                'total_order'    => $transaksi()->count(),
                'total_merchant' => $tokoIds === null ? Toko::count() : count($tokoIds),
                'total_produk'   => Produk::count(),
            ];

            $latest = $transaksi()
                ->with(['detailTransaksi.produk:id,nama', 'toko:id,nama', 'pengguna:id,nama'])
                ->orderByDesc('id')
                ->limit(5)
                ->get();

            $raw = $transaksi()
                ->whereBetween('created_at', [$startDate, $endDate])
                ->selectRaw('DATE(created_at) as tanggal, SUM(total_bayar) as revenue, COUNT(*) as jumlah_order')
                ->groupBy('tanggal')
                ->orderBy('tanggal')
                ->get()
                ->keyBy('tanggal');

            $revenueTrend = [];
            for ($i = 0; $i < $periodDays; $i++) {
                $date = $startDate->copy()->addDays($i)->format('Y-m-d');
                $revenueTrend[] = [
                    'tanggal'      => $date,
                    'revenue'      => (int) ($raw[$date]->revenue ?? 0),
                    'jumlah_order' => (int) ($raw[$date]->jumlah_order ?? 0),
                ];
            }

            $prevStart = $startDate->copy()->subDays($periodDays);
            $prevEnd = $startDate->copy()->subSecond();

            $curr = $transaksi()->whereBetween('created_at', [$startDate, $endDate])
                ->selectRaw('COUNT(*) as order_count, COALESCE(SUM(total_bayar), 0) as revenue')->first();
            $prev = $transaksi()->whereBetween('created_at', [$prevStart, $prevEnd])
                ->selectRaw('COUNT(*) as order_count, COALESCE(SUM(total_bayar), 0) as revenue')->first();

            $growth = [
                'total_order' => $this->pctChange($prev->order_count, $curr->order_count),
                'revenue'     => $this->pctChange($prev->revenue, $curr->revenue),
            ];

            $stokToko = StokToko::with(['produk:id,nama', 'toko:id,nama'])
                ->where('stok', '<', self::BATAS_STOK_TOKO)
                ->when($tokoIds !== null, fn($q) => $q->whereIn('toko_id', $tokoIds))
                ->orderBy('stok')
                ->limit(50)
                ->get()
                ->map(fn($item) => [
                    'produk_id'   => $item->produk_id,
                    'produk_nama' => $item->produk->nama ?? 'Produk tidak ditemukan',
                    'lokasi_nama' => $item->toko->nama ?? '-',
                    'lokasi_tipe' => 'toko',
                    'stok'        => $item->stok,
                ]);

            $stokGudang = StokGudang::with(['produk:id,nama', 'gudang:id,nama'])
                ->whereColumn('stok', '<=', 'stok_minimum')
                ->where('stok_minimum', '>', 0)
                ->when($gudangIds !== null, fn($q) => $q->whereIn('gudang_id', $gudangIds))
                ->orderBy('stok')
                ->limit(50)
                ->get()
                ->map(fn($item) => [
                    'produk_id'   => $item->produk_id,
                    'produk_nama' => $item->produk->nama ?? 'Produk tidak ditemukan',
                    'lokasi_nama' => $item->gudang->nama ?? '-',
                    'lokasi_tipe' => 'gudang',
                    'stok'        => $item->stok,
                ]);

            $lowStock = $stokToko->concat($stokGudang)->sortBy('stok')->take(50)->values();

            $topProducts = DetailTransaksi::query()
                ->when($tokoIds !== null, fn($q) => $q->whereHas('transaksi', fn($t) => $t->whereIn('toko_id', $tokoIds)))
                ->selectRaw('produk_id, SUM(jumlah) as total_terjual, SUM(sub_total) as total_revenue')
                ->groupBy('produk_id')
                ->orderByDesc('total_terjual')
                ->limit(5)
                ->with('produk:id,nama,thumbnail')
                ->get()
                ->map(fn($item) => [
                    'produk_id'     => $item->produk_id,
                    'nama'          => $item->produk->nama ?? 'Produk dihapus',
                    'thumbnail'     => $item->produk->thumbnail ?? null,
                    'total_terjual' => (int) $item->total_terjual,
                    'total_revenue' => (int) $item->total_revenue,
                ]);

            return [
                'stats'              => $stats,
                'growth'             => $growth,
                'latestTransactions' => $latest,
                'revenueTrend'       => $revenueTrend,
                'lowStock'           => $lowStock,
                'topProducts'        => $topProducts,
            ];
        });

        return response()->json($data);
    }

    private function tokoIds(Request $request): ?array
    {
        return $request->user()->tokoIds();
    }

    private function gudangIds(?array $tokoIds): ?array
    {
        return $tokoIds === null
            ? null
            : Toko::whereIn('id', $tokoIds)->pluck('gudang_id')->filter()->unique()->values()->all();
    }

    private function pctChange($prev, $curr): ?float
    {
        $prev = (float) $prev;
        $curr = (float) $curr;

        if ($prev == 0.0) {
            return $curr > 0 ? 100.0 : 0.0;
        }

        return round((($curr - $prev) / $prev) * 100, 1);
    }

    private function cacheRememberSafe(string $key, int $ttl, callable $callback)
    {
        try {
            return Cache::remember($key, $ttl, $callback);
        } catch (\Throwable $e) {

            return $callback();
        }
    }

    private function registerSummaryCacheKey(string $key): void
    {
        try {
            $keys = Cache::get('dashboard_summary_keys', []);

            if (! in_array($key, $keys, true)) {
                $keys[] = $key;
                Cache::put('dashboard_summary_keys', $keys, 3600);
            }
        } catch (\Throwable $e) {
            //
        }
    }
}
