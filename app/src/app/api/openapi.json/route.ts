import { NextRequest, NextResponse } from "next/server";
import { getIssuerUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const issuer = getIssuerUrl(request.nextUrl.origin);

  const spec = {
    openapi: "3.0.3",
    info: {
      title: "SENTRA API",
      version: "0.1.0",
      description:
        "Centralized Game Auth & RBAC API. Admin endpoints accept an Admin API Token (`Bearer snt_...` generated at `/admin/tokens`) or an authenticated Admin SSO cookie.",
    },
    servers: [{ url: issuer }],
    tags: [
      { name: "System", description: "Health & metadata" },
      { name: "OIDC / OAuth 2.0", description: "Client / game authentication flow" },
      { name: "Admin — Services", description: "Manage Service realms" },
      { name: "Admin — RBAC", description: "Manage Roles and Permissions per Service" },
      { name: "Admin — Users", description: "Manage Users, bans, and per-Service Roles" },
      { name: "Admin — Settings & Tokens", description: "Google SSO settings and Admin API tokens" },
      { name: "Email Proxy", description: "Send SENTRA-templated OTP and email verification emails via SENTRA SMTP" },
    ],
    components: {
      securitySchemes: {
        AdminApiToken: {
          type: "http",
          scheme: "bearer",
          description: "Generate an Admin API Token in /admin/tokens (Bearer snt_...)",
        },
        ServiceAccessToken: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "RS256 access_token returned by /oauth/token",
        },
      },
    },
    paths: {
      "/api/health": {
        get: {
          tags: ["System"],
          summary: "Healthcheck",
          responses: { "200": { description: "Database connected" }, "503": { description: "DB unavailable" } },
        },
      },
      "/.well-known/openid-configuration": {
        get: {
          tags: ["OIDC / OAuth 2.0"],
          summary: "OIDC Discovery document",
          responses: { "200": { description: "OIDC metadata" } },
        },
      },
      "/.well-known/jwks.json": {
        get: {
          tags: ["OIDC / OAuth 2.0"],
          summary: "RS256 public JWKS",
          responses: { "200": { description: "JSON Web Key Set" } },
        },
      },
      "/oauth/authorize": {
        get: {
          tags: ["OIDC / OAuth 2.0"],
          summary: "Start OAuth 2.0 Authorization Code + PKCE flow",
          parameters: [
            { name: "response_type", in: "query", required: true, schema: { type: "string", enum: ["code"] } },
            { name: "client_id", in: "query", required: true, schema: { type: "string" } },
            { name: "redirect_uri", in: "query", required: true, schema: { type: "string" } },
            { name: "code_challenge", in: "query", required: false, schema: { type: "string" } },
            { name: "code_challenge_method", in: "query", required: false, schema: { type: "string", enum: ["S256"] } },
            { name: "scope", in: "query", required: false, schema: { type: "string", default: "openid profile email" } },
            { name: "state", in: "query", required: false, schema: { type: "string" } },
            { name: "nonce", in: "query", required: false, schema: { type: "string" } },
            { name: "provider", in: "query", required: false, schema: { type: "string", enum: ["google"] }, description: "Optional IdP hint to skip SENTRA /login screen when not signed in (e.g. google)" },
          ],
          responses: { "302": { description: "Redirect to redirect_uri with code, to /login, or directly to Google OAuth" } },
        },
      },
      "/oauth/token": {
        post: {
          tags: ["OIDC / OAuth 2.0"],
          summary: "Exchange authorization_code or refresh_token for JWTs",
          requestBody: {
            required: true,
            content: {
              "application/x-www-form-urlencoded": {
                schema: {
                  type: "object",
                  required: ["grant_type"],
                  properties: {
                    grant_type: { type: "string", enum: ["authorization_code", "refresh_token"] },
                    code: { type: "string" },
                    redirect_uri: { type: "string" },
                    client_id: { type: "string" },
                    client_secret: { type: "string" },
                    code_verifier: { type: "string" },
                    refresh_token: { type: "string" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "access_token, id_token, refresh_token" }, "400": { description: "OAuth error" } },
        },
      },
      "/oauth/userinfo": {
        get: {
          tags: ["OIDC / OAuth 2.0"],
          summary: "Get scoped User profile & RBAC claims",
          security: [{ ServiceAccessToken: [] }],
          responses: { "200": { description: "Scoped sub ({auth_id}.{service_id}), profile, roles, permissions" }, "401": { description: "Invalid token" } },
        },
      },
      "/oauth/revoke": {
        post: {
          tags: ["OIDC / OAuth 2.0"],
          summary: "Revoke refresh token",
          requestBody: {
            required: true,
            content: {
              "application/x-www-form-urlencoded": {
                schema: { type: "object", properties: { token: { type: "string" } } },
              },
            },
          },
          responses: { "200": { description: "Token revoked" } },
        },
      },
      "/api/admin/services": {
        get: {
          tags: ["Admin — Services"],
          summary: "List Services (Admins see all; Users see only owned Services)",
          security: [{ AdminApiToken: [] }],
          responses: { "200": { description: "Services list" }, "401": { description: "Unauthorized" } },
        },
        post: {
          tags: ["Admin — Services"],
          summary: "Create a Service realm (owned by creator, or specified ownerId for Admins)",
          security: [{ AdminApiToken: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["serviceId", "name", "redirectUris"],
                  properties: {
                    serviceId: { type: "string", example: "my-rpg" },
                    name: { type: "string", example: "My RPG" },
                    description: { type: "string" },
                    redirectUris: { type: "array", items: { type: "string" }, example: ["http://localhost:3001/callback"] },
                    isConfidential: { type: "boolean", default: false },
                    ownerId: { type: "string", nullable: true, description: "Admin-only optional owner user ID" },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Created Service" }, "400": { description: "Validation error" }, "409": { description: "Duplicate serviceId" } },
        },
      },
      "/api/admin/services/{id}": {
        get: {
          tags: ["Admin — Services"],
          summary: "Get Service detail, Roles, Permissions, and Members",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": { description: "Service detail" }, "404": { description: "Not found" } },
        },
        patch: {
          tags: ["Admin — Services"],
          summary: "Update Service settings, rotate client_secret, or reassign owner (Admin only)",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    description: { type: "string" },
                    redirectUris: { type: "array", items: { type: "string" } },
                    isActive: { type: "boolean" },
                    secretAction: { type: "string", enum: ["rotate", "make_public"] },
                    ownerId: { type: "string", nullable: true, description: "Admin-only owner reassignment" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Updated Service" } },
        },
        delete: {
          tags: ["Admin — Services"],
          summary: "Delete a Service",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": { description: "Deleted" } },
        },
      },
      "/api/admin/services/{id}/roles": {
        post: {
          tags: ["Admin — RBAC"],
          summary: "Create a Role in a Service",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name"],
                  properties: {
                    name: { type: "string", example: "moderator" },
                    description: { type: "string" },
                    isDefault: { type: "boolean", default: false },
                    permissionIds: { type: "array", items: { type: "string", format: "uuid" } },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Role created" } },
        },
      },
      "/api/admin/services/{id}/roles/{roleId}": {
        patch: {
          tags: ["Admin — RBAC"],
          summary: "Update Role or sync its Permissions",
          security: [{ AdminApiToken: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "roleId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    description: { type: "string" },
                    isDefault: { type: "boolean" },
                    permissionIds: { type: "array", items: { type: "string", format: "uuid" } },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Updated" } },
        },
        delete: {
          tags: ["Admin — RBAC"],
          summary: "Delete a Role",
          security: [{ AdminApiToken: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "roleId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: { "200": { description: "Deleted" } },
        },
      },
      "/api/admin/services/{id}/permissions": {
        post: {
          tags: ["Admin — RBAC"],
          summary: "Create a Permission in a Service",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name"],
                  properties: {
                    name: { type: "string", example: "chat:ban" },
                    description: { type: "string" },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Permission created" } },
        },
      },
      "/api/admin/services/{id}/permissions/{permId}": {
        delete: {
          tags: ["Admin — RBAC"],
          summary: "Delete a Permission",
          security: [{ AdminApiToken: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "permId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: { "200": { description: "Deleted" } },
        },
      },
      "/api/admin/users": {
        get: {
          tags: ["Admin — Users"],
          summary: "List or search Users",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "q", in: "query", required: false, schema: { type: "string" } }],
          responses: { "200": { description: "Users list" } },
        },
        post: {
          tags: ["Admin — Users"],
          summary: "Create a local User (or Admin)",
          security: [{ AdminApiToken: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["username", "name", "password"],
                  properties: {
                    username: { type: "string", example: "player1" },
                    name: { type: "string", example: "Player One" },
                    email: { type: "string", example: "player1@example.com" },
                    password: { type: "string", minLength: 6 },
                    isAdmin: { type: "boolean", default: false },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "User created" } },
        },
      },
      "/api/admin/users/{id}": {
        get: {
          tags: ["Admin — Users"],
          summary: "Get User details & per-Service memberships",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "User detail" } },
        },
        patch: {
          tags: ["Admin — Users"],
          summary: "Update global Admin status, global ban, or password",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    isAdmin: { type: "boolean" },
                    isBanned: { type: "boolean" },
                    password: { type: "string", minLength: 6 },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Updated User" } },
        },
      },
      "/api/admin/users/{id}/services/{serviceId}": {
        patch: {
          tags: ["Admin — Users"],
          summary: "Ban/unban User or assign Roles on a specific Service",
          security: [{ AdminApiToken: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
            { name: "serviceId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    isBanned: { type: "boolean" },
                    roleIds: { type: "array", items: { type: "string", format: "uuid" } },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Updated Service Access" } },
        },
      },
      "/api/admin/settings/google": {
        get: {
          tags: ["Admin — Settings & Tokens"],
          summary: "Get Google SSO settings summary & SMTP status",
          security: [{ AdminApiToken: [] }],
          responses: { "200": { description: "Settings summary" } },
        },
        put: {
          tags: ["Admin — Settings & Tokens"],
          summary: "Save Google SSO credentials (encrypted in DB)",
          security: [{ AdminApiToken: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["googleEnabled"],
                  properties: {
                    googleEnabled: { type: "boolean" },
                    googleClientId: { type: "string" },
                    googleClientSecret: { type: "string" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Saved" } },
        },
      },
      "/api/admin/tokens": {
        get: {
          tags: ["Admin — Settings & Tokens"],
          summary: "List your Admin API tokens",
          security: [{ AdminApiToken: [] }],
          responses: { "200": { description: "Token list" } },
        },
        post: {
          tags: ["Admin — Settings & Tokens"],
          summary: "Generate a new Admin API token",
          security: [{ AdminApiToken: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name"],
                  properties: {
                    name: { type: "string", example: "swagger-test" },
                    expiresInDays: { type: "integer", nullable: true, example: 90 },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Returns raw token once + record" } },
        },
      },
      "/api/admin/tokens/{tokenId}": {
        delete: {
          tags: ["Admin — Settings & Tokens"],
          summary: "Revoke an Admin API token",
          security: [{ AdminApiToken: [] }],
          parameters: [{ name: "tokenId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": { description: "Revoked" } },
        },
      },
      "/api/email/send": {
        post: {
          tags: ["Email Proxy"],
          summary: "Send an OTP or email verification email (SENTRA templates only)",
          description:
            "Requires `Bearer snt_...` (session cookies are rejected). The token owner must own `service_id` or be an Admin. " +
            "Only the fields listed per template are accepted; unknown fields return 400. Subject, body and sender are fixed by SENTRA. " +
            "`verify_url` must share an origin with one of the Service's registered http(s) Redirect URIs. " +
            "Rate limits: per recipient (default 5 / 15 min) and per Service (default 200 / hour).",
          security: [{ AdminApiToken: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    {
                      type: "object",
                      title: "otp",
                      additionalProperties: false,
                      required: ["template", "service_id", "to", "code"],
                      properties: {
                        template: { type: "string", enum: ["otp"] },
                        service_id: { type: "string", example: "my-rpg" },
                        to: { type: "string", format: "email", example: "player@example.com" },
                        code: { type: "string", pattern: "^[0-9]{4,8}$", example: "482913" },
                        expires_in_minutes: { type: "integer", minimum: 1, maximum: 60, default: 10 },
                      },
                    },
                    {
                      type: "object",
                      title: "email_verification",
                      additionalProperties: false,
                      required: ["template", "service_id", "to", "verify_url"],
                      properties: {
                        template: { type: "string", enum: ["email_verification"] },
                        service_id: { type: "string", example: "my-rpg" },
                        to: { type: "string", format: "email", example: "player@example.com" },
                        verify_url: { type: "string", format: "uri", example: "https://mygame.example/verify?token=abc" },
                        recipient_name: { type: "string", maxLength: 60, example: "Alex" },
                        expires_in_hours: { type: "integer", minimum: 1, maximum: 72, default: 24 },
                      },
                    },
                  ],
                  discriminator: { propertyName: "template" },
                },
              },
            },
          },
          responses: {
            "200": { description: "Sent — `{ sent: true, id, template }`" },
            "400": { description: "Invalid or non-whitelisted payload, or verify_url not allowed" },
            "401": { description: "Missing or invalid API token" },
            "403": { description: "Banned token owner or disabled Service" },
            "404": { description: "Service not found or not owned by the token owner" },
            "429": { description: "Rate limit exceeded (see Retry-After)" },
            "502": { description: "SMTP delivery failed" },
            "503": { description: "SMTP not configured on this instance" },
          },
        },
      },
    },
  };

  return NextResponse.json(spec);
}
