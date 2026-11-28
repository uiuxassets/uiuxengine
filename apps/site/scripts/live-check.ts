/**
 * Compares each release's snapshot hashes with the ones uiuxengine.com serves, before a deploy
 * replaces them (ADR 0020). A snapshot the site doesn't serve yet is fine; one that it serves with
 * other hashes stops the deploy, because projects have installed from it.
 *
 *   pnpm site:live-check
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_URL } from "../src/config.ts";
import { releasedVersions, releasesFolder } from "./build.ts";

export interface LiveProblem {
  version: string;
  message: string;
}

/** Differences between the local snapshots and the served ones. The options are for tests. */
export async function liveProblems(
  versions: readonly string[],
  options: { fetcher?: typeof fetch; releases?: string } = {},
): Promise<LiveProblem[]> {
  const { fetcher = fetch, releases = releasesFolder } = options;
  const problems: LiveProblem[] = [];
  for (const version of versions) {
    const local = readFileSync(join(releases, version, "hashes.json"), "utf8");
    const url = `${SITE_URL}/r/v/${version}/hashes.json`;
    const response = await fetcher(url, { redirect: "follow" });
    if (response.status === 404) continue;
    if (!response.ok) {
      problems.push({ version, message: `${url} answered ${response.status}.` });
      continue;
    }
    const served = await response.text();
    if (JSON.stringify(JSON.parse(served)) !== JSON.stringify(JSON.parse(local))) {
      problems.push({ version, message: `${url} differs from registry/releases/${version}.` });
    }
  }
  return problems;
}

if (import.meta.main) {
  const versions = releasedVersions();
  const problems = await liveProblems(versions);
  for (const { message } of problems) console.error(message);
  if (problems.length > 0) process.exit(1);
  console.log(`${SITE_URL} serves no snapshot that differs from the ${versions.length} released.`);
}
