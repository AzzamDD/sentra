<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;
class UploadController extends Controller
{
    public function image(Request $request)
    {
        $validated = $request->validate([
            'image'  => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp,gif', 'max:2048'],
            'folder' => ['nullable', 'string', 'max:100'],
        ]);
        try {
            $supabaseUrl = rtrim((string) config('services.supabase.url'), '/');
            $serviceKey  = (string) config('services.supabase.service_role_key');
            $bucket      = (string) config('services.supabase.bucket');
            if ($supabaseUrl === '' || $serviceKey === '' || $bucket === '') {
                throw new \RuntimeException('Konfigurasi Supabase belum lengkap di .env.');
            }
            $file = $request->file('image');
            $folder = preg_replace('/[^A-Za-z0-9_\/-]/', '', $validated['folder'] ?? 'umum');
            $folder = trim($folder ?: 'umum', '/');
            $storagePath = $folder . '/' . Str::uuid()->toString() . '.' . $file->extension();
            $uploadUrl = $supabaseUrl . '/storage/v1/object/' . rawurlencode($bucket) . '/' . $storagePath;
            $response = Http::timeout(60)
                ->withHeaders([
                    'apikey'        => $serviceKey,
                    'Authorization' => 'Bearer ' . $serviceKey,
                    'x-upsert'      => 'false',
                ])
                ->withBody(file_get_contents($file->getRealPath()), $file->getMimeType())
                ->post($uploadUrl);

            if (! $response->successful()) {
                Log::error('Supabase Storage upload gagal', [
                    'status' => $response->status(),
                    'body'   => $response->body(),
                    'path'   => $storagePath,
                ]);

                return response()->json(['message' => 'Gagal upload ke Supabase Storage.'], 500);
            }

            return response()->json([
                'message' => 'Foto berhasil diupload.',
                'url'     => $supabaseUrl . '/storage/v1/object/public/' . rawurlencode($bucket) . '/' . $storagePath,
                'path'    => $storagePath,
            ], 201);
        } catch (Throwable $e) {
            Log::error('Upload image exception', ['message' => $e->getMessage()]);

            return response()->json([
                'message' => 'Terjadi kesalahan saat upload foto.',
                'error'   => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}