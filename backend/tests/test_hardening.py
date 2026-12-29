"""Phase 1A/1B audit hardening regression tests."""

import hashlib
import hmac
import json
import uuid
from pathlib import Path
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session
from test_uyaras import order, post, quote, setup
from uyaras.checkout import expire_orders
from uyaras.db import now
from uyaras.main import create_app
from uyaras.manage import seed, worker
from uyaras.models import (
    DeliveryRule,
    Inventory,
    Media,
    Order,
    Outbox,
    Product,
    Promotion,
    RateLimit,
    Shipment,
    User,
    Variant,
)
from uyaras.schemas import SettingsInput
from uyaras.security import digest, hash_password


def test_alembic_0004_downgrade_does_not_promote_admin(monkeypatch):
    import os

    url = os.environ["UYARAS_DATABASE_URL"]
    root = create_engine(url)
    schema = "downgrade_" + uuid.uuid4().hex
    with root.begin() as c:
        c.execute(text("CREATE SCHEMA " + schema))
    target = make_url(url).update_query_dict({"options": "-csearch_path=" + schema})
    engine = create_engine(target)
    monkeypatch.setenv(
        "UYARAS_DATABASE_URL", target.render_as_string(hide_password=False)
    )
    try:
        cfg = Config("backend/alembic.ini")
        command.upgrade(cfg, "head")
        with Session(engine) as db, db.begin():
            db.add(
                User(
                    email="admin@example.test",
                    name="Admin",
                    password=hash_password("admin-long-password"),
                    role="Administrator",
                )
            )
            db.add(
                User(
                    email="owner@example.test",
                    name="Owner",
                    password=hash_password("owner-long-password"),
                    role="Owner",
                )
            )
        command.downgrade(cfg, "uyaras_0003")
        with Session(engine) as db:
            assert (
                db.scalar(select(User.role).where(User.email == "admin@example.test"))
                == "Administrator"
            )
            assert (
                db.scalar(select(User.role).where(User.email == "owner@example.test"))
                == "Owner"
            )
        command.upgrade(cfg, "head")
        with Session(engine) as db:
            assert (
                db.scalar(select(User.role).where(User.email == "admin@example.test"))
                == "Administrator"
            )
    finally:
        engine.dispose()
        with root.begin() as c:
            c.execute(text("DROP SCHEMA " + schema + " CASCADE"))
        root.dispose()


def test_invalid_content_length_and_webhook_order_id(setup, monkeypatch):
    monkeypatch.setenv("MOCK_WEBHOOK_SECRET", "test-secret")
    _, client = setup
    c = client()
    bad_len = c.get("/health", headers={"Content-Length": "abc"})
    assert bad_len.status_code == 400
    raw = json.dumps(
        dict(id="ev-int", order_id=12345, amount=100, currency="INR", outcome="captured")
    )
    sig = hmac.new(b"test-secret", raw.encode(), hashlib.sha256).hexdigest()
    bad_hook = c.post(
        "/api/v1/payments/webhooks/mock",
        content=raw,
        headers={"x-signature": sig},
    )
    assert bad_hook.status_code == 422


def test_mutation_rate_limit_keyed_by_user_not_cookie(setup, monkeypatch):
    engine, client = setup
    c = client("ratelimit@example.test")
    user_id = c.get("/api/v1/me").json()["user"]["id"]
    key = digest(f"user:{user_id}:mutation")
    with Session(engine) as db, db.begin():
        db.add(RateLimit(key=key, count=300, expires=now() + 900))
    # Authenticated user hits 429 even if client sends a spoofed X-Forwarded-For
    r = c.post(
        "/api/v1/cart/estimate",
        json={"pin": "520001"},
        headers={"X-Forwarded-For": "1.2.3.4"},
    )
    assert r.status_code == 429
    # Guest untrusted X-Forwarded-For cannot evade IP bucket
    guest = client()
    gkey = digest("ip:testclient:mutation")
    with Session(engine) as db, db.begin():
        db.add(RateLimit(key=gkey, count=300, expires=now() + 900))
    gr = guest.post(
        "/api/v1/cart/estimate",
        json={"pin": "520001"},
        headers={"X-Forwarded-For": "5.6.7.8"},
    )
    assert gr.status_code == 429


