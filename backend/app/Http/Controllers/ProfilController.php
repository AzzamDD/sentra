<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProfilController extends Controller
{
    private const KOLOM_LOG = ['nama', 'email', 'no_hp', 'foto'];

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);

        $data = $request->validate([
            'nama'  => 'required|string|max:150',
            'email' => ['required', 'email', 'max:255', Rule::unique('pengguna', 'email')->ignore($user->id)],
            'no_hp' => 'nullable|string|max:30',
            'foto'  => 'nullable|url:http,https|max:500',
        ], [
            'email.unique' => 'Email ini sudah dipakai.',
            'foto.url'     => 'Foto harus berupa alamat gambar yang valid.',
        ]);

        $lama = $user->only(self::KOLOM_LOG);
        $user->update($data);

        $this->catatLog($request, 'ubah_profil', $user->id, 'Profil diubah', $lama, $user->only(self::KOLOM_LOG));

        return response()->json([
            'message' => 'Profil diperbarui',
            'user'    => $user->load('role:id,nama'),
        ]);
    }

    public function password(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'old_password' => 'required|string',
            'new_password' => 'required|string|min:8|confirmed|different:old_password',
        ], [
            'new_password.min'       => 'Password baru minimal 8 karakter.',
            'new_password.confirmed' => 'Konfirmasi password tidak sama.',
            'new_password.different' => 'Password baru harus berbeda dari password lama.',
        ]);

        if (! Hash::check($data['old_password'], $user->password)) {
            throw ValidationException::withMessages(['old_password' => 'Password lama salah.']);
        }
        $user->password = $data['new_password']; 
        $user->save();
        $user->tokens()->where('id', '!=', $request->user()->currentAccessToken()->id)->delete();
        $this->catatLog($request, 'ganti_password', $user->id, 'Password diganti', null, null);
        return response()->json(['message' => 'Password berhasil diganti']);
    }
}


