// Proste wyróżnienia w tłumaczeniu: **pogrubienie**, `kod` i [[klawisz]]. Dla opisów, w których nazwa przycisku,
// znacznik albo skrót klawiszowy ma się wyróżniać, a całe zdanie jest jednym kluczem (łatwiej je przetłumaczyć).
import { Fragment, type ReactNode } from 'react';

export function zZnacznikami(tekst: string): ReactNode {
  return tekst.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\[[^\]]+\]\])/).map((c, i) => {
    if (c.startsWith('**')) return <b key={i}>{c.slice(2, -2)}</b>;
    if (c.startsWith('`')) return <code key={i}>{c.slice(1, -1)}</code>;
    if (c.startsWith('[[')) return <kbd key={i}>{c.slice(2, -2)}</kbd>;
    return <Fragment key={i}>{c}</Fragment>;
  });
}
