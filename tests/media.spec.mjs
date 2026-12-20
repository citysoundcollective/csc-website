import { test, expect } from "@playwright/test";

// The track is streamed from the csc-media R2 bucket on its own domain (see
// README). These tests hit the live bucket, so they fail until it is set up,
// and they fail again if the file is renamed, removed or served wrongly.
const TRACK = "https://media.citysoundcollective.com/christmas-medley.mp3";

test.describe("the streamed track", () => {
  test("is served as MP3 audio", async ({ request }) => {
    const response = await request.head(TRACK);
    expect(response.status(), `HEAD ${TRACK}`).toBe(200);
    expect(response.headers()["content-type"]).toBe("audio/mpeg");
  });

  // Seeking, and Safari playing at all, need range requests.
  test("answers a range request, so listeners can seek", async ({ request }) => {
    const response = await request.get(TRACK, { headers: { Range: "bytes=0-1023" } });
    expect(response.status(), `GET ${TRACK} with Range`).toBe(206);
    expect(response.headers()["content-range"]).toMatch(/^bytes 0-1023\/\d+$/);
  });

  test("loads in the page's player", async ({ page }) => {
    await page.goto("/");
    const duration = await page.locator("audio").evaluate(
      (audio) =>
        new Promise((resolve, reject) => {
          if (audio.readyState >= 1) return resolve(audio.duration);
          audio.addEventListener("loadedmetadata", () => resolve(audio.duration), { once: true });
          audio.addEventListener("error", () => reject(new Error(`audio error code ${audio.error?.code}`)), { once: true });
          audio.load();
        }),
    );
    // The medley runs a little under seven minutes.
    expect(duration).toBeGreaterThan(300);
  });
});
