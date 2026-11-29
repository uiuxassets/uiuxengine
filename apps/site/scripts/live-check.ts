/**
 * Compares each release's snapshot hashes, and the published JSON Schemas, with the ones
 * uiuxengine.com serves, before a deploy replaces them (ADR 0020, ADR 0022). A file the site
 * doesn't serve yet is fine; one that it serves with other content stops the deploy, because
 * projects have installed from it or validate against it.
 *
 * After a deploy, `--deployed` checks that everything is served: every snapshot and schema
 * unchanged, and `/r/` equal to the latest snapshot.
 *
 *   pnpm site:live-check [--deployed]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_URL } from "../src/config.ts";
import { releasedVersions, releasesFolder, schemaFiles, schemaFolder } from "./build.ts";

export interface LiveProblem {
  /** The release, or the schema file, the problem is about. */
  version: string;
  message: string;
}

export interface LiveOptions {
  fetcher?: typeof fetch;
  releases?: string;
  schemas?: string;
  /** After a deploy: everything must be served, and `/r/` must be the latest snapshot. */
  deployed?: boolean;
}

/** Differences between the local snapshots and schemas and the served ones. */
export async function liveProblems(
  versions: readonly string[],
  options: LiveOptions = {},
): Promise<LiveProblem[]> {
  const { fetcher = fetch, releases = releasesFolder, schemas = schemaFolder } = options;
  const deployed = options.deployed ?? false;
  const problems: LiveProblem[] = [];

  /** Compares a served file with a local one; `json` ignores formatting. */
  async function compare(version: string, path: string, local: string, json: boolean) {
    const url = `${SITE_URL}${path}`;
    const response = await fetcher(url, { redirect: "follow" });
    if (response.status === 404 && !deployed) return;
    if (!response.ok) {
      problems.push({ version, message: `${url} answered ${response.status}.` });
      return;
    }
    const served = await response.text();
    const same = json
      ? JSON.stringify(JSON.parse(served)) === JSON.stringify(JSON.parse(local))
      : served === local;
    if (!same) problems.push({ version, message: `${url} differs from the local copy.` });
  }

  for (const version of versions) {
    const hashes = readFileSync(join(releases, version, "hashes.json"), "utf8");
    await compare(version, `/r/v/${version}/hashes.json`, hashes, true);
    if (!deployed) continue;
    const files = Object.keys((JSON.parse(hashes) as { files: Record<string, string> }).files);
    for (const file of files) {
      const local = readFileSync(join(releases, version, file), "utf8");
      await compare(version, `/r/v/${version}/${file}`, local, false);
      if (version === versions.at(-1)) await compare(version, `/r/${file}`, local, false);
    }
  }
  for (const file of schemaFiles(schemas)) {
    await compare(file, `/schema/${file}`, readFileSync(join(schemas, file), "utf8"), true);
  }
  return problems;
}

if (import.meta.main) {
  const deployed = process.argv.includes("--deployed");
  const versions = releasedVersions();
  const problems = await liveProblems(versions, { deployed });
  for (const { message } of problems) console.error(message);
  if (problems.length > 0) process.exit(1);
  console.log(
    deployed
      ? `${SITE_URL} serves the ${versions.length} released snapshots and the schemas, unchanged.`
      : `${SITE_URL} serves no snapshot or schema that differs from the local ones.`,
  );
}
