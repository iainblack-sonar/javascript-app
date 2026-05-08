You are executing a SonarQube demo setup workflow for the Node.js/Express project at /Users/Iain.black/DemoProjects/GitHub/javascript-app.

The user invoked: /push-scan $ARGUMENTS

---

## Purpose

This skill pushes targeted code changes to a branch so that SonarQube Cloud runs an
analysis that the user can review. Two scan types:
- **Branch scan** (default): pushes to a `feature/` branch for branch analysis.
- **PR scan** (pass `--pr`): also opens a PR against main for PR decoration.

**SonarQube org:** iainblack-sonar
**Project key:** iainblack-sonar_javascript-app
**CI:** `.github/workflows/sonar.yml` — fires on push to `feature/**` and on pull_request events

---

## Step 0: Parse arguments

Format: `/push-scan <scenario> [--pr]`

| Scenario | Branch | Type of change | SonarQube capability shown |
|---|---|---|---|
| `new-vulns` | `feature/add-payment-service` | New file with SQL injection ×2, hardcoded secrets ×2, null dereference | Security — FAILED gate |
| `fix-issue` | `feature/fix-search-injection` | Fix SQL injection in `UserService.search()` using parameterized query | Fix verification — PASSED gate |
| `coverage-drop` | `feature/add-reporting-service` | New service with 4 public methods, no test file | Coverage — FAILED gate |
| `coverage-boost` | `feature/add-user-service-tests` | New test file covering `search()` and `generateResetToken()` | Coverage improvement — PASSED gate |
| `hotspot` | `feature/add-token-service` | New file using MD5 and `Math.random()` for auth tokens | Security Hotspots tab |
| `dep-vuln` | `feature/add-http-client` | Add `axios@0.21.0` (CVE-2021-3749) to package.json + usage file | SCA/CVE — FAILED gate |
| `code-smells` | `feature/add-legacy-data-service` | New file with duplicated methods, deep nesting, dead code, unused field | Maintainability — FAILED gate |
| `mixed` | `feature/add-notification-service` | New controller with SQL injection, hardcoded secret, MD5, null deref, CORS wildcard, complexity | All dimensions — FAILED gate |

If no argument or `list`: print the table above and stop.
If unrecognised argument: say so and print the table.

---

## Step 1: Pre-flight

```bash
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app status --short
```
Stop if there are uncommitted changes.

```bash
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app checkout main
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app pull origin main
```

Check branch doesn't already exist:
```bash
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app branch --list <branch>
git ls-remote --heads origin <branch>
```
If branch exists locally or remotely, ask user to delete it first or stop.

```bash
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app checkout -b <branch>
```

---

## Step 2: Implement the scenario

### Scenario: new-vulns
Branch: `feature/add-payment-service`

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/paymentService.js`:
```javascript
const Database = require('better-sqlite3');
const crypto = require('crypto');

// INTENTIONAL: S2068 — hardcoded credentials
const PAYMENT_API_KEY = 'pk_live_abc123xyz789';
const STRIPE_SECRET = 'sk_live_def456uvw012';

class PaymentService {
  constructor() {
    this.db = new Database(':memory:');
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS payments ' +
      '(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, amount REAL, status TEXT)'
    );
  }

  // INTENTIONAL: S2077 — SQL injection via template literal
  findByUser(userId) {
    const sql = `SELECT * FROM payments WHERE user_id = ${userId}`;
    return this.db.prepare(sql).all();
  }

  // INTENTIONAL: S2077 — second SQL injection
  findByStatus(status) {
    const sql = `SELECT * FROM payments WHERE status = '${status}' ORDER BY id DESC`;
    return this.db.prepare(sql).all();
  }

  create(payment) {
    const stmt = this.db.prepare(
      'INSERT INTO payments (user_id, amount, status) VALUES (?, ?, ?)'
    );
    const info = stmt.run(payment.userId, payment.amount, payment.status || 'pending');
    return { id: info.lastInsertRowid, ...payment };
  }

  // INTENTIONAL: null dereference — payment may be undefined
  getReceiptUrl(paymentId) {
    const payment = this.findByUser(paymentId)[0];
    return `https://receipts.example.com/${payment.id}/${payment.status}`;
  }
}

module.exports = PaymentService;
```

Expected findings: SQL injection ×2 [javascript:S2077], hardcoded secrets ×2 [javascript:S2068], potential null dereference [javascript:S2259]. Gate: **FAILED**.

---

### Scenario: fix-issue
Branch: `feature/fix-search-injection`

Edit `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/userService.js` — replace the `search()` method:

Old:
```javascript
  // INTENTIONAL: javascript:S2077 — SQL injection via template literal
  search(query) {
    const sql = `SELECT * FROM users WHERE username LIKE '%${query}%' OR email LIKE '%${query}%'`;
    return this.db.prepare(sql).all();
  }
```

New:
```javascript
  search(query) {
    const pattern = `%${query}%`;
    return this.db.prepare(
      'SELECT * FROM users WHERE username LIKE ? OR email LIKE ?'
    ).all(pattern, pattern);
  }
