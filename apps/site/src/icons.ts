import type { IconComponent } from "@uiuxengine/react";
import { IconArrowRight } from "@uiuxicons/react/icons/arrow-right";
import { IconBookOpen } from "@uiuxicons/react/icons/book-open";
import { IconCheck } from "@uiuxicons/react/icons/check";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconCopy } from "@uiuxicons/react/icons/copy";
import { IconCube } from "@uiuxicons/react/icons/cube";
import { IconEnvelope } from "@uiuxicons/react/icons/envelope";
import { IconFile } from "@uiuxicons/react/icons/file";
import { IconFilter } from "@uiuxicons/react/icons/filter";
import { IconGear } from "@uiuxicons/react/icons/gear";
import { IconHouse } from "@uiuxicons/react/icons/house";
import { IconInbox } from "@uiuxicons/react/icons/inbox";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { IconSpinner } from "@uiuxicons/react/icons/spinner";
import { IconX } from "@uiuxicons/react/icons/x";

/**
 * The icons specs, previews and the workbench may use: the host's approved catalog. The workbench
 * offers them for every icon slot.
 */
export const icons: Readonly<Record<string, IconComponent>> = {
  "arrow-right": IconArrowRight,
  "book-open": IconBookOpen,
  check: IconCheck,
  "chevron-down": IconChevronDown,
  copy: IconCopy,
  cube: IconCube,
  envelope: IconEnvelope,
  file: IconFile,
  filter: IconFilter,
  gear: IconGear,
  house: IconHouse,
  inbox: IconInbox,
  play: IconPlay,
  plus: IconPlus,
  search: IconSearch,
  spinner: IconSpinner,
  x: IconX,
};
