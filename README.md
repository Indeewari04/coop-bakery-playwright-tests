# 🥖 Co-op Bakery – Playwright Test Suite

End-to-end, integration and security-rules tests for the
**[Galnewa Co-op Bakery website](https://github.com/Indeewari04/coop-bakery)**
([live site](https://galnewa-coop-bakery.netlify.app)), a Firebase web app with online ordering
and a staff admin panel.

**75 automated tests · 10 spec files · 2 bugs found ([BUGS.md](BUGS.md))**

The tests run against the **Firebase Emulator Suite**, so they never touch the real database,
never create real orders, and start from an empty database every time.

## What is tested

| Area | Spec file | Tests | What it checks |
|---|---|---:|---|
| Menu | `menu.spec.ts` | 6 | Products and prices, display order, hidden items, category filter, Top Products limit, empty state |
| Cart | `cart.spec.ts` | 6 | Add, quantity +/−, totals, saved after reload, uses the latest price, drops items the bakery stops selling |
| Sign up / sign in | `auth.spec.ts` | 7 | Sign up, password mismatch, duplicate email, short password, sign in/out, wrong password, unknown email |
| Checkout | `checkout.spec.ts` | 11 | Empty cart, sign-in required, 4 invalid phone numbers, delivery address, saved order data, order number, *My orders* privacy and sorting |
| Admin access | `admin-access.spec.ts` | 7 | Visitors, customers without access, wrong password, manager vs staff tabs, sign out |
| Admin orders | `admin-orders.spec.ts` | 4 | Order details, status change seen by the customer, status filters, new orders appear live |
| Admin products | `admin-products.spec.ts` | 6 | Add, edit price, hide/show, delete, form validation, max 6 Top items – checked on the live website |
| Team | `admin-team.spec.ts` | 3 | Add staff by UID, invalid UID, a manager cannot remove themselves |
| Recipe costing | `costing.spec.ts` | 5 | `calcRecipe()` with known numbers: flour-based ratios, fixed amounts, fillings, empty input, deleted ingredients |
| Security rules | `firestore-rules.spec.ts` | 20 | Who can read and write products, orders, ingredients, settings, daily records and the team |

Test techniques used: **Page Object Model**, data-driven tests, negative and edge cases,
multi-user tests (customer and staff in two browsers at once), real-time update checks,
role-based access checks and security-rules testing.

## How it works

```
 Playwright test ──► Website (served from ./app) ──► Firebase SDK ──► Auth + Firestore EMULATORS
        │                                                              ▲
        └──── firebase-admin: prepares test data / checks results ─────┘
```

- `support/firebase-emulator.ts` – the website loads Firebase from `www.gstatic.com`. During tests these
  requests are answered locally with small wrappers that switch the project to `demo-coop-bakery` and
  connect it to the emulators. **The website's code is not changed.**
- `support/db.ts` – resets the emulators before every test and creates users, products and orders.
- `pages/` – page objects for the customer website (`StorePage`) and the admin panel (`AdminPage`).
- `tests/firestore-rules.spec.ts` – runs the real `firestore.rules` with `@firebase/rules-unit-testing`.

## Run the tests

**You need:** [Node.js 20+](https://nodejs.org), [Java 21+](https://adoptium.net) (for the Firestore emulator) and Git.

```bash
git clone https://github.com/Indeewari04/coop-bakery-playwright-tests.git
cd coop-bakery-playwright-tests
npm install
npx playwright install chromium
npm test
```

The first `npm test` downloads the website into `./app` and the Firestore emulator (about 60 MB, one time only).

| Command | What it does |
|---|---|
| `npm test` | Run all tests |
| `npm run test:headed` | Run with the browser visible |
| `npm run test:ui` | Open Playwright's UI mode to watch and debug tests |
| `npm run report` | Open the HTML report of the last run |

To test a local copy of the website, delete `./app` and run `APP_REPO=../coop-bakery npm test`.

## Project structure

```
├── pages/                 Page objects (StorePage, AdminPage)
├── support/
│   ├── firebase-emulator.ts   Connects the website to the emulators
│   ├── db.ts                  Test data and emulator reset (firebase-admin)
│   ├── fixtures.ts            Playwright fixtures used by every test
│   ├── get-app.mjs            Downloads the website into ./app
│   └── static-server.mjs      Serves ./app on http://127.0.0.1:5173
├── tests/                 10 spec files
├── BUGS.md                Bugs found, with steps and fixes
├── firebase.json          Emulator settings
└── playwright.config.ts
```

## Tech
Playwright · TypeScript · Firebase Emulator Suite (Auth, Firestore) · firebase-admin · @firebase/rules-unit-testing · Node.js
