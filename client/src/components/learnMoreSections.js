// Single source of truth for the Learn More subsections.
// SideNav reads this to build its subsection links; LearnMore reads it to
// render each <section id="..."> and to track which one is in view.
export const LEARN_SECTIONS = [
  { id: "learn-gpc", label: "What is GPC" },
  { id: "learn-how", label: "How do sites honor GPC" },
  { id: "learn-compliance", label: "How we decide a site’s result" },
  { id: "learn-data", label: "How we get our data" },
  { id: "learn-laws", label: "State laws" },
  { id: "learn-about", label: "Who we are" },
  { id: "learn-faq", label: "FAQ" },
];

// Shown at the top of the State laws section. Update when the legal
// content on the page is reviewed.
export const LEARN_LAST_UPDATED = "December 26, 2026";