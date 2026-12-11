import { test, expect } from "../support/fixtures";
import { seedProducts, createUser, getOrders, seedOrder, type TestUser } from "../support/db";
import { Timestamp } from "firebase-admin/firestore";

const at = (iso: string) => Timestamp.fromDate(new Date(iso));

test.describe("Customer website – placing an order", () => {
  let customer: TestUser;

  test.beforeEach(async ({ store }) => {
    await seedProducts();
    customer = await createUser("amali@example.com", "secret123");
    await store.goto();
  });

  test("an empty cart cannot be ordered", async ({ store }) => {
    await store.openCart();
    await store.fillCheckout({ name: "Amali", phone: "0771234567" });
    await store.placeOrder();
    await expect(store.toast).toHaveText("Your cart is empty.");
  });

  test("asks the customer to sign in before ordering", async ({ store }) => {
    await store.addToCart("Fish Bun");
    await store.openCart();
    await store.fillCheckout({ name: "Amali", phone: "0771234567" });
    await store.placeOrder();

    await expect(store.toast).toHaveText("Please sign in to place an order.");
    await expect(store.authModal).toHaveClass(/open/);
    expect(await getOrders()).toHaveLength(0);
  });

  for (const phone of ["771234567", "07712345678", "1234567890", "07712abcde"]) {
    test(`rejects the invalid phone number "${phone}"`, async ({ store }) => {
      await store.signIn(customer.email, customer.password);
      await store.addToCart("Fish Bun");
      await store.openCart();
      await store.fillCheckout({ name: "Amali", phone });
      await store.placeOrder();

      await expect(store.toast).toHaveText("Enter the phone number as 0XXXXXXXXX.");
      expect(await getOrders()).toHaveLength(0);
    });
  }

  test("needs an address for delivery", async ({ store }) => {
    await store.signIn(customer.email, customer.password);
    await store.addToCart("Fish Bun");
    await store.openCart();
    await store.fillCheckout({ name: "Amali", phone: "0771234567", type: "delivery", address: "   " });
    await store.placeOrder();

    await expect(store.toast).toHaveText("Please enter an address for delivery.");
    expect(await getOrders()).toHaveLength(0);
  });

  test("places a pickup order and saves it correctly", async ({ store }) => {
    await store.signIn(customer.email, customer.password);
    await store.expectSignedIn();
    await store.addToCart("Fish Bun", 2);
    await store.addToCart("Sandwich Bread");
    await store.openCart();
    await store.fillCheckout({ name: "  Amali Silva ", phone: "077 123-4567", note: "Please slice the bread" });
    await store.placeOrder();

    await expect(store.toast).toHaveText(/^Order placed! Order #[A-Z0-9]{6} 🎉$/);
    await expect(store.cartCount).toHaveText("0");
    await expect(store.cartDrawer).not.toHaveClass(/open/);

    const [order] = await getOrders();
    expect(order).toMatchObject({
      userId: customer.uid,
      email: customer.email,
      customerName: "Amali Silva", // spaces trimmed
      phone: "0771234567",        // spaces and dashes removed
      type: "pickup",
      note: "Please slice the bread",
      status: "pending",
      total: 360,
    });
    expect(order.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Fish Bun", qty: 2, price: 90 }),
      expect.objectContaining({ name: "Sandwich Bread", qty: 1, price: 180 }),
    ]));
  });

  test("places a delivery order with an address", async ({ store }) => {
    await store.signIn(customer.email, customer.password);
    await store.addToCart("Butter Cake (500g)");
    await store.openCart();
    await store.fillCheckout({ name: "Amali", phone: "0771234567", type: "delivery", address: "12 Temple Road, Galnewa" });
    await store.placeOrder();

    await expect(store.toast).toContainText("Order placed!");
    const [order] = await getOrders();
    expect(order).toMatchObject({ type: "delivery", address: "12 Temple Road, Galnewa", total: 950 });
  });

  test("the order number in the message matches the saved order", async ({ store }) => {
    await store.signIn(customer.email, customer.password);
    await store.addToCart("Roast Paan");
    await store.openCart();
    await store.fillCheckout({ name: "Amali", phone: "0771234567" });
    await store.placeOrder();

    await expect(store.toast).toContainText("Order placed!");
    const [order] = await getOrders();
    await expect(store.toast).toContainText(`#${order.id.slice(0, 6).toUpperCase()}`);
  });

  test("My orders shows only the customer's own orders, newest first", async ({ store }) => {
    const other = await createUser("other@example.com");
    await seedOrder(customer, { items: [{ id: "a", name: "Roast Paan", price: 70, qty: 1 }], total: 70, status: "delivered", createdAt: at("2026-12-01T08:00:00") });
    await seedOrder(other, { customerName: "Someone Else", items: [{ id: "b", name: "Doughnut", price: 100, qty: 5 }], total: 500, createdAt: at("2026-12-02T08:00:00") });
    await seedOrder(customer, { items: [{ id: "c", name: "Fish Bun", price: 90, qty: 3 }], total: 270, status: "ready", createdAt: at("2026-12-03T08:00:00") });

    await store.signIn(customer.email, customer.password);
    await store.expectSignedIn();
    const list = await store.openMyOrders();

    const cards = list.locator(".order-card");
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText("Fish Bun × 3");
    await expect(cards.nth(0).locator(".status")).toHaveText("ready");
    await expect(cards.nth(1)).toContainText("Roast Paan × 1");
    await expect(list).not.toContainText("Doughnut");
  });
});
