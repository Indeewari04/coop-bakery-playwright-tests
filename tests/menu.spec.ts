import { test, expect } from "../support/fixtures";
import { seedProducts, PRODUCTS } from "../support/db";

test.describe("Customer website – menu", () => {
  test("shows every available product with its price", async ({ store }) => {
    await seedProducts();
    await store.goto();

    await expect(store.menuTiles()).toHaveCount(PRODUCTS.length);
    await expect(store.menuTile("Fish Bun")).toContainText("Rs. 90.00");
    await expect(store.menuTile("Butter Cake (500g)")).toContainText("Rs. 950.00");
    await expect(store.page.locator("#stat-items")).toHaveText(String(PRODUCTS.length));
  });

  test("lists products in the order set by the bakery", async ({ store }) => {
    await seedProducts();
    await store.goto();
    await expect(store.menuTiles().locator("h3")).toHaveText(PRODUCTS.map((p) => p.name));
  });

  test("does not show products that are hidden", async ({ store }) => {
    await seedProducts([...PRODUCTS, { name: "Old Cake", category: "Cakes", price: 500, available: false }]);
    await store.goto();

    await expect(store.menuTiles()).toHaveCount(PRODUCTS.length);
    await expect(store.menuTile("Old Cake")).toHaveCount(0);
  });

  test("filters the menu by category", async ({ store }) => {
    await seedProducts();
    await store.goto();

    await expect(store.page.locator("#filters button")).toHaveText(["All", "Bread", "Buns", "Short eats", "Cakes"]);
    await store.categoryTab("Bread").click();
    await expect(store.menuTiles().locator("h3")).toHaveText(["Sandwich Bread", "Roast Paan"]);
    await expect(store.categoryTab("Bread")).toHaveClass(/active/);

    await store.categoryTab("All").click();
    await expect(store.menuTiles()).toHaveCount(PRODUCTS.length);
  });

  test("puts products marked as Top first in Top Products (max 6)", async ({ store }) => {
    const many = Array.from({ length: 8 }, (_, i) => ({ name: `Item ${i + 1}`, category: "Buns", price: 50, order: i + 1 }));
    many[6].hero = true; // Item 7
    await seedProducts(many);
    await store.goto();

    await expect(store.topProducts()).toHaveCount(6);
    await expect(store.topProducts().first()).toContainText("Item 7");
  });

  test("shows a friendly message when there are no products yet", async ({ store }) => {
    await store.goto();
    await expect(store.page.locator("#products")).toContainText("No items yet.");
    await expect(store.page.locator("#featured")).toContainText("The menu will appear here soon.");
  });
});
