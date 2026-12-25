type Stage = {
  id: string;
  label: string;
  window: string;
  status: "done" | "current" | "upcoming";
  goal?: string;
};

export const roadmap = [
  {
    id: "alpha",
    label: "ALPHA · CLOSED PLAYTESTING",
    window: "Now",
    status: "current",
    goal: "20 test battles",
  },
  { id: "lock", label: "RULES LOCK", window: "TBD", status: "upcoming" },
  { id: "beta", label: "OPEN BETA", window: "TBD", status: "upcoming" },
  { id: "v1", label: "FULL RELEASE v1.0", window: "TBD", status: "upcoming" },
] as const satisfies readonly Stage[];
