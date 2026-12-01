import { PostShell } from "../PostShell";

export const metadata = {
  title: "What surveillance pricing actually is (and isn't) — PriceOut",
  description:
    "Surveillance pricing sounds like a conspiracy. Most of the time it isn't. The real definition, and the boring things people confuse it with.",
};

export default function Page() {
  return (
    <PostShell
      title="What surveillance pricing actually is (and isn't)"
      date="December 2026"
      accent="indigo"
    >
      <p>
        &ldquo;Surveillance pricing&rdquo; sounds like a conspiracy. Most of the
        time it isn&rsquo;t one. Let&rsquo;s be precise about what it means, because
        the term gets thrown at things that are just normal retail.
      </p>
      <p>
        Surveillance pricing is when a seller shows <strong>you specifically</strong>{" "}
        a different price for the same product, based on what they know about you.
        Your location, your purchase history, whether you&rsquo;re logged in, the
        device you&rsquo;re on. Same product, same moment, different price, because
        of who you are.
      </p>
      <p>That&rsquo;s different from a few things people mix it up with:</p>
      <p>
        <strong>Dynamic pricing</strong> is the price moving for everyone at once.
        Airlines, hotels, rideshare. It changes by the hour, but for whoever&rsquo;s
        looking, not just for you.
      </p>
      <p>
        <strong>Sales and coupons</strong> are discounts anyone can get. A member
        price, a promo code. You opted in, and it&rsquo;s the same deal for everyone
        who opts in.
      </p>
      <p>
        <strong>Marketplace churn</strong> is the big one on Amazon. The buy box
        rotates between third-party sellers, so the same product shows $27 from one
        seller and $29 from another, minute to minute. That&rsquo;s not Amazon
        pricing <strong>you</strong>. It&rsquo;s which seller is winning the slot.
      </p>
      <p>
        The reason surveillance pricing is hard to pin down is that it hides inside
        all that noise. If you see a higher price, was it personalization, a seller
        swap, or a price that ticked up five minutes ago? You, alone, staring at one
        screen, can&rsquo;t tell. You have nothing to compare against.
      </p>
      <p>
        That&rsquo;s the whole problem PriceOut is built around. One person
        can&rsquo;t detect personalized pricing. A crowd can. If ten people check
        the same product at the same time and nine see $27 while one sees $31, that
        gap is worth a look. Not proof on its own, but a lead. The more people
        checking, the clearer it gets which differences are personal and which are
        just the market being the market.
      </p>
      <p>
        We&rsquo;re careful with the word &ldquo;surveillance&rdquo; for that reason.
        Most price differences have a boring explanation, and we&rsquo;d rather say
        &ldquo;we checked and it was uniform&rdquo; than cry wolf. But the only way
        to know the boring explanation is the real one is to actually look, together.
      </p>
    </PostShell>
  );
}
