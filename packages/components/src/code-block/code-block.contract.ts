import { defineContract, prop } from "@uiuxengine/core";

export const codeBlockContract = defineContract({
  id: "uiux.code-block",
  name: "codeBlock",
  version: "0.1.0",
  description: "Code a person reads and copies, with its line breaks, and a button that copies it.",
  guidelines: [
    "Give it the exact text to copy, without a prompt such as '$' in front of a command.",
    "Set accessibleLabel to what the code is when a page has several blocks, such as 'Install command'.",
    "It shows code. Use a textarea with the code font for code a person edits.",
  ],
  props: {
    code: prop.text({ required: true, description: "The code, as it is copied." }),
    accessibleLabel: prop.text({
      default: "Code",
      maxLength: 160,
      description: "Names the code for assistive technology.",
    }),
    copyable: prop.boolean({ default: true, description: "Shows the button that copies it." }),
    copyLabel: prop.text({
      default: "Copy code",
      maxLength: 80,
      description: "The copy button's accessible name.",
    }),
    copiedText: prop.text({
      default: "Copied",
      maxLength: 80,
      description: "Said for a moment once the code is copied.",
    }),
    failedText: prop.text({
      default: "Couldn't copy. Select the text instead.",
      maxLength: 120,
      description: "Said for a moment when the browser refuses to copy.",
    }),
  },
  // The copy button is an owned Button, which keeps its own role and name (ADR 0032).
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      scroll: { role: "group", nativeElement: "pre", label: "accessibleLabel" },
      copy: { role: "button", nativeElement: "button" },
    },
  },
});
