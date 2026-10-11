export function parseMembers(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/[\n,;]+/)
    .map((entry) => entry.trim())
    .filter((entry) => {
      const key = entry.toLowerCase();
      if (!entry || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function domainOf(address: string): string {
  return address.slice(address.lastIndexOf('@') + 1).toLowerCase();
}

/** Splits members into those in the person's own domains and the rest, which need confirmation. */
export function splitMembers(
  members: readonly string[],
  ownDomains: readonly string[],
): { internal: string[]; external: string[] } {
  const own = new Set(ownDomains.map((domain) => domain.toLowerCase()));
  const internal: string[] = [];
  const external: string[] = [];
  for (const member of members) (own.has(domainOf(member)) ? internal : external).push(member);
  return { internal, external };
}

export function newExternalMembers(
  members: readonly string[],
  current: readonly string[],
  ownDomains: readonly string[],
): string[] {
  const known = new Set(current.map((member) => member.toLowerCase()));
  return splitMembers(members, ownDomains).external.filter((member) => !known.has(member.toLowerCase()));
}
