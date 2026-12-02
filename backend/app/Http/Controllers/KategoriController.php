<?php

namespace App\Http\Controllers;

use App\Models\Kategori;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KategoriController extends Controller
{
    private const KOLOM_LOG = ['name', 'tagline', 'foto'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'   => 'nullable|string|max:100',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $query = Kategori::query()
            ->select('id', 'name', 'tagline', 'foto')
            ->withCount('produk as produk_count')
            ->orderBy('name');

        if ($request->filled('search')) {
            $kata = '%' . addcslashes(trim($request->search), '%_\\') . '%';

            $query->where(fn ($q) => $q->where('name', 'ilike', $kata)->orWhere('tagline', 'ilike', $kata));
        }

        return response()->json($query->paginate((int) $request->get('per_page', 50)));
    }

    public function show(int $id): JsonResponse
    {
        $kategori = Kategori::find($id);

        if (! $kategori) {
            return response()->json(['message' => 'Kategori tidak ditemukan'], 404);
        }

        return response()->json($kategori);
    }

    public function store(Request $request): JsonResponse
    {
        $kategori = Kategori::create($this->validasi($request));

        $this->catatLog($request, 'tambah_kategori', $kategori->id, "Kategori {$kategori->name} dibuat", null, $kategori->only(self::KOLOM_LOG));

        return response()->json([
            'message'  => 'Kategori berhasil ditambahkan',
            'kategori' => $kategori,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $kategori = Kategori::find($id);

        if (! $kategori) {
            return response()->json(['message' => 'Kategori tidak ditemukan'], 404);
        }

        $lama = $kategori->only(self::KOLOM_LOG);
        $kategori->update($this->validasi($request));

        $this->catatLog($request, 'ubah_kategori', $kategori->id, "Kategori {$kategori->name} diubah", $lama, $kategori->only(self::KOLOM_LOG));

        return response()->json([
            'message'  => 'Kategori berhasil diperbarui',
            'kategori' => $kategori,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $kategori = Kategori::find($id);

        if (! $kategori) {
            return response()->json(['message' => 'Kategori tidak ditemukan'], 404);
        }

        $lama = $kategori->only(self::KOLOM_LOG);
        $kategori->delete();

        $this->catatLog($request, 'hapus_kategori', $id, "Kategori {$lama['name']} dihapus", $lama, null);

        return response()->json(['message' => 'Kategori berhasil dihapus']);
    }

    private function validasi(Request $request): array
    {
        return $request->validate([
            'name'    => 'required|string|max:150',
            'tagline' => 'nullable|string|max:255',
            'foto'    => 'nullable|string|max:255',
        ]);
    }
}

