import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
p.on("pageerror", (e) => console.log(e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
await p.goto(process.env.URL || "http://127.0.0.1:4189/");
await p.waitForTimeout(1400);
await p.screenshot({ path: "/tmp/home.png" });
for (const x of ["Carrera rápida", "Configurar coche", "Salir a pista"])
  await p.getByText(x, { exact: true }).click({ timeout: 4000 });
await p.locator(".surface canvas").waitFor();
await p.keyboard.down("ArrowUp");
await p.waitForTimeout(5400);
await p.screenshot({ path: "/tmp/game.png" });
console.log(await p.locator("body").innerText());
await b.close();
