"use client";

import { createContext, useContext, useLayoutEffect, type RefObject } from "react";

type Commands = Partial<Record<string, () => void>>;
export const PaneCommands = createContext<RefObject<Commands> | null>(null);
export const OpenFeedback = createContext<(quick?: boolean) => void>(() => {});

export function usePaneCommands(commands: Commands) {
  const commandsRef = useContext(PaneCommands)!;
  useLayoutEffect(() => {
    commandsRef.current = commands;
    return () => {
      commandsRef.current = {};
    };
  }, [commandsRef, commands]);
}
