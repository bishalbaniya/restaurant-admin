import { test, expect } from "@playwright/test";
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH } });
test("platform portal requires authenticator", async ({ page }) => {
  await page.goto("http://localhost:5174/");
  await expect(page.getByLabel("Authenticator code")).toBeVisible();
});
