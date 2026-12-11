import { test, expect } from "../support/fixtures";
import { createUser, createTeamMember, seedOrder, seedProducts, adminDb, type TestUser } from "../support/db";
import { useFirebaseEmulators } from "../support/firebase-emulator";
import { StorePage } from "../pages/StorePage";

test.describe("Admin panel – orders", () => {
  let customer: TestUser;

  test.beforeEach(async () => {
    customer = await createUser("amali@example.com", "secret123");
  });

  test("staff see the order details and the pending count", async ({ admin }) => {
    await seedOrder(customer, {
      customerName: "Amali Silva", type: "delivery", address: "12 Temple Road", note: "Ring the bell",
      items: [{ id: "a", name: "Fish Bun", price: 90, qty: 2 }, { id: "b", name: "Roast Paan", price: 70, qty: 1 }], total: 250,
    });
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);
    await admin.openTab("orders");

    await expect(admin.page.locator("#pending-count")).toHaveText("(1)");
    const card = admin.orderCard("Amali Silva");
    await expect(card).toContainText("0771234567");
    await expect(card).toContainText("12 Temple Road");
    await expect(card).toContainText("Ring the bell");
    await expect(card).toContainText("Fish Bun × 2 — Rs. 180.00");
    await expect(card).toContainText("Roast Paan × 1 — Rs. 70.00");
    await expect(card.locator(".price")).toHaveText("Rs. 250.00");
    await expect(card.locator(".status")).toHaveText("pending");
  });

  test("changing the status saves it and the customer sees it", async ({ admin, browser }) => {
    const orderId = await seedOrder(customer);
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);
    await admin.openTab("orders");

    await admin.orderCards().first().locator("select").selectOption("preparing");
    await expect(admin.toast).toHaveText("Status → preparing");
    await expect.poll(async () => (await adminDb.doc(`orders/${orderId}`).get()).get("status")).toBe("preparing");
    await expect(admin.page.locator("#pending-count")).toHaveText("");

    // The customer checks "My orders" in their own browser
    const ctx = await browser.newContext();
    await useFirebaseEmulators(ctx);
    const store = new StorePage(await ctx.newPage());
    await store.goto();
    await store.signIn(customer.email, customer.password);
    await store.expectSignedIn();
    const list = await store.openMyOrders();
    await expect(list.locator(".status")).toHaveText("preparing");
    await ctx.close();
  });

  test("the Active filter hides finished orders", async ({ admin }) => {
    await seedOrder(customer, { customerName: "Pending Customer", status: "pending" });
    await seedOrder(customer, { customerName: "Ready Customer", status: "ready" });
    await seedOrder(customer, { customerName: "Delivered Customer", status: "delivered" });
    await seedOrder(customer, { customerName: "Cancelled Customer", status: "cancelled" });
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);
    await admin.openTab("orders");

    await expect(admin.orderCards()).toHaveCount(2);
    await expect(admin.orderCard("Delivered Customer")).toHaveCount(0);

    await admin.statusFilter("delivered").click();
    await expect(admin.orderCards()).toHaveCount(1);
    await expect(admin.orderCards()).toContainText("Delivered Customer");

    await admin.statusFilter("All").click();
    await expect(admin.orderCards()).toHaveCount(4);
  });

  test("a new order from the website appears without reloading", async ({ admin, browser }) => {
    await seedProducts();
    await seedOrder(customer, { customerName: "Earlier Customer" });
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);
    await admin.openTab("orders");
    await expect(admin.orderCards()).toHaveCount(1);

    // A customer orders from another browser
    const ctx = await browser.newContext();
    await useFirebaseEmulators(ctx);
    const store = new StorePage(await ctx.newPage());
    await store.goto();
    await store.signIn(customer.email, customer.password);
    await store.expectSignedIn();
    await store.addToCart("Chicken Roll", 2);
    await store.openCart();
    await store.fillCheckout({ name: "Live Customer", phone: "0711111111" });
    await store.placeOrder();
    await expect(store.toast).toContainText("Order placed!");
    await ctx.close();

    await expect(admin.toast).toHaveText("🔔 New order received!");
    await expect(admin.orderCards()).toHaveCount(2);
    await expect(admin.orderCards().first()).toContainText("Live Customer");
    await expect(admin.page.locator("#pending-count")).toHaveText("(2)");
  });
});
