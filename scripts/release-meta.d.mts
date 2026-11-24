export interface ParsedTag {
  tag: string;
  version: string;
  baseVersion: string;
  prerelease: boolean;
}

export interface ChangelogEntry {
  raw: string;
  locales: {
    'en-US': string;
    'zh-CN': string;
  };
}

export function parseTag(tag: string): ParsedTag;
export function validateVersions(input: {
  packageVersion: string;
  manifestVersion: string;
  tag?: string;
}): { version: string; baseVersion: string; prerelease: boolean };
export function extractChangelogSection(changelog: string, version: string): ChangelogEntry | null;
export function formatGithubReleaseBody(entry: ChangelogEntry | null, fallbackCommits?: string): string;
