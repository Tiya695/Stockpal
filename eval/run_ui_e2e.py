import sys
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:5173"


def run():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # 1. Desktop E2E flow (Shopkeeper + Distributor)
        ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on(
            "console",
            lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None,
        )

        # Login as Demo Shop
        page.goto(BASE_URL, wait_until="networkidle")
        page.get_by_role("button", name="Demo Shop").click()
        page.wait_for_selector("text=Namaste, Ramesh Tiwari")
        page.wait_for_selector("text=Est. Inventory Value")

        # Navigate to Predict and switch 3/7/14 days
        page.get_by_role("link", name="Predict").click()
        page.wait_for_selector("text=Predictive Stock Intelligence")
        page.wait_for_selector("text=Walk-Forward Backtest Comparison")
        page.get_by_role("button", name="14 Days").click()

        # Navigate to SmartCash and test budget optimisation
        page.get_by_role("link", name="SmartCash").click()
        page.wait_for_selector("text=SmartCash Budget-Aware Purchasing")
        page.get_by_role("button", name="₹3,000").click()
        page.wait_for_selector("text=Selected Products")
        page.get_by_role("button", name="A. Emergency").click()

        # Navigate to AI Insights and switch to Hinglish
        page.get_by_role("link", name="AI Insights").click()
        page.wait_for_selector("text=AI Insights & Explanations")
        page.get_by_role("button", name="Hinglish").click()
        page.wait_for_selector("text=Why recommended")

        # Navigate to What-If Simulation
        page.get_by_role("link", name="What-If").click()
        page.wait_for_selector("text=Original Scenario (Real Baseline)")
        page.wait_for_selector("text=Simulated Scenario")

        # Navigate to Speak and test Hinglish grain/green input
        page.get_by_role("link", name="Speak").first.click()
        page.wait_for_selector("text=Speak or type items")
        page.get_by_role("button", name="5 kilo bajra aur 3 kilo moong dal").click()
        page.wait_for_selector("text=Bajra")

        # Log out and test Empty Shop state
        page.get_by_role("link", name="Profile").click()
        page.get_by_role("button", name="Log out").click()
        page.wait_for_selector("text=Log in to your account")
        page.get_by_role("button", name="Try New Shop (Empty History State)").click()
        page.wait_for_selector("text=No past invoices yet for this shop")

        # Log out and test Demo Distributor + Collective Demand
        page.get_by_role("link", name="Profile").click()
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
    print("PLAYWRIGHT E2E PASSED (Desktop + Mobile, Shopkeeper + Distributor, 0 console errors)")


if __name__ == "__main__":
    run()
