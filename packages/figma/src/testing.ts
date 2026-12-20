import {
  collectionState,
  componentSetState,
  type DocumentSnapshot,
  emptySnapshot,
  flattenNodes,
  type SyncPlan,
  styleState,
  variableState,
} from "./index.ts";

export {
  FIXTURE_NAMESPACE,
  fixtureOverriddenPaths,
  fixtureRevisions,
  fixtureTokenFile,
  SCRATCH_COLLECTION,
} from "./generated/fixtures.ts";

/** A snapshot of a document where `applied` was synced and nothing was edited since. For tests. */
export function appliedSnapshot(applied: SyncPlan): DocumentSnapshot {
  const snapshot = emptySnapshot();
  for (const collection of applied.collections) {
    const state = collectionState(collection);
    snapshot.collections[collection.id] = { actual: state, applied: state };
    for (const variable of collection.variables) {
      const value = variableState(variable);
      snapshot.variables[variable.path] = { actual: value, applied: value };
    }
  }
  for (const style of applied.styles) {
    const state = styleState(style);
    snapshot.styles[style.id] = { actual: state, applied: state };
  }
  for (const set of applied.componentSets) {
    const state = componentSetState(set);
    snapshot.componentSets[set.id] = { actual: state, applied: state };
    for (const variant of set.variants) {
      for (const node of flattenNodes(variant.root)) {
        snapshot.nodes[node.id] = { actual: node.props, applied: node.props };
      }
    }
  }
  return snapshot;
}
