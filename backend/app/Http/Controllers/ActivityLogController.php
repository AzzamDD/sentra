<?php

namespace App\Http\Controllers;
use App\Models\ActivityLog;
use App\Models\Pengguna;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ActivityLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'      => 'nullable|string|max:100',
            'model'       => 'nullable|string|max:50',
            'aksi'        => 'nullable|string|max:80',
            'pengguna_id' => 'nullable|integer',
            'dari'        => 'nullable|date',
            'sampai'      => 'nullable|date|after_or_equal:dari',
            'per_page'    => 'nullable|integer|min:1|max:100',
        ]);

        $query = ActivityLog::query()
            ->with('pengguna:id,nama')
            ->when($request->filled('model'), fn($q) => $q->where('model', $request->model))
            ->when($request->filled('aksi'), fn($q) => $q->where('aksi', $request->aksi))
            ->when($request->filled('pengguna_id'), fn($q) => $q->where('pengguna_id', $request->pengguna_id))
            ->when($request->filled('dari'), fn($q) => $q->where('created_at', '>=', Carbon::parse($request->dari)->startOfDay()))
            ->when($request->filled('sampai'), fn($q) => $q->where('created_at', '<=', Carbon::parse($request->sampai)->endOfDay()))
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($request->filled('search')) {
            $kata = '%' . addcslashes(trim($request->search), '%_\\') . '%';

            $query->where(fn($q) => $q
                ->where('deskripsi', 'ilike', $kata)
                ->orWhereHas('pengguna', fn($p) => $p->where('nama', 'ilike', $kata)));
        }

        return response()->json($query->paginate((int) $request->get('per_page', 20)));
    }

    public function opsi(): JsonResponse
    {
        return response()->json([
            'model'    => ActivityLog::query()->distinct()->orderBy('model')->pluck('model'),
            'aksi'     => ActivityLog::query()->distinct()->orderBy('aksi')->pluck('aksi'),
            'pengguna' => Pengguna::query()
                ->whereIn('id', ActivityLog::query()->whereNotNull('pengguna_id')->select('pengguna_id')->distinct())
                ->orderBy('nama')
                ->get(['id', 'nama']),
        ]);
    }
}



