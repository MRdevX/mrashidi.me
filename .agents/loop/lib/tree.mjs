export async function descendants(roots, { childrenOf, hasChildren, key }) {
  const seen = new Set();
  const found = [];
  const pending = [...roots];
  while (pending.length > 0) {
    const node = pending.shift();
    if (seen.has(key(node))) continue;
    seen.add(key(node));
    found.push(node);
    if (hasChildren(node)) pending.push(...(await childrenOf(node)));
  }
  return found;
}
