<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Produk;
use App\Models\StokToko;
use App\Models\Toko;
use App\Models\Transaksi;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;


class TransaksiController extends Controller
{
    private const RELASI = ['detailTransaksi.produk:id,nama', 'toko:id,nama', 'pengguna:id,nama'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'   => 'nullable|string|max:100',
            'toko_id'  => 'nullable|integer',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $tokoIds = $request->user()->tokoIds();

        $query = Transaksi::query()
            ->with(self::RELASI)
            ->when($tokoIds !== null, fn ($q) => $q->whereIn('toko_id', $tokoIds))
            ->when($tokoIds === null && $request->filled('toko_id'), fn ($q) => $q->where('toko_id', $request->toko_id))
            ->orderByDesc('id');

        if ($request->filled('search')) {
            $search = trim($request->search);
            $kata = '%' . addcslashes($search, '%_\\') . '%';

            $query->where(function ($q) use ($search, $kata) {
                $q->where('nama_pelanggan', 'ilike', $kata)
                    ->orWhere('no_hp', 'ilike', $kata)
                    ->orWhereHas('toko', fn ($t) => $t->where('nama', 'ilike', $kata));

                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search);
                }
            });
        }

        return response()->json($query->paginate((int) $request->get('per_page', 15)));
    }

    public function produkTersedia(Request $request): JsonResponse
    {
        $tokoId = $this->tentukanToko($request);

        $produk = StokToko::where('toko_id', $tokoId)
            ->where('stok', '>', 0)
            ->with('produk:id,nama,harga')
            ->get()
            ->map(fn ($s) => [
                'id'    => $s->produk->id,
                'nama'  => $s->produk->nama,
                'harga' => (int) $s->produk->harga,
                'stok'  => (int) $s->stok,
            ])
            ->sortBy('nama')
            ->values();

        return response()->json([
            'ppn_persen' => Transaksi::PPN_PERSEN,
            'produk'     => $produk,
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $transaksi = Transaksi::with(self::RELASI)->find($id);

        if (! $transaksi) {
            return response()->json(['message' => 'Transaksi tidak ditemukan'], 404);
        }

        $ids = $request->user()->tokoIds();

        if ($ids !== null && ! in_array($transaksi->toko_id, $ids, true)) {
            return response()->json(['message' => 'Anda tidak punya akses ke transaksi ini.'], 403);
        }

        return response()->json($transaksi);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'nama_pelanggan'    => 'nullable|string|max:255',
            'no_hp'             => 'nullable|string|max:20',
            'items'             => 'required|array|min:1|max:100',
            'items.*.produk_id' => 'required|integer|distinct|exists:produk,id',
            'items.*.jumlah'    => 'required|integer|min:1|max:100000',
        ]);

        $tokoId = $this->tentukanToko($request);
        $items = collect($data['items'])->sortBy('produk_id')->values();

        $transaksi = DB::transaction(function () use ($request, $data, $items, $tokoId) {
            $ids = $items->pluck('produk_id');

            $produk = Produk::whereIn('id', $ids)->get()->keyBy('id');

            $stok = StokToko::where('toko_id', $tokoId)
                ->whereIn('produk_id', $ids)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('produk_id');

            $subTotal = 0;
            $detail = [];

            foreach ($items as $item) {
                $p = $produk[$item['produk_id']];
                $s = $stok->get($item['produk_id']);

                if (! $s) {
                    throw ValidationException::withMessages([
                        'items' => "Produk '{$p->nama}' tidak ada di stok toko ini.",
                    ]);
                }

                if ($s->stok < $item['jumlah']) {
                    throw ValidationException::withMessages([
                        'items' => "Stok '{$p->nama}' tidak cukup. Sisa: {$s->stok}.",
                    ]);
                }

                $harga = (int) $p->harga;
                $sub = $harga * $item['jumlah'];
                $subTotal += $sub;

                $s->decrement('stok', $item['jumlah']);

                $detail[] = [
                    'produk_id' => $p->id,
                    'jumlah'    => $item['jumlah'],
                    'harga'     => $harga,
                    'sub_total' => $sub,
                ];
            }

            $pajak = intdiv($subTotal * Transaksi::PPN_PERSEN + 50, 100);

            $transaksi = Transaksi::create([
                'nama_pelanggan' => $data['nama_pelanggan'] ?? null,
                'no_hp'          => $data['no_hp'] ?? null,
                'sub_total'      => $subTotal,
                'pajak'          => $pajak,
                'total_bayar'    => $subTotal + $pajak,
                'toko_id'        => $tokoId,
                'pengguna_id'    => $request->user()->id,
            ]);

            $transaksi->detailTransaksi()->createMany($detail);

            $this->catat(
                $request,
                'tambah_transaksi',
                $transaksi->id,
                "Transaksi #{$transaksi->id} total {$transaksi->total_bayar}",
                null,
                $transaksi->only(['toko_id', 'sub_total', 'pajak', 'total_bayar'])
            );

            return $transaksi;
        });

        TokoController::bersihkanCache();

        return response()->json($transaksi->load(self::RELASI), 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $hasil = DB::transaction(function () use ($request, $id) {
            $transaksi = Transaksi::with('detailTransaksi')->lockForUpdate()->find($id);

            if (! $transaksi) {
                return response()->json(['message' => 'Transaksi tidak ditemukan'], 404);
            }

            $detail = $transaksi->detailTransaksi->sortBy('produk_id');

            $stok = StokToko::where('toko_id', $transaksi->toko_id)
                ->whereIn('produk_id', $detail->pluck('produk_id'))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('produk_id');

            $gudangId = Toko::whereKey($transaksi->toko_id)->value('gudang_id');

            foreach ($detail as $d) {
                $s = $stok->get($d->produk_id);

                if ($s) {
                    $s->increment('stok', $d->jumlah);
                } else {
                    StokToko::create([
                        'toko_id'   => $transaksi->toko_id,
                        'produk_id' => $d->produk_id,
                        'stok'      => $d->jumlah,
                        'gudang_id' => $gudangId,
                    ]);
                }
            }

            $lama = $transaksi->only(['toko_id', 'sub_total', 'pajak', 'total_bayar']);

            $transaksi->detailTransaksi()->delete();
            $transaksi->delete();

            $this->catat($request, 'hapus_transaksi', $id, "Transaksi #{$id} dibatalkan, stok dikembalikan", $lama, null);

            return response()->json(['message' => 'Transaksi dibatalkan, stok dikembalikan ke toko.']);
        });

        TokoController::bersihkanCache();

        return $hasil;
    }

    private function tentukanToko(Request $request): int
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            return (int) $request->validate(['toko_id' => 'required|integer|exists:toko,id'])['toko_id'];
        }

        $toko = $user->toko;

        if (! $toko) {
            abort(403, 'Akun ini belum ditugaskan ke toko manapun. Hubungi admin.');
        }

        return $toko->id;
    }
    private function catat(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => 'Transaksi',
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}