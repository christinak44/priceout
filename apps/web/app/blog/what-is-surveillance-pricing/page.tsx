import { PostShell } from "../PostShell";

export const metadata = {
  title: "What surveillance pricing actually is (and isn't) — PriceOut",
  description:
    "Surveillance pricing sounds like a conspiracy. Most of the time it isn't. The real definition, and the boring things people confuse it with.",
};

export default function Page() {
  return (
    <PostShell
      slug="what-is-surveillance-pricing"
      title="What surveillance pricing actually is (and isn't)"
      date="December 2026"
      accent="indigo"
    >
      <p>
        The term &ldquo;surveillance pricing&rdquo; sounds like a conspiracy theory.
        Most of the time, it isn&rsquo;t. Let&rsquo;s get clear on what it actually
        means, because people throw the phrase at a lot of normal retail stuff.
      </p>
      <p>
        At its core, surveillance pricing is when a seller shows you a different
        price for the exact same item based on what they know about you&mdash;your
        location, your past orders, whether you&rsquo;re logged in, or the device in
        your hand. Same product, same moment, different price, because of
        who&rsquo;s looking.
      </p>
      <p>
        That&rsquo;s not the same thing as a few other pricing quirks people lump
        together:
      </p>
      <p>
        <strong>Dynamic pricing</strong> is when prices shift for everyone at once.
        Flights, hotels, rideshares&mdash;the number changes by the hour, sure, but
        it&rsquo;s moving for whoever checks, not singled out for you.
      </p>
      <p>
        <strong>Sales and coupons</strong> are open to anyone who grabs them. A
        member discount or a promo code might ask you to opt in, but it&rsquo;s the
        same offer for everyone else doing the same thing.
      </p>
      <p>
        <strong>Marketplace churn</strong> is huge on Amazon. Third-party sellers
        rotate through the buy box, so one minute you see $27 and the next minute
        it&rsquo;s $29 from someone else. That isn&rsquo;t Amazon testing a higher
        price on you; it&rsquo;s just a different seller winning the spot.
      </p>
      <p>
        The hard part is that surveillance pricing blends right into all that noise.
        If you spot a higher price, how do you know if it&rsquo;s targeted to you, a
        seller swap, or a price that just bumped up five minutes ago? Sitting alone
        in front of one screen, you really can&rsquo;t. You have nothing to compare
        it against.
      </p>
      <blockquote>
        That&rsquo;s why we built PriceOut. One person can&rsquo;t really spot
        personalized pricing on their own, but a crowd can. If ten people look up
        the same item at the same time and nine see $27 while one sees $31,
        that&rsquo;s worth paying attention to. It&rsquo;s not proof on its own, just
        a signal worth checking. The more people looking, the easier it is to tell
        what&rsquo;s personal from what&rsquo;s just normal market movement.
      </blockquote>
      <p>
        We try not to use the word &ldquo;surveillance&rdquo; loosely for that exact
        reason. Most price gaps turn out to have a pretty ordinary explanation, and
        we&rsquo;d much rather check, see flat prices, and say &ldquo;looks
        normal&rdquo; than jump at shadows. Still, the only way to know it&rsquo;s a
        normal explanation is to actually look together.
      </p>
    </PostShell>
  );
}
