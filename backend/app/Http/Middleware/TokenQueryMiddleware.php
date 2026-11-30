<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class TokenQueryMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->query('token');

        if (is_string($token) && $token !== '') {
            $request->headers->set('Authorization', 'Bearer '.$token);
        }

        Auth::shouldUse('sanctum');

        $request->setUserResolver(fn () => Auth::guard('sanctum')->user());

        return $next($request);
    }
}
