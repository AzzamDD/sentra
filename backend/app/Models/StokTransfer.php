<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class StokTransfer extends Model
{
    protected $table = 'stok_transfer';
    const UPDATED_AT = null; 
    public $timestamps = true;
    protected $fillable = [
        'produk_id',
        'gudang_asal_id',
        'gudang_tujuan_id',
        'jumlah',
        'catatan',
        'user_id',
    ];
    public function produk()
    {
        return $this->belongsTo(Produk::class);
    }
    public function gudangAsal()
    {
        return $this->belongsTo(Gudang::class, 'gudang_asal_id');
    }
    public function gudangTujuan()
    {
        return $this->belongsTo(Gudang::class, 'gudang_tujuan_id');
    }
    public function user()
    {
        return $this->belongsTo(Pengguna::class, 'user_id');
    }
}
