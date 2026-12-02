<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Pengguna;
use App\Models\Role;
use App\Models\Toko;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

class TokoController extends Controller
{
    private const KOLOM_LOG = ['nama', 'alamat', 'no_hp', 'foto', 'operator_id', 'gudang_id'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'   => 'nullable|string|max:100',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $tokoIds = $request->user()->tokoIds();

        $query = Toko::query()
            ->withCount('stokToko')
            ->with(['operator:id,nama,foto,no_hp', 'gudang:id,nama'])
            ->when($tokoIds !== null, fn ($q) => $q->whereIn('id', $tokoIds))
            ->orderBy('nama');

        if ($request->filled('search')) {
            $kata = '%' . addcslashes(trim($request->search), '%_\\') . '%';

            $query->where(fn ($q) => $q->where('nama', 'ilike', $kata)->orWhere('alamat', 'ilike', $kata));
        }

        return response()->json($query->paginate((int) $request->get('per_page', 15)));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $toko = Toko::withCount('stokToko')
            ->with(['operator:id,nama,foto,no_hp', 'gudang:id,nama'])
            ->find($id);

        if (! $toko) {
            return response()->json(['message' => 'Toko tidak ditemukan'], 404);
        }

        if (! $this->boleh($request, $id)) {
            return $this->tolak();
        }

        return response()->json($toko);
    }

    public function operatorOptions(Request $request): JsonResponse
    {
        $request->validate(['toko_id' => 'nullable|integer']);

        $operatorSaatIni = $request->filled('toko_id')
            ? Toko::whereKey($request->toko_id)->value('operator_id')
            : null;

        $data = Pengguna::query()
            ->whereHas('role', fn ($r) => $r->where('nama', 'kasir'))
            ->where(fn ($q) => $q
                ->whereDoesntHave('toko')
                ->when($operatorSaatIni, fn ($w) => $w->orWhere('id', $operatorSaatIni)))
            ->orderBy('nama')
            ->get(['id', 'nama', 'email', 'foto', 'no_hp']);

        return response()->json($data);
    }

    public function store(Request $request): JsonResponse
    {
        $toko = Toko::create($request->validate($this->aturan(), $this->pesan()));

        $this->catat($request, 'tambah_toko', $toko->id, "Toko {$toko->nama} dibuat", null, $toko->only(self::KOLOM_LOG));
        self::bersihkanCache();

        return response()->json($toko->load(['operator:id,nama,foto,no_hp', 'gudang:id,nama']), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $toko = Toko::find($id);

        if (! $toko) {
            return response()->json(['message' => 'Toko tidak ditemukan'], 404);
        }

        $validated = $request->validate($this->aturan($id), $this->pesan());

        $lama = $toko->only(self::KOLOM_LOG);
        $toko->update($validated);

        $this->catat($request, 'ubah_toko', $toko->id, "Toko {$toko->nama} diubah", $lama, $toko->only(self::KOLOM_LOG));
        self::bersihkanCache();

        return response()->json($toko->load(['operator:id,nama,foto,no_hp', 'gudang:id,nama']));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $toko = Toko::find($id);

        if (! $toko) {
            return response()->json(['message' => 'Toko tidak ditemukan'], 404);
        }

        if ($toko->transaksi()->exists()) {
            return response()->json(['message' => 'Toko ini sudah punya transaksi, tidak bisa dihapus.'], 422);
        }

        if ($toko->stokToko()->where('stok', '>', 0)->exists()) {
            return response()->json(['message' => 'Toko masih punya stok. Hapus produknya dulu supaya stok kembali ke gudang.'], 422);
        }

        $lama = $toko->only(self::KOLOM_LOG);

        try {
            $toko->delete();
        } catch (QueryException $e) {
            // 23503 = masih dipakai tabel lain
            if ($e->getCode() === '23503') {
                return response()->json(['message' => 'Toko masih dipakai data lain, tidak bisa dihapus.'], 422);
            }

            throw $e;
        }

        $this->catat($request, 'hapus_toko', $id, "Toko {$lama['nama']} dihapus", $lama, null);
        self::bersihkanCache();

        return response()->json(['message' => 'Toko berhasil dihapus']);
    }

    public function performance(Request $request): JsonResponse
    {
        $tokoIds = $request->user()->tokoIds();

        $data = Toko::query()
            ->when($tokoIds !== null, fn ($q) => $q->whereIn('id', $tokoIds))
            ->withCount('transaksi as total_transaksi')
            ->withSum('transaksi as total_revenue', 'total_bayar')
            ->orderByRaw('total_revenue DESC NULLS LAST')
            ->limit(100)
            ->get()
            ->map(fn ($t) => [
                'toko_id'         => $t->id,
                'nama'            => $t->nama,
                'total_transaksi' => (int) $t->total_transaksi,
                'total_revenue'   => (int) ($t->total_revenue ?? 0),
            ]);

        return response()->json($data);
    }

    public static function bersihkanCache(): void
    {
        try {
            foreach (Cache::get('dashboard_summary_keys', []) as $key) {
                Cache::forget($key);
            }
            Cache::forget('dashboard_summary_keys');
        } catch (\Throwable $e) {
            //
        }
    }

    private function aturan(?int $id = null): array
    {
        $kasirRoleId = Role::where('nama', 'kasir')->value('id');

        return [
            'nama'        => 'required|string|max:150',
            'alamat'      => 'nullable|string|max:500',
            'foto'        => 'nullable|string|max:500',
            'no_hp'       => 'nullable|string|max:30',
            'gudang_id'   => 'required|integer|exists:gudang,id',
            'operator_id' => [
                'nullable',
                'integer',
                Rule::exists('pengguna', 'id')->where('role_id', $kasirRoleId),
                Rule::unique('toko', 'operator_id')->ignore($id),
            ],
        ];
    }

    private function pesan(): array
    {
        return [
            'operator_id.exists' => 'Operator harus akun dengan role kasir.',
            'operator_id.unique' => 'Kasir ini sudah memegang toko lain.',
        ];
    }

    private function boleh(Request $request, int $tokoId): bool
    {
        $ids = $request->user()->tokoIds();

        return $ids === null || in_array($tokoId, $ids, true);
    }

    private function tolak(): JsonResponse
    {
        return response()->json(['message' => 'Anda tidak punya akses ke toko ini.'], 403);
    }

    private function catat(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => 'Toko',
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}