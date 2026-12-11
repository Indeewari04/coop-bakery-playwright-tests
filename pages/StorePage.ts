import { type Page, type Locator, expect } from "@playwright/test";

/** The customer website (index.html): menu, cart, sign in and orders. */
export class StorePage {
  readonly toast: Locator;
  readonly cartCount: Locator;
  readonly cartTotal: Locator;
  readonly cartDrawer: Locator;
  readonly authModal: Locator;
  readonly authButton: Locator;
  readonly myOrdersLink: Locator;
  readonly checkout: Locator;

  constructor(readonly page: Page) {
    this.toast = page.locator("#toast");
    this.cartCount = page.locator("#cart-count");
    this.cartTotal = page.locator("#cart-total");
    this.cartDrawer = page.locator("#cart-drawer");
    this.authModal = page.locator("#auth-modal");
    this.authButton = page.locator("#auth-btn");
    this.myOrdersLink = page.locator("#my-orders-link");
    this.checkout = page.locator("#checkout-form");
  }

  async goto() {
    await this.page.goto("/index.html");
    await expect(this.page.locator("#products")).not.toContainText("Loading the menu");
  }

  // ---------- Menu ----------
  menuTiles() { return this.page.locator("#products .tile"); }
  menuTile(name: string) { return this.page.locator("#products .tile").filter({ has: this.page.getByRole("heading", { name, exact: true }) }); }
  topProducts() { return this.page.locator("#featured .pcard"); }
  categoryTab(name: string) { return this.page.locator("#filters").getByRole("button", { name, exact: true }); }

  async addToCart(name: string, times = 1) {
    for (let i = 0; i < times; i++) await this.menuTile(name).getByRole("button", { name: "Add" }).click();
  }

  // ---------- Cart ----------
  async openCart() {
    await this.page.locator("#cart-btn").click();
    await expect(this.cartDrawer).toHaveClass(/open/);
  }
  cartRow(name: string) { return this.page.locator("#cart-items .cart-row").filter({ hasText: name }); }
  async changeQty(name: string, direction: "+" | "−") {
    await this.cartRow(name).getByRole("button", { name: direction, exact: true }).click();
  }

  async fillCheckout(d: { name?: string; phone?: string; type?: "pickup" | "delivery"; address?: string; note?: string }) {
    const f = this.checkout;
    if (d.name !== undefined) await f.locator("[name=name]").fill(d.name);
    if (d.phone !== undefined) await f.locator("[name=phone]").fill(d.phone);
    if (d.type) await f.locator(`input[name=type][value=${d.type}]`).check();
    if (d.address !== undefined) await f.locator("[name=address]").fill(d.address);
    if (d.note !== undefined) await f.locator("[name=note]").fill(d.note);
  }
  async placeOrder() { await this.checkout.getByRole("button", { name: /Place order/ }).click(); }

  // ---------- Sign up / sign in ----------
  async openAuth() {
    await this.authButton.click();
    await expect(this.authModal).toHaveClass(/open/);
  }
  async signUp(email: string, password: string, confirm = password) {
    await this.openAuth();
    await this.authModal.locator("[name=email]").fill(email);
    await this.authModal.locator("[name=password]").fill(password);
    await this.authModal.locator("[name=confirm]").fill(confirm);
    await this.authModal.locator("#auth-submit").click();
  }
  async signIn(email: string, password: string) {
    await this.openAuth();
    await this.authModal.locator("#auth-toggle").click();
    await expect(this.authModal.locator("#auth-submit")).toHaveText(/Sign in/);
    await this.authModal.locator("[name=email]").fill(email);
    await this.authModal.locator("[name=password]").fill(password);
    await this.authModal.locator("#auth-submit").click();
  }
  async expectSignedIn() { await expect(this.authButton).toHaveText("Sign out"); }

  async openMyOrders() {
    await this.myOrdersLink.click();
    const list = this.page.locator("#my-orders");
    await expect(list).not.toContainText("Loading");
    return list;
  }
}
