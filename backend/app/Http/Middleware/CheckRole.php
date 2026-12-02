<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! $user->role || ! in_array($user->role->nama, $roles)) {
            return response()->json([
                'message' => 'Anda tidak punya akses ke fitur ini.',
            ], 403);
        }

        return $next($request);
    }
}