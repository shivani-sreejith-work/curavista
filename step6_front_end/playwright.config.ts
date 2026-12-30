import { defineConfig } from "@playwright/test";

// Uses the Chrome you already have, on a laptop size and a phone size
export default defineConfig({
  testDir: "tests",
  workers: 2,
  use: { baseURL: "http://localhost:3000", channel: "chrome" },
  projects: [
    { name: "laptop", use: { viewport: { width: 1360, height: 900 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 } } },
  ],
});
