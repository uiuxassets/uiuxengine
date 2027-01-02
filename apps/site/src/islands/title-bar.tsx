import { Bar, Button, type IconComponent, Text, Tooltip } from "@uiuxengine/react";
import { IconMenu } from "@uiuxicons/react/icons/menu";
import { IconPanelBottom } from "@uiuxicons/react/icons/panel-bottom";
import { IconPanelRight } from "@uiuxicons/react/icons/panel-right";
import { IconSidebar } from "@uiuxicons/react/icons/sidebar";
import { layout, type Panel, store, useSetting } from "../store.ts";
import { type ShellStart, useShell } from "../tabs/shell.ts";
import { PANEL_IDS } from "./panel-sizes.tsx";
import { SignIn } from "./sign-in.tsx";
import { RESET_TOKENS, useStoredTokens } from "./token-store.ts";
import { ViewSettings } from "./view-settings.tsx";

const PANEL_LABELS: Readonly<Record<Panel, { label: string; icon: IconComponent }>> = {
  sidebar: { label: "Sidebar", icon: IconSidebar },
  inspector: { label: "Inspector", icon: IconPanelRight },
  bottom: { label: "Output", icon: IconPanelBottom },
};

/** Closes and opens a panel, and remembers it. It's off on a page without that panel. */
function PanelToggle({ panel, available }: { panel: Panel; available: boolean }) {
  const { panels: open } = useSetting(layout);
  const { label, icon } = PANEL_LABELS[panel];
  return (
    <div className="panel-toggle needs-script">
      <Tooltip label={label}>
        <Button
          size="sm"
          icon={icon}
          disabled={!available}
          aria-expanded={available && open[panel]}
          aria-controls={available ? PANEL_IDS[panel] : undefined}
          onPress={() => {
            const current = store.get(layout);
            store.set(layout, {
              ...current,
              panels: { ...current.panels, [panel]: !current.panels[panel] },
            });
          }}
        />
      </Tooltip>
    </div>
  );
}

/** Says that a person's own tokens are on, with the link that turns them off. */
function TokensNotice() {
  const tokens = useStoredTokens();
  if (!tokens.stored && !tokens.notice) return null;
  return (
    <p className="title-bar-tokens" role="status">
      {tokens.notice ? <span>{tokens.notice} </span> : null}
      {tokens.stored ? (
        <a href={RESET_TOKENS}>
          {tokens.stored.scope === "site" ? "Reset site tokens" : "Reset preview tokens"}
        </a>
      ) : null}
    </p>
  );
}

export interface TitleBarProps {
  start: ShellStart;
  title: string;
  /** Whether it links to accounts (ADR 0056). */
  accounts: boolean;
}

/** The title bar: what opens and closes the panels, and the settings of the whole application. */
export function TitleBar({ start, title, accounts }: TitleBarProps) {
  const { page } = useShell(start);
  const has = (panel: Panel) => page.panels.includes(panel);
  return (
    <Bar
      size="lg"
      start={
        <div className="title-bar-group">
          <div className="menu-button">
            <Button
              size="sm"
              icon={IconMenu}
              accessibleLabel="Menu"
              popoverTarget={PANEL_IDS.sidebar}
            />
          </div>
          <PanelToggle panel="sidebar" available />
        </div>
      }
      center={
        <div className="title-bar-title">
          <Text text={title} size="sm" tone="muted" truncate />
        </div>
      }
      end={
        <div className="title-bar-group">
          <TokensNotice />
          <PanelToggle panel="bottom" available={has("bottom")} />
          <PanelToggle panel="inspector" available={has("inspector")} />
          <ViewSettings panels={["sidebar", ...page.panels]} />
          {accounts ? <SignIn /> : null}
        </div>
      }
    />
  );
}
