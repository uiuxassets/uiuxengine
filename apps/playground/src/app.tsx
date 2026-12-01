import {
  Button,
  Dialog,
  Field,
  IconCatalogProvider,
  Input,
  Menu,
  MenuItem,
  Option,
  Select,
} from "@uiuxengine/react";
import { IconCheck } from "@uiuxicons/react/icons/check";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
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
  check: IconCheck,
  "chevron-down": IconChevronDown,
  envelope: IconEnvelope,
  filter: IconFilter,
  gear: IconGear,
  play: IconPlay,
  plus: IconPlus,
  search: IconSearch,
  x: IconX,
};

const themes = ["system", "light", "dark"] as const;
const densities = ["compact", "standard", "comfortable"] as const;

type Theme = (typeof themes)[number];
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
    <fieldset className="segmented">
      <legend>{props.label}</legend>
      {props.options.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === props.value ? "primary" : "ghost"}
          aria-pressed={option === props.value}
          onPress={() => props.onChange(option)}
        >
          {option}
        </Button>
      ))}
    </fieldset>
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
            autocomplete="email"
            placeholder="name@example.com"
            leadingIcon="envelope"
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
        <label>
          <input
            type="checkbox"
            checked={keepOpen}
            onChange={(event) => setKeepOpen(event.currentTarget.checked)}
          />{" "}
          Keep the second menu open
        </label>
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
  const [theme, setTheme] = useState<Theme>("system");
  const [density, setDensity] = useState<Density>("standard");
  useRootAttribute("data-theme", theme === "system" ? undefined : theme);
  useRootAttribute("data-density", density);

  return (
    <IconCatalogProvider icons={icons}>
      <header className="toolbar">
        <h1>UI/UX Engine</h1>
        <Segmented label="Theme" options={themes} value={theme} onChange={setTheme} />
        <Segmented label="Density" options={densities} value={density} onChange={setDensity} />
      </header>
      <main>
        <ComponentGallery />

        <Section
          title="Icons"
          description="UI/UX Icons, line regular by default. Components, references and ids all work."
        >
          <div className="row">
            <Button variant="primary" label="Run" leadingIcon={IconPlay} />
            <Button label="Filter" leadingIcon="filter" trailingIcon="chevron-down" />
            <Button label="Add" leadingIcon={{ type: "icon", id: "plus", style: "solid" }} />
            <Button
              variant="ghost"
              label="Search"
              leadingIcon={{ type: "icon", id: "search", weight: "bold" }}
            />
            <Button accessibleLabel="Settings" leadingIcon="gear" />
            <Button variant="ghost" size="sm" accessibleLabel="Close" leadingIcon="x" />
            <Button variant="danger" size="lg" accessibleLabel="Delete" leadingIcon="x" />
          </div>
        </Section>

        <SelectDemo />

        <FieldDemo />

        <MenuDemo />

        <DialogDemo />

        <AgentSpecPanel />
      </main>
    </IconCatalogProvider>
  );
}
