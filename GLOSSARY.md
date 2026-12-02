# SENTRA

SENTRA is a centralized authentication and authorization service for games, providing Google SSO, isolated **Service** realms, and role-based access control.

## Language

**Service**:
An isolated authentication boundary (analogous to a Keycloak realm) representing a registered game or project with its own **User** access and **Role** definitions.
_Avoid_: Product, Realm, Game, App, Client

**User**:
A person with a central identity authenticated via Google SSO who can access one or more **Service** boundaries.
_Avoid_: Player, Account, Member

**Admin**:
A **User** authorized to manage **Service** configurations and **User** access in the central dashboard.
_Avoid_: Superuser, Operator

**Service Access**:
The membership link between a **User** and a **Service**, holding per-service ban state and assigned **Role** entries.
_Avoid_: Enrollment, Membership, Binding

**Role**:
A named authority group scoped to a single **Service** that bundles zero or more **Permission** entries for assigned **User** members.
_Avoid_: Group, Tier

**Permission**:
A fine-grained capability identifier scoped to a **Service** and granted to **User** members through a **Role**.
_Avoid_: Scope, Privilege
