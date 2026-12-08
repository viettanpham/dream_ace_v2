import { createContext, useContext, type ReactNode } from 'react';

export interface CommandReadOnlyState {
  readOnly: boolean;
  inBattle: boolean;
}

const CommandReadOnlyContext = createContext<CommandReadOnlyState>({
  readOnly: false,
  inBattle: false,
});

export function CommandReadOnlyProvider({
  readOnly = false,
  inBattle = false,
  children,
}: {
  readOnly?: boolean;
  inBattle?: boolean;
  children: ReactNode;
}) {
  return (
    <CommandReadOnlyContext.Provider value={{ readOnly, inBattle }}>
      {children}
    </CommandReadOnlyContext.Provider>
  );
}

export function useCommandReadOnly(): CommandReadOnlyState {
  return useContext(CommandReadOnlyContext);
}
