/** CP-F-027 — Registro cambia el estado de una solicitud (flujo crítico 3). */
import { BASE_URL, ACCOUNTS, createRun, launchBrowser, newSession, login, labels, settle, clickText, assert } from './helpers.mjs';

const run = createRun('CP-F-027', 'Cambiar el estado de una solicitud desde la bandeja', { stopOnFail: true });
console.log('CP-F-027 — Cambiar el estado de una solicitud desde la bandeja');
const browser = await launchBrowser();

const pendingCount = (page) => page.evaluate(() => [...document.querySelectorAll('.data-row')]
  .filter((row) => row.innerText.includes('Pendiente de revisión')).length);

try {
  const { page } = await newSession(browser);
  run.attach(page);

  let t;
  let before = 0;
  await run.step('Iniciar sesión como Registro y abrir la bandeja', async () => {
    await login(page, ACCOUNTS.registro);
    await page.goto(`${BASE_URL}/student-requests?tab=inbox`, { waitUntil: 'networkidle0' });
    t = await labels(page);
  });

  await run.step('La bandeja muestra una solicitud pendiente de revisión', async () => {
    await page.waitForSelector('.data-row');
    before = await pendingCount(page);
    assert(before > 0, 'No hay solicitudes pendientes de revisión; reinicie la base con migrate:fresh --seed');
    await run.shot(page, '1-bandeja-antes');
  });

  await run.step('Abrir el detalle desde el menú Acciones', async () => {
    await page.evaluate(() => {
      const row = [...document.querySelectorAll('.data-row')]
        .find((r) => r.innerText.includes('Pendiente de revisión'));
      row.setAttribute('data-e2e-target', '1');
    });
    await page.locator('[data-e2e-target] .actions-cell > button').click();
    await page.locator('.row-actions-menu.open .download-item').click();
    await page.waitForSelector(`::-p-text(${JSON.stringify(t.detailTitle)})`);
    await settle(page);
    await run.shot(page, '2-detalle');
  });

  await run.step('Escribir comentario y cambiar a «Verificada por Registro»', async () => {
    await page.type('#statusChangeComment', 'Documentos completos (E2E)');
    await clickText(page, '.card-actions button', 'Verificada por Registro');
    await settle(page);
    await run.shot(page, '3-despues-del-cambio');
  });

  await run.step('La solicitud ya no figura como Pendiente de revisión', async () => {
    await page.goto(`${BASE_URL}/student-requests?tab=inbox`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.data-row');
    const after = await pendingCount(page);
    assert(after === before - 1, `Pendientes antes: ${before}, después: ${after} (se esperaba ${before - 1})`);
    await run.shot(page, '4-bandeja-despues');
  });
} finally {
  await browser.close();
  process.exitCode = run.finish();
}
