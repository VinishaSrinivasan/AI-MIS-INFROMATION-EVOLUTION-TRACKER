import asyncio
from routes.auth_routes import login, register
from schemas.user_schema import UserRegister, UserLogin
from database.mongodb import users_collection

async def test_email_only_flow():
    test_email = "testemailonly2026@domain.org"
    test_pass = "SecurePass123"

    # Clean up test user if exists
    users_collection.delete_many({"email": {"$regex": f"^{test_email}$", "$options": "i"}})

    # 1. Register with email & password ONLY (no username provided)
    reg_req = UserRegister(
        email=test_email,
        password=test_pass,
        role="user"
    )
    reg_res = await register(reg_req)
    print("1. Registration successful without username:")
    print("   User email:", reg_res.user.email)
    print("   Auto-generated username:", reg_res.user.username)
    assert reg_res.user.email == test_email
    assert len(reg_res.user.username) >= 3

    # 2. Login with email & password
    login_res = await login(UserLogin(username_or_email=test_email, password=test_pass))
    print("2. Login successful with email & password:")
    print("   User:", login_res.user.email, "| Username:", login_res.user.username)
    assert login_res.user.email == test_email

    # 3. Login with default demo researcher account by email
    demo_res = await login(UserLogin(username_or_email="researcher@example.com", password="User123"))
    print("3. Demo Researcher login by email successful:")
    print("   User:", demo_res.user.email, "| Username:", demo_res.user.username)

    # Clean up
    users_collection.delete_many({"email": {"$regex": f"^{test_email}$", "$options": "i"}})
    print("\nALL EMAIL-ONLY AUTH TESTS PASSED PERFECTLY!")

if __name__ == "__main__":
    asyncio.run(test_email_only_flow())
