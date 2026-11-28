// Prints the manifest of the test-only fixture definitions, which the plugin's self-test syncs.
import { buildManifest } from "@uiuxengine/components";
import { fixtures } from "@uiuxengine/fixtures";

process.stdout.write(JSON.stringify(buildManifest({ components: fixtures })));
