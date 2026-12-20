import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The audio is served from R2, not from this site. tests/media.spec.mjs checks
// it on its own, so these tests stay about the pages themselves.
const MEDIA_HOST = "media.citysoundcollective.com";

// Console lines that are not about the page:
// - "Failed to load resource" names no URL; the response and requestfailed
//   listeners below report the same failure with its URL, so they judge it.
// - Playwright's headless WebKit cannot draw its own media-control icons.
const CONSOLE_NOISE = [/^Failed to load resource/, /^Button failed to load, iconName = /];

function watchForProblems(page) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !CONSOLE_NOISE.some((noise) => noise.test(message.text()))) {
      problems.push(`console error: ${message.text()}`);
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().includes(MEDIA_HOST)) {
      problems.push(`${response.request().method()} ${response.url()} returned ${response.status()}`);
    }
  });
  page.on("requestfailed", (request) => {
    if (!request.url().includes(MEDIA_HOST)) {
      problems.push(`${request.method()} ${request.url()} failed: ${request.failure()?.errorText}`);
    }
  });
  return problems;
}

async function expectAllImagesLoaded(page) {
  const broken = await page.locator("img").evaluateAll((images) =>
    images.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute("src")),
  );
  expect(broken, "images that failed to load").toEqual([]);
}

test.describe("home page", () => {
  test("renders the release with no errors", async ({ page }) => {
    const problems = watchForProblems(page);
    await page.goto("/", { waitUntil: "load" });

    await expect(page).toHaveTitle("City Sound Collective");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/new song release!/i);
    await expect(page.getByRole("img", { name: /Christmas Medley artwork/ })).toBeVisible();
    await expect(page.locator("audio")).toHaveAttribute("src", `https://${MEDIA_HOST}/christmas-medley.mp3`);
    await expect(page.locator("audio")).toHaveAttribute("controls", "");
    await expect(page.locator("[data-current-year]").first()).toHaveText(String(new Date().getFullYear()));
    await expectAllImagesLoaded(page);

    expect(problems).toEqual([]);
  });

  test("has no accessibility violations", async ({ page }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test("fits the screen without sideways scrolling", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("has the tags a link preview needs", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://citysoundcollective.com/images/christmas-medley.jpg",
    );
  });
});

test.describe("404 page", () => {
  test("answers an unknown path with a 404 and a way home", async ({ page }) => {
    const problems = watchForProblems(page);
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    // The 404 itself is expected; anything else that failed is not.
    expect(problems.filter((p) => !p.includes("/no-such-page"))).toEqual([]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/page not found/i);
    await expect(page.getByRole("link", { name: /home page/i })).toHaveAttribute("href", "/");
    await expectAllImagesLoaded(page);
  });
});

test.describe("redirects from the old PHP site", () => {
  for (const path of ["/index.php", "/services.php", "/services-2.php"]) {
    test(`${path} goes to the home page`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(301);
      expect(new URL(response.headers().location, "http://x").pathname).toBe("/");
    });
  }

  test("the old MP3 link goes to the R2 copy", async ({ request }) => {
    const response = await request.get("/Christmas-Medley.mp3", { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toBe(`https://${MEDIA_HOST}/christmas-medley.mp3`);
  });
});

test.describe("response headers", () => {
  test("pages carry the security headers", async ({ request }) => {
    const headers = (await request.get("/")).headers();
    expect(headers["content-security-policy"]).toContain(`media-src 'self' https://${MEDIA_HOST}`);
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["cache-control"]).toBe("public, max-age=0, must-revalidate");
  });

  // Cloudflare joins the values of every rule that matches a path, so without the
  // "! Cache-Control" lines in _headers these would carry both policies.
  for (const [path, expected] of [
    ["/fonts/montserrat-600.woff2", "public, max-age=31536000, immutable"],
    ["/images/logo.png", "public, max-age=3600, must-revalidate"],
    ["/css/style.css", "public, max-age=3600, must-revalidate"],
    ["/js/site.js", "public, max-age=3600, must-revalidate"],
  ]) {
    test(`${path} has exactly one cache policy`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      expect(response.headers()["cache-control"]).toBe(expected);
    });
  }
});
