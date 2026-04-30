/**
 * Garantit que le binaire better-sqlite3 correspond à l'ABI de la version Node en cours
 * (évite ERR_DLOPEN_FAILED NODE_MODULE_VERSION 127 vs 137, etc.)
 */
const { execSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
process.chdir(root);

function clearBetterSqliteCache() {
  Object.keys(require.cache).forEach((k) => {
    if (k.includes(`${path.sep}better-sqlite3${path.sep}`) || k.includes('bindings')) {
      delete require.cache[k];
    }
  });
}

function canLoad() {
  try {
    clearBetterSqliteCache();
    // eslint-disable-next-line global-require, import/no-extraneous-dependencies
    const Database = require('better-sqlite3');
    return typeof Database === 'function';
  } catch (e) {
    if (e && (e.code === 'ERR_DLOPEN_FAILED' || String(e.message || '').includes('NODE_MODULE_VERSION'))) {
      return false;
    }
    throw e;
  }
}

if (canLoad()) {
  process.exit(0);
}

console.log('[clinic] better-sqlite3 : ABI incompatible — recompilation pour Node', process.version, '...');
try {
  execSync('npm rebuild better-sqlite3', { stdio: 'inherit', shell: true, env: process.env, cwd: root });
} catch {
  console.error(
    '[clinic] npm rebuild better-sqlite3 a échoué. Solutions :\n' +
      '  1) Outils de build C++ (Visual Studio "Desktop development with C++") pour compiler sur place\n' +
      '  2) npm run rebuild:sqlite  après installation des outils\n' +
      '  3) Supprimer le dossier et réinstaller : rmdir /s /q node_modules\\better-sqlite3  puis  npm install better-sqlite3'
  );
  process.exit(1);
}

if (!canLoad()) {
  console.error('[clinic] Le module ne se charge toujours pas. Essayez : npm run rebuild:sqlite');
  process.exit(1);
}

process.exit(0);
