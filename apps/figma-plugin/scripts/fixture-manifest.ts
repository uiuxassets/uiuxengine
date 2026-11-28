// Prints the manifests of the test-only fixture revisions, which the plugin's self-test syncs.
// They include the Engine's components, because fixtures contain them.
import { buildManifest, components } from "@uiuxengine/components";
import { componentKey } from "@uiuxengine/core";
import { fixtureRevisions, SCRATCH_COLLECTION } from "@uiuxengine/fixtures";

process.stdout.write(
  JSON.stringify({
    revisions: fixtureRevisions.map((revision) =>
      buildManifest({ ...revision, components: [...components, ...revision.components] }),
    ),
    scratchCollections: [SCRATCH_COLLECTION],
    engineSets: components.map(({ contract }) => componentKey(contract)),
  }),
);
