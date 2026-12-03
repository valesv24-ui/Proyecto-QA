/** CP-F-025 — Inicio de sesión y acceso por rol (flujo crítico 1). */
import { BASE_URL, ACCOUNTS, LOGIN_FORM, createRun, launchBrowser, newSession, login, submitLogin, labels, assert } from './helpers.mjs';

const run = createRun('CP-F-025', 'Inicio de sesión y acceso por rol');
console.log('CP-F-025 — Inicio de sesión y acceso por rol');
const browser = await launchBrowser();

try {
  // Estudiante
  const s = await newSession(browser);
  run.attach(s.page);
  const t = await (async () => { await s.page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' }); return labels(s.page); })();

  await run.step('Credenciales inválidas no permiten entrar', async () => {
    await s.page.type(`${LOGIN_FORM} input[name="email"]`, ACCOUNTS.student.email);
    await s.page.type(`${LOGIN_FORM} input[name="password"]`, 'clave-incorrecta');
    await submitLogin(s.page);
    assert(!s.page.url().includes('/dashboard'), 'Con clave incorrecta no debía entrar al panel');
    assert((await s.page.$(LOGIN_FORM)) !== null, 'Debía volver a mostrar el formulario de acceso');
    await run.shot(s.page, '1-credenciales-invalidas');
  });

  await run.step('Estudiante inicia sesión y llega al panel', async () => {
    await login(s.page, ACCOUNTS.student);
    assert(s.page.url().includes('/dashboard'), `URL inesperada: ${s.page.url()}`);
    await run.shot(s.page, '2-estudiante-panel');
  });

  await run.step('Estudiante ve su expediente y no ve la administración de roles', async () => {
    const body = await s.page.evaluate(() => document.body.innerText);
    assert(body.includes(t.academicRecord), `No aparece «${t.academicRecord}» en el menú`);
    assert((await s.page.$('a[href$="/roles"]')) === null, 'El estudiante ve el enlace a Roles');
  });

  await run.step('Estudiante ve sus pestañas de solicitudes', async () => {
    await s.page.goto(`${BASE_URL}/student-requests`, { waitUntil: 'networkidle0' });
    const body = await s.page.evaluate(() => document.body.innerText);
    assert(body.includes(t.waiverTab) && body.includes(t.mineTab), 'Faltan las pestañas del estudiante');
    assert(!body.includes(t.inboxTab), 'El estudiante ve la bandeja de revisión');
    await run.shot(s.page, '3-estudiante-solicitudes');
  });

  await run.step('Estudiante recibe 403 al abrir /roles', async () => {
    const response = await s.page.goto(`${BASE_URL}/roles`, { waitUntil: 'networkidle0' });
    assert(response.status() === 403, `Se esperaba 403 y llegó ${response.status()}`);
    await run.shot(s.page, '4-estudiante-403-roles');
  });

  // Registro (sesión aislada)
  const r = await newSession(browser);
  run.attach(r.page);

  await run.step('Registro inicia sesión y ve la bandeja de revisión', async () => {
    await login(r.page, ACCOUNTS.registro);
    assert(r.page.url().includes('/dashboard'), `URL inesperada: ${r.page.url()}`);
    await r.page.goto(`${BASE_URL}/student-requests`, { waitUntil: 'networkidle0' });
    const body = await r.page.evaluate(() => document.body.innerText);
    assert(body.includes(t.inboxTab), `No aparece «${t.inboxTab}»`);
    assert(!body.includes(t.waiverTab), 'Registro ve el formulario de estudiante');
    await run.shot(r.page, '5-registro-bandeja');
  });
} finally {
  await browser.close();
  process.exitCode = run.finish();
}
