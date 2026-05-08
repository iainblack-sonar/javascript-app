# CLAUDE.md — Node.js/Express SonarQube Demo

## Purpose

This is a **deliberately vulnerable demo project** used to showcase SonarQube Cloud's
detection capabilities. All security vulnerabilities and code quality issues are
**intentional** and exist for demonstration purposes. Do not fix them unless explicitly
asked to do so.

## Project Overview

| Field | Value |
|---|---|
| Project Name | javascript-app |
| SonarQube Org | `iainblack-sonar` |
| SonarQube Project Key | `iainblack-sonar_javascript-app` |
| SonarCloud URL | https://sonarcloud.io/project/overview?id=iainblack-sonar_javascript-app |
| CI/CD | GitHub Actions (`.github/workflows/sonar.yml`) — triggers on push to `main`, `feature/**` and PRs |

## Tech Stack

| Layer | Technology |
|---|---|
| Language | Node.js 20 |
| Framework | Express 4 |
| Build | npm |
| Database | better-sqlite3 (in-memory) |
| Coverage | Istanbul/lcov (via Jest `--coverage`) |
| Testing | Jest + Supertest |

**Intentionally vulnerable dependency:** `node-fetch@2.6.0` (known CVE). Do not upgrade.

## Package Structure

```
javascript-app/
├── app.js                   # Express app entry point — mounts /api router
├── routes/
│   └── users.js             # GET/POST /api/users endpoints, GET /api/users/search
├── services/
│   └── userService.js       # Business logic — SQL injection, hardcoded creds, MD5 hotspot
├── tests/
│   └── users.test.js        # Jest + Supertest — covers list and create; search intentionally untested
├── sonar-project.properties # SonarCloud scanner config
└── .github/workflows/
    └── sonar.yml            # CI: npm ci → jest --coverage → sonar-scanner
```

## Intentional Vulnerabilities and Issues

These are **features of the demo**, not bugs to fix:

### Security (Critical)
- **Hardcoded credentials** — `services/userService.js` constants `DB_PASSWORD` and `API_KEY`: plaintext secrets in source [javascript:S2068]
- **SQL injection** — `UserService.search()`: template literal interpolated directly into SQLite query [javascript:S2077]
- **Weak hash hotspot** — `UserService.generateResetToken()`: MD5 used for security-sensitive token generation [javascript:S4790]

### Reliability
- `findById()` returns `undefined` (not null) when user not found — callers not guarded

### Maintainability
- `search()` has zero test coverage — intentional gap for coverage demo

## Build & Run

```bash
# Run the application
npm start

# Run tests with coverage
npm test

# Run SonarQube analysis locally (requires SONAR_TOKEN env var)
npx sonar-scanner
```

## Test Coverage

Coverage target is ~60%. Tests are in `tests/`:

| Test File | What It Covers |
|---|---|
| `tests/users.test.js` | `GET /api/users` (list), `POST /api/users` (create) |

`UserService.search()` and `UserService.generateResetToken()` are intentionally untested to create a coverage gap for demo purposes.

## Development Notes

- SQLite runs fully in-memory — data resets on each process restart; no file DB to clean up.
- `node-fetch@2.6.0` is pinned intentionally for the SCA/CVE dependency demo — do not `npm audit fix`.
- The project has no README by design; CLAUDE.md (this file) is the primary documentation.
