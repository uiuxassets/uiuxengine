import {
  Button,
  Checkbox,
  Dialog,
  Field,
  IconCatalogProvider,
  Input,
  Link,
  LinkButton,
  Menu,
  MenuItem,
  Option,
  Segment,
  SegmentedControl,
  Select,
  Splitter,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Toolbar,
} from "@uiuxengine/react";
import { IconArrowRight } from "@uiuxicons/react/icons/arrow-right";
import { IconCheck } from "@uiuxicons/react/icons/check";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconCopy } from "@uiuxicons/react/icons/copy";
import { IconEllipsisHorizontal } from "@uiuxicons/react/icons/ellipsis-horizontal";
import { IconEnvelope } from "@uiuxicons/react/icons/envelope";
import { IconFilter } from "@uiuxicons/react/icons/filter";
import { IconGear } from "@uiuxicons/react/icons/gear";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { IconX } from "@uiuxicons/react/icons/x";
import { useEffect, useRef, useState } from "react";
import { AgentSpecPanel } from "./agent-spec.tsx";
import { ComponentGallery } from "./gallery.tsx";
import { Section } from "./section.tsx";

const icons = {
  "arrow-right": IconArrowRight,
  check: IconCheck,
  "chevron-down": IconChevronDown,
  copy: IconCopy,
  envelope: IconEnvelope,
  filter: IconFilter,
  gear: IconGear,
  play: IconPlay,
  plus: IconPlus,
  search: IconSearch,
  x: IconX,
};

const colorModes = ["system", "light", "dark"] as const;
const densities = ["compact", "standard", "comfortable"] as const;

type ColorMode = (typeof colorModes)[number];
type Density = (typeof densities)[number];

function useRootAttribute(name: string, value: string | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    if (value === undefined) root.removeAttribute(name);
    else root.setAttribute(name, value);
  }, [name, value]);
}

function Segmented<T extends string>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <SegmentedControl
      accessibleLabel={props.label}
      value={props.value}
      onValueChange={({ value }) => {
        const chosen = props.options.find((option) => option === value);
        if (chosen) props.onChange(chosen);
      }}
    >
      {props.options.map((option) => (
        <Segment key={option} value={option} label={option} />
      ))}
    </SegmentedControl>
  );
}

const fruit = [
  { value: "apple", label: "Apple" },
  { value: "apricot", label: "Apricot" },
  { value: "banana", label: "Banana", disabled: true },
  { value: "blueberry", label: "Blueberry" },
  { value: "cherry", label: "Cherry" },
];

function SelectDemo() {
  const [value, setValue] = useState<string | null>("cherry");
  const [submitted, setSubmitted] = useState<string>("");
  const [missing, setMissing] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const element = form.current;
    const onInvalid = () => setMissing(true);
    // `invalid` doesn't bubble, so the form hears it while capturing.
    element?.addEventListener("invalid", onInvalid, true);
    return () => element?.removeEventListener("invalid", onInvalid, true);
  }, []);
  const options = fruit.map((option) => <Option key={option.value} {...option} />);
  return (
    <Section
      title="Select in use"
      description="Keyboard, pointer, typeahead, a native label, and form submission, validation and reset."
    >
      <form
        ref={form}
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
        onReset={() => setMissing(false)}
      >
        <label htmlFor="playground-fruit">Fruit</label>
        <Select
          id="playground-fruit"
          name="fruit"
          required
          placeholder="Choose a fruit"
          invalid={missing}
          {...(missing ? { "aria-describedby": "playground-fruit-error" } : {})}
          onValueChange={() => setMissing(false)}
        >
          {options}
        </Select>
        <Button type="submit" label="Submit" />
        <Button type="reset" variant="ghost" label="Reset" />
        {missing && <p id="playground-fruit-error">Choose a fruit to submit the form.</p>}
        <output>{submitted}</output>
      </form>
      <div className="row">
        <Select
          accessibleLabel="Controlled fruit"
          value={value}
          onValueChange={(event) => setValue(event.value)}
        >
          {options}
        </Select>
        <Button variant="ghost" label="Clear" onPress={() => setValue(null)} />
        <output>{value ?? "No value"}</output>
      </div>
    </Section>
  );
}

