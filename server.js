const express = require("express");
const { chromium } = require("playwright");

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Mahakim Bot Running OK");
});

app.post("/check-case", async (req, res) => {
  let browser;

  try {
    const {
      file_number,
      file_code,
      year,
      full_case_number,
      appeal_court,
      search_primary,
      primary_court
    } = req.body;

    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });

    const page = await browser.newPage();
    page.setDefaultTimeout(30000);

    await page.goto("https://www.mahakim.ma/#/suivi/dossier-suivi", {
      waitUntil: "domcontentloaded",
      timeout: 120000
    });

    await page.waitForSelector('input[placeholder="رقم الملف *"]');

    await page.fill('input[placeholder="رقم الملف *"]', String(file_number));
    await page.fill('input[placeholder="رمز الملف *"]', String(file_code));
    await page.fill('input[placeholder="السنة *"]', String(year));

    let steps = ["filled_file_parts"];

    if (appeal_court) {
      await page.locator("p-dropdown").first().click();
      await page.waitForTimeout(1000);

      await page
        .locator(".p-dropdown-item", { hasText: String(appeal_court) })
        .first()
        .click();

      steps.push("appeal_selected");
      await page.waitForTimeout(1500);
    }

    const shouldSearchPrimary =
      search_primary === true ||
      String(search_primary).trim().toLowerCase() === "true";

    if (shouldSearchPrimary) {
      await page.locator("p-checkbox").first().click({ force: true });
      steps.push("primary_checkbox_checked");
      await page.waitForTimeout(1500);

      if (primary_court) {
        await page.locator("p-dropdown").nth(1).click();
        await page.waitForTimeout(1000);

        await page
          .locator(".p-dropdown-item", { hasText: String(primary_court) })
          .first()
          .click();

        steps.push("primary_selected");
        await page.waitForTimeout(1500);
      }
    }

    await page.getByRole("button", { name: "بحث" }).click();
    steps.push("search_clicked");

    await page.waitForTimeout(6000);

    const result = await page.locator("body").innerText();

    return res.json({
      success: true,
      steps,
      file_number,
      file_code,
      year,
      appeal_court,
      search_primary,
      primary_court,
      result_preview: result.slice(0, 5000)
    });

  } catch (error) {
    return res.json({
      success: false,
      error: error.message
    });
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on ${PORT}`);
});