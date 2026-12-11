import { test, expect } from "../support/fixtures";
import { seedProducts, adminDb } from "../support/db";

test.describe("Customer website – cart", () => {
  test.beforeEach(async ({ store }) => {
    await seedProducts();
    await store.goto();
  });

  test("adds a product and updates the cart count", async ({ store }) => {
    await store.addToCart("Fish Bun");
    await expect(store.toast).toHaveText("Fish Bun added to cart ✓");
    await expect(store.cartCount).toHaveText("1");
  });

  test("adds up quantities and the total", async ({ store }) => {
    await store.addToCart("Fish Bun", 2);
    await store.addToCart("Butter Cake (500g)");
    await store.openCart();

    await expect(store.cartRow("Fish Bun").locator(".qty span")).toHaveText("2");
    await expect(store.cartCount).toHaveText("3");
    await expect(store.cartTotal).toHaveText("Rs. 1,130.00"); // 2 × 90 + 950
  });

  test("changes quantity with + and − and removes an item at zero", async ({ store }) => {
    await store.addToCart("Fish Bun");
    await store.openCart();

    await store.changeQty("Fish Bun", "+");
    await expect(store.cartTotal).toHaveText("Rs. 180.00");
    await store.changeQty("Fish Bun", "−");
    await store.changeQty("Fish Bun", "−");

    await expect(store.cartRow("Fish Bun")).toHaveCount(0);
    await expect(store.page.locator("#cart-items")).toHaveText("Your cart is empty.");
    await expect(store.cartTotal).toHaveText("Rs. 0.00");
  });

  test("keeps the cart after the page is reloaded", async ({ store }) => {
    await store.addToCart("Chicken Roll", 3);
    await store.page.reload();
    await expect(store.cartCount).toHaveText("3");
    await store.openCart();
    await expect(store.cartTotal).toHaveText("Rs. 360.00");
  });

  test("uses the latest price when the bakery changes a price", async ({ store }) => {
    await store.addToCart("Fish Bun", 2);
    const snap = await adminDb.collection("products").where("name", "==", "Fish Bun").get();
    await snap.docs[0].ref.update({ price: 100 });

    await store.openCart();
    await expect(store.cartTotal).toHaveText("Rs. 200.00");
  });

  test("drops an item from the cart when the bakery stops selling it", async ({ store }) => {
    await store.addToCart("Fish Bun");
    await store.addToCart("Roast Paan");
    const snap = await adminDb.collection("products").where("name", "==", "Fish Bun").get();
    await snap.docs[0].ref.update({ available: false });

    await store.openCart();
    await expect(store.cartRow("Fish Bun")).toHaveCount(0);
    await expect(store.cartTotal).toHaveText("Rs. 70.00");
  });
});
