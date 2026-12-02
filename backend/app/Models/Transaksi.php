<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
class Transaksi extends Model
{
    public const PPN_PERSEN = 11;
    protected $table = 'transaksi';
    const UPDATED_AT = null;
    protected $fillable = [
        'nama_pelanggan',
        'no_hp',
        'sub_total',
        'pajak',
        'total_bayar',
        'toko_id',
        'pengguna_id',
    ];
    public function detailTransaksi(): HasMany
    {
        return $this->hasMany(DetailTransaksi::class, 'transaksi_id');
    }

    public function toko(): BelongsTo
    {
        return $this->belongsTo(Toko::class, 'toko_id');
    }

    public function pengguna(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'pengguna_id');
    }
}