```

Expected findings: SQL injection removed from `search()`. Remaining issues (hardcoded creds, MD5 hotspot) unchanged. Gate: **PASSED** (new code clean).

---

### Scenario: coverage-drop
Branch: `feature/add-reporting-service`

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/reportingService.js`:
```javascript
class ReportingService {
  constructor(userService) {
    this.userService = userService;
  }

  summarizeUsers() {
    const users = this.userService.findAll();
    const total = users.length;
    const roles = {};
    for (const user of users) {
      roles[user.role] = (roles[user.role] || 0) + 1;
    }
    return { total, roles };
  }

  findInactiveUsers(cutoffDays) {
    const users = this.userService.findAll();
    const cutoff = Date.now() - cutoffDays * 24 * 60 * 60 * 1000;
    return users.filter(u => u.lastLogin && new Date(u.lastLogin).getTime() < cutoff);
  }

  generateCsvExport() {
    const users = this.userService.findAll();
    const header = 'id,username,email,role';
    const rows = users.map(u => `${u.id},${u.username},${u.email},${u.role}`);
    return [header, ...rows].join('\n');
  }

  countByRole(role) {
    return this.userService.findAll().filter(u => u.role === role).length;
  }
}

module.exports = ReportingService;
```

No test file created. Expected: 0% coverage on new code. Gate: **FAILED**.

---

### Scenario: coverage-boost
Branch: `feature/add-user-service-tests`

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/tests/userService.test.js`:
```javascript
const UserService = require('../services/userService');

describe('UserService', () => {
  let service;

  beforeEach(() => {
    service = new UserService();
  });

  test('search() returns matching users', () => {
    service.create({ username: 'alice', email: 'alice@example.com', role: 'user' });
    const results = service.search('alice');
    expect(results.length).toBe(1);
    expect(results[0].username).toBe('alice');
  });

  test('search() returns empty for no match', () => {
    expect(service.search('nobody')).toEqual([]);
  });

  test('generateResetToken() returns 32-char hex string', () => {
    const token = service.generateResetToken('alice');
    expect(token).toMatch(/^[0-9a-f]{32}$/);
  });

  test('findById() returns undefined for missing id', () => {
    expect(service.findById(999)).toBeUndefined();
  });
});
```

Expected: coverage on `search()` and `generateResetToken()` increases. Gate: **PASSED**.

---

### Scenario: hotspot
Branch: `feature/add-token-service`

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/tokenService.js`:
```javascript
const crypto = require('crypto');

class TokenService {
  // INTENTIONAL: S4790 hotspot — MD5 for session token generation
  generateSessionToken(userId) {
    return crypto
      .createHash('md5')
      .update(String(userId) + Date.now())
      .digest('hex');
  }

  // INTENTIONAL: S4790 hotspot — MD5 for password reset token
  generatePasswordResetToken(email) {
    return crypto
      .createHash('md5')
      .update(email + Math.random())
      .digest('hex');
  }

  // INTENTIONAL: weak random for security-sensitive value
  generateVerificationCode() {
    return Math.floor(Math.random() * 900000 + 100000).toString();
  }
}

module.exports = TokenService;
```

Expected: Security Hotspots tab shows MD5 usage [javascript:S4790] and weak random [javascript:S2245]. Review required before gate passes.

---

### Scenario: dep-vuln
Branch: `feature/add-http-client`

First, check the dependency:
```bash
# axios@0.21.0 — CVE-2021-3749 (ReDoS). Intentional for demo.
```

Edit `package.json` to add `"axios": "0.21.0"` to dependencies. Then run:
```bash
npm install --prefix /Users/Iain.black/DemoProjects/GitHub/javascript-app axios@0.21.0 --save
```

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/httpClient.js`:
```javascript
const axios = require('axios');

class HttpClient {
  async getUser(userId) {
    const response = await axios.get(`https://jsonplaceholder.typicode.com/users/${userId}`);
    return response.data;
  }
}

