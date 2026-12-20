export const modules = ["menu", "battle", "rules", "roster", "settlement", "map", "testing"].map(
  (label, i) => ({
    label,
    path: i ? "/" + label : "/",
    number: "⁰¹²³⁴⁵⁶"[i],
    title: label[0].toUpperCase() + label.slice(1),
    offline: i === 4 || i === 5,
  }),
);
export type Panel = "help" | "panes" | "feedback" | "report";
