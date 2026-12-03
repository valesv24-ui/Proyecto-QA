/** CP-F-026 — Crear una solicitud de levantamiento con adjunto (flujo crítico 2). */
import { BASE_URL, ACCOUNTS, createRun, launchBrowser, newSession, login, labels, settle, clickText, chooseFirstOption, makePdf, assert } from './helpers.mjs';

const run = createRun('CP-F-026', 'Crear solicitud de levantamiento con adjunto', { stopOnFail: true });
console.log('CP-F-026 — Crear solicitud de levantamiento con adjunto');
const browser = await launchBrowser();

try {
  const { page } = await newSession(browser);
  run.attach(page);
  const pdf = makePdf();

  let t;
  await run.step('Iniciar sesión como estudiante y abrir solicitudes', async () => {
    await login(page, ACCOUNTS.student);
    await page.goto(`${BASE_URL}/student-requests`, { waitUntil: 'networkidle0' });
    t = await labels(page);
  });

  const rowCount = () => page.evaluate(() => document.querySelectorAll('.data-row:not(.data-row-head)').length);
  let rowsBefore = 0;
  let chosen = '';

  await run.step('Contar las solicitudes previas del estudiante', async () => {
    await clickText(page, 'button.request-tab', t.mineTab);
    await settle(page);
    rowsBefore = await rowCount();
    await clickText(page, 'button.request-tab', t.waiverTab);
    await settle(page);
  });

  await run.step('Enviar vacío muestra errores y no crea la solicitud', async () => {
    await clickText(page, 'button', t.submit);
    await settle(page);
    const errors = await page.$$('.form-error');
    assert(errors.length > 0, 'No aparecieron mensajes de validación');
    assert((await page.$('.del-overlay.open .del-icon-success')) === null, 'Se mostró éxito con el formulario vacío');
    await run.shot(page, '1-validacion-vacio');
  });

  await run.step('Elegir curso y requisito', async () => {
    chosen = await chooseFirstOption(page, '#waiverReqCourse', 'curso a matricular');
    const requirement = await chooseFirstOption(page, '#waiverReqPrereq', 'requisito');
    console.log(`      curso: ${chosen} | requisito: ${requirement}`);
  });

  await run.step('Elegir justificación por suficiencia', async () => {
    await page.locator('.justification-option::-p-text("suficiencia")').click();
    await settle(page);
  });

  await run.step('Adjuntar PDF y verlo en el formulario', async () => {
    const input = await page.$('#waiverReqFile');
    assert(input !== null, 'No existe el campo #waiverReqFile');
    await input.uploadFile(pdf);
    await settle(page);
    const html = await page.content();
    assert(html.includes('e2e-constancia.pdf'), 'El nombre del archivo no aparece tras adjuntarlo');
    await run.shot(page, '2-formulario-completo');
  });

  await run.step('Aceptar notas y enviar muestra confirmación de éxito', async () => {
    await page.locator('input[type="checkbox"][wire\\:model="waiverForm.acceptsTerms"]').click();
    await clickText(page, 'button', t.submit);
    await page.waitForSelector('.del-overlay.open .del-icon-success', { timeout: 25000 });
    await run.shot(page, '3-confirmacion');
    await page.locator('.del-btn-ok').click();
  });

  await run.step('La solicitud nueva aparece en «Mis solicitudes»', async () => {
    await clickText(page, 'button.request-tab', t.mineTab);
    await settle(page);
    const after = await rowCount();
    assert(after === rowsBefore + 1, `Solicitudes antes: ${rowsBefore}, después: ${after} (se esperaba ${rowsBefore + 1})`);
    // El motor de reglas puede aprobarla, denegarla o dejarla en revisión: se registra cuál fue.
    const newest = await page.evaluate(() => document.querySelector('.data-row:not(.data-row-head)').innerText.replace(/\s+/g, ' ').trim());
    const code = chosen.split('—')[0].trim();
    const name = chosen.split('—').pop().trim();
    assert(newest.includes(code) || newest.includes(name), `La fila más reciente no corresponde al curso elegido: ${newest}`);
    console.log(`      fila más reciente: ${newest}`);
    await run.shot(page, '4-mis-solicitudes');
  });
} finally {
  await browser.close();
  process.exitCode = run.finish();
}
