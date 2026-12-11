// src/features/details/panelFocus.ts
// Whether the panel under the tab row can take focus. The panel is always drawn (its first
// lines peek in under the tabs), but while the tabs are closed it must not be focusable,
// or Down from the buttons could skip past the tabs onto a card or name.
import { createContext } from 'react';

export const PanelFocusContext = createContext(true);
