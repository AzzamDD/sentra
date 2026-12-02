<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\StokGudang;
use App\Models\StokToko;
use App\Models\Toko;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StokTokoController extends Controller
{
    private const RELASI = ['produk:id,nama,harga,thumbnail,kategori_id', 'produk.kategori:id,name', 'gudang:id,nama'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'toko_id'  => 'required|integer|exists:toko,id',
            'search'   => 'nullable|string|max:100',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $tokoId = (int) $request->toko_id;
        $ids = $request->user()->tokoIds();

        if ($ids !== null && ! in_array($tokoId, $ids, true)) {
            return response()->json(['message' => 'Anda tidak punya akses ke toko ini.'], 403);
        }

        $query = StokToko::query()->where('toko_id', $tokoId)->with(self::RELASI);

        if ($request->filled('search')) {
            $kata = '%' . addcslashes(trim($request->search), '%_\\') . '%';
            $query->whereHas('produk', fn ($p) => $p->where('nama', 'ilike', $kata));
        }

        return response()->json($query->orderByDesc('id')->paginate((int) $request->get('per_page', 15)));
    }

    public function transfer(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'toko_id'   => 'required|integer|exists:toko,id',
            'produk_id' => 'required|integer|exists:produk,id',
            'jumlah'    => 'required|integer|min:1|max:1000000',
        ]);

        $gudangId = Toko::whereKey($validated['toko_id'])->value('gudang_id');

        if (! $gudangId) {
            return response()->json(['message' => 'Toko ini belum punya gudang pemasok. Atur dulu di Edit Merchant.'], 422);
        }

        try {
            $hasil = DB::transaction(function () use ($request, $validated, $gudangId) {
                $jumlah = $validated['jumlah'];

                $stokGudang = StokGudang::where('gudang_id', $gudangId)
                    ->where('produk_id', $validated['produk_id'])
                    ->lockForUpdate()
                    ->first();

                if (! $stokGudang) {
                    return response()->json(['message' => 'Produk ini tidak ada di gudang pemasok toko.'], 422);
                }

                if ($stokGudang->stok < $jumlah) {
                    return response()->json(['message' => "Stok gudang tidak cukup. Tersedia: {$stokGudang->stok}"], 422);
                }

                $stokGudang->decrement('stok', $jumlah);

                $stokToko = StokToko::where('toko_id', $validated['toko_id'])
                    ->where('produk_id', $validated['produk_id'])
                    ->lockForUpdate()
                    ->first();

                $lama = $stokToko?->only(['stok', 'gudang_id']);
                $dibuat = $stokToko === null;

                if ($dibuat) {
                    $stokToko = StokToko::create([
                        'toko_id'   => $validated['toko_id'],
                        'produk_id' => $validated['produk_id'],
                        'stok'      => $jumlah,
                        'gudang_id' => $gudangId,
                    ]);
                } else {
                    $stokToko->increment('stok', $jumlah, ['gudang_id' => $gudangId]);
                }

                $this->catat(
                    $request,
                    'transfer_stok_toko',
                    $stokToko->id,
                    "Transfer {$jumlah} unit dari gudang #{$gudangId} ke toko #{$validated['toko_id']}",
                    $lama,
                    $stokToko->only(['stok', 'gudang_id'])
                );

                return response()->json($stokToko->load(self::RELASI), $dibuat ? 201 : 200);
            });
        } catch (QueryException $e) {
            // 23505 = permintaan lain membuat baris stok yang sama lebih dulu
            if ($e->getCode() === '23505') {
                return response()->json(['message' => 'Permintaan bentrok, coba lagi.'], 422);
            }

            throw $e;
        }

        // Cache dibersihkan SETELAH transaksi selesai, jangan di dalamnya
        if ($hasil->getStatusCode() < 400) {
            TokoController::bersihkanCache();
        }

        return $hasil;
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        try {
            $hasil = DB::transaction(function () use ($request, $id) {
                $stokToko = StokToko::lockForUpdate()->find($id);

                if (! $stokToko) {
                    return response()->json(['message' => 'Data stok tidak ditemukan'], 404);
                }

                $gudangId = $stokToko->gudang_id ?? Toko::whereKey($stokToko->toko_id)->value('gudang_id');

                if ($stokToko->stok > 0) {
                    if (! $gudangId) {
                        return response()->json(['message' => 'Asal gudang tidak diketahui, stok tidak bisa dikembalikan.'], 422);
                    }

                    $stokGudang = StokGudang::where('gudang_id', $gudangId)
                        ->where('produk_id', $stokToko->produk_id)
                        ->lockForUpdate()
                        ->first();

                    if ($stokGudang) {
                        $stokGudang->increment('stok', $stokToko->stok);
                    } else {
                        StokGudang::create([
                            'gudang_id'    => $gudangId,
                            'produk_id'    => $stokToko->produk_id,
                            'stok'         => $stokToko->stok,
                            'stok_minimum' => 0,
                        ]);
                    }
                }

                $lama = $stokToko->only(['toko_id', 'produk_id', 'stok', 'gudang_id']);
                $stokToko->delete();

                $this->catat($request, 'hapus_produk_toko', $id, "Produk dihapus dari toko, {$lama['stok']} unit kembali ke gudang", $lama, null);

                return response()->json(['message' => 'Produk dihapus dari toko, stok dikembalikan ke gudang']);
            });
        } catch (QueryException $e) {
            if ($e->getCode() === '23505') {
                return response()->json(['message' => 'Permintaan bentrok, coba lagi.'], 422);
            }

            throw $e;
        }

        if ($hasil->getStatusCode() < 400) {
            TokoController::bersihkanCache();
        }

        return $hasil;
    }

    private function catat(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => 'StokToko',
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}