def test_dashboard_net_delivered_sales_and_partial_returns(setup):
    engine, client = setup
    c = client("sales@example.test")
    owner = client("owner@example.test", True)
    q, sku = quote(c, qty=3)
    with Session(engine) as db, db.begin():
        a_id = q["address"]["id"]
        promo = db.get(Promotion, "WELCOME10")
        assert promo is not None
    q = post(
        c,
        "/checkout/quote",
        {"address_id": a_id, "method": "COD", "coupon": "WELCOME10"},
    )
    o = post(
        c,
        "/checkout/orders",
        {"quote_id": q["id"]},
        headers={"Idempotency-Key": uuid.uuid4().hex},
    )
    for action in ("process", "pack", "ship", "deliver"):
        o = post(
            owner,
            f"/admin/orders/{o['id']}",
            {"action": action, "reference": "TRK-SALES"},
        )
    gross_after_discount = o["totals"]["subtotal"] - o["totals"]["discount"]
    assert owner.get("/api/v1/admin/dashboard").json()["sales"] == gross_after_discount
    post(
        owner,
        f"/admin/orders/{o['id']}",
        {"action": "cod_collect", "amount": o["totals"]["total"], "reference": "COD-1"},
    )
    refund_amt = 10000
    post(
        owner,
        f"/admin/orders/{o['id']}",
        {
            "action": "refund",
            "amount": refund_amt,
            "reference": "REF-PARTIAL",
            "reason": "Partial return",
        },
    )
    # Even if status moves to Return requested / Returned, shipment.delivered keeps it counted
    with Session(engine) as db, db.begin():
        db.get(Order, o["id"]).status = "Return requested"
        assert db.get(Shipment, o["id"]).delivered > 0
    dash = owner.get("/api/v1/admin/dashboard").json()
    assert dash["sales"] == gross_after_discount - refund_amt
    assert "Net Delivered" in dash["sales_label"]


def test_single_cancel_email_cod_not_required_and_cod_remit_preserves_refund(setup):
    engine, client = setup
    c = client("cancelsingle@example.test")
    owner = client("owner@example.test", True)
    # Unpaid customer cancel -> 1 cancel event/email & promo released once
    q, sku = quote(c, method="Prepaid", qty=3)
    q = post(
        c,
        "/checkout/quote",
        {"address_id": q["address"]["id"], "method": "Prepaid", "coupon": "WELCOME10"},
    )
    o = post(
        c,
        "/checkout/orders",
        {"quote_id": q["id"]},
        headers={"Idempotency-Key": uuid.uuid4().hex},
    )
    # Payment failure must NOT release promo.used
    post(c, f"/orders/{o['id']}/mock-payment", {"outcome": "failed"})
    with Session(engine) as db:
        assert db.get(Promotion, "WELCOME10").used == 1
        before_msgs = len(db.scalars(select(Outbox).where(Outbox.user_id == o["user_id"])).all())
    post(c, f"/orders/{o['id']}/cancel", {"reason": "Changed my mind"})
    with Session(engine) as db:
        after_msgs = len(db.scalars(select(Outbox).where(Outbox.user_id == o["user_id"])).all())
        assert after_msgs - before_msgs == 1
        assert db.get(Promotion, "WELCOME10").used == 0

    # Staff cancel of COD order -> 1 email, payment="Not required"
    c2 = client("codcancel@example.test")
    o2, _ = order(c2, method="COD")
    with Session(engine) as db:
        before2 = len(db.scalars(select(Outbox).where(Outbox.user_id == o2["user_id"])).all())
    cancelled = post(owner, f"/admin/orders/{o2['id']}", {"action": "cancel", "reason": "Customer requested"})
    assert cancelled["payment"] == "Not required"
    with Session(engine) as db:
        after2 = len(db.scalars(select(Outbox).where(Outbox.user_id == o2["user_id"])).all())
        assert after2 - before2 == 1

    # cod_remit preserves Partially refunded status
    c3 = client("remit@example.test")
    o3, _ = order(c3, method="COD")
    for action in ("process", "pack", "ship", "deliver"):
        o3 = post(owner, f"/admin/orders/{o3['id']}", {"action": action, "reference": "TRK-R"})
    post(owner, f"/admin/orders/{o3['id']}", {"action": "cod_collect", "amount": o3["totals"]["total"], "reference": "C-1"})
    post(owner, f"/admin/orders/{o3['id']}", {"action": "refund", "amount": 10000, "reference": "RF-1", "reason": "Partial"})
    remitted = post(owner, f"/admin/orders/{o3['id']}", {"action": "cod_remit", "amount": o3["totals"]["total"], "reference": "RM-1"})
    assert remitted["payment"] == "Partially refunded"


