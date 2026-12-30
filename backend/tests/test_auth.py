from datetime import datetime, timedelta, timezone

from app.models import ResetCode, User


def _signup(client, phone="9876500001", password="password123", name="Anita", shop_name="Anita Kirana"):
    return client.post(
        "/auth/signup",
        json={
            "name": name,
            "shop_name": shop_name,
            "phone": phone,
            "password": password,
        },
    )


def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_signup_login_me_and_logout_invalidates_token(client):
    res = _signup(client)
    assert res.status_code == 200
    data = res.json()
    assert data["role"] == "shop"
    token = data["token"]

    # Duplicate phone rejected
    dup = _signup(client)
    assert dup.status_code == 400
    assert "error" in dup.json()

    # /me returns shop info
    me = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json() == {
        "name": "Anita",
        "role": "shop",
        "shop_name": "Anita Kirana",
    }

    # Logout increments token_version
    out = client.post("/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert out.status_code == 200
    assert out.json() == {"ok": True}

    # Old token immediately fails after logout
    me_after = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401
    assert "error" in me_after.json()


def test_wrong_phone_or_password_same_error(client):
    _signup(client, phone="9876500002", password="password123")
    r1 = client.post(
        "/auth/login", json={"phone": "9876500002", "password": "wrongpassword"}
    )
    r2 = client.post(
        "/auth/login", json={"phone": "9999999999", "password": "wrongpassword"}
    )
    assert r1.status_code == 401
    assert r2.status_code == 401
    assert r1.json() == r2.json()


def test_password_reset_flow_and_blocks(client, db_session):
    session, _ = db_session
    signup = _signup(client, phone="9876500003", password="oldpassword1")
    old_token = signup.json()["token"]

    # Jury demo account cannot reset password
    demo_forgot = client.post("/auth/forgot", json={"phone": "9876543210"})
    assert demo_forgot.status_code == 403

    # Non-demo user gets demo_code when DEMO_MODE=true
    forgot = client.post("/auth/forgot", json={"phone": "9876500003"})
    assert forgot.status_code == 200
    code = forgot.json()["demo_code"]
    assert len(code) == 6

    # Valid reset succeeds and invalidates old token
    reset = client.post(
        "/auth/reset",
        json={"phone": "9876500003", "code": code, "new_password": "newpassword1"},
    )
    assert reset.status_code == 200
    assert reset.json() == {"ok": True}

    assert (
        client.get("/me", headers={"Authorization": f"Bearer {old_token}"}).status_code
        == 401
    )

    # Reusing same code fails
    reuse = client.post(
        "/auth/reset",
        json={"phone": "9876500003", "code": code, "new_password": "anotherpass1"},
    )
    assert reuse.status_code == 400

    # Login with new password works
    login = client.post(
        "/auth/login", json={"phone": "9876500003", "password": "newpassword1"}
    )
    assert login.status_code == 200

    # 5 wrong attempts invalidates the code
    forgot2 = client.post("/auth/forgot", json={"phone": "9876500003"})
    code2 = forgot2.json()["demo_code"]
    wrong_code = "000000" if code2 != "000000" else "111111"
    for _ in range(5):
        bad = client.post(
            "/auth/reset",
            json={"phone": "9876500003", "code": wrong_code, "new_password": "newpassword2"},
        )
        assert bad.status_code == 400
    # Even the real code now fails after 5 wrong tries
    locked = client.post(
        "/auth/reset",
        json={"phone": "9876500003", "code": code2, "new_password": "newpassword2"},
    )
    assert locked.status_code == 400

    # Expired code fails
    forgot3 = client.post("/auth/forgot", json={"phone": "9876500003"})
    code3 = forgot3.json()["demo_code"]
    user = session.query(User).filter(User.phone == "9876500003").first()
    rc = session.query(ResetCode).filter(ResetCode.user_id == user.id, ResetCode.used.is_(False)).first()
    rc.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    session.commit()
    expired = client.post(
        "/auth/reset",
        json={"phone": "9876500003", "code": code3, "new_password": "newpassword3"},
    )
    assert expired.status_code == 400


def test_login_rate_limit(client):
    _signup(client, phone="9876500004", password="password123")
    for _ in range(10):
        res = client.post(
            "/auth/login", json={"phone": "9876500004", "password": "wrong"}
        )
        assert res.status_code == 401
    blocked = client.post(
        "/auth/login", json={"phone": "9876500004", "password": "wrong"}
    )
    assert blocked.status_code == 429
    assert "error" in blocked.json()
