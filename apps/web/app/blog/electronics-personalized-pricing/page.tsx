import { PostShell } from "../PostShell";

export const metadata = {
  title: "We're testing whether electronics get personalized pricing — PriceOut",
  description:
    "Baby staples were the warm-up. Electronics are where personalized pricing gets interesting, measured over time and across login state.",
};

export default function Page() {
  return (
    <PostShell
      title="We're testing whether electronics get personalized pricing"
      date="December 2026"
      accent="violet"
    >
      <p>
        Our first study looked at baby products. Diapers, wipes, formula, across
        Amazon, Target, and Walmart. The result was a clean baseline: almost
        everyone saw the same price. Good to confirm, but honestly, not where we
        expected to find anything.
      </p>
      <p>
        Staples are a bad place to hunt for personalized pricing. They&rsquo;re
        commodities. The margins are thin, the prices are watched, and there&rsquo;s
        not much room for a retailer to quietly charge you more. We picked them on
        purpose, to prove the pipeline works on something simple before pointing it
        at something messy.
      </p>
      <p>Electronics are the messy thing.</p>
      <p>
        A laptop, a pair of headphones, a graphics card: the &ldquo;right&rdquo;
        price is fuzzy. Prices move constantly, there&rsquo;s cover for a retailer to
        nudge yours, and Amazon runs heavy algorithmic pricing on this category. If
        personalization is happening anywhere on these three stores, electronics is
        where we&rsquo;d expect to see it before baby wipes.
      </p>
      <p>So that&rsquo;s the next study. Same method, different shelf.</p>
      <p>Two things we want to do differently this round:</p>
      <p>
        <strong>Measure over time.</strong> One snapshot tells you what prices
        looked like for a minute. It doesn&rsquo;t tell you how they move across a
        day or a week, which is where dynamic and personalized pricing actually live.
      </p>
      <p>
        <strong>Track login state.</strong> Logged in versus logged out is one of
        the most plausible ways a retailer could show you a different price. The
        extension already captures that, optionally, when you report. With enough
        reports, we can start to see whether it matters.
      </p>
      <p>
        We&rsquo;re not promising a scandal. The honest outcome might be another
        clean baseline, and that&rsquo;s fine, that&rsquo;s still an answer. But
        electronics is the first place the question gets genuinely interesting, and
        the only way to answer it is with more people checking the same things at
        the same time.
      </p>
      <p>
        If you want in, the extension runs on Amazon, Target, and Walmart. Report a
        few prices on things you were already looking at. The bigger the crowd, the
        sharper the picture.
      </p>
    </PostShell>
  );
}
