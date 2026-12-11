import { type Page, type Locator, expect } from "@playwright/test";

/** The staff admin panel (admin.html). */
export class AdminPage {
  readonly loginView: Locator;
  readonly noAdminView: Locator;
  readonly adminView: Locator;
  readonly roleBadge: Locator;
  readonly toast: Locator;
  readonly productForm: Locator;

  constructor(readonly page: Page) {
    this.loginView = page.locator("#login-view");
    this.noAdminView = page.locator("#noadmin-view");
    this.adminView = page.locator("#admin-view");
    this.roleBadge = page.locator("#role-badge");
    this.toast = page.locator("#toast");
    this.productForm = page.locator("#product-form");
  }

  async goto() {
    await this.page.goto("/admin.html");
  }

  async login(email: string, password: string) {
    await this.goto();
    await expect(this.loginView).toBeVisible();
    await this.loginView.locator("[name=email]").fill(email);
    await this.loginView.locator("[name=password]").fill(password);
    await this.loginView.getByRole("button", { name: /Sign in/ }).click();
  }

  async loginAsTeam(email: string, password: string) {
    await this.login(email, password);
    await expect(this.adminView).toBeVisible();
  }

  tab(name: string) { return this.page.locator(`button[data-tab="${name}"]`); }
  async openTab(name: string) {
    await this.tab(name).click();
    await expect(this.page.locator(`#tab-${name}`)).toBeVisible();
  }

  // ---------- Orders ----------
  orderCards() { return this.page.locator("#orders .order-card"); }
  orderCard(customer: string) { return this.orderCards().filter({ hasText: customer }); }
  statusFilter(name: string) { return this.page.locator("#status-filters").getByRole("button", { name, exact: true }); }

  // ---------- Products ----------
  productRow(name: string) { return this.page.locator("#product-list .prod-row").filter({ has: this.page.locator("strong", { hasText: new RegExp(`^${name.replace(/[()]/g, "\\$&")}$`) }) }); }
  async saveProduct(p: { name: string; category: string; price: number; description?: string; available?: boolean }) {
    const f = this.productForm;
    await f.locator("[name=name]").fill(p.name);
    await f.locator("[name=category]").fill(p.category);
    await f.locator("[name=price]").fill(String(p.price));
    if (p.description !== undefined) await f.locator("[name=description]").fill(p.description);
    if (p.available !== undefined) await f.locator("[name=available]").setChecked(p.available);
    await f.getByRole("button", { name: /Save/ }).click();
  }
}