module.exports = HttpClient;
```

Expected: SCA finding for `axios@0.21.0` CVE-2021-3749. Gate: **FAILED**.

---

### Scenario: code-smells
Branch: `feature/add-legacy-data-service`

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/legacyDataService.js`:
```javascript
class LegacyDataService {
  constructor() {
    this._cache = {};
    this._unusedFlag = false; // INTENTIONAL: unused field
  }

  // INTENTIONAL: duplicated logic (near-identical to processOrderData below)
  processUserData(data) {
    let result = [];
    for (let i = 0; i < data.length; i++) {
      if (data[i] !== null) {
        if (data[i] !== undefined) {
          if (typeof data[i] === 'object') {
            if (data[i].active === true) {
              if (data[i].verified === true) {
                result.push({ id: data[i].id, name: data[i].name, type: 'user' });
              }
            }
          }
        }
      }
    }
    return result;
  }

  // INTENTIONAL: duplicated logic (near-identical to processUserData above)
  processOrderData(data) {
    let result = [];
    for (let i = 0; i < data.length; i++) {
      if (data[i] !== null) {
        if (data[i] !== undefined) {
          if (typeof data[i] === 'object') {
            if (data[i].active === true) {
              if (data[i].confirmed === true) {
                result.push({ id: data[i].id, ref: data[i].ref, type: 'order' });
              }
            }
          }
        }
      }
    }
    return result;
  }

  // INTENTIONAL: high cognitive complexity — nested conditionals
  classify(item) {
    if (item.type === 'user') {
      if (item.role === 'admin') {
        if (item.verified) {
          return 'verified-admin';
        } else {
          return 'unverified-admin';
        }
      } else if (item.role === 'editor') {
        if (item.active) {
          return 'active-editor';
        } else {
          return 'inactive-editor';
        }
      } else {
        if (item.active && item.verified) {
          return 'verified-user';
        } else if (item.active) {
          return 'active-user';
        } else {
          return 'inactive-user';
        }
      }
    } else if (item.type === 'order') {
      if (item.status === 'paid') {
        return 'completed-order';
      } else if (item.status === 'pending') {
        return 'pending-order';
      } else {
        return 'unknown-order';
      }
    }
    return 'unknown';
  }

  // INTENTIONAL: dead private-style method — never called
  _internalNormalize(str) {
    return str.trim().toLowerCase().replace(/\s+/g, '-');
  }
}

module.exports = LegacyDataService;
```

Expected: code duplication [javascript:S1192 / duplication metric], high cognitive complexity [javascript:S3776], unused field [javascript:S1068]. Gate: **FAILED**.

---

### Scenario: mixed
Branch: `feature/add-notification-service`

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/services/notificationService.js`:
```javascript
const crypto = require('crypto');
const Database = require('better-sqlite3');

// INTENTIONAL: S2068 — hardcoded credentials
const SMTP_PASSWORD = 'smtp_secret_abc123';
const SENDGRID_KEY = 'SG.hardcoded_key_xyz789';

class NotificationService {
  constructor() {
    this.db = new Database(':memory:');
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS notifications ' +
      '(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, type TEXT, sent_at INTEGER)'
    );
  }

  // INTENTIONAL: S2077 — SQL injection
  findByUser(userId) {
    const sql = `SELECT * FROM notifications WHERE user_id = ${userId}`;
    return this.db.prepare(sql).all();
  }

  // INTENTIONAL: S4790 hotspot — MD5 for notification token
  generateNotificationToken(userId) {
    return crypto.createHash('md5').update(String(userId) + Date.now()).digest('hex');
  }

  send(userId, type) {
    const stmt = this.db.prepare(
      'INSERT INTO notifications (user_id, type, sent_at) VALUES (?, ?, ?)'
    );
    stmt.run(userId, type, Date.now());
    // INTENTIONAL: null dereference risk — no guard on findByUser result
    const last = this.findByUser(userId)[0];
    return { id: last.id, token: this.generateNotificationToken(userId) };
  }
}

module.exports = NotificationService;
```

Create `/Users/Iain.black/DemoProjects/GitHub/javascript-app/routes/notifications.js`:
```javascript
const express = require('express');
// INTENTIONAL: S5122 — CORS wildcard
const router = express.Router();
router.use((req, res, next) => { res.header('Access-Control-Allow-Origin', '*'); next(); });

const NotificationService = require('../services/notificationService');
const service = new NotificationService();

router.get('/:userId', (req, res) => res.json(service.findByUser(req.params.userId)));
router.post('/', (req, res) => res.json(service.send(req.body.userId, req.body.type)));

module.exports = router;
```

Expected: SQL injection [S2077], hardcoded creds [S2068], MD5 hotspot [S4790], null dereference [S2259], CORS wildcard [S5122]. Gate: **FAILED**.

---

## Step 3: Commit and push

```bash
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app add -A
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app commit -m "<scenario-appropriate message>"
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app push -u origin <branch>
```

Commit messages by scenario:
- `new-vulns` → `Add payment service with Stripe integration`
- `fix-issue` → `Fix SQL injection in user search query`
- `coverage-drop` → `Add reporting service for user analytics`
- `coverage-boost` → `Add unit tests for UserService search and token methods`
- `hotspot` → `Add token service for session and password reset`
- `dep-vuln` → `Add HTTP client for external user data sync`
- `code-smells` → `Add legacy data processing service`
- `mixed` → `Add notification service with email dispatch`

---

## Step 4: Optionally open a PR

Only if `--pr`:
```bash
gh pr create --base main --title "<message matching commit>" --body ""
```

---

## Step 5: Report to user

Tell the user:
1. Branch name and push status
2. PR URL (if `--pr`)
3. Expected SonarQube findings for the scenario (rule keys from Step 2)
4. Where to view results:
   - Branch: `https://sonarcloud.io/project/overview?id=iainblack-sonar_javascript-app` → switch branch dropdown
   - PR: check the PR on GitHub, or SonarCloud Pull Requests tab
5. Wait time: ~2 minutes after GitHub Actions starts

---

## Reset / cleanup

```bash
gh pr close <pr-number>                                          # if --pr was used
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app checkout main
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app branch -D <branch>
git -C /Users/Iain.black/DemoProjects/GitHub/javascript-app push origin --delete <branch>
```
