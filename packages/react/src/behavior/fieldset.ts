import { type RefObject, useEffect, useLayoutEffect, useState } from "react";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Whether a disabled fieldset disables the control natively while its own `disabled` is false
 * (ADR 0030). The control's `disabled` attribute must follow the prop alone, or the control would
 * stay disabled after the fieldset is enabled again.
 */
export function useInDisabledFieldset(control: RefObject<HTMLElement | null>, disabled: boolean) {
  const [inDisabledFieldset, setInDisabledFieldset] = useState(false);
  useIsomorphicLayoutEffect(() => {
    const element = control.current;
    if (!element) return;
    const update = () => setInDisabledFieldset(!disabled && element.matches(":disabled"));
    update();
    const observer = new MutationObserver(update);
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (node instanceof HTMLFieldSetElement) {
        observer.observe(node, { attributes: true, attributeFilter: ["disabled"] });
      }
    }
    return () => observer.disconnect();
  }, [control, disabled]);
  return inDisabledFieldset;
}
