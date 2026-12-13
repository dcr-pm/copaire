/** The first-run tour and the About page share these words. */

export type Step = { tab: number | null; title: string; body: string; points?: string[] };

/** The bottom bar's tabs, in order. Keep in step with components/app-nav.tsx. */
export const TOUR_STEPS: Step[] = [
  {
    tab: null,
    title: "Welcome to Copaire",
    body: "Copaire answers “who did what?” in two seconds. See today's plan, tap when something's done, and send plans to the other parent.",
    points: ["It works for one parent alone, too.", "Nothing here ranks or compares parents."],
  },
  {
    tab: 0,
    title: "Today",
    body: "Your home screen. At the top, ask who did what: type “inhaler” and see who did it and when.",
    points: ["Everything planned for today, in time order.", "Tap Mark done when something is handled."],
  },
  {
    tab: 1,
    title: "Calendar",
    body: "The days ahead, plus ready-made plans for holidays, back to school, summer handoffs and care schedules.",
    points: [
      "Send a plan to the other parent. They can open it without an account.",
      "Add any plan to Google or Apple Calendar.",
    ],
  },
  {
    tab: 2,
    title: "Log",
    body: "A plain, factual record of what was done, by whom and when.",
    points: ["Filter by dates, parent, child or kind of care.", "Fix an entry, export it or print it."],
  },
  {
    tab: 3,
    title: "Recap",
    body: "A friendly look back at the week.",
    points: ["Tap Share recap to print it or save it as a PDF."],
  },
  {
    tab: 4,
    title: "Circle",
    body: "Bring in grandparents, a sitter or an older child to cheer the family on.",
    points: ["A private family feed and a daily drawing."],
  },
  {
    tab: 5,
    title: "Family",
    body: "Names of the parents and children. Come here to replay this tour or read what Copaire is about.",
  },
  {
    tab: null,
    title: "On your own, or together",
    body: "Copaire is fully useful to one parent. When you're ready, send the other parent a plan from Calendar. They can answer without an account, and join if you let them.",
    points: [
      "Your own rewards jar is under Just for you on Today.",
      "When one of you claims a treat, the other can say thanks or offer a gift.",
    ],
  },
];

/** The three things Copaire does best, for the About page. */
export const HEADLINES = [
  {
    title: "Who did what, in two seconds",
    text: "Type a word at the top of Today, like “inhaler” or “dentist”, and see who did it and when.",
  },
  {
    title: "Plans for the busy moments",
    text: "Ready-made planners for holidays, back to school, summer handoffs and care schedules. They fill the calendar for you.",
  },
  {
    title: "Send a plan, no sign-up needed",
    text: "The other parent opens the plan from a link, says it looks good or asks for a change, and can add it to their own calendar.",
  },
];
