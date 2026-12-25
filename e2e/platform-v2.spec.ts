import { test, expect } from "@playwright/test";
test.skip(!process.env.TEST_CODE, "Requires a disposable platform deployment");
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  },
});
test("provision, activate, audit and sign out", async ({ page }) => {
  await page.goto(process.env.PLATFORM_ORIGIN!);
  await page.getByLabel("Username").fill(process.env.PLATFORM_USER!);
  await page.getByLabel("Password").fill(process.env.TEST_PASSWORD!);
  await page.getByLabel("Authenticator code").fill(process.env.TEST_CODE!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Add restaurant").click();
  await page.getByLabel("Restaurant name").fill("Valley Cafe");
  await page.getByLabel("Identifier").fill("valley-cafe");
  await page.getByLabel("Administrator username").fill("admin");
  await page.getByLabel("Temporary password").fill(crypto.randomUUID());
  await page.getByText("Create restaurant").click();
  await page.getByLabel("Manage restaurant").selectOption("ACTIVE");
  await page.getByLabel("Reason").fill("Verified business");
  await page.getByText("Confirm change").click();
  await expect(page.locator("section").getByText(/Verified business/)).toBeVisible();
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Authenticator code")).toBeVisible();
});
