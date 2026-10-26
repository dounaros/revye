/**
 * Revye package entry point.
 * Domain exports come from core/, CLI entry helpers from entry/.
 */
export * from './core/index.mjs';
export { USAGE, COMMANDS, parseCliArgs, runCli, isDirectInvocation } from './entry/cli.mjs';
