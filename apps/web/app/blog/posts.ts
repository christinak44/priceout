export type Accent = "indigo" | "violet" | "teal" | "ink";

export type BlogPost = {
  slug: string;
  title: string;
  date: string;
  tag: string;
  accent: Accent;
  excerpt: string;
};

// Newest first — this order drives the index grid.
export const POSTS: BlogPost[] = [
  {
    slug: "electronics-personalized-pricing",
    title: "We're testing whether electronics get personalized pricing",
    date: "December 2026",
    tag: "What's next",
    accent: "violet",
    excerpt:
      "Baby staples were the warm-up. Electronics are where the question gets interesting, measured over time and across login state.",
  },
  {
    slug: "mcdonalds-ai-pricing-lawsuit",
    title: "The McDonald's AI-pricing lawsuit, explained",
    date: "December 2026",
    tag: "Analysis",
    accent: "teal",
    excerpt:
      "A theory that could reshape illegal pricing: that a shared algorithm can be the agreement. And why it's the opposite signal from ours.",
  },
  {
    slug: "what-is-surveillance-pricing",
    title: "What surveillance pricing actually is (and isn't)",
    date: "December 2026",
    tag: "Explainer",
    accent: "indigo",
    excerpt:
      "It sounds like a conspiracy. Most of the time it isn't. Here's the real definition, and the boring things people confuse it with.",
  },
  {
    slug: "baby-aisle-price-check",
    title: "What 12 shoppers found in the baby aisle",
    date: "December 2026",
    tag: "Study",
    accent: "ink",
    excerpt:
      "A small paid study across Amazon, Target, and Walmart. The headline: nearly everyone saw the same price, and why that's a real result.",
  },
];
