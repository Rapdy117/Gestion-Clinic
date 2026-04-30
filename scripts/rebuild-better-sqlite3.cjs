/**
 * Recompile better-sqlite3 pour l'ABI Node en cours (évite ERR_DLOPEN_FAILED après changement de version Node).
 * Échec non bloquant (exit 0) pour ne pas casser un install sans outils de build.
 */
const { execSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
try {
  execSync('npm rebuild better-sqlite3', { stdio: 'inherit', shell: true, cwd: root, env: process.env });
} catch (e) {
  console.warn(
    '[postinstall] Rebuild de better-sqlite3 impossible. Exécutez: npm rebuild better-sqlite3\n',
    (e && e.message) || e
  );
  process.exit(0);
}