function FieldDemo() {
  const [email, setEmail] = useState("");
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [sizeMissing, setSizeMissing] = useState(false);
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState("");
  const isEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value);
  return (
    <Section
      title="Input and Field in use"
      description="A field names its control and describes it. The host decides when it's invalid: here when a person leaves the email, and on submit. A controlled input can change what's typed."
    >
      <form
        className="row"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const badEmail = !isEmail(email);
          setEmailInvalid(badEmail);
          setSizeMissing(size === null);
          if (badEmail || size === null) return;
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
        onReset={() => {
          setEmailInvalid(false);
          setSizeMissing(false);
          setSubmitted("");
        }}
      >
        <Field
          label="Email"
          description="We send the receipt here."
          error="Enter an email address, like name@example.com."
          invalid={emailInvalid}
        >
          <Input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="name@example.com"
            icon="envelope"
            required
            onValueChange={(event) => {
              setEmail(event.value);
              if (emailInvalid && isEmail(event.value)) setEmailInvalid(false);
            }}
            onValueCommit={(event) => setEmailInvalid(event.value !== "" && !isEmail(event.value))}
          />
        </Field>
        <Field label="Size" error="Choose a size." invalid={sizeMissing}>
          <Select
            name="size"
            placeholder="Choose a size"
            onValueChange={(event) => {
              setSize(event.value);
              setSizeMissing(false);
            }}
          >
            <Option value="s" label="Small" />
            <Option value="m" label="Medium" />
            <Option value="l" label="Large" />
          </Select>
        </Field>
        <Button type="submit" variant="primary" label="Submit" />
        <Button type="reset" variant="ghost" label="Reset" />
        <output>{submitted}</output>
      </form>
      <div className="row">
        <Field label="Coupon code" description="Letters and digits. Typing is uppercased.">
          <Input
            name="code"
            maxLength={12}
            value={code}
            onValueChange={(event) => setCode(event.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          />
        </Field>
        <output>{code || "No code"}</output>
      </div>
    </Section>
  );
}

function CheckboxDemo() {
  const [updates, setUpdates] = useState(true);
  const [termsMissing, setTermsMissing] = useState(false);
  const [submitted, setSubmitted] = useState("");
  return (
    <Section
      title="Checkbox in use"
      description="A press on the box or its label toggles it, and Space does from the keyboard. A checked box submits its value and an unchecked one submits nothing. In a field, the field's label names it and its own label describes it."
    >
      <form
        className="row"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setTermsMissing(!data.has("terms"));
          if (!data.has("terms")) return;
          setSubmitted(JSON.stringify(Object.fromEntries(data)));
        }}
        onReset={() => {
          setTermsMissing(false);
          setSubmitted("");
        }}
      >
        <Checkbox label="Email me about new releases" name="releases" defaultChecked />
        <Field label="Terms" error="Accept the terms to continue." invalid={termsMissing}>
          <Checkbox
            label="I accept the terms of service"
            name="terms"
            value="accepted"
            required
            onCheckedChange={(event) => event.checked && setTermsMissing(false)}
          />
        </Field>
        <Checkbox label="Unavailable" disabled />
        <Button type="submit" variant="primary" label="Submit" />
        <Button type="reset" variant="ghost" label="Reset" />
        <output>{submitted}</output>
      </form>
      <div className="row">
        <Checkbox
          label="Controlled"
          checked={updates}
          onCheckedChange={(event) => setUpdates(event.checked)}
        />
        <Button variant="ghost" label="Toggle" onPress={() => setUpdates(!updates)} />
        <output>{updates ? "Checked" : "Unchecked"}</output>
      </div>
    </Section>
  );
}

