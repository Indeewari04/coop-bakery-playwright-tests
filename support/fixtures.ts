import { test as base, expect } from "@playwright/test";
import { useFirebaseEmulators } from "./firebase-emulator";
import { resetEmulators } from "./db";
import { StorePage } from "../pages/StorePage";
import { AdminPage } from "../pages/AdminPage";

type Fixtures = { cleanDatabase: void; store: StorePage; admin: AdminPage };

export const test = base.extend<Fixtures>({
  // Runs first in every test (before beforeEach hooks): empty database, no users
  cleanDatabase: [async ({}, use) => { await resetEmulators(); await use(); }, { auto: true }],
  // The website is connected to the emulators instead of the real Firebase project
  context: async ({ context }, use) => {
    await useFirebaseEmulators(context);
    await use(context);
  },
  page: async ({ page }, use) => {
    page.on("dialog", (d) => d.accept()); // accept "Delete ...?" confirm boxes
    await use(page);
  },
  store: async ({ page }, use) => use(new StorePage(page)),
  admin: async ({ page }, use) => use(new AdminPage(page)),
});

export { expect };
