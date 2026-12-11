import { test, expect } from "../support/fixtures";
import { createTeamMember, seedProducts, adminDb } from "../support/db";
import { useFirebaseEmulators } from "../support/firebase-emulator";
import { StorePage } from "../pages/StorePage";
import type { Browser } from "@playwright/test";

async function openStore(browser: Browser) {
  const ctx = await browser.newContext();
  await useFirebaseEmulators(ctx);
  const store = new StorePage(await ctx.newPage());
  await store.goto();
  return { store, close: () => ctx.close() };
}

test.describe("Admin panel – products", () => {
  test.beforeEach(async ({ admin }) => {
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);
    await admin.openTab("products");
  });

  test("a new product appears on the website", async ({ admin, browser }) => {
    await admin.saveProduct({ name: "Kimbula Bun", category: "Buns", price: 80, description: "Sugar-topped bun" });
    await expect(admin.toast).toHaveText("Saved ✓");
    await expect(admin.productRow("Kimbula Bun")).toContainText("Rs. 80.00");

    const { store, close } = await openStore(browser);
    await expect(store.menuTile("Kimbula Bun")).toContainText("Rs. 80.00");
    await close();
  });

  test("editing a price updates the website", async ({ admin, browser }) => {
    await seedProducts();
    await admin.productRow("Fish Bun").getByRole("button", { name: "Edit" }).click();
    await expect(admin.page.locator("#form-title")).toHaveText("Edit product");
    await expect(admin.productForm.locator("[name=price]")).toHaveValue("90");

    await admin.productForm.locator("[name=price]").fill("95");
    await admin.productForm.getByRole("button", { name: /Save/ }).click();
    await expect(admin.toast).toHaveText("Saved ✓");
    await expect(admin.page.locator("#form-title")).toHaveText("New product");
    await expect(admin.productRow("Fish Bun")).toContainText("Rs. 95.00");

    const { store, close } = await openStore(browser);
    await expect(store.menuTile("Fish Bun")).toContainText("Rs. 95.00");
    await close();
  });

  test("Hide removes a product from the website and Show brings it back", async ({ admin, browser }) => {
    await seedProducts();
    const { store, close } = await openStore(browser);
    await expect(store.menuTile("Roast Paan")).toHaveCount(1);

    await admin.productRow("Roast Paan").getByRole("button", { name: "Hide" }).click();
    await expect(admin.productRow("Roast Paan")).toContainText("(hidden)");
    await expect(store.menuTile("Roast Paan")).toHaveCount(0);

    await admin.productRow("Roast Paan").getByRole("button", { name: "Show" }).click();
    await expect(store.menuTile("Roast Paan")).toHaveCount(1);
    await close();
  });

  test("deleting a product removes it", async ({ admin }) => {
    await seedProducts();
    await admin.productRow("Chicken Roll").getByRole("button", { name: "✕" }).click();
    await expect(admin.productRow("Chicken Roll")).toHaveCount(0);
    await expect.poll(async () => (await adminDb.collection("products").where("name", "==", "Chicken Roll").get()).size).toBe(0);
  });

  test("a price is required and cannot be negative", async ({ admin }) => {
    const f = admin.productForm;
    await f.locator("[name=name]").fill("Test Bun");
    await f.locator("[name=category]").fill("Buns");
    await f.locator("[name=price]").fill("-5");
    await f.getByRole("button", { name: /Save/ }).click();

    await expect(f.locator("[name=price]")).toHaveJSProperty("validity.rangeUnderflow", true);
    await expect(admin.toast).not.toHaveText("Saved ✓");
    expect((await adminDb.collection("products").get()).empty).toBe(true);
  });

  test("only 6 products can be marked as Top", async ({ admin }) => {
    await seedProducts(Array.from({ length: 7 }, (_, i) => ({ name: `Item ${i + 1}`, category: "Buns", price: 50, hero: i < 6 })));
    await admin.productRow("Item 7").getByRole("button", { name: /Top/ }).click();

    await expect(admin.toast).toHaveText("Only 6 items can be in Top Products. Remove ★ from one first.");
    const snap = await adminDb.collection("products").where("hero", "==", true).get();
    expect(snap.size).toBe(6);
  });
});
