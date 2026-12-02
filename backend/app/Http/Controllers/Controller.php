<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

abstract class Controller
{
    protected function catatLog(Request $request, string $aksi, int $modelId, ?string $deskripsi, ?array $lama, ?array $baru): void
    {
        ActivityLog::create([
            'pengguna_id' => $request->user()->id,
            'aksi'        => $aksi,
            'model'       => Str::beforeLast(class_basename($this), 'Controller'),
            'model_id'    => $modelId,
            'deskripsi'   => $deskripsi,
            'data_lama'   => $lama,
            'data_baru'   => $baru,
        ]);
    }
}
