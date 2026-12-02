<?php

namespace App\Http\Controllers;

use App\Models\Gudang;
use App\Models\StokGudang;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GudangController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'per_page' => 'nullable|integer|min:1|max:100',
            'search'   => 'nullable|string|max:100',
        ]);

        $ids = $request->user()->gudangIds();

        $query = Gudang::query()
            ->withCount([
                'stokGudang as produk_count',
                'stokGudang as low_stock_count' => fn ($q) => $q
                    ->where('stok_minimum', '>', 0)
                    ->whereColumn('stok', '<=', 'stok_minimum'),
            ])
            ->when($ids !== null, fn ($q) => $q->whereIn('id', $ids))
            ->orderBy('nama');

        if ($request->filled('search')) {
            $search = trim($request->search);
            $query->where(fn ($q) => $q
                ->where('nama', 'ilike', "%{$search}%")
                ->orWhere('alamat', 'ilike', "%{$search}%"));
        }

        return response()->json($query->paginate((int) $request->get('per_page', 15)));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $gudang = Gudang::find($id);

        if (! $gudang) {
            return response()->json(['message' => 'Gudang tidak ditemukan'], 404);
        }

        $ids = $request->user()->gudangIds();
        if ($ids !== null && ! in_array($id, $ids, true)) {
            return response()->json(['message' => 'Anda tidak punya akses ke gudang ini.'], 403);
        }

        $ringkasan = StokGudang::query()
            ->where('stok_gudang.gudang_id', $id)
            ->join('produk', 'produk.id', '=', 'stok_gudang.produk_id')
            ->selectRaw('COALESCE(SUM(stok_gudang.stok), 0) as total_stok')
            ->selectRaw('COALESCE(SUM(stok_gudang.stok * produk.harga), 0) as nilai_stok')
            ->selectRaw('COUNT(*) FILTER (WHERE stok_gudang.stok_minimum > 0 AND stok_gudang.stok <= stok_gudang.stok_minimum) as menipis')
            ->first();

        return response()->json([
            ...$gudang->toArray(),
            'ringkasan' => [
                'total_stok' => (int) $ringkasan->total_stok,
                'nilai_stok' => (int) $ringkasan->nilai_stok,
                'menipis'    => (int) $ringkasan->menipis,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $gudang = Gudang::create($request->validate($this->rules()));

        return response()->json($gudang, 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $gudang = Gudang::find($id);

        if (! $gudang) {
            return response()->json(['message' => 'Gudang tidak ditemukan'], 404);
        }

        $gudang->update($request->validate($this->rules()));

        return response()->json($gudang);
    }

    public function destroy(int $id): JsonResponse
    {
        $gudang = Gudang::find($id);

        if (! $gudang) {
            return response()->json(['message' => 'Gudang tidak ditemukan'], 404);
        }
        if ($gudang->stokGudang()->exists()) {
            return response()->json([
                'message' => "Gudang \"{$gudang->nama}\" masih berisi produk. Kosongkan dulu sebelum dihapus.",
            ], 422);
        }
        if ($gudang->toko()->exists()) {
            return response()->json([
                'message' => "Gudang \"{$gudang->nama}\" masih dipakai oleh toko. Pindahkan tokonya ke gudang lain dulu.",
            ], 422);
        }
        try {
            $gudang->delete();
        } catch (QueryException $e) {
            if ($e->getCode() === '23503') {
                return response()->json(['message' => "Gudang \"{$gudang->nama}\" masih dipakai data lain."], 422);
            }

            throw $e;
        }

        return response()->json(['message' => 'Gudang berhasil dihapus']);
    }

    private function rules(): array
    {
        return [
            'nama'   => 'required|string|max:150',
            'alamat' => 'nullable|string|max:255',
            'foto'   => 'nullable|string|max:255',
            'no_hp'  => 'nullable|string|max:20',
        ];
    }
}