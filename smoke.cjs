// Run against an isolated local test database only.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

async function run() {
  const api = "http://127.0.0.1:8011";
  const web = "http://localhost:3000";
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    async function post(path, body, token) {
      const response = await fetch(api + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      });
      assert(response.ok, path + " " + response.status);
      return response.json();
    }
    async function account(name) {
      const credentials = {
        name,
        email: crypto.randomUUID() + "@example.test",
        password: crypto.randomUUID(),
      };
      await post("/auth/signup", credentials);
      return (await post("/auth/login", credentials)).access_token;
    }
    const a = await account("Alex"),
      b = await account("Sam");
    const pair = await post("/couples/create", {}, a);
    await post("/couples/join/" + pair.invite_code, {}, b);
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(60000);
    await page.route("http://localhost:8000/**", route =>
      route.continue({url: route.request().url().replace("http://localhost:8000", api)}));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(
      (token) => localStorage.setItem("token", token),
      a,
    );
    await page.goto(web + "/dashboard");
    await page.getByText("Explore all 10 features").click();
    await page.locator(".catalog").waitFor();
    const links = await page
      .locator(".catalog a")
      .evaluateAll((els) => els.map((el) => el.href));
    assert.equal(links.length, 10);
    for (const link of links) {
      await page.goto(link);
      await page
        .locator(".space-shell")
        .filter({ hasText: "Nothing here yet." })
        .waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        link,
      );
      if (link.endsWith("/mind")) {
        await page.locator("textarea").fill("Only for me");
        await page.getByText("Save privately").click();
        await page.locator("article").waitFor();
        await page.reload();
        await page.locator("article").waitFor();
        const other = await fetch(api + "/spaces", {
          headers: { Authorization: "Bearer " + b },
        });
        assert.deepEqual(await other.json(), []);
      }
      console.log("OK", link);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
