/**
 * 模型不变量回归：用项目自带的 esbuild 打包后运行，不引入新依赖。
 * 运行：npm run verify
 */
import { build } from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(tmpdir(), `tidemark-verify-${process.pid}.mjs`);
await build({
  entryPoints: [fileURLToPath(new URL('./verify-model.ts', import.meta.url))],
  bundle: true, format: 'esm', platform: 'node', outfile: out,
  logLevel: 'error', absWorkingDir: root,
});
await import(pathToFileURL(out).href + '?' + Date.now());
await rm(out, { force: true });
