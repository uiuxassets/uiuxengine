# Figma

The UI/UX Engine Figma plugin syncs your project into a Figma file: tokens become variables with light, dark and density modes, and each component becomes a native component set with variants, properties and auto layout, built from the same definitions as your React components.

![The Button component set in Figma, synced by the plugin](/images/figma-button.png)

## What a sync does

- **Variables.** Token collections become variable collections with modes, semantic tokens alias primitives, and each variable has the `var(--uiux-…)` code syntax.
- **Components.** Variants and sizes become variant properties, and so does each state, such as pointer, disabled, loading and a select's open list. Focus is a `focus` boolean property that shows the focus ring, which keeps sets small. A button's `hasLabel`, `hasIcon` and `hasIconEnd` are variant properties too, so an icon-only button is square and an icon next to a label sits as far from the edge as an icon-only button's, as in code. Text props become text properties, icon slots become instance-swap properties, and layouts become auto layout bound to variables. Content slots, such as a select's options or a dialog's actions, become Figma slots: on a placed instance you can add, remove and reorder items, and Figma flags a component the slot doesn't accept. A select's list is a layer against its trigger, shown in the open variants.
- **Changes to how sets are built.** When the Engine changes a set's shape, the preview lists the variants it adds and the ones no longer in the manifest, which stay until you choose to remove them. When a property changes type, such as an instance swap that becomes a slot, the sync stops on that set: delete it in Figma and sync again, and instances of it lose their link. Publish your library again afterwards, so other files pick up the change.
- **Your project, not only the Engine.** The blocks you installed, as you edited them, and your own definitions sync too.
- **Updates in place.** Every variable and node remembers its Engine id, so a sync updates what exists instead of recreating it. Instances placed in your files stay linked and keep their overrides, and renaming things in Figma is safe.
- **Edits are reported.** If someone changed a generated node in Figma since the last sync, the preview lists the change, and it's kept unless you choose to overwrite it.

The plugin previews every change before applying it, and after applying it reads the file back and compares it with your definitions.

## Get the plugin

The UI/UX Engine plugin is planned as part of [Pro](/pro/), and isn't available yet. It syncs your project and the official UI/UX Engine Figma library, and the UI/UX Icons plugin keeps the UI/UX Icons Figma library current. Both libraries come with Pro too. What stays open source is on [Licensing](/docs/licensing/#figma).

## Sync your project from a file

In your project, write a bundle of its definitions and the icons they use:

```sh
npx @uiuxengine/cli figma
```

This writes `uiuxengine.figma.json`. Open the Figma file you want to sync, run the plugin, choose the bundle under **Or import a bundle**, check the preview and choose **Apply sync**. A bundle needs no network.

## Sync while you work

```sh
npx @uiuxengine/cli figma --serve
```

This serves your project to the plugin on `localhost` and prints an address. Paste it into the plugin once, then use **Check for changes** after each edit to a definition. The server listens on your machine only and answers only under a random secret path.

## Icons

Icon slots become instances of the UI/UX Icons Figma library, which needs each icon's library key. Without keys, the plugin builds the icons it needs as local components from the published SVGs, places them in an "Engine fallback icons" frame and lists them in the sync report.

If you use the UI/UX Icons library in Figma, capture its keys once: open the library file, run the plugin there and choose **Capture icon keys from this file**. The plugin keeps them on your machine, and each sync saves the keys of the icons it places in the synced file, so teammates who open it have them too.

## What doesn't sync

The sync goes one way, from definitions to Figma. Changes made in Figma aren't read back into code. React code that doesn't change a definition, such as event handlers or copy, stays in code. Anything Figma can't express, such as a list that flips above its trigger when there's no room below, is listed in the sync report instead of being approximated.
