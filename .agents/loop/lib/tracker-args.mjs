import { readFileSync } from 'node:fs';
import { fail } from './cli.mjs';
import { applyPatch, PatchError } from './description-patch.mjs';

export function readText(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    return fail(`Cannot read ${path}: ${error.message}`);
  }
}

export function orderOf(args) {
  return (args.one('order') ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

export function assigneeChoice(args) {
  const value = args.one('assignee');
  if (value !== undefined && value !== 'me' && value !== 'none') fail('--assignee takes me or none');
  return value;
}

// Checks the description flags up front and returns how to make the new description from the current one;
// the function returns undefined when no description change was asked for.
export function descriptionChange(args) {
  const descriptionFile = args.one('description-file');
  const patchFile = args.one('patch-file');
  if (descriptionFile && patchFile) fail('Pass --description-file or --patch-file, not both');
  return (current) => {
    if (descriptionFile) return readText(descriptionFile);
    if (!patchFile) return undefined;
    try {
      const ops = JSON.parse(readText(patchFile));
      return applyPatch(current ?? '', Array.isArray(ops) ? ops : ops.patch);
    } catch (error) {
      if (error instanceof PatchError || error instanceof SyntaxError) return fail(`${patchFile}: ${error.message}`);
      throw error;
    }
  };
}
