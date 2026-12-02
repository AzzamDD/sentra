<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Laravel\Sanctum\HasApiTokens;

class Pengguna extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'pengguna';
    public $timestamps = false;
    protected $fillable = [
        'nama',
        'email',
        'password',
        'foto',
        'no_hp',
        'role_id',
    ];

    protected $hidden = [
        'password',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function toko(): HasOne
    {
        return $this->hasOne(Toko::class, 'operator_id');
    }

    public function tokoIds(): ?array
    {
        if ($this->isAdmin()) {
            return null;
        }

        return Toko::where('operator_id', $this->id)->pluck('id')->all();
    }

    public function isAdmin(): bool
    {
        return $this->role?->nama === 'admin';
    }

    public function gudangIds(): ?array
    {
        if ($this->isAdmin()) {
            return null;
        }
        return Toko::where('operator_id', $this->id)
            ->pluck('gudang_id')
            ->filter()
            ->unique()
            ->values()
            ->all();
    }
}
