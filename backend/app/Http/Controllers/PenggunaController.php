<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Pengguna;
use App\Models\Role;
use App\Models\Toko;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PenggunaController extends Controller
{
    private const KOLOM_LOG = ['nama', 'email', 'no_hp', 'foto', 'role_id'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'   => 'nullable|string|max:100',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $query = Pengguna::query()
            ->with(['role:id,nama', 'toko:id,nama'])
            ->orderBy('nama');

        if ($request->filled('search')) {
            $kata = '%' . addcslashes(trim($request->search), '%_\\') . '%';

            $query->where(fn ($q) => $q
                ->where('nama', 'ilike', $kata)
                ->orWhere('email', 'ilike', $kata)
                ->orWhere('no_hp', 'ilike', $kata)
                ->orWhereHas('role', fn ($r) => $r->where('nama', 'ilike', $kata))
                ->orWhereHas('toko', fn ($t) => $t->where('nama', 'ilike', $kata)));
        }

        return response()->json($query->paginate((int) $request->get('per_page', 15)));
    }

    public function tokoOptions(Request $request): JsonResponse
    {
        $request->validate(['pengguna_id' => 'nullable|integer']);

        $data = Toko::query()
            ->where(fn ($q) => $q
                ->whereNull('operator_id')
                ->when($request->filled('pengguna_id'), fn ($w) => $w->orWhere('operator_id', $request->pengguna_id)))
            ->orderBy('nama')
            ->get(['id', 'nama']);

        return response()->json($data);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validasi($request);

        $pengguna = DB::transaction(function () use ($request, $data) {
            $pengguna = Pengguna::create(Arr::only($data, ['nama', 'email', 'no_hp', 'foto', 'role_id', 'password']));

            $this->pasangToko($pengguna, $data['toko_id'] ?? null);

            $this->catat(
                $request,
                'tambah_pengguna',
                $pengguna->id,
                "Akun {$pengguna->email} dibuat",
                null,
                $pengguna->only(self::KOLOM_LOG) + ['toko_id' => $data['toko_id'] ?? null]
            );

            return $pengguna;
        });

        TokoController::bersihkanCache();

        return response()->json($pengguna->load(['role:id,nama', 'toko:id,nama']), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $pengguna = Pengguna::find($id);

        if (! $pengguna) {
            return response()->json(['message' => 'Pengguna tidak ditemukan'], 404);
        }

        $data = $this->validasi($request, $pengguna);
        $diriSendiri = $pengguna->id === $request->user()->id;
        $roleBerubah = (int) $data['role_id'] !== (int) $pengguna->role_id;
        $passwordBerubah = ! empty($data['password']);

        if ($diriSendiri && $roleBerubah) {
            return response()->json(['message' => 'Role akun sendiri tidak boleh diubah.'], 422);
        }

        $lama = $pengguna->only(self::KOLOM_LOG) + ['toko_id' => $pengguna->toko?->id];

        DB::transaction(function () use ($request, $pengguna, $data, $passwordBerubah, $lama) {
            $pengguna->fill(Arr::only($data, ['nama', 'email', 'no_hp', 'foto', 'role_id']));

            if ($passwordBerubah) {
                $pengguna->password = $data['password']; // di-hash otomatis oleh cast
            }

            $pengguna->save();
            $this->pasangToko($pengguna, $data['toko_id'] ?? null);

            $this->catat(
                $request,
                'ubah_pengguna',
                $pengguna->id,
                "Akun {$pengguna->email} diubah",
                $lama,
                $pengguna->only(self::KOLOM_LOG) + ['toko_id' => $data['toko_id'] ?? null]
            );
        });

        if (($roleBerubah || $passwordBerubah) && ! $diriSendiri) {
            $pengguna->tokens()->delete();
        }

        TokoController::bersihkanCache();

        return response()->json($pengguna->load(['role:id,nama', 'toko:id,nama']));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $pengguna = Pengguna::with('role')->find($id);

        if (! $pengguna) {
            return response()->json(['message' => 'Pengguna tidak ditemukan'], 404);
        }

        if ($pengguna->id === $request->user()->id) {
            return response()->json(['message' => 'Tidak bisa menghapus akun sendiri.'], 422);
        }

        $jumlahAdmin = Pengguna::whereHas('role', fn ($r) => $r->where('nama', 'admin'))->count();

        if ($pengguna->isAdmin() && $jumlahAdmin <= 1) {
            return response()->json(['message' => 'Admin terakhir tidak boleh dihapus.'], 422);
        }

        $lama = $pengguna->only(self::KOLOM_LOG);

        try {
            DB::transaction(function () use ($request, $pengguna, $id, $lama) {
                Toko::where('operator_id', $id)->update(['operator_id' => null]);
                $pengguna->tokens()->delete();
                $pengguna->delete();

                $this->catat($request, 'hapus_pengguna', $id, "Akun {$lama['email']} dihapus", $lama, null);
            });
        } catch (QueryException $e) {
            if ($e->getCode() === '23503') {
                return response()->json(['message' => 'Akun masih dipakai data lain, tidak bisa dihapus.'], 422);
            }

            throw $e;
        }

        TokoController::bersihkanCache();

        return response()->json(['message' => 'Pengguna berhasil dihapus']);
    }

    private function validasi(Request $request, ?Pengguna $target = null): array
    {
        $id = $target?->id;

        $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);

        $data = $request->validate([
            'nama'     => 'required|string|max:150',
            'email'    => ['required', 'email', 'max:255', Rule::unique('pengguna', 'email')->ignore($id)],
            'no_hp'    => 'nullable|string|max:30',
            'foto'     => 'nullable|string|max:500',
            'role_id'  => 'required|integer|exists:role,id',
            'toko_id'  => 'nullable|integer|exists:toko,id',
            'password' => [$id ? 'nullable' : 'required', 'string', 'min:8', 'confirmed'],
        ], [
            'email.unique'       => 'Email ini sudah dipakai.',
            'password.min'       => 'Password minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi password tidak sama.',
        ]);

        if (! empty($data['toko_id'])) {
            if (Role::find($data['role_id'])->nama !== 'kasir') {
                throw ValidationException::withMessages(['toko_id' => 'Hanya akun kasir yang bisa dihubungkan ke toko.']);
            }

            $dipakai = Toko::whereKey($data['toko_id'])
                ->whereNotNull('operator_id')
                ->when($id, fn ($q) => $q->where('operator_id', '!=', $id))
                ->exists();

            if ($dipakai) {
                throw ValidationException::withMessages(['toko_id' => 'Toko ini sudah dipegang kasir lain.']);
            }
        }

        return $data;
    }

    private function pasangToko(Pengguna $pengguna, ?int $tokoId): void
    {
        Toko::where('operator_id', $pengguna->id)
            ->when($tokoId, fn ($q) => $q->where('id', '!=', $tokoId))
            ->update(['operator_id' => null]);

        if ($tokoId) {
            Toko::whereKey($tokoId)->update(['operator_id' => $pengguna->id]);
        }
    }

    private function catat(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => 'Pengguna',
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}

