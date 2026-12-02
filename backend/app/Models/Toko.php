<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Toko extends Model
{
    protected $table = 'toko';

    protected $fillable = [
        'nama',
        'alamat',
        'foto',
        'no_hp',
        'operator_id',
        'gudang_id',
    ];

    public function stokToko(): HasMany
    {
        return $this->hasMany(StokToko::class, 'toko_id');
    }

    public function operator(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'operator_id');
    }

    public function gudang(): BelongsTo
    {
        return $this->belongsTo(Gudang::class, 'gudang_id');
    }

    public function transaksi(): HasMany
    {
        return $this->hasMany(Transaksi::class, 'toko_id');
    }
}