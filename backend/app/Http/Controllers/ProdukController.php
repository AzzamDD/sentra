<?php

namespace App\Http\Controllers;

use App\Models\DetailTransaksi;
use App\Models\Produk;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class ProdukController extends Controller
{
    public function index(Request $request)
    {
        $request->validate([
            'per_page'    => 'nullable|integer|min:1|max:100',
            'kategori_id' => 'nullable|integer',
            'search'      => 'nullable|string|max:100',
            'sort'        => 'nullable|in:terbaru,harga_asc,harga_desc,nama_asc',
        ]);

        $query = Produk::query()
            ->select(
                'id',
                'nama',
                'thumbnail',
                'deskripsi',
                'harga',
                'kategori_id',
                'is_popular'
            )
            ->with('kategori:id,name');

        if ($request->filled('search')) {
            $keyword = '%' . addcslashes(
                trim($request->input('search')),
                '%_\\'
            ) . '%';

            $query->where(function ($q) use ($keyword) {
                $q->where('nama', 'ilike', $keyword)
                    ->orWhereHas('kategori', function ($k) use ($keyword) {
                        $k->where('name', 'ilike', $keyword);
                    });
            });
        }

        if ($request->filled('kategori_id')) {
            $query->where('kategori_id', $request->kategori_id);
        }

        match ($request->get('sort', 'terbaru')) {
            'harga_asc'  => $query->orderBy('harga'),
            'harga_desc' => $query->orderByDesc('harga'),
            'nama_asc'   => $query->orderBy('nama'),
            default      => $query,
        };

        $query->orderByDesc('id');

        return response()->json(
            $query->paginate((int) $request->get('per_page', 15))
        );
    }

    public function show($id)
    {
        return response()->json(
            Produk::with('kategori:id,name')->findOrFail($id)
        );
    }

    public function store(Request $request)
    {
        $produk = Produk::create(
            $request->validate($this->rules())
        );

        $this->bersihkanCache();

        return response()->json(
            $produk->load('kategori:id,name'),
            201
        );
    }

    public function update(Request $request, $id)
    {
        $produk = Produk::findOrFail($id);

        $produk->update(
            $request->validate($this->rules())
        );

        $this->bersihkanCache();

        return response()->json(
            $produk->load('kategori:id,name')
        );
    }

    public function destroy($id)
    {
        $produk = Produk::findOrFail($id);

        $pesan = "Produk \"{$produk->nama}\" tidak bisa dihapus karena sudah pernah terjual. Riwayat transaksi harus tetap utuh.";

        if (DetailTransaksi::where('produk_id', $produk->id)->exists()) {
            return response()->json([
                'message' => $pesan,
            ], 422);
        }

        try {
            $produk->delete();
        } catch (QueryException $e) {
            if ($e->getCode() === '23503') {
                if (DetailTransaksi::where('produk_id', $produk->id)->exists()) {
                    return response()->json([
                        'message' => $pesan,
                    ], 422);
                }
            }

            throw $e;
        }

        $this->bersihkanCache();

        return response()->json([
            'message' => 'Produk berhasil dihapus',
        ]);
    }

    private function rules(): array
    {
        return [
            'nama'        => 'required|string|max:150',
            'harga'       => 'required|integer|min:1|max:2000000000',
            'kategori_id' => 'required|integer|exists:kategori,id',
            'is_popular'  => 'boolean',
            'deskripsi'   => 'nullable|string',
            'thumbnail'   => 'nullable|url|max:255',
        ];
    }

    private function bersihkanCache(): void
    {
        try {
            Cache::forget('kategori_list');

            foreach (Cache::get('dashboard_summary_keys', []) as $key) {
                Cache::forget($key);
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
