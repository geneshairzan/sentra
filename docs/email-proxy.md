# Email Proxy

Send transactional emails to your **Service**'s users through SENTRA's SMTP, using templates owned by SENTRA.

| Property | Value |
| :--- | :--- |
| Endpoint | `POST /api/email/send` |
| Auth | `Authorization: Bearer snt_...` (personal API token only; session cookies are rejected) |
| Who can send | The **Service** owner, or an **Admin** |
| Templates | `otp`, `email_verification` (nothing else) |
| Sender | `SMTP_FROM` of the SENTRA instance (not caller-controlled) |
| Footer | Every email carries **Powered by SENTRA** |

!!! warning "Server-side only"
    API tokens act as your account. Call this endpoint from your backend, never from a game client or browser.

## 1. Setup

1. SENTRA operator configures `SMTP_HOST` and related variables (see [Deployment](DEPLOYMENT.md)). Without SMTP, the endpoint returns `503`.
2. Open **API Tokens** (`/admin/tokens`) and generate a token.
3. For `email_verification`, register an `https://` Redirect URI on your **Service** with the same origin as your verification page.

## 2. Templates and Allowed Fields

Payloads are strict: any field not listed below is rejected with `400`. Subject, body, sender, CC, BCC and headers cannot be set.

### `otp`

| Field | Required | Rule |
| :--- | :--- | :--- |
| `template` | Yes | `"otp"` |
| `service_id` | Yes | Your **Service** ID (e.g. `my-rpg`) |
| `to` | Yes | Valid email address |
| `code` | Yes | 4-8 digits |
| `expires_in_minutes` | No | Integer 1-60, default `10` |

```bash
curl -X POST https://auth.example.com/api/email/send \
  -H "Authorization: Bearer snt_..." \
  -H "Content-Type: application/json" \
  -d '{"template":"otp","service_id":"my-rpg","to":"player@example.com","code":"482913"}'
```

Email: subject `Your My RPG verification code`, large code block, expiry notice, Powered by SENTRA.

### `email_verification`

| Field | Required | Rule |
| :--- | :--- | :--- |
| `template` | Yes | `"email_verification"` |
| `service_id` | Yes | Your **Service** ID |
| `to` | Yes | Valid email address |
| `verify_url` | Yes | `https://` (http only for `localhost` / `127.0.0.1`), no credentials, origin must match a registered Redirect URI origin of the **Service** |
| `recipient_name` | No | 1-60 chars; letters, digits, spaces, `'`, `-`, `.` (no domains or URLs) |
| `expires_in_hours` | No | Integer 1-72, default `24` |

```bash
curl -X POST https://auth.example.com/api/email/send \
  -H "Authorization: Bearer snt_..." \
  -H "Content-Type: application/json" \
  -d '{"template":"email_verification","service_id":"my-rpg","to":"player@example.com","verify_url":"https://mygame.example/verify?token=abc","recipient_name":"Alex"}'
```

Email: subject `Verify your email for My RPG`, Verify Email button, copyable URL, expiry notice, Powered by SENTRA.

!!! note
    SENTRA only delivers the email. Your **Service** generates, stores and checks the OTP code or verification token.

## 3. Responses

| Status | Meaning |
| :--- | :--- |
| `200` | Sent: `{ "sent": true, "id": "<log id>", "template": "otp" }` |
| `400` | Invalid payload, unknown field, or `verify_url` not allowed |
| `401` | Missing or invalid API token |
| `403` | Token owner banned, or **Service** disabled |
| `404` | **Service** not found or not owned by the token owner |
| `429` | Rate limit hit; see `Retry-After` header |
| `502` | SMTP delivery failed |
| `503` | SMTP not configured |

## 4. Rate Limits and Audit

| Limit | Default | Env variable |
| :--- | :--- | :--- |
| Per recipient (all Services) | 5 per 15 min | `EMAIL_PROXY_RECIPIENT_LIMIT` |
| Per **Service** | 200 per hour | `EMAIL_PROXY_SERVICE_LIMIT` |

Every attempt that passes validation is logged in `email_send_log` (Service, token, template, status). Recipients are stored as a SHA-256 hash only.
