<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Role extends Model
{
    public const TERKUNCI = ['admin', 'kasir'];

    protected $table = 'role';

    public $timestamps = false;

    protected $fillable = [
        'nama',
    ];

    protected $appends = ['terkunci'];

    public function pengguna(): HasMany
    {
        return $this->hasMany(Pengguna::class, 'role_id');
    }

    public function getTerkunciAttribute(): bool
    {
        return in_array($this->nama, self::TERKUNCI, true);
    }
}




