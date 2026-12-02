<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\TokoController;
use App\Http\Controllers\StokTokoController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\KategoriController;
use App\Http\Controllers\ProdukController;
use App\Http\Controllers\GudangController;
use App\Http\Controllers\StokGudangController;
use App\Http\Controllers\TransaksiController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\PenggunaController;
use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\ProfilController;

use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::get('/toko', [TokoController::class, 'index']);
    Route::get('/toko/{id}', [TokoController::class, 'show']);
    Route::post('/upload/image', [UploadController::class, 'image']);

    Route::get('/dashboard/summary', [DashboardController::class, 'summary']);

    Route::get('/kategori', [KategoriController::class, 'index']);
    Route::get('/kategori/{id}', [KategoriController::class, 'show']);

    Route::get('/produk', [ProdukController::class, 'index']);
    Route::get('/produk/{id}', [ProdukController::class, 'show']);

    Route::get('/gudang', [GudangController::class, 'index']);
    Route::get('/gudang/{id}', [GudangController::class, 'show']);
    Route::get('/stok-gudang', [StokGudangController::class, 'index']);
    Route::get('/stok-transfer', [StokGudangController::class, 'transferHistory']);

    Route::get('/toko', [TokoController::class, 'index']);
    Route::get('/toko/performance', [TokoController::class, 'performance']);
    Route::get('/toko/operator-options', [TokoController::class, 'operatorOptions'])->middleware('role:admin');
    Route::get('/toko/{id}', [TokoController::class, 'show']);
    Route::get('/stok-toko', [StokTokoController::class, 'index']);

    Route::get('/transaksi', [TransaksiController::class, 'index']);
    Route::get('/transaksi/produk-tersedia', [TransaksiController::class, 'produkTersedia']);
    Route::get('/transaksi/{id}', [TransaksiController::class, 'show']);
    Route::post('/transaksi', [TransaksiController::class, 'store']);

    Route::put('/profile', [ProfilController::class, 'update']);
    Route::put('/password', [ProfilController::class, 'password'])->middleware('throttle:10,1');


    Route::middleware('role:admin')->group(function () {
        Route::get('/role', fn() => \App\Models\Role::all());

        Route::post('/kategori', [KategoriController::class, 'store']);
        Route::put('/kategori/{id}', [KategoriController::class, 'update']);
        Route::delete('/kategori/{id}', [KategoriController::class, 'destroy']);

        Route::post('/produk', [ProdukController::class, 'store']);
        Route::put('/produk/{id}', [ProdukController::class, 'update']);
        Route::delete('/produk/{id}', [ProdukController::class, 'destroy']);

        Route::post('/gudang', [GudangController::class, 'store']);
        Route::put('/gudang/{id}', [GudangController::class, 'update']);
        Route::delete('/gudang/{id}', [GudangController::class, 'destroy']);
        Route::post('/stok-gudang', [StokGudangController::class, 'store']);
        Route::post('/stok-gudang/transfer', [StokGudangController::class, 'transfer']);
        Route::put('/stok-gudang/{id}', [StokGudangController::class, 'update']);
        Route::delete('/stok-gudang/{id}', [StokGudangController::class, 'destroy']);


        Route::post('/toko', [TokoController::class, 'store']);
        Route::put('/toko/{id}', [TokoController::class, 'update']);
        Route::delete('/toko/{id}', [TokoController::class, 'destroy']);
        Route::post('/stok-toko/transfer', [StokTokoController::class, 'transfer']);
        Route::delete('/stok-toko/{id}', [StokTokoController::class, 'destroy']);

        Route::delete('/transaksi/{id}', [TransaksiController::class, 'destroy']);

        Route::get('/role', [RoleController::class, 'index']);
        Route::get('/role/{id}', [RoleController::class, 'show']);
        Route::post('/role', [RoleController::class, 'store']);
        Route::put('/role/{id}', [RoleController::class, 'update']);
        Route::delete('/role/{id}', [RoleController::class, 'destroy']);

        Route::get('/pengguna', [PenggunaController::class, 'index']);
        Route::get('/pengguna/toko-options', [PenggunaController::class, 'tokoOptions']);
        Route::post('/pengguna', [PenggunaController::class, 'store']);
        Route::put('/pengguna/{id}', [PenggunaController::class, 'update']);
        Route::delete('/pengguna/{id}', [PenggunaController::class, 'destroy']);

        Route::get('/activity-log', [ActivityLogController::class, 'index']);
        Route::get('/activity-log/opsi', [ActivityLogController::class, 'opsi']);
    });
});
