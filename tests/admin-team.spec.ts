import { test, expect } from "../support/fixtures";
import { createTeamMember, createUser, adminDb } from "../support/db";

test.describe("Admin panel – team (manager only)", () => {
  test("a manager can add a customer as staff using their UID", async ({ admin }) => {
    const manager = await createTeamMember("manager");
    const newcomer = await createUser("kamal@example.com");
    await admin.loginAsTeam(manager.email, manager.password);
    await admin.openTab("team");

    const form = admin.page.locator("#team-form");
    await form.locator("[name=uid]").fill(newcomer.uid);
    await form.locator("[name=name]").fill("Kamal");
    await form.locator("[name=role]").selectOption("staff");
    await form.getByRole("button", { name: /Save/ }).click();

    await expect(admin.toast).toHaveText("Saved ✓");
    const row = admin.page.locator("#team-list .prod-row").filter({ hasText: "Kamal" });
    await expect(row.locator(".role-badge")).toHaveText("Staff");
    await expect.poll(async () => (await adminDb.doc(`admins/${newcomer.uid}`).get()).data()).toEqual({ name: "Kamal", role: "staff" });
  });

  test("rejects a UID that is not valid", async ({ admin }) => {
    const manager = await createTeamMember("manager");
    await admin.loginAsTeam(manager.email, manager.password);
    await admin.openTab("team");

    const form = admin.page.locator("#team-form");
    await form.locator("[name=uid]").fill("abc-123");
    await form.locator("[name=name]").fill("Someone");
    await form.getByRole("button", { name: /Save/ }).click();
    await expect(admin.toast).toHaveText("That doesn't look like a valid UID.");
  });

  test("a manager cannot remove themselves, but can remove others", async ({ admin }) => {
    const manager = await createTeamMember("manager");
    const staff = await createTeamMember("staff", "Kamala Staff");
    await admin.loginAsTeam(manager.email, manager.password);
    await admin.openTab("team");

    const meRow = admin.page.locator("#team-list .prod-row").filter({ hasText: "(you)" });
    await expect(meRow.getByRole("button", { name: "Remove" })).toHaveCount(0);

    await admin.page.locator("#team-list .prod-row").filter({ hasText: "Kamala Staff" }).getByRole("button", { name: "Remove" }).click();
    await expect(admin.page.locator("#team-list")).not.toContainText("Kamala Staff");
    await expect.poll(async () => (await adminDb.doc(`admins/${staff.uid}`).get()).exists).toBe(false);
  });
});
