"""Audit Lighthouse semua halaman, termasuk yang butuh login.

Pakai: LIGHTHOUSE=/path/ke/lighthouse python3 tests/lighthouse/run.py
Butuh server hasil build di BASE_URL dengan data dari database/seed.sql.
"""
import json
import os
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:18080")
LIGHTHOUSE = os.environ.get("LIGHTHOUSE", "lighthouse")
OUT = Path(__file__).resolve().parents[2] / "docs" / "test-results"
PORT = 9222

PUBLIC = ["/", "/search", "/items/1", "/login", "/register", "/about"]
PRIVATE = ["/cart", "/orders", "/orders?tab=seller", "/my-items", "/my-items/new", "/categories"]


def audit(path, preset, name):
    target = OUT / f"lh-{name}"
    args = [
        LIGHTHOUSE, BASE + path, f"--port={PORT}", "--quiet", "--disable-storage-reset",
        "--only-categories=accessibility,performance,best-practices",
        "--output=json", "--output=html", f"--output-path={target}",
    ]
    if preset == "desktop":
        args.append("--preset=desktop")
    subprocess.run(args, check=True, timeout=120)
    report = json.loads(Path(f"{target}.report.json").read_text())
    Path(f"{target}.report.json").unlink()
    scores = {k: round(v["score"] * 100) for k, v in report["categories"].items()}
    refs = report["categories"]["accessibility"]["auditRefs"]
    failed = [r["id"] for r in refs if r["weight"] and report["audits"][r["id"]]["score"] == 0]
    return scores, failed, report["finalDisplayedUrl"].replace(BASE, "")


def fill_data(request):
    """Isi keranjang dan pesanan, agar halaman yang diaudit tidak kosong."""

    def login(user):
        res = request.post(BASE + "/api/auth/login", data={"username": user, "password": "password123"})
        assert res.ok, res.text()
        return {"Authorization": "Bearer " + res.json()["token"]}

    def order(headers, item):
        body = {"payment_method": "qris", "items": [{"item_id": item, "quantity": 1}]}
        assert request.post(BASE + "/api/orders", data=body, headers=headers).ok

    penjual, budi = login("penjual"), login("budi")
    photo = (Path(__file__).resolve().parents[2] / "frontend/public/icons/icon-192.png").read_bytes()
    form = {"title": "Meja Lipat", "price": "45000", "stock": "5", "category": "dorm-home",
            "photo": {"name": "meja.png", "mimeType": "image/png", "buffer": photo}}
    res = request.post(BASE + "/api/items", multipart=form, headers=budi)
    assert res.ok, res.text()
    item = res.json()["item"]["id"]
    order(penjual, item)  # "My purchases"
    order(budi, 1)  # "Incoming orders"
    assert request.post(BASE + "/api/me/cart/items", data={"item_id": item}, headers=penjual).ok
    assert request.post(BASE + "/api/categories", data={"name": "Alat Gambar"}, headers=penjual).ok


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    with sync_playwright() as p, tempfile.TemporaryDirectory() as profile:
        ctx = p.chromium.launch_persistent_context(profile, args=[f"--remote-debugging-port={PORT}"])
        page = ctx.new_page()
        fill_data(page.request)
        page.goto(BASE + "/")
        for path in PUBLIC + PRIVATE:
            if path == PRIVATE[0]:  # login sebagai akun contoh
                page.goto(BASE + "/login")
                page.get_by_label("Username").fill("penjual")
                page.get_by_label("Password").fill("password123")
                page.get_by_role("button", name="Login").click()
                page.get_by_role("button", name="Logout").wait_for()
            for preset in ("mobile", "desktop"):
                name = f"{preset}-{path.strip('/').replace('/', '-').replace('?tab=', '-') or 'home'}"
                scores, failed, shown = audit(path, preset, name)
                assert shown == path, f"{path} dialihkan ke {shown}"
                rows.append((path, preset, scores, failed))
                print(path, preset, scores, failed, flush=True)
        ctx.close()

    lines = [
        "# Hasil Lighthouse",
        "",
        "| Halaman | Mode | Accessibility | Performance | Best practices | Audit a11y gagal |",
        "|---|---|---|---|---|---|",
    ]
    lines += [
        f"| `{p}` | {m} | {s['accessibility']} | {s['performance']} | {s['best-practices']} | {', '.join(f) or '-'} |"
        for p, m, s, f in rows
    ]
    (OUT / "lighthouse.md").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
