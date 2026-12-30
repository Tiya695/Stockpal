import sys
import time
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:5173"


def run():
    errors = []
    unique_phone = str(9100000000 + (int(time.time()) % 899999999))
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # 1. Desktop E2E flow: New Shop Onboarding + Regional Discovery + Demo Shop + Distributor
        ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on(
            "console",
            lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None,
        )

        # A. Register a brand-new shopkeeper and verify clean empty onboarding
        page.goto(f"{BASE_URL}/signup", wait_until="networkidle")
        page.fill("#signup-name", "E2E Kirana")
        page.fill("#signup-shop", "Fresh Mart E2E")
        page.fill("#signup-phone", unique_phone)
        page.fill("#signup-password", "e2epass123")
        page.get_by_role("button", name="Sign up").click()

        page.wait_for_selector("text=Welcome to StockPal — Set up your real shop data")

        # Verify strictly 6 shopkeeper primary nav items and zero standalone Insights/What-If links
        for label in ["Dashboard", "Inventory", "Speak", "Predict", "SmartCash", "Orders"]:
            assert page.get_by_role("link", name=label).first.is_visible(), f"Missing nav link: {label}"
        assert page.get_by_role("link", name="AI Insights").count() == 0, "Unexpected AI Insights nav link"
        assert page.get_by_role("link", name="What-If").count() == 0, "Unexpected What-If nav link"

        # Predict shows honest insufficient-data message on fresh shop
        page.get_by_role("link", name="Predict").first.click()
        page.wait_for_selector("text=Insufficient historical data for predictions")

        # Inventory: add opening stock + verified wholesale cost price + reorder point
        page.get_by_role("link", name="Inventory").first.click()
        page.wait_for_selector("text=Shop Setup Checklist")
        page.wait_for_selector("#inv-prod option", state="attached")
        page.fill("#inv-stock", "2")
        page.fill("#inv-reorder", "10")
        page.fill("#inv-cost", "60")
        page.get_by_role("button", name="Save Stock & Prices").click()
        page.wait_for_selector("text=Your Shop Inventory (1)")

        # Speak: unknown regional product ("Mahua") -> lookup & confirm -> recognized cleanly
        page.get_by_role("link", name="Speak").first.click()
        page.wait_for_selector("text=Speak or type items")
        page.get_by_role("button", name="Mahua ke 5 kilo add karo").click()
        page.wait_for_selector("text=This product is not in your inventory yet")
        page.locator('button:has-text("Lookup / Add")').first.click()
        page.wait_for_selector("text=not in your inventory yet")
        page.wait_for_function("!document.body.innerText.includes('Checking catalog and trusted references...')")
        page.locator('button:has-text("Confirm & Save")').first.click()
        page.wait_for_selector("text=to your catalog for future voice orders")

        # Repeat Mahua sentence: now recognized and ready for review
        page.get_by_role("button", name="Mahua ke 5 kilo add karo").click()
        page.wait_for_selector("text=Ready for review")

        # SmartCash on fresh shop uses real verified Rice cost (₹60)
        page.get_by_role("link", name="SmartCash").first.click()
        page.wait_for_selector("text=SmartCash — Verified Price & Budget Purchasing")
        page.get_by_role("button", name="₹3,000").click()
        page.wait_for_selector("text=Recommended Purchases (1)")

        # Log out -> login as Demo Shop
        page.get_by_role("link", name="Profile").first.click()
        page.get_by_role("button", name="Log out").click()
        page.wait_for_selector("text=Log in to your account")
        page.get_by_role("button", name="Demo Shop").click()
        page.wait_for_selector("text=Namaste, Ramesh Tiwari")
        page.wait_for_selector("text=Verified Inventory Value")

        # Demo Shop Predict: 3 / 7 / 14 days + walk-forward table + Hinglish toggle
        page.get_by_role("link", name="Predict").first.click()
        page.wait_for_selector("text=Predictive Stock Intelligence")
        page.wait_for_selector("text=Walk-Forward Backtest Comparison")
        page.get_by_role("button", name="14 Days").click()
        page.get_by_role("button", name="hinglish", exact=True).click()

        # Demo Shop SmartCash: scenarios
        page.get_by_role("link", name="SmartCash").first.click()
        page.get_by_role("button", name="₹3,000").click()
        page.wait_for_selector("text=Recommended Purchases")
        page.get_by_role("button", name="A. Emergency").click()

        # Demo Shop Speak: Hinglish grain/pulse input
        page.get_by_role("link", name="Speak").first.click()
        page.get_by_role("button", name="5 kilo bajra aur 3 kilo moong dal").click()
        page.wait_for_selector("text=Bajra")

        # Log out -> Demo Distributor Collective Demand
        page.get_by_role("link", name="Profile").first.click()
        page.get_by_role("button", name="Log out").click()
        page.wait_for_selector("text=Log in to your account")
        page.get_by_role("button", name="Demo Distributor").click()
        page.wait_for_selector("text=Wholesale Command Centre")
        page.wait_for_selector("text=Collective Demand Across Participating Shops")
        ctx.close()

        # 2. Mobile Responsiveness Check (390x844)
        m_ctx = browser.new_context(viewport={"width": 390, "height": 844})
        m_page = m_ctx.new_page()
        m_page.on("pageerror", lambda e: errors.append(f"MOBILE PAGEERROR: {e}"))
        m_page.goto(BASE_URL, wait_until="networkidle")
        m_page.get_by_role("button", name="Demo Shop").click()
        m_page.wait_for_selector("text=Namaste, Ramesh Tiwari")
        overflow = m_page.evaluate(
            "document.documentElement.scrollWidth > document.documentElement.clientWidth"
        )
        assert not overflow, "Horizontal overflow detected on mobile 390px viewport!"
        m_ctx.close()

        browser.close()

    if errors:
        print("UI ERRORS:", errors)
        sys.exit(1)
    print("PLAYWRIGHT E2E PASSED (New Shop Onboarding + Mahua + 6-Nav + Demo Shop + Distributor + Mobile, 0 console errors)")


if __name__ == "__main__":
    run()
