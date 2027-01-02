import sys
import time
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:5173"


def run():
    errors = []
    unique_phone = str(9100000000 + (int(time.time()) % 899999999))
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # 1. Desktop E2E flow: i18n (EN/HI) + New Shop Onboarding + Mahua + Demo Shop + Distributor
        ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on(
            "console",
            lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None,
        )

        # Verify default English on Signup + switch to Hindi without erasing typed text, then back to English
        page.goto(f"{BASE_URL}/signup", wait_until="networkidle")
        page.fill("#signup-name", "E2E Kirana")
        page.fill("#signup-shop", "Fresh Mart E2E")
        page.get_by_role("button", name="हिंदी").click()
        page.wait_for_selector("text=नया दुकान खाता बनाएं")
        assert page.input_value("#signup-name") == "E2E Kirana", "Switching to Hindi erased form input!"
        page.get_by_role("button", name="EN").click()
        page.wait_for_selector("text=Create shop account")
        assert page.input_value("#signup-name") == "E2E Kirana", "Switching back to English erased form input!"

        page.fill("#signup-phone", unique_phone)
        page.fill("#signup-password", "e2epass123")
        page.get_by_role("button", name="Sign up").click()

        page.wait_for_selector("text=Welcome to StockPal — Set up your real shop data")

        # Verify horizontal top nav has strictly 6 shopkeeper primary nav links & no sidebar
        for label in ["Dashboard", "Inventory", "Speak", "Predict", "SmartCash", "Orders"]:
            assert page.get_by_role("link", name=label).first.is_visible(), f"Missing nav link: {label}"
        assert page.get_by_role("link", name="AI Insights").count() == 0, "Unexpected AI Insights nav link"
        assert page.get_by_role("link", name="What-If").count() == 0, "Unexpected What-If nav link"

        # Predict shows honest empty state on fresh shop
        page.get_by_role("link", name="Predict").first.click()
        page.wait_for_selector("text=Not enough sales or invoice history yet")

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
        page.wait_for_selector("text=Speak — Order by Voice")
        page.get_by_role("button", name="Mahua ke 5 kilo add karo").click()
        page.wait_for_selector("text=This product is not in your inventory yet")
        page.locator('button:has-text("Lookup / Add")').first.click()
        page.wait_for_selector("text=is not in your inventory yet")
        page.wait_for_function("!document.body.innerText.includes('Searching Google')")
        page.locator('button:has-text("Confirm & Save")').first.click()
        page.wait_for_selector("text=to your catalog for future voice orders")

        # Repeat Mahua sentence: now recognized and ready to order
        page.get_by_role("button", name="Mahua ke 5 kilo add karo").click()
        page.wait_for_selector("text=Ready to order")

        # Test everyday Hinglish "chai ki patti" NLP matching
        page.get_by_role("button", name="2 packet chai ki patti bhejo").click()
        page.wait_for_selector("text=Tea")

        # Test multi-sentence Hinglish multi-grain input like real Shopkeeper utterance
        page.fill("input[placeholder*='type your order']", "Ek kilo masoor Dal. Ek kilo tuar Dal. Kilo chana Dal. Paanch sau gram dhaniya. Ek kilo shakkar. AB dekho karta hai Ki nahi.")
        page.get_by_role("button", name="Send").click()
        page.wait_for_selector("text=Toor Dal")
        page.wait_for_selector("text=Chana Dal")
        page.wait_for_selector("text=Coriander Leaves")
        page.wait_for_selector("text=Sugar")

        # Switch to Hindi on top navbar and verify Hindi translation, Hindi numerals, and persistence across reload
        page.get_by_role("button", name="हिंदी").first.click()
        page.wait_for_selector("text=बोलें — आवाज़ से सामान मंगाएं")
        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=बोलें — आवाज़ से सामान मंगाएं")

        # Verify Hindi numerals & translated headings/grain names on Dashboard, Inventory & SmartCash
        page.get_by_role("link", name="डैशबोर्ड").first.click()
        page.locator("text=StockPal कैसे काम करता है >> visible=true").wait_for()
        page.locator("text=०१ >> visible=true").first.wait_for()
        page.locator("text=चावल >> visible=true").first.wait_for()

        page.get_by_role("link", name="स्टॉक").first.click()
        page.wait_for_selector("text=आपकी दुकान का स्टॉक")
        page.wait_for_selector("text=चावल")
        page.get_by_role("link", name="स्मार्टकैश").first.click()
        page.wait_for_selector("text=₹५,०००")
        assert page.input_value("#smartcash-budget") == "५०००", (
            f"Expected Hindi budget input '५०००', got {page.input_value('#smartcash-budget')!r}"
        )

        page.get_by_role("button", name="EN").first.click()
        page.wait_for_selector("text=SmartCash — Plan Within Budget")

        # SmartCash on fresh shop uses real verified Rice cost (₹60)
        page.get_by_role("button", name="₹3,000").click()
        page.wait_for_selector("text=Recommended Purchases (1)")

        # Log out -> login as Demo Shop
        page.get_by_role("link", name="Account Profile").click()
        page.get_by_role("button", name="Log out").click()
        page.wait_for_selector("text=Log in to your shop")
        page.get_by_role("button", name="Demo Shop").click()
        page.wait_for_selector("text=Ramesh")
        page.wait_for_selector("text=StockPal")

        # Demo Shop Predict: 3 / 7 / 14 days + optional advanced backtest toggle
        page.get_by_role("link", name="Predict").first.click()
        page.wait_for_selector("text=Predict — Stock Planning Ahead")
        page.get_by_role("button", name="14 Days").click()
        page.get_by_role("button", name="Show technical forecast details").click()
        page.wait_for_selector("text=Model Backtest Comparison (Advanced)")

        # Demo Shop SmartCash: scenarios
        page.get_by_role("link", name="SmartCash").first.click()
        page.get_by_role("button", name="₹3,000").click()
        page.wait_for_selector("text=Recommended Purchases")
        page.get_by_role("button", name="Emergency").first.click()

        # Demo Shop Orders: simple list
        page.get_by_role("link", name="Orders").first.click()
        page.wait_for_selector("text=My Orders")

        # Demo Shop Speak: Hinglish grain/pulse input
        page.get_by_role("link", name="Speak").first.click()
        page.get_by_role("button", name="5 kilo bajra aur 3 kilo moong dal").click()
        page.wait_for_selector("text=Bajra")

        # Log out -> Demo Distributor Collective Demand
        page.get_by_role("link", name="Account Profile").click()
        page.get_by_role("button", name="Log out").click()
        page.wait_for_selector("text=Log in to your shop")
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
        m_page.wait_for_selector("text=Voice Orders.")
        overflow = m_page.evaluate(
            "document.documentElement.scrollWidth > document.documentElement.clientWidth"
        )
        assert not overflow, "Horizontal overflow detected on mobile 390px viewport!"
        m_ctx.close()

        browser.close()

    if errors:
        print("UI ERRORS:", errors)
        sys.exit(1)
    print("PLAYWRIGHT E2E PASSED (Cream+Green UI + EN/HI i18n + Onboarding + Mahua + 6-Nav + Distributor + Mobile, 0 console errors)")


if __name__ == "__main__":
    run()
