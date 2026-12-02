// Guided tour copy (plan 5.7). `target` matches a data-tour attribute in the page.
export interface TourStep {
  target: "brand" | "launcher" | "outcome" | "agents" | "journey" | "data" | "help";
  text: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: "brand",
    text: "Welcome to ACIP. This takes under a minute. We will show you how every checkout gets decided.",
  },
  {
    target: "launcher",
    text: "Start here. Each card is a ready-made story. Press Run on one to send a checkout.",
  },
  {
    target: "outcome",
    text: "After a run, the decision, a plain-English reason and the composite score gauge appear together at the top. Green approves, amber asks for extra verification, red declines. Each also has an icon and a word.",
  },
  {
    target: "agents",
    text: "All six specialist agents show their score, hint and a short reason here, with no clicking. Cards marked VETO can stop a payment on their own.",
  },
  {
    target: "journey",
    text: "The decision journey: six steps from 'received' to 'recorded'. Pick any step to see what happened and how it works.",
  },
  {
    target: "data",
    text: "The Data tabs show the real request sent, the raw response, every agent verdict and the stored decision trace, each with a copy button. Use Present in the header for a projector view.",
  },
  {
    target: "help",
    text: "Stuck on a term? Press the Help button or the ? key any time. You can replay this tour from there.",
  },
];
