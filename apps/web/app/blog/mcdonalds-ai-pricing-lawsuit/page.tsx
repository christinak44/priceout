import { PostShell } from "../PostShell";

export const metadata = {
  title: "The McDonald's AI-pricing lawsuit, explained — PriceOut",
  description:
    "A theory that could reshape illegal pricing: that a shared algorithm can be the agreement. And why it's the opposite signal from the one PriceOut looks for.",
};

export default function Page() {
  return (
    <PostShell
      title="The McDonald's AI-pricing lawsuit, explained"
      date="December 2026"
      accent="teal"
    >
      <p>
        In October 2026, a customer sued McDonald&rsquo;s over how it sets prices.
        The case (Thomas v. McDonald&rsquo;s USA, filed in the Northern District of
        Illinois) is worth watching, because the theory behind it could reshape what
        counts as illegal pricing.
      </p>
      <p>
        Here&rsquo;s the claim. McDonald&rsquo;s uses a pricing system that ties one
        restaurant&rsquo;s increases to whether <strong>other</strong> locations
        have already raised the same item. Franchisees are nominally independent
        businesses that compete with each other. But the suit says the shared engine
        quietly coordinates them: it feeds on store-level data competing franchisees
        would never hand each other directly, and McDonald&rsquo;s allegedly tracks
        &ldquo;pricing non-compliance&rdquo; and ties it to things like lease
        renewals. Menu prices rose roughly 40% from 2019 to 2024.
      </p>
      <p>
        The legal hook is the interesting part. Parallel pricing, where competitors
        happen to charge similar prices, is usually legal. You need an actual
        agreement to break antitrust law. The argument here is that a shared
        algorithm <strong>is</strong> the agreement. It&rsquo;s the hub in a
        hub-and-spoke scheme: the engine is the hub, the franchisees are the spokes,
        and the software does the coordinating a backroom handshake used to.
      </p>
      <p>
        Courts are split. A federal appeals court recently revived a similar case
        about hotel pricing software, writing that these algorithms &ldquo;have the
        capacity to bridge&rdquo; the gaps that normally keep parallel pricing legal.
        Another court went the other way. The RealPage rent-pricing cases are the
        template everyone&rsquo;s watching.
      </p>
      <p>
        So why is a fast-food lawsuit on a price-transparency site? Because
        it&rsquo;s a different shape of the same fight.
      </p>
      <p>
        PriceOut looks for <strong>dispersion</strong>: different people paying
        different prices for the same thing at the same time. The McDonald&rsquo;s
        case is almost the opposite. It&rsquo;s <strong>coordination</strong>:
        everyone converging on the same <strong>higher</strong> price. If you
        measured a coordinated increase with our tools, the spread would read near
        zero, because the overcharge is uniform. Our method would call it clean.
      </p>
      <p>
        That&rsquo;s not a flaw. It&rsquo;s a reminder that &ldquo;unfair
        pricing&rdquo; isn&rsquo;t one thing. Personalization and coordination are
        different problems that need different signals to catch. Dispersion catches
        the first. Catching the second needs price-over-time across a whole market,
        which is a different study.
      </p>
      <p>
        We&rsquo;re watching this case because the outcome shapes the ground everyone
        operates on. If a shared algorithm can count as an agreement, a lot of
        &ldquo;the software made me do it&rdquo; pricing gets a lot more legally
        interesting.
      </p>
    </PostShell>
  );
}
