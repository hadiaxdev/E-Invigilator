// The colours and fonts of the app. The web dashboard uses the same values.
export const colors = {
  primary: "#003629", primarySoft: "#1b4d3e", onPrimary: "#ffffff", mint: "#9ed1bd",
  page: "#faf8f5", paper: "#ffffff", muted: "#f4f1ec", pressed: "#ece8e1", line: "#e3ded5",
  ink: "#1c1b1a", soft: "#5c5f5b", outline: "#707974",
  rust: "#a23e18", rustSoft: "#ffdbcf",
  good: "#1b6b4a", goodSoft: "#d3f4e3", // seat occupied, allowed, running
  warn: "#9a5b13", warnSoft: "#fde8cd", // seat empty
  bad: "#ba1a1a", badSoft: "#ffdad6", // phone in view, not allowed
  dark: "#14201c", // behind camera pictures
  chartPhone: "#a23e18", chartSeat: "#d99a2b",
};

// The names of the font files that _layout.jsx loads. Every file has one weight, so fontWeight is not used.
export const fonts = { heading: "JakartaBold", body: "Lato", strong: "LatoBold", mono: "SplineMono" };
