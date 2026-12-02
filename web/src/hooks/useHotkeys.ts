import { useEffect, useRef } from 'react';

export interface HotkeyBinding {
  /** Tecla (case-insensitive), ex.: "n", "arrowleft". */
  key: string;
  /** Exige Ctrl (ou ⌘ no macOS). */
  mod?: boolean;
  /** Permite disparar mesmo com foco em campos de texto. */
  allowInInputs?: boolean;
  handler: (event: KeyboardEvent) => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useHotkeys(bindings: HotkeyBinding[], enabled = true) {
  const ref = useRef(bindings);
  ref.current = bindings;

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      const typing = isTypingTarget(event.target);
      const hasMod = event.ctrlKey || event.metaKey;
      for (const binding of ref.current) {
        if (event.key.toLowerCase() !== binding.key) continue;
        if (Boolean(binding.mod) !== hasMod) continue;
        if (!binding.mod && (event.altKey || event.shiftKey)) continue;
        if (typing && !binding.allowInInputs) continue;
        event.preventDefault();
        binding.handler(event);
        return;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
