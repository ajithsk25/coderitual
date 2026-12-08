/** Public catalog inventory. Host adapters use this allowlist before mutating installs. */
export const PUBLIC_SKILLS = [
  'code-review', 'debugging', 'dependency-audit', 'engineering-workflow',
  'feature-planning', 'git-workflow', 'implementation', 'project-discovery',
  'quality-check', 'release-readiness', 'security-review', 'testing',
] as const;

export type PublicSkill = (typeof PUBLIC_SKILLS)[number];

/** Narrow an untrusted skill name to a public catalog entry. */
export function isPublicSkill(value: string): value is PublicSkill {
  return PUBLIC_SKILLS.some((name) => name === value);
}