function MenuDemo() {
  const [last, setLast] = useState("Nothing yet");
  const [open, setOpen] = useState(false);
  const [keepOpen, setKeepOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const press = ({ value }: { value: string }) => {
    setLast(value);
    if (value === "rename") setRenaming(true);
  };
  return (
    <Section
      title="Menu in use"
      description="Focus moves into the menu and back to its trigger. Disabled items stay focusable. A dialog opened from an item returns focus to the trigger, and a host can refuse to close."
    >
      <div className="row">
        <Menu label="Actions" onItemPress={press}>
          <MenuItem value="duplicate" label="Duplicate" />
          <MenuItem value="rename" label="Rename…" />
          <MenuItem value="archive" label="Archive" disabled />
          <MenuItem value="delete" label="Delete" />
        </Menu>
        <Menu
          icon={IconEllipsisHorizontal}
          accessibleLabel="More actions"
          variant="ghost"
          open={open}
          onOpenChange={(event) => {
            if (event.open || !keepOpen) setOpen(event.open);
          }}
          onItemPress={press}
        >
          <MenuItem value="share" label="Share" />
          <MenuItem value="export" label="Export" />
        </Menu>
        <Checkbox
          label="Keep the second menu open"
          checked={keepOpen}
          onCheckedChange={(event) => setKeepOpen(event.checked)}
        />
        <Button variant="ghost" label="Close it" onPress={() => setOpen(false)} />
        <output>Last command: {last}</output>
      </div>
      <Dialog
        title="Rename"
        size="sm"
        open={renaming}
        onOpenChange={({ open: next }) => setRenaming(next)}
        actions={
          <>
            <Button label="Cancel" onPress={() => setRenaming(false)} />
            <Button variant="primary" label="Rename" onPress={() => setRenaming(false)} />
          </>
        }
      >
        <Field label="Name">
          <Input defaultValue="Untitled" />
        </Field>
      </Dialog>
    </Section>
  );
}

function CompositeDemo() {
  const [submitted, setSubmitted] = useState("");
  const [view, setView] = useState<string | null>("react");
  const [locked, setLocked] = useState(false);
  const [events, setEvents] = useState(true);
  const [log, setLog] = useState<string[]>([]);
  return (
    <Section
      title="Segmented control, Tabs and Toolbar in use"
      description="Each is one tab stop that the arrow keys move within. A segmented control is a group of native radios, so it submits and resets with its form. Tabs show one panel at a time and keep the others' state. A toolbar keeps the item focused last, and an open Select or Menu keeps its own keys."
    >
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
        onReset={() => setSubmitted("")}
      >
        <SegmentedControl accessibleLabel="Shipping" name="shipping" required>
          <Segment value="standard" label="Standard" />
          <Segment value="express" label="Express" />
          <Segment value="pickup" label="Pickup" disabled />
        </SegmentedControl>
        <SegmentedControl accessibleLabel="Gift wrap" name="wrap" defaultValue="none">
          <Segment value="none" label="None" />
          <Segment value="paper" label="Paper" />
          <Segment value="box" label="Box" />
        </SegmentedControl>
        <Button type="submit" variant="primary" label="Submit" />
        <Button type="reset" variant="ghost" label="Reset" />
        <output>{submitted}</output>
      </form>
      <Tabs
        value={view}
        onValueChange={({ value: next }) => {
          if (!locked) setView(next);
        }}
      >
        <div className="row">
          <TabList accessibleLabel="Output">
            <Tab value="react" label="React" />
            <Tab value="spec" label="Spec" />
            {events ? <Tab value="events" label="Events" /> : null}
            <Tab value="tests" label="Tests" disabled />
          </TabList>
          <Toolbar accessibleLabel="Output actions">
            <Button
              size="sm"
              variant="ghost"
              label="Copy"
              onPress={() => setLog((l) => ["Copied", ...l])}
            />
            <Select accessibleLabel="Format" defaultValue="tsx">
              <Option value="tsx" label="TSX" />
              <Option value="jsx" label="JSX" />
            </Select>
            <Menu
              size="sm"
              variant="ghost"
              label="More"
              onItemPress={({ value }) => setLog((l) => [value, ...l])}
            >
              <MenuItem value="Downloaded" label="Download" />
              <MenuItem value="Shared" label="Share" />
            </Menu>
            <Button
              size="sm"
              variant="ghost"
              label="Clear"
              disabled={log.length === 0}
              onPress={() => setLog([])}
            />
          </Toolbar>
        </div>
        <TabPanel value="react">
          <p>React output.</p>
        </TabPanel>
        <TabPanel value="spec">
          <p>The spec, as JSON.</p>
        </TabPanel>
        {events ? (
          <TabPanel value="events" tabIndex={-1}>
            <Field label="Filter events">
              <Input placeholder="Type to keep it while you switch tabs" />
            </Field>
          </TabPanel>
        ) : null}
        <TabPanel value="tests">
          <p>No tests yet.</p>
        </TabPanel>
      </Tabs>
      <div className="row">
        <Checkbox
          label="Keep the current tab"
          checked={locked}
          onCheckedChange={(event) => setLocked(event.checked)}
        />
        <Checkbox
          label="Show the Events tab"
          checked={events}
          onCheckedChange={(event) => setEvents(event.checked)}
        />
        <output>
          {view ?? "No tab"} · {log[0] ?? "No action yet"}
        </output>
      </div>
    </Section>
  );
}

function LinkDemo() {
  return (
    <Section
      title="Link and LinkButton in use"
      description="Both are anchors that go somewhere, so the browser's own link behaviors, such as opening in a new tab, still work. An inline Link sits in a sentence, underlined, in the sentence's font. A Link on its own is underlined on hover. A LinkButton looks exactly like a Button."
    >
      <p className="measure">
        Before you upgrade, read the{" "}
        <Link href="#links" inline label="release notes for this version" /> and check what changed
        in your components.
      </p>
      <p>
        <Link href="#links" label="View all" iconEnd="arrow-right" />
      </p>
      <div className="row">
        <LinkButton variant="primary" href="#links" label="Get started" iconEnd="arrow-right" />
        <LinkButton href="#links" label="Browse components" />
        <LinkButton variant="ghost" size="sm" href="#links" label="Changelog" />
        <LinkButton variant="danger" href="#links" label="Delete account" />
      </div>
    </Section>
  );
}

function SplitterDemo() {
  const [side, setSide] = useState(200);
  const [bottom, setBottom] = useState(96);
  const [fixed, setFixed] = useState(false);
  return (
    <Section
      title="Splitter in use"
      description="A separator a person drags, or moves with the arrow keys, to resize the pane it controls. Home and End go to its bounds, and Escape during a drag puts it back. It's only the separator: the host sizes the panes, and here can refuse every change."
    >
      <div className="split">
        <div id="split-side" className="split-pane" style={{ width: side }}>
          Side, {side} px
        </div>
        <Splitter
          className="split-handle"
          accessibleLabel="Resize side pane"
          aria-controls="split-side"
          min={120}
          max={360}
          step={8}
          value={side}
          valueText={`${side} pixels`}
          onValueChange={({ value }) => {
            if (!fixed) setSide(value);
          }}
        />
        <div className="split-main">
          <div className="split-pane split-fill">Main</div>
          <Splitter
            className="split-handle-horizontal"
            orientation="horizontal"
            primary="end"
            accessibleLabel="Resize bottom pane"
            aria-controls="split-bottom"
            min={48}
            max={200}
            step={8}
            value={bottom}
            valueText={`${bottom} pixels`}
            onValueChange={({ value }) => {
              if (!fixed) setBottom(value);
            }}
          />
          <div id="split-bottom" className="split-pane" style={{ height: bottom }}>
            Bottom, {bottom} px
          </div>
        </div>
      </div>
      <div className="row">
        <Checkbox
          label="Refuse changes"
          checked={fixed}
          onCheckedChange={(event) => setFixed(event.checked)}
        />
      </div>
    </Section>
  );
}

function DialogDemo() {
  const [files, setFiles] = useState(["Report.pdf", "Budget.xlsx", "Notes.txt"]);
  const [deleting, setDeleting] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLButtonElement>(null);

  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("Call the printer about the proofs.");
  const [draft, setDraft] = useState(note);
  const [warned, setWarned] = useState(false);
  const noteInput = useRef<HTMLInputElement>(null);
  const closeEditor = () => {
    setEditing(false);
    setWarned(false);
  };

  const [deciding, setDeciding] = useState(false);
  const [decision, setDecision] = useState("Not decided");

  return (
    <Section
      title="Dialog in use"
      description="The page behind is inert and doesn't scroll. Escape and the close button ask to close: the editor refuses while there are unsaved changes. Deleting a file focuses the next file, because the button that opened the dialog is gone. The last dialog can't be dismissed."
    >
      <div className="row">
        <div ref={list} className="row">
          {files.map((file) => (
            <Button
              key={file}
              variant="ghost"
              label={`Delete ${file}`}
              onPress={() => setDeleting(file)}
            />
          ))}
        </div>
        <Button
          ref={restore}
          label="Restore files"
          onPress={() => setFiles(["Report.pdf", "Budget.xlsx", "Notes.txt"])}
        />
      </div>
      <div className="row">
        <Button
          label="Edit note"
          onPress={() => {
            setDraft(note);
            setEditing(true);
          }}
        />
        <output>{note}</output>
      </div>
      <div className="row">
        <Button label="Review terms" onPress={() => setDeciding(true)} />
        <output>{decision}</output>
      </div>

      <Dialog
        title={`Delete ${deleting ?? "file"}?`}
        description="It moves to the trash, where it stays for 30 days."
        size="sm"
        open={deleting !== null}
        onOpenChange={() => setDeleting(null)}
        returnFocus={() => list.current?.querySelector("button") ?? restore.current}
        actions={
          <>
            <Button label="Cancel" onPress={() => setDeleting(null)} />
            <Button
              variant="danger"
              label="Delete"
              onPress={() => {
                setFiles((current) => current.filter((file) => file !== deleting));
                setDeleting(null);
              }}
            />
          </>
        }
      />

      <Dialog
        title="Edit note"
        {...(warned
          ? { description: "You have unsaved changes. Save or discard them to close." }
          : {})}
        open={editing}
        onOpenChange={() => {
          if (draft === note) closeEditor();
          else setWarned(true);
        }}
        initialFocus={() => noteInput.current}
        actions={
          <>
            <Button label="Discard" onPress={closeEditor} />
            <Button
              variant="primary"
              label="Save"
              onPress={() => {
                setNote(draft);
                closeEditor();
              }}
            />
          </>
        }
      >
        <Field label="Note">
          <Input ref={noteInput} value={draft} onValueChange={({ value }) => setDraft(value)} />
        </Field>
      </Dialog>

      <Dialog
        title="Accept the new terms?"
        description="You need to accept them to keep using the service."
        dismissible={false}
        open={deciding}
        actions={
          <>
            <Button
              label="Decline"
              onPress={() => {
                setDecision("Declined");
                setDeciding(false);
              }}
            />
            <Button
              variant="primary"
              label="Accept"
              onPress={() => {
                setDecision("Accepted");
                setDeciding(false);
              }}
            />
          </>
        }
      />
    </Section>
  );
}

export function App() {
  const [colorMode, setColorMode] = useState<ColorMode>("system");
  const [density, setDensity] = useState<Density>("standard");
  useRootAttribute("data-uiux-color-mode", colorMode === "system" ? undefined : colorMode);
  useRootAttribute("data-uiux-density", density);

  return (
    <IconCatalogProvider icons={icons}>
      <header className="toolbar">
        <h1>UI/UX Engine</h1>
        <Segmented
          label="Color mode"
          options={colorModes}
          value={colorMode}
          onChange={setColorMode}
        />
        <Segmented label="Density" options={densities} value={density} onChange={setDensity} />
      </header>
      <main>
        <ComponentGallery />

        <Section
          title="Icons"
          description="UI/UX Icons, line regular by default. Components, references and ids all work."
        >
          <div className="row">
            <Button variant="primary" label="Run" icon={IconPlay} />
            <Button label="Filter" icon="filter" iconEnd="chevron-down" />
            <Button label="Add" icon={{ type: "icon", id: "plus", variant: "solid" }} />
            <Button
              variant="ghost"
              label="Search"
              icon={{ type: "icon", id: "search", weight: "bold" }}
            />
            <Button accessibleLabel="Settings" icon="gear" />
            <Button variant="ghost" size="sm" accessibleLabel="Close" icon="x" />
            <Button variant="danger" size="lg" accessibleLabel="Delete" icon="x" />
          </div>
        </Section>

        <SelectDemo />

        <FieldDemo />

        <CheckboxDemo />

        <LinkDemo />

        <MenuDemo />

        <CompositeDemo />
        <SplitterDemo />

        <DialogDemo />

        <AgentSpecPanel />
      </main>
    </IconCatalogProvider>
  );
}