def test_expire_orders_releases_promo_once_and_retry_calls_provider(setup, monkeypatch):
    from uyaras import checkout as checkout_mod

    engine, client = setup
    c = client("expire@example.test")
    q, _ = quote(c, method="Prepaid", qty=3)
    q = post(
        c,
        "/checkout/quote",
        {"address_id": q["address"]["id"], "method": "Prepaid", "coupon": "WELCOME10"},
    )
    o = post(
        c,
        "/checkout/orders",
        {"quote_id": q["id"]},
        headers={"Idempotency-Key": uuid.uuid4().hex},
    )
    with Session(engine) as db, db.begin():
        assert db.get(Promotion, "WELCOME10").used == 1
        db.get(Order, o["id"]).expires = now() - 1
    with Session(engine) as db, db.begin():
        assert expire_orders(db) == 1
        assert db.get(Promotion, "WELCOME10").used == 0
    with Session(engine) as db, db.begin():
        assert expire_orders(db) == 0
        assert db.get(Promotion, "WELCOME10").used == 0

    called = []

    class SpyProvider:
        def create(self, order_id, amount):
            called.append((order_id, amount))
            return {"provider": "mock", "status": "pending"}

    monkeypatch.setattr(checkout_mod, "payment_provider", lambda: SpyProvider())
    post(c, f"/orders/{o['id']}/payment-retry", {})
    assert called == [(o["id"], o["totals"]["total"])]


def test_cart_view_colour_matching_thumbnail(setup):
    engine, client = setup
    c = client("colours@example.test")
    p = c.get("/api/v1/products").json()["items"][0]
    colours = list(dict.fromkeys(v["colour"] for v in p["variants"]))
    assert len(colours) >= 2
    c1, c2 = colours[0], colours[1]
    sku1 = next(v["sku"] for v in p["variants"] if v["colour"] == c1)
    sku2 = next(v["sku"] for v in p["variants"] if v["colour"] == c2)
    with Session(engine) as db, db.begin():
        imgs = db.scalars(select(Media).where(Media.product_id == p["id"]).order_by(Media.position)).all()
        imgs[0].colour = c1
        imgs[1].colour = c2
        imgs[0].position = 0
        imgs[1].position = 1
        expected_1, expected_2 = imgs[0].url, imgs[1].url
    post(c, "/cart/items", {"sku": sku1, "quantity": 1})
    cart = post(c, "/cart/items", {"sku": sku2, "quantity": 1})
    by_sku = {l["sku"]: l["image"] for l in cart["lines"]}
    assert by_sku[sku1] == expected_1
    assert by_sku[sku2] == expected_2


def test_worker_handles_partial_smtp_env_gracefully(setup, monkeypatch):
    engine, client = setup
    client("smtppartial@example.test")
    monkeypatch.setenv("SMTP_HOST", "smtp.example.test")
    monkeypatch.delenv("SMTP_FROM", raising=False)
    # Must not raise KeyError
    worker(engine, once=True)


def test_read_only_analyst_permissions(setup):
    engine, client = setup
    shopper = client("shopper-ro@example.test")
    o, _ = order(shopper, method="COD")
    analyst = client("analyst-ro@example.test")
    with Session(engine) as db, db.begin():
        db.scalar(select(User).where(User.email == "analyst-ro@example.test")).role = "Read-only Analyst"
    for res in ("orders", "returns", "payments", "refunds", "cod", "shipments", "audit"):
        r = analyst.get(f"/api/v1/admin/{res}")
        assert r.status_code == 200, (res, r.text)
    orders_data = analyst.get("/api/v1/admin/orders").json()["items"]
    assert orders_data[0]["address"]["line"] == "[redacted]"
    assert orders_data[0]["address"]["phone"].startswith("******")
    assert analyst.get("/api/v1/admin/outbox").status_code == 403
    assert analyst.get("/api/v1/admin/staff").status_code == 403
    assert analyst.get("/api/v1/admin/customers").status_code == 403
    assert analyst.post(f"/api/v1/admin/orders/{o['id']}", json={"action": "process"}).status_code == 403


def test_settings_image_url_validation_and_openapi_freshness(setup):
    import pytest

    for bad in ("//evil.com/x.png", "javascript:alert(1)", "http://insecure.example/x.png"):
        with pytest.raises(ValueError):
            SettingsInput(hero_image_url=bad)
    for good in ("", "/art/M02-atlantic.webp", "/api/v1/media/1", "https://cdn.example.com/a.webp"):
        assert SettingsInput(hero_image_url=good).hero_image_url == good

    engine, _ = setup
    snapshot = json.loads(Path("docs/uyaras-openapi.json").read_text(encoding="utf-8"))
    assert create_app(engine).openapi() == snapshot
