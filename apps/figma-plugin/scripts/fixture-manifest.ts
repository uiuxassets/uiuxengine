// Prints the manifests the plugin's self-test syncs.
import { selfTestManifests } from "./revisions.ts";

process.stdout.write(JSON.stringify(selfTestManifests()));
