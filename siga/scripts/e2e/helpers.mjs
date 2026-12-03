/**
 * Utilidades compartidas de las pruebas E2E con Puppeteer (SIGA).
 *
 * Las pruebas asumen la base de datos recién sembrada:
 *   php artisan migrate:fresh --seed
 * y el servidor local levantado (php artisan serve) con los assets de Vite
 * disponibles (npm run build, o npm run dev en otra terminal).
 *
 * Variables opcionales:
 *   BASE_URL      (por defecto http://127.0.0.1:8000)
 *   HEADLESS      "false" para ver el navegador
 *   EVIDENCE_DIR  carpeta de capturas y resultados JSON
 */
import puppeteer from 'puppeteer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE_URL = (process.env.BASE_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '');
const here = dirname(fileURLToPath(import.meta.url));
export const EVIDENCE_DIR = process.env.EVIDENCE_DIR ?? join(here, '../../../docs/evidencias-e2e');

export const ACCOUNTS = {
  student: { email: 'estudiante@utn.ac.cr', password: '12345678' },
  registro: { email: 'registro@gmail.com', password: '12345678' },
};

/** Etiquetas de la interfaz según el idioma (.env.example trae APP_LOCALE=en). */
const LABELS = {
  es: {
    waiverTab: 'Nueva solicitud de levantamiento',
    mineTab: 'Mis solicitudes',
    inboxTab: 'Bandeja de levantamientos',
    submit: 'Enviar solicitud',
    academicRecord: 'Expediente académico',
    detailTitle: 'Detalle de la solicitud',
  },
  en: {
    waiverTab: 'New waiver request',
    mineTab: 'My requests',
    inboxTab: 'Waiver inbox',
    submit: 'Submit request',
    academicRecord: 'Academic record',
    detailTitle: 'Request detail',
  },
};

export async function labels(page) {
  const lang = await page.evaluate(() => document.documentElement.lang || 'es');
  return lang.toLowerCase().startsWith('en') ? LABELS.en : LABELS.es;
}

export async function launchBrowser() {
  return puppeteer.launch({ headless: process.env.HEADLESS !== 'false' });
}

/** Sesión aislada (cookies propias) para poder probar varios roles. */
export async function newSession(browser) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  page.setDefaultTimeout(20000);
  return { context, page };
}

/** Espera a que Livewire termine sus peticiones. */
export async function settle(page) {
  await page.waitForNetworkIdle({ idleTime: 700, timeout: 20000 }).catch(() => {});
}

/** El formulario de acceso vive en "/" (Fortify redirige /login a "/"). */
export const LOGIN_FORM = 'form[action$="/login"]';

export async function submitLogin(page) {
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0' }),
    page.click(`${LOGIN_FORM} button[type="submit"]`),
  ]);
}

export async function login(page, account) {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.waitForSelector(`${LOGIN_FORM} input[name="email"]`);
  await page.type(`${LOGIN_FORM} input[name="email"]`, account.email);
  await page.type(`${LOGIN_FORM} input[name="password"]`, account.password);
  await submitLogin(page);
}

export async function clickText(page, selector, text) {
  await page.locator(`${selector}::-p-text(${JSON.stringify(text)})`).click();
}

/** Abre el selector de cursos personalizado y elige la opción que contiene el texto. */
export async function chooseCourse(page, triggerSelector, textPart) {
  await page.locator(triggerSelector).click();
  await page.waitForSelector('.course-select-menu.open');
  await clickText(page, '.course-select-menu.open .course-select-option', textPart);
  await settle(page);
}

/** Elige la primera opción disponible del selector y devuelve su texto. */
export async function chooseFirstOption(page, triggerSelector, what) {
  await page.locator(triggerSelector).click();
  await page.waitForSelector('.course-select-menu.open');
  const options = await page.$$eval('.course-select-menu.open .course-select-option', (els) => els.map((e) => e.textContent.trim()));
  if (options.length === 0) {
    throw new Error(`El selector de ${what} no ofrece opciones para este estudiante`);
  }
  await page.locator('.course-select-menu.open .course-select-option').click();
  await settle(page);
  return options[0];
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** Genera un PDF mínimo válido para probar adjuntos. */
export function makePdf(name = 'e2e-constancia.pdf') {
  const path = join(tmpdir(), name);
  const body = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n'
    + '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n';
  writeFileSync(path, body);
  return path;
}

/** Registra pasos con resultado Éxito/Fracaso y guarda evidencia. */
export function createRun(code, title, { stopOnFail = false } = {}) {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const steps = [];
  let current = null;
  let aborted = false;
  return {
    code,
    attach(page) { current = page; },
    async shot(page, name) {
      const file = join(EVIDENCE_DIR, `${code}-${name}.png`);
      await (page ?? current).screenshot({ path: file });
      return file;
    },
    async step(name, fn) {
      if (aborted) {
        steps.push({ name, status: 'Omitido', ms: 0 });
        console.log(`  – ${name} (omitido por un fallo anterior)`);
        return;
      }
      const started = Date.now();
      try {
        await fn();
        steps.push({ name, status: 'Éxito', ms: Date.now() - started });
        console.log(`  ✔ ${name}`);
      } catch (error) {
        steps.push({ name, status: 'Fracaso', ms: Date.now() - started, error: String(error.message ?? error) });
        console.log(`  ✘ ${name}\n      ${error.message ?? error}`);
        if (stopOnFail) aborted = true;
        if (current) {
          await current.screenshot({ path: join(EVIDENCE_DIR, `${code}-FALLO-${steps.length}.png`) }).catch(() => {});
        }
      }
    },
    /** Devuelve 0 si todos los pasos pasaron, 1 si alguno falló. */
    finish() {
      const failed = steps.filter((s) => s.status !== 'Éxito').length + (steps.length === 0 ? 1 : 0);
      const result = { code, title, status: failed === 0 ? 'Éxito' : 'Fracaso', steps, date: new Date().toISOString() };
      writeFileSync(join(EVIDENCE_DIR, `${code}.json`), JSON.stringify(result, null, 2));
      console.log(`${code}: ${result.status} (${Math.max(steps.length - failed, 0)}/${steps.length} pasos)\n`);
      return failed === 0 ? 0 : 1;
    },
  };
}
