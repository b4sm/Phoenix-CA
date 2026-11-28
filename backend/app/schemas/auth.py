from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    # Use plain str so internal .local domains (e.g. admin@phoenixca.local)
    # are not rejected by the email-validator DNS check.
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str


class RefreshRequest(BaseModel):
    refresh_token: str

