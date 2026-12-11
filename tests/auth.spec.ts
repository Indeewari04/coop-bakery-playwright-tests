import { test, expect } from "../support/fixtures";
import { createUser } from "../support/db";

test.describe("Customer website – sign up and sign in", () => {
  test("a new customer can sign up", async ({ store }) => {
    await store.goto();
    await store.signUp("amali@example.com", "secret123");

    await expect(store.toast).toHaveText("Welcome! 👋");
    await store.expectSignedIn();
    await expect(store.myOrdersLink).toBeVisible();
    await expect(store.authModal).not.toHaveClass(/open/);
  });

  test("shows an error when the two passwords do not match", async ({ store }) => {
    await store.goto();
    await store.signUp("amali@example.com", "secret123", "secret456");
    await expect(store.toast).toHaveText("Passwords do not match.");
    await expect(store.authButton).toHaveText("Sign in");
  });

  test("does not allow two accounts with the same email", async ({ store }) => {
    await createUser("amali@example.com");
    await store.goto();
    await store.signUp("amali@example.com", "secret123");
    await expect(store.toast).toHaveText("An account already exists with this email. Please sign in.");
  });

  test("blocks passwords shorter than 6 characters", async ({ store }) => {
    await store.goto();
    await store.signUp("amali@example.com", "123", "123");
    // the browser's own form check stops the form, so no account is made
    await expect(store.authModal.locator("[name=password]")).toHaveJSProperty("validity.tooShort", true);
    await expect(store.authButton).toHaveText("Sign in");
  });

  test("an existing customer can sign in and sign out", async ({ store }) => {
    const user = await createUser("amali@example.com", "secret123");
    await store.goto();
    await store.signIn(user.email, user.password);
    await store.expectSignedIn();

    await store.authButton.click();
    await expect(store.toast).toHaveText("Signed out");
    await expect(store.authButton).toHaveText("Sign in");
    await expect(store.myOrdersLink).toBeHidden();
  });

  test("shows a friendly error for a wrong password", async ({ store }) => {
    // BUG-01 (see BUGS.md): authError() does not translate "auth/wrong-password" or "auth/user-not-found",
    // so the customer sees "Firebase: Error (auth/wrong-password)." This test passes once the bug is fixed.
    test.fail(true, "BUG-01: raw Firebase error shown for a wrong password");
    const user = await createUser("amali@example.com", "secret123");
    await store.goto();
    await store.signIn(user.email, "wrong-pass");
    await expect(store.toast).toHaveClass(/error/);
    await expect(store.toast).toHaveText("Wrong email or password.");
    await expect(store.authButton).toHaveText("Sign in");
  });

  test("shows an error for an email that has no account", async ({ store }) => {
    await store.goto();
    await store.signIn("nobody@example.com", "secret123");
    await expect(store.toast).toHaveClass(/error/);
    await expect(store.authButton).toHaveText("Sign in");
  });
});
