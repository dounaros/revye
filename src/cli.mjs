#!/usr/bin/env node
/** Legacy CLI shim: delegates to the layered CLI entry point. */
import { isDirectInvocation, runCli } from './entry/cli.mjs';

export * from './entry/cli.mjs';
export { OWNERSHIP_TABLE, renderRepositoryMap } from './core/index.mjs';

if (isDirectInvocation(import.meta.url)) {
  process.exitCode = await runCli();
}
