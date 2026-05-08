# Scan Scenarios — SonarQube Demo Setup

## Purpose
Setup workflow for SonarQube Cloud demos. Each scenario pushes targeted changes
to trigger analysis. Review the output in SonarCloud, then use that state for demos.

## How Scans Are Triggered

### Branch scan
Push to `feature/**` → GitHub Actions → SonarQube analyses full branch.
View: `https://sonarcloud.io/project/overview?id=iainblack-sonar_javascript-app` (switch branch)

### PR scan (with decoration)
Open PR from `feature/**` → `main` → SonarQube analyses changed code only + posts PR decoration.
View: PR on GitHub or SonarCloud Pull Requests tab.

## Usage

```
/push-scan <scenario>        # branch scan
/push-scan <scenario> --pr   # branch scan + PR decoration
```

## Scenario Catalog

**`new-vulns`** — Adds a new `paymentService.js` with two SQL injections (template literals in SQLite queries), two hardcoded API keys, and a null dereference. Demonstrates how SonarQube catches multiple critical issues in a single PR. Gate: FAILED.

**`fix-issue`** — Fixes the existing SQL injection in `UserService.search()` by switching from a template-literal query to a parameterized statement. Use this after `new-vulns` or on `main` to show SonarQube verifying a fix. Gate: PASSED.

**`coverage-drop`** — Adds a `reportingService.js` with four public methods (summarize, findInactive, csvExport, countByRole) but no test file. Demonstrates how SonarQube flags 0% coverage on new code. Gate: FAILED.

**`coverage-boost`** — Adds `tests/userService.test.js` covering `search()` and `generateResetToken()` — the intentionally untested methods from the base scaffold. Shows coverage improvement on the Pull Requests tab. Gate: PASSED.

**`hotspot`** — Adds a `tokenService.js` with MD5 hashing and `Math.random()` used for session and password-reset token generation. Demonstrates the Security Hotspots tab — these require human review before the gate can pass.

**`dep-vuln`** — Adds `axios@0.21.0` (CVE-2021-3749, ReDoS) to `package.json` alongside a minimal HTTP client wrapper. Demonstrates SonarQube Cloud SCA (Software Composition Analysis) catching a known CVE in a dependency. Gate: FAILED.

**`code-smells`** — Adds a `legacyDataService.js` with near-duplicate `processUserData`/`processOrderData` methods, a deeply-nested `classify()` function (high cognitive complexity), and an unused `_unusedFlag` field. Demonstrates Maintainability findings. Gate: FAILED.

**`mixed`** — Adds a `notificationService.js` and `routes/notifications.js` hitting every dimension at once: SQL injection, hardcoded SMTP credentials, MD5 hotspot, null dereference, and CORS wildcard. Best for a single-scan "full tour" demo. Gate: FAILED.

## Suggested Scan Sequences

### Security focus
1. `/push-scan new-vulns --pr` — show multiple critical security issues in a PR
2. `/push-scan fix-issue --pr` — show the fix verified by SonarQube
3. `/push-scan hotspot` — walk through the Hotspots review workflow

### Coverage focus
1. `/push-scan coverage-drop --pr` — demonstrate coverage gate failure
2. `/push-scan coverage-boost --pr` — show coverage improvement

### Full demo (all dimensions)
1. `/push-scan mixed --pr` — single PR covering security, reliability, maintainability, and hotspots

## Reset After Reviewing

```bash
gh pr close <pr-number>
git checkout main
git branch -D <branch>
git push origin --delete <branch>
```

## Prerequisites

- `SONAR_TOKEN` secret configured in GitHub repo settings:
  **Repo → Settings → Secrets and variables → Actions → New repository secret → Name: `SONAR_TOKEN`**
- `gh` CLI authenticated (`gh auth status`)
- Clean `main` branch before each scenario

## Adding New Scenarios

1. Add a row to the scenario table in `.claude/commands/push-scan.md` Step 0.
2. Add a `### Scenario: <name>` section in Step 2 with exact file content,
   expected findings (with rule keys), and gate outcome.
3. Add a paragraph to this file's Scenario Catalog.
4. Keep each scenario self-contained — never modify existing demo issues.
