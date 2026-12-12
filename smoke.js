import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 940 } });
    p.setDefaultTimeout(7000);
    p.on("pageerror", console.error);
    await p.goto("http://localhost:5173/");
    await p.getByText("Panoramica").waitFor();
    await p.waitForTimeout(1400);
    await p.screenshot({ path: "/tmp/test" + width + ".png" });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.getByText("Configura", { exact: true }).click();
    await p.locator("form select").first().selectOption("review");
    await p.getByLabel("Ricerca giornaliera su Wikidata").check();
    await p.getByLabel(/Comune/).fill("Palermo");
    await p.getByLabel(/Categoria singolare/).fill("ristorante");
    await p.getByLabel(/Freelancer/).check();
    await p.getByText("Salva impostazioni").click();
    assert(await p.getByText(/Approva 0 email/).isDisabled());
    await p.getByText("Coda e motivi di esclusione").click();
    await p.getByText(/Nessun contatto idoneo/).waitFor();
    await p.getByText("Nuovo lead").click();
    await p.getByLabel("Azienda *").fill("Prova privata");
    await p.getByText("Messaggi", { exact: true }).click();
    await p.getByText(/Genera bozze/).click();
    assert(
      await p
        .getByText("Autorizza sequenza email")
        .locator("input")
        .isDisabled(),
    );
    await p.getByText("Salva lead").click();
    await p.getByPlaceholder("Cerca lead...").fill("Prova privata");
    await p
      .locator("td")
      .first()
      .getByText("Prova privata")
      .first()
      .waitFor({ timeout: 1500 })
      .catch(async () =>
        assert.match(
          await p.locator("td").first().innerText(),
          /Prova privata/,
        ),
      );
    for (const a of await p.locator("aside>button").all()) {
      if (width < 500) await p.locator("header .mobile").click();
      await a.click();
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        await a.textContent(),
      );
    }
    console.log(width, "OK");
  }
} finally {
  await browser.close();
}
