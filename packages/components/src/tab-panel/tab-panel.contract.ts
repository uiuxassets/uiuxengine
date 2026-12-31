import { defineContract, prop, slot } from "@uiuxengine/core";

export const tabPanelContract = defineContract({
  id: "uiux.tab-panel",
  name: "tabPanel",
  version: "0.2.0",
  description: "What one tab shows. It stays mounted and hidden while another tab is selected.",
  guidelines: [
    "Put it inside the same Tabs root as its tab list, anywhere the layout needs it.",
    "Its value is the value of the tab that shows it.",
    "A panel stays mounted while hidden, so it keeps what it holds, such as a log, between visits.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 200,
      description: "The value of the tab that shows this panel.",
    }),
  },
  slots: {
    content: slot.content({
      accepts: [
        "uiux.field",
        "uiux.input",
        "uiux.textarea",
        "uiux.select",
        "uiux.checkbox",
        "uiux.segmented-control",
        "uiux.menu",
        "uiux.button",
        "uiux.toolbar",
        "uiux.code-block",
        "uiux.disclosure",
      ],
      multiple: true,
      description: "What the panel holds.",
    }),
  },
  semantics: { role: "tabpanel", nativeElement: "div", host: ["labelledBy"] },
  specs: false,
});
