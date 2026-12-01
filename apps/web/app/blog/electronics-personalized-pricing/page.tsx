import { PostShell } from "../PostShell";

export const metadata = {
  title: "We're testing whether electronics get personalized pricing — PriceOut",
  description:
    "Baby staples were the warm-up. Electronics are where personalized pricing gets interesting, measured over time and across login state.",
};

export default function Page() {
  return (
    <PostShell
      slug="electronics-personalized-pricing"
      title="We're testing whether electronics get personalized pricing"
      date="December 2026"
      accent="violet"
    >
      <p>
        For our first test, we looked at baby essentials (diapers, wipes,
        formula) across Amazon, Target, and Walmart. Mostly, people saw the same
        prices. That was a helpful baseline to get, though to be fair, we
        didn&rsquo;t really expect fireworks there.
      </p>
      <p>
        Everyday staples aren&rsquo;t the most likely place to find price
        personalization. Margins are tight, shoppers watch those prices closely, and
        there isn&rsquo;t much breathing room to quietly charge one person more. We
        started there on purpose so we could test the pipeline on something
        straightforward before moving somewhere messier.
      </p>
      <p>Electronics are the messier place.</p>
      <blockquote>
        With a laptop, headphones, or a graphics card, there&rsquo;s no obvious
        &ldquo;true&rdquo; price in your head. Prices jump around all the time,
        there&rsquo;s plenty of cover for a price to nudge up or down, and
        retailers, especially Amazon, lean heavily on algorithmic pricing
        here. If personalization is happening on these three sites, electronics is
        where we&rsquo;d expect to spot it ahead of baby wipes.
      </blockquote>
      <p>So that&rsquo;s what we&rsquo;re testing next. Same setup, different aisle.</p>
      <p>Two things we&rsquo;re paying closer attention to this time:</p>
      <p>
        <strong>Timing over time.</strong> A single snapshot only shows what a price
        looked like in that moment. It misses how prices drift over a day or a week,
        which is often where dynamic and personalized pricing play out.
      </p>
      <p>
        <strong>Logged-in vs. logged-out.</strong> Whether you&rsquo;re signed into
        your account is one of the most obvious ways a store might treat you
        differently. The extension already lets you include login status optionally
        when you submit a check, and with enough people pitching in, we can see if it
        makes a real difference.
      </p>
      <p>
        We&rsquo;re not going into this expecting a bombshell. Maybe we&rsquo;ll get
        another calm baseline&mdash;and honestly, finding out nothing unusual is
        happening is still a useful answer. Either way, electronics is where the
        question starts to feel real, and the only way to answer it is to compare
        notes at the same time.
      </p>
      <p>
        If you want to help out, the extension works on Amazon, Target, and Walmart.
        Just log a few prices on things you&rsquo;re already browsing. The more
        people checking in, the clearer the picture gets.
      </p>
    </PostShell>
  );
}
