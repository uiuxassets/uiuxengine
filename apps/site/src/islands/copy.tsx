import { Button } from "@uiuxengine/react";
import { IconCopy } from "@uiuxicons/react/icons/copy";
import { useRef, useState } from "react";

/** Copies the code of the block it sits in, and says whether that worked. */
export function CopyButton() {
  const ref = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState("");

  const copy = async () => {
    const code = ref.current?.closest(".code")?.querySelector("code")?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      setStatus("Couldn't copy. Select the text instead.");
    }
    window.setTimeout(() => setStatus(""), 3000);
  };

  return (
    <span className="copy" ref={ref}>
      <span className="copy-status" role="status">
        {status}
      </span>
      <Button size="sm" leadingIcon={IconCopy} accessibleLabel="Copy code" onPress={copy} />
    </span>
  );
}
