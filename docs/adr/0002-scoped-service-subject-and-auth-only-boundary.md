# Scoped Service Subject (`auth_id.service_id`) and Auth-Only Boundary

Each **Service** needs a stable player identifier while the central platform maintains a single unified **User** (`auth_id`) per Google identity. We decided to emit `sub = "{auth_id}.{service_id}"` in every **Service**-scoped JWT and `/userinfo` response, and to keep this system strictly responsible for authentication and authorization (RBAC), leaving player save-state and cloud storage to dedicated external game/storage services.

## Considered Options

- **Raw central `auth_id` as `sub` everywhere**: Simpler, but leaks identical global IDs across games and makes service-prefixed storage keys (`{auth_id}.{service_id}`) each game's manual responsibility.
- **Opaque random pairwise IDs per Service**: Prevents correlation completely, but forces external services to perform extra lookups to associate saves with the human-readable `{auth_id}.{service_id}` convention.
- **Composite `{auth_id}.{service_id}` subject + auth-only boundary (chosen)**: Gives every **Service** a deterministic, namespace-isolated subject string usable directly as an external storage key while keeping one central **User** record here.

## Consequences

- Changing a **Service**'s `service_id` slug after launch would change its emitted `sub` values; `service_id` must be treated as immutable once players authenticate against it.
- Downstream storage/game services can key player data directly by the verified JWT `sub` without calling back into this service for ID mapping.
