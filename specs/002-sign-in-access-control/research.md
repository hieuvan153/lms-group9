# Research: Sign-in and access control

Decisions with a real alternative. Sessions on the server, an HttpOnly cookie, CSRF protection, Argon2 and OpenID Connect are fixed by the constitution and the architecture.

## R1. Session store

- **Decision**: `express-session` with `connect-pg-simple` on the existing table `session`.
- **Rationale**: `01_schema.sql` already contains that table "of connect-pg-simple", so the store is in effect chosen by the schema. Sessions in PostgreSQL survive a restart of the API and can be ended by deleting rows, which UC-21 needs when an account is suspended.
- **Alternatives considered**: the in-memory store (lost on restart, cannot be ended from another request reliably); a session model written by hand with Prisma (re-implements cookie signing, expiry and clean-up that the two libraries already do); JWT in a cookie (rejected by Architecture section 8: suspension and role changes must take effect at once).

## R2. OpenID Connect library

- **Decision**: `openid-client`.
- **Rationale**: it is a certified relying-party library that works with any OpenID Connect issuer: discovery, code exchange and ID-token validation (signature, issuer, audience, expiry, nonce). Because it is not tied to Microsoft, `MicrosoftOidcClient` stays small and the stub provider of the test plan replaces only two steps.
- **Alternatives considered**: `@azure/msal-node` (Microsoft's own library; larger, built around token caches the LMS does not need, and bound to Microsoft authorities); `passport` with an Azure strategy (the Azure AD strategy is no longer maintained, and Passport adds a layer the design classes do not have); validating the ID token by hand (security code the team should not write).

## R3. CSRF protection

- **Decision**: a random token stored in the session, returned by `GET /api/auth/me`, sent by the client in the header `X-CSRF-Token` on every request that is not GET, HEAD or OPTIONS, and compared inside `SessionGuard`.
- **Rationale**: the design class `Session` already has the attribute `csrfToken`. The check is five lines in a guard that runs anyway, and the header cannot be set by a form on another site. Together with `SameSite=Lax` this is what Architecture section 4 asks for.
- **Alternatives considered**: the `csurf` middleware (deprecated); a double-submit cookie (needs a second cookie readable by scripts; no advantage when sessions are on the server); relying on `SameSite` alone (the architecture asks for a token in addition).

## R4. Cookie `SameSite=Lax`

- **Decision**: `Lax`.
- **Rationale**: the return from Microsoft is a top-level navigation from another site. With `Strict` the browser would not send the cookie that holds `state` and `nonce`, and every Microsoft sign-in would fail. `Lax` sends the cookie on such navigations but not on cross-site POST requests.
- **Alternatives considered**: `Strict` with a separate short-lived cookie for the sign-in state (two cookies and more code for no gain); `None` (weaker than needed).

## R5. Where roles and account state are read

- **Decision**: on every request, `SessionGuard` loads the user and the active roles from the database; the session stores only the user id.
- **Rationale**: "takes effect on the user's next request" (US-7.4) and "a session ends when the account is suspended" (NFR5) then hold by construction, with no cache to invalidate. The cost is two reads by primary key and by the index `uq_user_roles_active`.
- **Alternatives considered**: roles copied into the session at sign-in (a role change would wait for the next sign-in, or need code that rewrites other users' sessions).

## R6. Ending the sessions of a suspended account

- **Decision**: delete the account's rows from `session` in the transaction that suspends it, in addition to the per-request state check.
- **Rationale**: UC-21 says the open sessions "are ended". With the per-request check alone, a session would work again after reactivation; deleting the rows makes the postcondition literally true with one statement.
- **Alternatives considered**: per-request check only (sessions revive after reactivation).

## R7. Stub identity provider

- **Decision**: `StubOidcClient`, a subclass of `MicrosoftOidcClient` provided when `OIDC_STUB=true`, plus a one-field form at `GET /api/auth/stub`. Forbidden in production mode.
- **Rationale**: the test plan runs T-7.1-1 to T-7.1-5 "against the stub" with the domain `lms.test`, in the browser on the test machine, before the university accepts the application. The stub must therefore exist in the running system, not only in Jest. As a subclass it keeps the domain check and everything after it (account lookup, state check, session) identical to the real path.
- **Alternatives considered**: mocking only inside Jest (the tester could not run the T-7.1 cases); a separate identity-provider container such as Keycloak (a fifth service and its configuration for one screen).

## R8. Password hashing library

- **Decision**: the `argon2` package with Argon2id and its default parameters (already added by feature 001 for the seed).
- **Rationale**: Argon2 is fixed by the constitution; the package ships prebuilt binaries for Windows, macOS and Linux and its defaults follow current guidance.
- **Alternatives considered**: `@node-rs/argon2` (equivalent; no reason to have two); bcrypt (not what the constitution names).

## R9. Module of `UsersService`

- **Decision**: module `auth` (see plan.md D1). Confirmed by the Tech Lead on 14 Nov 2026 (`Questions_Human.md` E10); `class-diagram.md` is corrected to match.
- **Rationale**: the dependency table of Architecture 3.3 forbids `auth` → `admin` and `classes` → `admin`, but both `AuthService` and `RosterImportService` need the service. Placing it in `auth` satisfies the table and gives the user tables one owner.
- **Alternatives considered**: keep it in `admin`, where the class table had it until 14 Nov 2026, and let `auth` and `classes` read and write the user tables through `prisma` themselves (three modules writing `users`, against rule 6); move it to `policy` (policy is for permission checks and must stay free of writes).
