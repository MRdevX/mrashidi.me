const PREFERENCE = [
  ['allow_squash_merge', 'squash'],
  ['allow_merge_commit', 'merge'],
  ['allow_rebase_merge', 'rebase'],
];

export function mergeMethod(repository) {
  return PREFERENCE.find(([setting]) => repository[setting])?.[1];
}
