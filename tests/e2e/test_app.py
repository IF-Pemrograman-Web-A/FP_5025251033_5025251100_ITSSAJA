"""Tes end-to-end di Chromium: kategori, offline + sinkronisasi IndexedDB, dan keyboard.

Tes ini menyalakan/mematikan server sendiri agar "offline" benar-benar tidak terjangkau.
Cara menjalankan ada di README (bagian Pengujian).
"""
import os
import subprocess
import time
import urllib.request
import uuid

import pytest
from playwright.sync_api import expect, sync_playwright

SERVER = os.environ["SERVER_BIN"]           # binary backend
RUN_DIR = os.environ["SERVER_DIR"]          # folder berisi public/ (hasil build frontend)
BASE = "http://localhost:" + os.environ.get("PORT", "18080")


class Server:
    proc = None

    def start(self):
        self.proc = subprocess.Popen([SERVER], cwd=RUN_DIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                urllib.request.urlopen(BASE + "/api/health", timeout=1)
                return
            except OSError:
                time.sleep(0.2)
        raise RuntimeError("server tidak menyala")

    def stop(self):
        if self.proc:
            self.proc.terminate()
            self.proc.wait(timeout=15)
            self.proc = None


@pytest.fixture(scope="module")
def server():
    s = Server()
    s.start()
    yield s
    s.stop()


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def page(browser, server):
    ctx = browser.new_context(base_url=BASE, viewport={"width": 1280, "height": 800})
    pg = ctx.new_page()
    yield pg
    ctx.close()
    if server.proc is None:
        server.start()


def register(page, prefix):
    name = f"{prefix}{uuid.uuid4().hex[:8]}"
    page.goto("/register")
    page.get_by_label("Name", exact=True).fill(name)
    page.get_by_label("Username").fill(name)
    page.get_by_label("Phone number").fill("081234567890")
    page.get_by_label("Password", exact=True).fill("password123")
    page.get_by_label("Re-type Password").fill("password123")
    page.get_by_role("button", name="Register").click()
    expect(page.get_by_role("button", name="Logout")).to_be_visible()
    return name


def go_offline(page, server):
    server.stop()
    page.context.set_offline(True)


def go_online(page, server):
    server.start()
    page.context.set_offline(False)


def wait_for_sw(page):
    page.evaluate("() => navigator.serviceWorker.ready")
    page.reload()  # sekarang halaman dikendalikan service worker, sehingga GET ikut di-cache
    page.wait_for_function("() => !!navigator.serviceWorker.controller")


def wait_saved(page, quantity):
    """Tunggu sampai jumlah itu benar-benar sudah tertulis di antrean IndexedDB."""
    page.wait_for_function(
        """q => new Promise(done => {
            const open = indexedDB.open('itssaja')
            open.onsuccess = () => {
                const all = open.result.transaction('outbox').objectStore('outbox').getAll()
                all.onsuccess = () => done(all.result.some(e => e.quantity === q))
            }
        })""",
        arg=quantity,
    )


def add_product(page, title):
    page.goto("/my-items/new")
    page.get_by_label("Title").fill(title)
    expect(page.locator("#category option[value=others]")).to_have_count(1)
    page.get_by_label("Category").select_option("others")
    page.get_by_label("Price (Rp)").fill("15000")
    page.get_by_label("Stock").fill("3")


def test_installable(page):
    page.goto("/")
    manifest = page.request.get("/manifest.webmanifest")
    assert manifest.headers["content-type"].startswith("application/manifest+json")
    assert {"192x192", "512x512"} <= {i["sizes"] for i in manifest.json()["icons"]}
    page.evaluate("() => navigator.serviceWorker.ready")
    cdp = page.context.new_cdp_session(page)
    assert cdp.send("Page.getInstallabilityErrors")["installabilityErrors"] in ([], [{"errorId": "in-incognito", "errorArguments": []}])


def test_category_crud_with_keyboard_only(page):
    register(page, "cat")
    page.goto("/categories")
    name = "Kategori " + uuid.uuid4().hex[:6]
    page.get_by_label("New category name").focus()
    page.keyboard.type(name)
    page.keyboard.press("Enter")
    expect(page.get_by_text(name, exact=True)).to_be_visible()

    page.get_by_role("button", name=f"Rename {name}").focus()
    page.keyboard.press("Enter")
    page.get_by_label(f"New name for {name}").fill(name + " baru")
    page.keyboard.press("Enter")
    expect(page.get_by_text(name + " baru", exact=True)).to_be_visible()

    page.get_by_role("button", name=f"Delete {name} baru").focus()
    page.keyboard.press("Enter")
    expect(page.get_by_role("button", name="Cancel")).to_be_focused()
    page.keyboard.press("Shift+Tab")
    page.keyboard.press("Enter")
    expect(page.get_by_text(name + " baru", exact=True)).to_have_count(0)


def test_skip_link_and_closed_mobile_menu(page):
    page.goto("/")
    expect(page.get_by_role("link", name="Skip to content")).to_be_attached()  # tunggu React merender
    page.keyboard.press("Tab")
    expect(page.get_by_role("link", name="Skip to content")).to_be_focused()
    page.keyboard.press("Enter")
    assert page.evaluate("location.hash") == "#main"

    page.set_viewport_size({"width": 390, "height": 800})
    expect(page.locator("#sidebar")).to_be_hidden()
    page.get_by_role("button", name="Toggle menu").focus()
    page.keyboard.press("Enter")
    expect(page.locator("#sidebar")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#sidebar")).to_be_hidden()


def test_product_created_offline_is_synced_once(page, server):
    register(page, "seller")
    wait_for_sw(page)
    title = "Offline " + uuid.uuid4().hex[:6]
    add_product(page, title)
    page.locator("#photo").set_input_files(os.path.join(RUN_DIR, "public/icons/icon-192.png"))

    go_offline(page, server)
    page.get_by_role("button", name="Add item").click()
    expect(page.get_by_text("1 change(s) waiting to sync.")).to_be_visible()
    page.reload()  # aplikasi tetap terbuka dan antrean tidak hilang
    expect(page.get_by_text("You are offline.")).to_be_visible()
    expect(page.get_by_text("1 change(s) waiting to sync.")).to_be_visible()

    go_online(page, server)
    expect(page.get_by_text("1 product(s) created offline have been uploaded.")).to_be_visible(timeout=20000)
    card = page.get_by_role("article").filter(has_text=title)
    expect(card).to_have_count(1)
    expect(card.get_by_role("img", name=title)).to_be_visible()  # fotonya ikut terunggah


def test_cart_changed_offline_reaches_server(page, server, browser):
    seller_ctx = browser.new_context(base_url=BASE)
    seller = seller_ctx.new_page()
    register(seller, "shop")
    title = "Barang " + uuid.uuid4().hex[:6]
    add_product(seller, title)
    seller.get_by_role("button", name="Add item").click()
    expect(seller.get_by_role("article").filter(has_text=title)).to_be_visible()
    seller_ctx.close()

    register(page, "buyer")
    wait_for_sw(page)
    page.goto("/")
    card = page.get_by_role("article").filter(has_text=title)
    expect(card).to_be_visible()

    go_offline(page, server)
    card.get_by_role("button", name="Add to cart").click()
    card.get_by_role("button", name="Add to cart").click()
    expect(page.get_by_text("1 change(s) waiting to sync.")).to_be_visible()
    page.get_by_role("link", name="Cart (2)").click()  # navigasi di dalam aplikasi
    expect(page.get_by_label(f"Quantity of {title}", exact=True)).to_have_value("2")
    wait_saved(page, 2)
    page.reload()  # dibuka ulang saat masih offline
    expect(page.get_by_label(f"Quantity of {title}", exact=True)).to_have_value("2")
    expect(page.get_by_role("button", name="Proceed to Checkout")).to_be_disabled()

    go_online(page, server)
    expect(page.get_by_text("waiting to sync")).to_have_count(0, timeout=20000)
    token = page.evaluate("localStorage.getItem('itssaja.token')")
    cart = page.request.get("/api/me/cart", headers={"Authorization": f"Bearer {token}"}).json()
    assert [(line["item"]["title"], line["quantity"]) for line in cart["items"]] == [(title, 2)]
    expect(page.get_by_role("button", name="Proceed to Checkout")).to_be_enabled()


def test_logout_clears_cached_account_data(page, server):
    register(page, "priv")
    wait_for_sw(page)
    page.goto("/orders")
    expect(page.get_by_text("You haven't bought anything yet.")).to_be_visible()
    page.get_by_role("button", name="Logout").click()
    page.wait_for_timeout(500)
    cached = page.evaluate("async () => (await (await caches.open('itssaja-api')).keys()).map(r => new URL(r.url).pathname)")
    assert not [p for p in cached if p.startswith("/api/me")]
