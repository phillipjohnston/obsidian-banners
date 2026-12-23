// Bundles the tests with esbuild and runs them with Node's test runner. Obsidian and the plugin
// instance are replaced by stubs. To check that a test catches a bug, set BANNERS_SRC to a copy of
// the old sources.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const tests = dirname(fileURLToPath(import.meta.url));
const src = process.env.BANNERS_SRC ?? join(tests, '..', 'src');
const outdir = mkdtempSync(join(tmpdir(), 'banners-tests-'));
const stub = join(tests, 'stubs.ts');

const resolver = {
  name: 'test-resolver',
  setup(build) {
    build.onResolve({ filter: /^(obsidian|src\/main|\.\.\/main|src\/settings|\.\.\/settings)$/ }, () => ({ path: stub }));
    build.onResolve({ filter: /\.svelte$/ }, () => ({ path: stub }));
    build.onResolve({ filter: /^src\// }, ({ path }) => {
      const base = join(src, path.slice(4));
      return { path: existsSync(`${base}.ts`) ? `${base}.ts` : join(base, 'index.ts') };
    });
  }
};

try {
  await esbuild.build({
    entryPoints: readdirSync(tests).filter((f) => f.endsWith('.test.ts')).map((f) => join(tests, f)),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outdir,
    outExtension: { '.js': '.cjs' },
    nodePaths: [join(tests, '..', 'node_modules')],
    plugins: [resolver],
    logLevel: 'error'
  });
  const files = readdirSync(outdir).map((f) => join(outdir, f));
  process.exitCode = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' }).status ?? 1;
} finally {
  rmSync(outdir, { recursive: true, force: true });
}
