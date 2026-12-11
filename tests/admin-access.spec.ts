import { test, expect } from "../support/fixtures";
import { createUser, createTeamMember } from "../support/db";

const MANAGER_TABS = ["ingredients", "recipes", "reports", "import", "team"];

test.describe("Admin panel – who can get in", () => {
  test("shows the sign-in form to visitors", async ({ admin }) => {
    await admin.goto();
    await expect(admin.loginView).toBeVisible();
    await expect(admin.adminView).toBeHidden();
  });

  test("a customer account gets 'No admin access' with its UID", async ({ admin }) => {
    const user = await createUser("amali@example.com");
    await admin.login(user.email, user.password);

    await expect(admin.noAdminView).toBeVisible();
    await expect(admin.page.locator("#my-uid")).toHaveText(user.uid);
    await expect(admin.adminView).toBeHidden();
  });

  test("shows an error for a wrong password", async ({ admin }) => {
    const manager = await createTeamMember("manager");
    await admin.login(manager.email, "wrong-pass");
    await expect(admin.toast).toHaveClass(/error/);
    await expect(admin.loginView).toBeVisible();
  });

  test("a manager sees every tab", async ({ admin }) => {
    const manager = await createTeamMember("manager");
    await admin.loginAsTeam(manager.email, manager.password);

    await expect(admin.roleBadge).toHaveText("Manager");
    for (const t of ["daily", "orders", "products", ...MANAGER_TABS]) await expect(admin.tab(t)).toBeVisible();
  });

  test("staff only see daily entry, orders and products", async ({ admin }) => {
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);

    await expect(admin.roleBadge).toHaveText("Staff");
    for (const t of ["daily", "orders", "products"]) await expect(admin.tab(t)).toBeVisible();
    for (const t of MANAGER_TABS) await expect(admin.tab(t)).toBeHidden();
  });

  test("opens on the Daily entry tab", async ({ admin }) => {
    const staff = await createTeamMember("staff");
    await admin.loginAsTeam(staff.email, staff.password);
    await expect(admin.tab("daily")).toHaveClass(/active/);
    await expect(admin.page.locator("#tab-daily")).toBeVisible();
  });

  test("signing out goes back to the sign-in form", async ({ admin }) => {
    const manager = await createTeamMember("manager");
    await admin.loginAsTeam(manager.email, manager.password);
    await admin.page.locator("#logout").click();
    await expect(admin.loginView).toBeVisible();
  });
});
