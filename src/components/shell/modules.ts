export const modules = ["menu", "testing", "battle", "rules", "roster", "settlement", "map"].map(
  (label, i) => ({
    label,
    path: i ? "/" + label : "/",
    number: "⁰¹²³⁴⁵⁶"[i],
    title: label[0].toUpperCase() + label.slice(1),
    offline: label === "settlement" || label === "map",
  }),
);
export type Panel = "help" | "panes" | "feedback" | "report";
