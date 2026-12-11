# Bugs found by the tests

Each bug has a test that is marked with `test.fail(...)`. The test is expected to fail while the bug exists,
so the suite still passes. When the bug is fixed, that test starts passing and Playwright reports it,
reminding you to remove the `test.fail` line.

## BUG-01 · Raw Firebase error shown for a wrong password

| | |
|---|---|
| **Where** | Customer website → Sign in (`js/firebase.js`, `authError()`) |
| **Severity** | Low (wording only) |
| **Test** | `tests/auth.spec.ts` → *shows a friendly error for a wrong password* |

**Steps**
1. Create an account.
2. Sign in with the right email and a wrong password.

**Expected:** "Wrong email or password."
**Actual:** "Firebase: Error (auth/wrong-password)."

**Why:** `authError()` only translates `auth/invalid-credential`. Firebase returns
`auth/wrong-password` and `auth/user-not-found` when *email enumeration protection* is turned off
(for example in the emulator and in older projects).

**Fix:** add both codes to the map in `authError()`:
```js
"auth/wrong-password": "Wrong email or password.",
"auth/user-not-found": "Wrong email or password.",
```

## BUG-02 · Order total is not checked by the security rules

| | |
|---|---|
| **Where** | `firestore.rules` → `match /orders/{id}` |
| **Severity** | Medium (business risk) |
| **Test** | `tests/firestore-rules.spec.ts` → *[KNOWN ISSUE] the order total must match the item prices* |

**Steps**
1. Sign in as a customer.
2. Skip the website and call Firestore directly (for example from the browser console).
3. Create an order for 2 Fish Buns (Rs. 180) with `total: 1`.

**Expected:** the order is rejected.
**Actual:** the order is saved with a total of Rs. 1, and the admin panel shows Rs. 1.00.

**Why:** the website calculates the total in the browser, and the rules only check `userId`, `status`
and the number of items. Prices and the total are trusted as sent.

**Fix options**
- Staff confirm the total before preparing an order (the admin panel already shows every line price), or
- calculate the total on the server with a Cloud Function, or
- in the rules, check that `total` equals the sum of `price × qty` for each item and that each price matches `products/{id}`.
