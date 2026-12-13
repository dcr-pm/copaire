/** The first-run tour and the About page share these words. */

export type Step = { tab: number | null; title: string; body: string; points?: string[] };

/** The bottom bar's tabs, in order. Keep in step with components/app-nav.tsx. */
export const TOUR_STEPS: Step[] = [
  {
    tab: null,
    title: "Welcome to Copaire",
    body: "A shared plan for parents. See what the children need today, mark it done with one tap, and keep a plain record of the care you both give.",
    points: ["It works for one parent alone, too.", "Nothing here ranks or compares parents."],
  },
  {
    tab: 0,
    title: "Today",
    body: "Your home screen. Everything planned for today, in time order.",
    points: [
      "Tap Mark done when something is handled.",
      "Grow the family garden together.",
      "Your own weekly goal, badges and rewards jar.",
    ],
  },
  {
    tab: 1,
    title: "Calendar",
    body: "The days ahead. Plan pick-ups, meals, bedtimes and activities.",
    points: ["Add an item once and set it to repeat.", "Assign it to either parent, or leave it open."],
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
    body: "A friendly look back at the week, with your badge shelf.",
    points: ["Tap Share recap to print it or save it as a PDF."],
  },
  {
    tab: 4,
    title: "Circle",
    body: "Bring in grandparents, a sitter or an older child to cheer the family on.",
    points: ["A private family feed and a daily drawing.", "Water the garden and take on a weekly challenge."],
  },
  {
    tab: 5,
    title: "Family",
    body: "Names of the parents and children. Come here to replay this tour or read what Copaire is about.",
  },
  {
    tab: null,
    title: "One more thing: rewards",
    body: "Every entry you log puts a flower in your own jar. Spend them on treats you pick, from a foot massage to a golf day, or save up for anything you like.",
    points: ["Find them under Just for you on Today.", "Only you see your jar and your rewards."],
  },
];
