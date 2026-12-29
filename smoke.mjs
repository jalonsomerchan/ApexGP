import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
  });
  const p = await ctx.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = async (text) =>
    p.getByText(text, { exact: true }).first().click({ timeout: 5000 });
  await p.goto(process.env.URL || "http://127.0.0.1:4189/");
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.getByLabel("Siguiente").click();
  await p.waitForTimeout(300);
  await ctx.setOffline(true);
  await p.reload();
  await p.getByText("Costa Brava", { exact: true }).waitFor({ timeout: 5000 });
  for (const name of [
    "Campeonato",
    "Mi escudería",
    "Entrenamiento libre",
    "Clasificación",
    "Contrarreloj",
    "Carrera rápida",
  ]) {
    await click(name);
    if (name === "Mi escudería") {
      await p.locator("input[placeholder]").fill("Águilas");
      await click("Temporada");
    }
    if (["Campeonato", "Mi escudería"].includes(name))
      await click("Siguiente GP");
    await click("Configurar coche");
    await click("Salir a pista");
    await p.locator(".surface canvas").waitFor({ timeout: 4000 });
    await p.waitForTimeout(450);
    await p.keyboard.press("Escape");
    if (["Entrenamiento libre", "Contrarreloj"].includes(name)) {
      await click("Finalizar");
      await click("Continuar");
    } else {
      await click("Abandonar");
      await p.keyboard.press("Escape");
      if (["Campeonato", "Mi escudería"].includes(name))
        await p.keyboard.press("Escape");
      if (name === "Mi escudería") await p.keyboard.press("Escape");
    }
    console.log(name);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
