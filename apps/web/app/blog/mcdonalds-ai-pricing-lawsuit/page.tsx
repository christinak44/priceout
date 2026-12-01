import { PostShell } from "../PostShell";

export const metadata = {
  title: "The McDonald's AI-pricing lawsuit, explained — PriceOut",
  description:
    "A theory that could reshape illegal pricing: that a shared algorithm can be the agreement. And why it's the opposite signal from the one PriceOut looks for.",
};

export default function Page() {
  return (
    <PostShell
      slug="mcdonalds-ai-pricing-lawsuit"
      title="The McDonald's AI-pricing lawsuit, explained"
      date="December 2026"
      accent="teal"
    >
      <p>
        Back in October 2026, a customer sued McDonald&rsquo;s over how menu prices
        are set. The case (Thomas v. McDonald&rsquo;s USA, filed in federal
        court in Illinois) is worth keeping an eye on because the argument
        behind it could change how courts look at algorithmic pricing.
      </p>
      <p>
        Here&rsquo;s what the suit alleges. McDonald&rsquo;s uses a pricing system
        that factors in whether nearby locations have already raised prices on an
        item. On paper, franchisees are independent business owners who compete with
        one another. The complaint argues that the shared system ends up
        coordinating them anyway&mdash;pulling together store-level sales data that
        competing franchisees wouldn&rsquo;t share directly, while allegedly tracking
        how closely franchisees follow pricing guidance during reviews and renewals.
        Meanwhile, average menu prices went up roughly 40% between 2019 and 2024.
      </p>
      <p>
        The interesting part here is the antitrust angle. Competitors ending up at
        similar prices (what lawyers call parallel pricing) usually
        isn&rsquo;t illegal on its own. To cross the line under antitrust law, there
        has to be an agreement. The lawsuit argues that the shared pricing engine
        acts like the agreement itself: a &ldquo;hub&rdquo; connecting all the
        franchisee &ldquo;spokes,&rdquo; doing the coordinating that backroom deals
        used to do.
      </p>
      <p>
        Courts haven&rsquo;t settled this across the board. A federal appeals court
        recently revived a hotel pricing-software case, saying algorithms can bridge
        the gaps that normally keep parallel pricing legal, while other rulings have
        pushed back. The RealPage rent lawsuits are the big reference point everyone
        is watching right now.
      </p>
      <p>
        So why talk about a fast-food case on a price-transparency site? Because
        it&rsquo;s tackling a different angle of the same pushback.
      </p>
      <blockquote>
        PriceOut is built to catch <strong>dispersion</strong>&mdash;different
        people getting different prices for the same thing at the same time. A
        coordinated push upward is almost the flip side: everyone moving toward the
        same higher price. If you ran a coordination problem through a dispersion
        check, the spread could look pretty flat even when prices are high across
        the board. Our tools would read that as quiet.
      </blockquote>
      <p>
        That doesn&rsquo;t mean the approach is broken; it just means &ldquo;unfair
        pricing&rdquo; shows up in more than one way. Personalization and
        coordination aren&rsquo;t the same problem, and they don&rsquo;t leave the
        same footprint. Dispersion helps catch one. Watching prices over time across
        a whole market is what helps catch the other.
      </p>
      <p>
        We&rsquo;re following this one because the ruling affects everyone. If using
        shared pricing software can count as an agreement, &ldquo;the algorithm set
        it&rdquo; gets a lot harder to lean on.
      </p>
    </PostShell>
  );
}
