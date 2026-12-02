<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Produk;
use App\Models\StokGudang;
use App\Models\StokTransfer;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StokGudangController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'gudang_id'   => 'required|integer|exists:gudang,id',
            'search'      => 'nullable|string|max:100',
            'kategori_id' => 'nullable|integer',
            'sort'        => 'nullable|in:default,low_first,stok_desc,stok_asc,nama_asc',
            'per_page'    => 'nullable|integer|min:1|max:100',
        ]);

        $gudangId = (int) $request->gudang_id;

        if (! $this->boleh($request, $gudangId)) {
            return $this->tolak();
        }

        $query = StokGudang::query()
            ->where('gudang_id', $gudangId)
            ->with(['produk:id,nama,harga,thumbnail,kategori_id', 'produk.kategori:id,name']);

        if ($request->filled('search')) {
            $kata = '%' . addcslashes(trim($request->search), '%_\\') . '%';

            $query->whereHas('produk', function ($p) use ($kata) {
                $p->where('nama', 'ilike', $kata)
                    ->orWhereHas('kategori', fn ($k) => $k->where('name', 'ilike', $kata));
            });
        }

        if ($request->filled('kategori_id')) {
            $query->whereHas('produk', fn ($p) => $p->where('kategori_id', $request->kategori_id));
        }

        match ($request->get('sort', 'default')) {
            'low_first' => $query->orderByRaw('CASE WHEN stok_minimum > 0 AND stok <= stok_minimum THEN 0 ELSE 1 END'),
            'stok_desc' => $query->orderByDesc('stok'),
            'stok_asc'  => $query->orderBy('stok'),
            'nama_asc'  => $query->orderBy(Produk::select('nama')->whereColumn('produk.id', 'stok_gudang.produk_id')),
            default     => $query,
        };

        $query->orderByDesc('id'); // urutan tetap stabil antar halaman

        return response()->json($query->paginate((int) $request->get('per_page', 15)));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'produk_id'    => 'required|integer|exists:produk,id',
            'gudang_id'    => 'required|integer|exists:gudang,id',
            'stok'         => 'required|integer|min:0|max:1000000',
            'stok_minimum' => 'nullable|integer|min:0|max:1000000',
        ]);

        $validated['stok_minimum'] ??= 0;

        $pesan = 'Produk ini sudah terdaftar di gudang ini. Gunakan Add Stock untuk menambah jumlahnya.';

        $sudahAda = StokGudang::where('produk_id', $validated['produk_id'])
            ->where('gudang_id', $validated['gudang_id'])
            ->exists();

        if ($sudahAda) {
            return response()->json(['message' => $pesan], 422);
        }

        try {
            $stokGudang = StokGudang::create($validated);
        } catch (QueryException $e) {
            // 23505 = pelanggaran unik: permintaan lain menyimpan produk yang sama lebih dulu
            if ($e->getCode() === '23505') {
                return response()->json(['message' => $pesan], 422);
            }

            throw $e;
        }

        $this->catat(
            $request,
            'tambah_produk_gudang',
            $stokGudang->id,
            "Produk ditambahkan ke gudang dengan stok {$stokGudang->stok}",
            null,
            $stokGudang->only(['gudang_id', 'produk_id', 'stok', 'stok_minimum'])
        );

        return response()->json($stokGudang->load('produk.kategori'), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'tambah'       => 'nullable|integer|min:1|max:1000000|prohibits:stok',
            'stok'         => 'nullable|integer|min:0|max:1000000',
            'alasan'       => 'required_with:stok|nullable|string|max:255',
            'stok_minimum' => 'nullable|integer|min:0|max:1000000',
        ]);

        if (! isset($validated['tambah']) && ! isset($validated['stok']) && ! isset($validated['stok_minimum'])) {
            return response()->json(['message' => 'Tidak ada perubahan yang dikirim'], 422);
        }

        return DB::transaction(function () use ($request, $validated, $id) {
            $stokGudang = StokGudang::lockForUpdate()->find($id);

            if (! $stokGudang) {
                return response()->json(['message' => 'Data stok tidak ditemukan'], 404);
            }

            $lama = $stokGudang->only(['stok', 'stok_minimum']);

            if (isset($validated['tambah'])) {
                $stokGudang->stok += $validated['tambah'];
            }
            if (isset($validated['stok'])) {
                $stokGudang->stok = $validated['stok'];
            }
            if (isset($validated['stok_minimum'])) {
                $stokGudang->stok_minimum = $validated['stok_minimum'];
            }

            $stokGudang->save();

            $aksi = isset($validated['stok'])
                ? 'opname_stok'
                : (isset($validated['tambah']) ? 'tambah_stok' : 'ubah_stok_minimum');

            $this->catat($request, $aksi, $stokGudang->id, $validated['alasan'] ?? null, $lama, $stokGudang->only(['stok', 'stok_minimum']));

            return response()->json($stokGudang->load('produk.kategori'));
        });
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $stokGudang = StokGudang::find($id);

        if (! $stokGudang) {
            return response()->json(['message' => 'Data stok tidak ditemukan'], 404);
        }

        $lama = $stokGudang->only(['gudang_id', 'produk_id', 'stok', 'stok_minimum']);
        $stokGudang->delete();

        $this->catat($request, 'hapus_produk_gudang', $id, "Produk dihapus dari gudang (sisa stok {$lama['stok']})", $lama, null);

        return response()->json(['message' => 'Produk berhasil dihapus dari gudang']);
    }

    public function transfer(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'produk_id'        => 'required|integer|exists:produk,id',
            'gudang_asal_id'   => 'required|integer|exists:gudang,id',
            'gudang_tujuan_id' => 'required|integer|exists:gudang,id|different:gudang_asal_id',
            'jumlah'           => 'required|integer|min:1',
            'catatan'          => 'nullable|string|max:255',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $baris = StokGudang::where('produk_id', $validated['produk_id'])
                ->whereIn('gudang_id', [$validated['gudang_asal_id'], $validated['gudang_tujuan_id']])
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('gudang_id');

            $stokAsal = $baris->get($validated['gudang_asal_id']);

            if (! $stokAsal) {
                return response()->json(['message' => 'Produk tidak ditemukan di gudang asal'], 422);
            }

            if ($stokAsal->stok < $validated['jumlah']) {
                return response()->json(['message' => "Stok tidak cukup. Tersedia: {$stokAsal->stok}"], 422);
            }

            $stokAsal->decrement('stok', $validated['jumlah']);

            $stokTujuan = $baris->get($validated['gudang_tujuan_id']);

            if ($stokTujuan) {
                $stokTujuan->increment('stok', $validated['jumlah']);
            } else {
                StokGudang::create([
                    'gudang_id' => $validated['gudang_tujuan_id'],
                    'produk_id' => $validated['produk_id'],
                    'stok'      => $validated['jumlah'],
                ]);
            }

            $transfer = StokTransfer::create([
                'produk_id'        => $validated['produk_id'],
                'gudang_asal_id'   => $validated['gudang_asal_id'],
                'gudang_tujuan_id' => $validated['gudang_tujuan_id'],
                'jumlah'           => $validated['jumlah'],
                'catatan'          => $validated['catatan'] ?? null,
                'user_id'          => $request->user()->id,
            ]);

            return response()->json($transfer, 201);
        });
    }

    public function transferHistory(Request $request): JsonResponse
    {
        $request->validate([
            'gudang_id' => 'nullable|integer',
            'per_page'  => 'nullable|integer|min:1|max:100',
        ]);

        $ids = $request->user()->gudangIds();
        $gudangId = $request->filled('gudang_id') ? (int) $request->gudang_id : null;

        if ($gudangId !== null && ! $this->boleh($request, $gudangId)) {
            return $this->tolak();
        }

        $query = StokTransfer::with(['produk:id,nama,thumbnail', 'gudangAsal:id,nama', 'gudangTujuan:id,nama', 'user:id,nama'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($gudangId !== null) {
            $query->where(fn ($q) => $q->where('gudang_asal_id', $gudangId)->orWhere('gudang_tujuan_id', $gudangId));
        } elseif ($ids !== null) {
            $query->where(fn ($q) => $q->whereIn('gudang_asal_id', $ids)->orWhereIn('gudang_tujuan_id', $ids));
        }

        return response()->json($query->paginate((int) $request->get('per_page', 20)));
    }

    private function boleh(Request $request, int $gudangId): bool
    {
        $ids = $request->user()->gudangIds();

        return $ids === null || in_array($gudangId, $ids, true);
    }

    private function tolak(): JsonResponse
    {
        return response()->json(['message' => 'Anda tidak punya akses ke gudang ini.'], 403);
    }

    // Mencatat jejak perubahan stok ke activity_log (halamannya dibuat di Modul 18)
    private function catat(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => 'StokGudang',
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}