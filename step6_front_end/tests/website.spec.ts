// Opens the real website and uses it like a person. Start it first with: python run_step6.py
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const screens = ["", "start", "manager-rota", "manager-past", "manager-place", "care-queue", "care-calls", "care-notes", "analyst-states", "analyst-accuracy", "analyst-tests", "analyst-back"];
const click = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).first().click();
const open = (page: Page, screen: string) => page.goto(`/#${screen}`, { waitUntil: "networkidle" });

// What an authenticator app does: turn the secret and the time into 6 numbers
function phone(secret: string) {
  const bits = [...secret].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const time = Buffer.alloc(8);
  time.writeUInt32BE(Math.floor(Date.now() / 30_000), 4);
  const hash = createHmac("sha1", Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))).update(time).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
}

for (const screen of screens)
  test(`"${screen || "opening"}" opens without errors and fits the screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await open(page, screen);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

test("a big button on the first screen takes you inside", async ({ page }) => {
  await open(page, "");
  const button = page.getByRole("button", { name: "Step inside" }), box = (await button.boundingBox())!, { width, height } = page.viewportSize()!;
  expect(box.height).toBeGreaterThan(60);
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(10); // in the middle
  expect(box.y + box.height).toBeLessThan(height * 0.6); // no scrolling needed
  await button.click();
  await expect(page.getByText("Start here")).toBeInViewport();
  await page.getByText("Start here").click();
  await expect(page.locator(".building")).toBeVisible();
});

test("people who asked for less motion get a still picture", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "");
  await expect(page.locator(".ambulance")).toHaveCSS("animation-name", "none");
  await click(page, "Step inside");
  await expect(page.getByText("Start here")).toBeInViewport();
});

// ---------- The demo ----------
test("a manager fills an empty place, fixes the rest, and shares the plan", async ({ page }) => {
  await open(page, "manager-rota");
  const missing = async () => Number(/are (\d+)/.exec(await page.locator("h1").innerText())?.[1] ?? 0);
  const before = await missing();
  expect(before).toBeGreaterThan(1);
  await click(page, /^Add one/);
  await expect.poll(missing).toBe(before - 1);
  await click(page, "Fix all 4 weeks");
  await expect(page.locator("h1")).toHaveText("Every week is covered");
  await expect(page.locator(".floor.covered")).toHaveCount(4);
  await click(page, "Share the plan");
  const [file] = await Promise.all([page.waitForEvent("download"), click(page, "Download")]);
  const text = (await (await file.createReadStream()).toArray()).join("");
  expect(text.trim().split("\n")).toHaveLength(5);
  expect(text.trim().split("\n")[1].split(",")[3]).toBe(`"${await page.locator("tbody tr").first().locator("td b").innerText()}"`);
});

test("a finished week shows how the plan did", async ({ page }) => {
  await open(page, "manager-past");
  await click(page, /^Sample: jump ahead/);
  await click(page, "See what happened");
  await expect(page.getByText(/so the forecast (held|missed)/)).toBeVisible();
  await click(page, "Close");
  await expect(page.locator(".log li")).toHaveCount(1);
});

test("busier weeks need more people", async ({ page }) => {
  await open(page, "manager-rota");
  const patients = async () => Number(/\d+ patients/.exec(await page.locator(".plate span").first().innerText())![0].split(" ")[0]);
  const before = await patients();
  await click(page, "Busy");
  await expect.poll(patients).toBeGreaterThan(before);
});

test("the care team clears the queue and gets a call list", async ({ page }) => {
  await open(page, "care-queue");
  await click(page, "Not now");
  await click(page, "Already contacted");
  for (let left = 9; left > 0; left--) {
    await expect(page.locator("h1")).toContainText(`${left} patient`);
    await click(page, "Add to call list");
  }
  await expect(page.locator("h1")).toHaveText("The waiting room is empty");
  await click(page, "Open the call list");
  await expect(page.locator("h1")).toHaveText("9 to call");
});

test("a search that makes no sense gets a warning", async ({ page }) => {
  await open(page, "care-notes");
  await page.getByLabel("Search the notes").fill("purple dinosaur volcano");
  await click(page, "Search");
  await expect(page.getByText("These are weak matches")).toBeVisible();
});

test("a state with changed reporting shows a warning, and others don't", async ({ page }) => {
  await open(page, "analyst-states");
  await expect(page.getByText("Be careful with this forecast")).toHaveCount(0);
  await click(page, /^Delaware/);
  await expect(page.getByText("Be careful with this forecast")).toBeVisible();
});

test("a reminder lowers the risk", async ({ page }) => {
  await open(page, "analyst-tests");
  await click(page, "Try it yourself");
  const risk = async () => Number((await page.locator(".big").innerText()).replace(/\D/g, ""));
  await expect.poll(risk).toBeGreaterThan(0);
  const before = await risk();
  await page.getByLabel("Send a reminder").check();
  await expect.poll(risk).toBeLessThan(before);
});

test("the game runs for five rounds and counts the wins", async ({ page }) => {
  await open(page, "analyst-back");
  await click(page, "Beat the model");
  await click(page, "Start the game");
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByRole("heading", { name: `Round ${round} of 5` })).toBeVisible();
    await click(page, "Lock in my guess");
    await expect(page.getByText("It was really")).toBeVisible();
    if (round < 5) await click(page, "Next round");
  }
  await expect(page.getByText(/You beat the model in \d of 5 rounds/)).toBeVisible();
});

// ---------- A new hospital with real keys ----------
test("a new hospital goes from its first key to its own forecast, queue and checks", async ({ page }, { project }) => {
  test.setTimeout(120_000);
  const name = `Website test ${project.name}`;
  const keys = (...words: string[]) => execFileSync(process.env.PYTHON ?? "python", ["step5_back_end/keys.py", ...words], { cwd: "..", encoding: "utf8" });
  const enter = async (key: string) => {
    await open(page, "start");
    await page.getByLabel("Your access key").fill(key);
    await click(page, "Open");
  };
  // Connects a phone, and gives back the spare codes
  const connect = async () => {
    await page.getByText("Can’t scan it?").click();
    const secret = await page.locator("details code").innerText();
    await page.getByLabel("The 6 numbers").fill("12345x");
    await click(page, "Open");
    await expect(page.getByRole("status")).toContainText("code");
    await page.getByLabel("The 6 numbers").fill(phone(secret));
    await click(page, "Open");
    await expect(page.locator(".spare li")).toHaveCount(5);
    const spare = await page.locator(".spare code").allInnerTexts();
    await click(page, "I have saved them");
    return spare;
  };
  const leave = async () => { await click(page, "Sign out"); await expect(page.locator(".entrance")).toBeVisible(); };
  try {
    await enter(/CURA\S+/.exec(keys("test", name))![0]);
    await connect();
    const team: Record<string, string> = {};
    for (const job of ["Manager", "Care team", "Analyst"]) {
      await page.locator(".jobs button", { hasText: job }).click();
      await page.getByLabel("Who is it for?").fill(`Test ${job}`);
      await click(page, "Make the key");
      team[job] = await page.locator("code").innerText();
      await click(page, "Close");
      await expect(page.locator("dialog")).toHaveCount(0);
    }
    await leave();

    await enter(team.Manager);
    const spare = await connect();
    await expect(page.locator("h1")).toHaveText("Let’s light up your hospital");
    await page.getByLabel("How many on each shift?").fill("38");
    await page.locator("input[type=file]").setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from("hello") });
    await expect(page.getByText(/couldn’t be read|don’t work|It needs 16/)).toBeVisible();
    await page.locator("input[type=file]").setInputFiles("public/sample_hospital.csv");
    await expect(page.getByText("110 weeks found")).toBeVisible();
    await click(page, "Save and see my plan");
    await click(page, "Fix all 4 weeks");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator("h1")).toHaveText("Every week is covered"); // it came back from the database
    await leave();
    await enter(team.Manager); // the phone is lost, so a spare code opens the door
    await page.getByLabel("The 6 numbers").fill(spare[0]);
    await click(page, "Open");
    await expect(page.locator("h1")).toHaveText("Every week is covered");
    await leave();

    await enter(team["Care team"]);
    await click(page, "Add a patient list");
    await page.locator("input[type=file]").setInputFiles("public/sample_patients.csv");
    await click(page, "Learn from this file");
    await expect(page.locator("h1")).toHaveText("10 patients may need a call");
    await click(page, "Add to call list");
    await expect(page.locator("h1")).toHaveText("9 patients may need a call");
    await leave();

    await page.clock.install(); // from here on, the test decides what time it is
    await enter(team.Analyst);
    await expect(page.locator(".target")).toContainText("LightGBM");
    await page.getByRole("link", { name: "Patients" }).click();
    await expect(page.getByText("Added to the call list")).toBeVisible();
    await page.clock.fastForward("14:10");
    await expect(page.getByText("Are you still there?")).toBeVisible();
    await click(page, "I’m here");
    await expect(page.getByText("Are you still there?")).toHaveCount(0);
    await page.clock.fastForward("15:01");
    await expect(page.locator(".entrance")).toBeVisible(); // signed out by itself
  } finally { keys("delete", name); }
});

test("a wrong key opens nothing", async ({ page }) => {
  await open(page, "start");
  await page.getByLabel("Your access key").fill("CURA-AAAA-AAAA-AAAA-AAAA");
  await click(page, "Open");
  await expect(page.getByText("This key doesn't work")).toBeVisible();
  await expect(page.locator(".shell")).toHaveCount(0);
});
