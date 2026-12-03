/** Ejecuta las tres pruebas E2E y resume el resultado. Uso: node scripts/e2e/run-all.mjs */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const files = ['cp-f-025-login-roles.mjs', 'cp-f-026-crear-levantamiento.mjs', 'cp-f-027-cambiar-estado.mjs'];
let failed = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, [join(here, file)], { stdio: 'inherit' });
  if (result.status !== 0) failed += 1;
}
console.log(failed === 0 ? 'E2E: todas las pruebas pasaron' : `E2E: ${failed} prueba(s) con fallos`);
process.exitCode = failed === 0 ? 0 : 1;
