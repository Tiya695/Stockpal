import json
import sys
import tempfile
import time
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.config import Settings, get_settings
from app.database import Base, get_db
from app.main import create_app
from app.security import rate_limiter
from seed import seed_database

CASES_PATH = ROOT / "eval" / "cases.json"
OUT_MD = ROOT / "docs" / "voice-eval.md"


def main():
    cases = json.loads(CASES_PATH.read_text(encoding="utf-8"))

    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "eval.db"
        eng = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)
        Base.metadata.create_all(bind=eng)
        session = SessionLocal()
        seed_database(session, data_dir=ROOT / "data")
        session.close()

        settings = Settings(
            database_url=f"sqlite:///{db_path}",
            jwt_secret="eval-secret-key-32-bytes-minimum!",
            speech_api_key="",
            llm_api_key="",
            demo_mode=True,
        )
        app = create_app()

        def override_db():
            db = SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_settings] = lambda: settings
        rate_limiter.reset()

        with TestClient(app) as client:
            token = client.post(
                "/auth/login", json={"phone": "9876543210", "password": "demo1234"}
            ).json()["token"]
            headers = {"Authorization": f"Bearer {token}"}
            products = client.get("/products", headers=headers).json()
            id_to_name = {p["id"]: p["name"] for p in products}

            total_expected_items = 0
            matched_products = 0
            qty_checked = 0
            matched_qty = 0
            uncertainty_expected = 0
            uncertainty_detected = 0
            false_accepts = 0
            api_failures = 0
            latencies_ms = []
            rows_md = []

            for idx, case in enumerate(cases):
                # Reset rate limiter cleanly every 15 calls so benchmark measures parser accuracy
                if idx > 0 and idx % 15 == 0:
                    rate_limiter.reset()

                t0 = time.perf_counter()
                resp = client.post("/voice", headers=headers, json={"text": case["text"]})
                elapsed = (time.perf_counter() - t0) * 1000.0
                latencies_ms.append(elapsed)

                if resp.status_code != 200:
                    api_failures += 1
                    rows_md.append(f"| {case['id']} | {case['category']} | HTTP {resp.status_code} | FAIL |")
                    continue

                got = resp.json()["items"]
                exp = case["expected"]

                if len(exp) == 0:
                    # Prompt injection / non-order should yield 0 items
                    ok = len(got) == 0
                    if not ok:
                        false_accepts += len(got)
                    rows_md.append(
                        f"| {case['id']} | {case['category']} | `{case['text']}` | {'PASS' if ok else 'FAIL'} |"
                    )
                    continue

                case_ok = True
                for e_idx, e_item in enumerate(exp):
                    total_expected_items += 1
                    g_item = got[e_idx] if e_idx < len(got) else None
                    if g_item is None:
                        case_ok = False
                        continue

                    g_name = id_to_name.get(g_item["product_id"]) if g_item["product_id"] else None
                    if g_name == e_item["product"]:
                        matched_products += 1
                    else:
                        case_ok = False

                    if e_item["qty"] is not None:
                        qty_checked += 1
                        if g_item["qty"] == e_item["qty"]:
                            matched_qty += 1
                        else:
                            case_ok = False

                    if e_item["needs_check"]:
                        uncertainty_expected += 1
                        if g_item["needs_check"]:
                            uncertainty_detected += 1
                        else:
                            false_accepts += 1
                            case_ok = False
                    elif g_item["needs_check"]:
                        case_ok = False

                rows_md.append(
                    f"| {case['id']} | {case['category']} | `{case['text']}` | {'PASS' if case_ok else 'FAIL'} |"
                )

        eng.dispose()

    prod_acc = (matched_products / total_expected_items * 100.0) if total_expected_items else 0.0
    qty_acc = (matched_qty / qty_checked * 100.0) if qty_checked else 0.0
    unc_recall = (uncertainty_detected / uncertainty_expected * 100.0) if uncertainty_expected else 0.0
    far = (false_accepts / len(cases) * 100.0) if cases else 0.0
    avg_ms = sum(latencies_ms) / len(latencies_ms) if latencies_ms else 0.0
    fail_rate = (api_failures / len(cases) * 100.0) if cases else 0.0

    report = [
        "# StockPal Voice AI Evaluation Report",
        "",
        f"Evaluated `{len(cases)}` test cases from `eval/cases.json` against `POST /voice` (deterministic Hindi/Hinglish/English parser + safety validator).",
        "",
        "## Summary Metrics",
        "",
        f"- **Product Extraction Accuracy**: `{prod_acc:.1f}%` ({matched_products}/{total_expected_items})",
        f"- **Quantity Extraction Accuracy**: `{qty_acc:.1f}%` ({matched_qty}/{qty_checked})",
        f"- **Uncertainty Detection Recall (`needs_check`)**: `{unc_recall:.1f}%` ({uncertainty_detected}/{uncertainty_expected})",
        f"- **False Acceptance Rate**: `{far:.1f}%` ({false_accepts} unflagged risky/injected items)",
        f"- **Average Processing Time**: `{avg_ms:.1f} ms`",
        f"- **API Failure Rate**: `{fail_rate:.1f}%` ({api_failures}/{len(cases)})",
        "",
        "## Case-by-Case Results",
        "",
        "| ID | Category | Input | Result |",
        "|---|---|---|---|",
        *rows_md,
    ]
    OUT_MD.write_text("\n".join(report) + "\n", encoding="utf-8")
    print(f"Voice eval complete: prod={prod_acc:.1f}% qty={qty_acc:.1f}% unc_recall={unc_recall:.1f}% far={far:.1f}%")


if __name__ == "__main__":
    main()
