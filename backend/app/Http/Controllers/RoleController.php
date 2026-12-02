<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Role;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RoleController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Role::withCount('pengguna as total_users')->orderBy('nama')->get());
    }

    public function show(int $id): JsonResponse
    {
        $role = Role::withCount('pengguna as total_users')->find($id);

        if (! $role) {
            return response()->json(['message' => 'Role tidak ditemukan'], 404);
        }

        return response()->json($role);
    }

    public function store(Request $request): JsonResponse
    {
        $role = Role::create($this->validasi($request));

        $this->catat($request, 'tambah_role', $role->id, "Role {$role->nama} dibuat", null, $role->only('nama'));

        return response()->json($role->loadCount('pengguna as total_users'), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $role = Role::find($id);

        if (! $role) {
            return response()->json(['message' => 'Role tidak ditemukan'], 404);
        }

        if ($role->terkunci) {
            return response()->json(['message' => "Role bawaan \"{$role->nama}\" tidak boleh diganti namanya."], 422);
        }

        $validated = $this->validasi($request, $id);

        $lama = $role->only('nama');
        $role->update($validated);

        $this->catat($request, 'ubah_role', $role->id, "Role {$lama['nama']} diganti jadi {$role->nama}", $lama, $role->only('nama'));

        return response()->json($role->loadCount('pengguna as total_users'));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $role = Role::find($id);

        if (! $role) {
            return response()->json(['message' => 'Role tidak ditemukan'], 404);
        }

        if ($role->terkunci) {
            return response()->json(['message' => "Role bawaan \"{$role->nama}\" tidak boleh dihapus."], 422);
        }

        if ($role->pengguna()->exists()) {
            return response()->json(['message' => 'Role tidak bisa dihapus karena masih dipakai oleh user.'], 422);
        }

        $lama = $role->only('nama');

        try {
            $role->delete();
        } catch (QueryException $e) {
            if ($e->getCode() === '23503') {
                return response()->json(['message' => 'Role tidak bisa dihapus karena masih dipakai oleh user.'], 422);
            }
            throw $e;
        }

        $this->catat($request, 'hapus_role', $id, "Role {$lama['nama']} dihapus", $lama, null);

        return response()->json(['message' => 'Role berhasil dihapus']);
    }

    private function validasi(Request $request, ?int $id = null): array
    {
        $request->merge(['nama' => mb_strtolower(trim((string) $request->input('nama')))]);

        return $request->validate(
            ['nama' => ['required', 'string', 'max:255', Rule::unique('role', 'nama')->ignore($id)]],
            [
                'nama.required' => 'Nama role wajib diisi.',
                'nama.unique'   => 'Nama role ini sudah dipakai.',
            ]
        );
    }

    private function catat(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => 'Role',
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}

