import { test, expect } from "@playwright/test";
import fs from "node:fs";
import {
  initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, query, where, serverTimestamp } from "firebase/firestore";
import { PROJECT_ID, FIRESTORE_HOST, FIRESTORE_PORT } from "../support/firebase-emulator";

/**
 * Security rules decide who can read and change data, even if someone skips the website and
 * calls Firebase directly. These tests run the real app/firestore.rules in the emulator.
 */
let env: RulesTestEnvironment;

const order = (uid: string, extra: Record<string, unknown> = {}) => ({
  userId: uid, customerName: "Amali", phone: "0771234567", type: "pickup",
  items: [{ id: "p1", name: "Fish Bun", price: 90, qty: 2 }], total: 180, status: "pending",
  createdAt: serverTimestamp(), ...extra,
});

test.describe("Firestore security rules", () => {
  test.beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules: fs.readFileSync("app/firestore.rules", "utf8"), host: FIRESTORE_HOST, port: FIRESTORE_PORT },
    });
  });
  test.afterAll(async () => { await env?.cleanup(); });

  test.beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "admins/manager1"), { name: "Manager", role: "manager" });
      await setDoc(doc(db, "admins/staff1"), { name: "Staff", role: "staff" });
      await setDoc(doc(db, "products/p1"), { name: "Fish Bun", price: 90, available: true });
      await setDoc(doc(db, "orders/o-amali"), order("amali"));
      await setDoc(doc(db, "orders/o-kamal"), order("kamal"));
      await setDoc(doc(db, "ingredients/flour"), { name: "Flour", price: 200 });
      await setDoc(doc(db, "settings/overheads"), { labour: 5000 });
    });
  });

  const as = (uid?: string) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

  test.describe("products", () => {
    test("anyone can read the menu", async () => {
      await assertSucceeds(getDoc(doc(as(), "products/p1")));
    });
    test("customers cannot change prices", async () => {
      await assertFails(updateDoc(doc(as("amali"), "products/p1"), { price: 1 }));
      await assertFails(updateDoc(doc(as(), "products/p1"), { price: 1 }));
    });
    test("staff can change products", async () => {
      await assertSucceeds(updateDoc(doc(as("staff1"), "products/p1"), { price: 95 }));
    });
  });

  test.describe("orders", () => {
    test("a signed-in customer can place an order in their own name", async () => {
      await assertSucceeds(addDoc(collection(as("amali"), "orders"), order("amali")));
    });
    test("visitors who are not signed in cannot order", async () => {
      await assertFails(addDoc(collection(as(), "orders"), order("amali")));
    });
    test("a customer cannot place an order in someone else's name", async () => {
      await assertFails(addDoc(collection(as("amali"), "orders"), order("kamal")));
    });
    test("a new order must start as pending", async () => {
      await assertFails(addDoc(collection(as("amali"), "orders"), order("amali", { status: "ready" })));
    });
    test("an order needs 1 to 50 items", async () => {
      await assertFails(addDoc(collection(as("amali"), "orders"), order("amali", { items: [] })));
      const items = Array.from({ length: 51 }, (_, i) => ({ id: `p${i}`, name: "Bun", price: 50, qty: 1 }));
      await assertFails(addDoc(collection(as("amali"), "orders"), order("amali", { items })));
    });
    test("customers can read their own orders only", async () => {
      await assertSucceeds(getDoc(doc(as("amali"), "orders/o-amali")));
      await assertFails(getDoc(doc(as("amali"), "orders/o-kamal")));
      await assertSucceeds(getDocs(query(collection(as("amali"), "orders"), where("userId", "==", "amali"))));
      await assertFails(getDocs(collection(as("amali"), "orders")));
    });
    test("customers cannot change or delete an order after placing it", async () => {
      await assertFails(updateDoc(doc(as("amali"), "orders/o-amali"), { status: "delivered" }));
      await assertFails(deleteDoc(doc(as("amali"), "orders/o-amali")));
    });
    test("staff can read every order and update the status", async () => {
      await assertSucceeds(getDocs(collection(as("staff1"), "orders")));
      await assertSucceeds(updateDoc(doc(as("staff1"), "orders/o-kamal"), { status: "preparing" }));
    });

    test("[KNOWN ISSUE] the order total must match the item prices", async () => {
      // BUG-02 (see BUGS.md): the rules do not check the total or the prices, so a customer who calls
      // Firebase directly can save a Rs. 1 order for Rs. 180 of food. This test passes once the bug is fixed.
      test.fail(true, "BUG-02: order total and prices are not checked by the rules");
      await assertFails(addDoc(collection(as("amali"), "orders"), order("amali", { total: 1 })));
    });
  });

  test.describe("bakery records", () => {
    test("customers cannot see ingredients or costs", async () => {
      await assertFails(getDoc(doc(as("amali"), "ingredients/flour")));
      await assertFails(getDoc(doc(as("amali"), "settings/overheads")));
    });
    test("staff can read ingredients but only managers can change them", async () => {
      await assertSucceeds(getDoc(doc(as("staff1"), "ingredients/flour")));
      await assertFails(updateDoc(doc(as("staff1"), "ingredients/flour"), { price: 1 }));
      await assertSucceeds(updateDoc(doc(as("manager1"), "ingredients/flour"), { price: 210 }));
    });
    test("staff cannot see the manager-only settings", async () => {
      await assertFails(getDoc(doc(as("staff1"), "settings/overheads")));
      await assertSucceeds(getDoc(doc(as("manager1"), "settings/overheads")));
    });
    test("staff can save a day but only a manager can delete it", async () => {
      await assertSucceeds(setDoc(doc(as("staff1"), "dailyRecords/2026-12-01"), { flourKg: 25 }));
      await assertFails(deleteDoc(doc(as("staff1"), "dailyRecords/2026-12-01")));
      await assertSucceeds(deleteDoc(doc(as("manager1"), "dailyRecords/2026-12-01")));
    });
  });

  test.describe("team", () => {
    test("a customer cannot make themselves an admin", async () => {
      await assertFails(setDoc(doc(as("amali"), "admins/amali"), { name: "Amali", role: "manager" }));
    });
    test("staff cannot promote themselves to manager", async () => {
      await assertFails(updateDoc(doc(as("staff1"), "admins/staff1"), { role: "manager" }));
    });
    test("a manager can only give the roles manager or staff", async () => {
      await assertSucceeds(setDoc(doc(as("manager1"), "admins/newperson"), { name: "New", role: "staff" }));
      await assertFails(setDoc(doc(as("manager1"), "admins/newperson2"), { name: "New", role: "owner" }));
    });
    test("a manager cannot remove themselves", async () => {
      await assertFails(deleteDoc(doc(as("manager1"), "admins/manager1")));
      await assertSucceeds(deleteDoc(doc(as("manager1"), "admins/staff1")));
    });
  });
});
