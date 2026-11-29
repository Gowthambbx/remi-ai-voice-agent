"""Hosting: serve the built website from the relay, behind an optional passcode.

Set REMI_PASSCODE to require a passcode (Cloud Run). Without it (local dev) everything is open.
The website is served from ./static (the Vite build) when that folder exists.
"""
from __future__ import annotations

import hashlib
import hmac
import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from starlette.middleware.base import BaseHTTPMiddleware

PASSCODE = os.environ.get("REMI_PASSCODE", "")
STATIC = Path(os.environ.get("REMI_STATIC", Path(__file__).parent / "static"))
COOKIE = "remi_pass"
OPEN_PATHS = ("/api/health", "/api/login", "/login", "/remi-logo.svg")


def _token() -> str:
    return hashlib.sha256(f"remi::{PASSCODE}".encode()).hexdigest()


def authed(cookies: dict[str, str]) -> bool:
    return not PASSCODE or hmac.compare_digest(cookies.get(COOKIE, ""), _token())


LOGIN_HTML = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Remi · sign in</title><link rel="icon" href="/remi-logo.svg">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(900px 500px at 20% -10%,#8275ff22,transparent 60%),#080b14;color:#f4f6fc;font-family:system-ui,-apple-system,Segoe UI,sans-serif}
.card{width:min(380px,92vw);padding:32px;border:1px solid #ffffff14;border-radius:14px;background:#0d1220}
.logo{display:flex;align-items:center;gap:12px;margin-bottom:22px}.logo img{width:30px;height:32px}
.t{font-weight:600;letter-spacing:.14em}.s{font-size:10px;letter-spacing:.16em;color:#929bb0;margin-top:3px}
p{color:#929bb0;font-size:14px;line-height:1.5;margin:0 0 18px}
input{width:100%;height:44px;border-radius:8px;border:1px solid #ffffff1f;background:#080b14;color:#f4f6fc;padding:0 14px;font-size:15px;outline:none}
input:focus{border-color:#8275ff}button{margin-top:12px;width:100%;height:44px;border:0;border-radius:8px;background:#8275ff;color:#fff;font-weight:600;font-size:15px;cursor:pointer}
.e{color:#ff647c;font-size:13px;min-height:18px;margin-top:10px}.f{color:#626b82;font-size:12px;margin-top:18px;line-height:1.5}
</style></head><body><form class="card" onsubmit="go(event)">
<div class="logo"><img src="/remi-logo.svg" alt="" style="filter:drop-shadow(0 0 10px #8275ff88)"><div><div class="t">REMI</div><div class="s">AI VOICE OPERATIONS</div></div></div>
<p>Team SUPERNOVA · Build with Google Gemini. Enter the demo passcode.</p>
<input id="c" type="password" placeholder="Passcode" autofocus autocomplete="current-password">
<button>Enter</button><div class="e" id="e"></div>
<div class="f">Synthetic data only. Live calls use Gemini Live on Vertex AI.</div>
</form><script>
async function go(ev){ev.preventDefault();const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:document.getElementById('c').value})});
if(r.ok){location.href=new URLSearchParams(location.search).get('next')||'/'}else{document.getElementById('e').textContent='Wrong passcode. Try again.'}}
</script></body></html>"""


class PasscodeGate(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if not PASSCODE or path in OPEN_PATHS or authed(request.cookies):
            return await call_next(request)
        if path.startswith("/api/"):
            return JSONResponse({"detail": "Passcode required"}, status_code=401)
        nxt = path if path != "/login" else "/"
        return HTMLResponse(LOGIN_HTML, status_code=200, headers={"Cache-Control": "no-store"}) if path == "/login" else Response(status_code=302, headers={"Location": f"/login?next={nxt}"})


def install(app: FastAPI) -> None:
    app.add_middleware(PasscodeGate)

    @app.get("/login")
    async def login_page():
        return HTMLResponse(LOGIN_HTML, headers={"Cache-Control": "no-store"})

    @app.post("/api/login")
    async def login(request: Request):
        body = await request.json()
        if PASSCODE and not hmac.compare_digest(str(body.get("code", "")), PASSCODE):
            return JSONResponse({"ok": False}, status_code=401)
        r = JSONResponse({"ok": True})
        r.set_cookie(COOKIE, _token(), max_age=14 * 24 * 3600, httponly=True, secure=True, samesite="lax")
        return r

    if STATIC.exists():

        @app.get("/{path:path}")
        async def spa(path: str):
            f = (STATIC / path).resolve()
            if path and f.is_file() and STATIC.resolve() in f.parents:
                return FileResponse(f)
            return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-store"})
