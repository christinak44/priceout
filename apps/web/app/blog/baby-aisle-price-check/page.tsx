import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "../blog.module.css";

export const metadata = {
  title: "What 12 shoppers found in the baby aisle — PriceOut",
  description:
    "A small paid study across Amazon, Target, and Walmart. The headline result: nearly everyone saw the same price, and why that's a real finding.",
};

// Set NEXT_PUBLIC_EXTENSION_URL in Vercel (the live Chrome Web Store link).
// Kept out of the repo so the link can change without a code deploy.
const EXTENSION_URL = process.env.NEXT_PUBLIC_EXTENSION_URL ?? "#";

export default function BabyAislePostPage() {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="blog" />
      <main className={styles.main}>
        <h1 className={styles.h1}>What 12 shoppers found in the baby aisle</h1>
        <p className={styles.meta}>December 2026</p>

        <p className={styles.lead}>
          We ran a small study last month. Twelve people, six baby products,
          three retailers. Everyone checked the same items (Pampers, a Graco
          playard, Huggies wipes, Similac, a VTech monitor, and a Graco travel
          system) on Amazon, Target, and Walmart, and reported the price they saw
          through the extension. Paid, independent, no coordinating on what number
          to expect.
        </p>

        <p>
          Results are in: everyone saw nearly the same price.
        </p>

        <p>
          And my honest read, this is a good outcome, not a boring one. PriceOut
          exists to check whether retailers show different people different prices
          for the same thing. When the crowd comes back with a clean, consistent
          baseline, that&rsquo;s an answer. &ldquo;No difference&rdquo; is a
          finding. For a transparency tool, confirming prices were uniform is just
          as useful as catching a discrepancy. It&rsquo;s only less dramatic.
        </p>

        <h2 className={styles.h2}>The one wrinkle</h2>
        <p>
          One shopper saw a different price than everyone else on one product.
          Same product ID, same listing, a different number. Worth a look? Sure. A
          scandal? No.
        </p>
        <p>
          There are a few dull explanations before you get to anything juicy.
          Amazon&rsquo;s buy box rotates between third-party sellers, so the same
          product can quietly be a different seller at a different price from one
          minute to the next. Prices also change, and the shopper may have caught a
          genuine update mid-study. Or it&rsquo;s something more. One data point is
          a lead, not proof. We flagged it for a closer look later.
        </p>

        <h2 className={styles.h2}>Why you can trust the method</h2>
        <p>
          The thing I actually care about is whether the data is any good, and here
          the design does real work. PriceOut has two independent layers. The
          extension reads the price actually rendered on the page, the real number
          from the real DOM, not something a participant typed. Separately, a short
          form collects optional context.
        </p>
        <p>
          The two don&rsquo;t depend on each other, so they can be checked against
          each other. A form alone can be guessed or fudged. A page capture alone
          has no context. Together they keep each other honest, and the
          extension&rsquo;s reading is the one we trust when they disagree.
        </p>

        <h2 className={styles.h2}>Where this falls short</h2>
        <p>
          I&rsquo;d rather say this myself than have you notice it. The sample is
          small. Twelve people, one snapshot in time. It doesn&rsquo;t show how
          prices move over a week, or how they shift depending on whether
          you&rsquo;re logged in. And baby staples are a low-signal place to go
          hunting. Diapers and formula are close to commodities. The margins are
          thin and the prices are watched. If personalized pricing is happening
          anywhere, it&rsquo;s probably not here.
        </p>
        <p>
          The interesting hunt is in categories with room to move. Electronics,
          travel, anything where the &ldquo;right&rdquo; price is fuzzy and a
          retailer has cover to nudge it. Measured over time. Across login state.
          That&rsquo;s the study I actually want to run. This was the warm-up:
          prove the pipeline works on something clean before pointing it at
          something messy.
        </p>

        <div className={styles.callout}>
          <h2 className={styles.h2}>What we&rsquo;re doing here</h2>
          <p className={styles.calloutText}>
            The goal is simple and it hasn&rsquo;t changed: keep retailers honest
            by letting shoppers check them, together. No single person can tell
            whether the price they&rsquo;re seeing is the price everyone&rsquo;s
            seeing. A crowd can. PriceOut is just the plumbing that turns a bunch
            of individual &ldquo;huh, is this normal?&rdquo; moments into something
            you can actually look at.
          </p>
        </div>

        <p>
          If you want in, the extension runs on Amazon, Target, and Walmart. It
          stays out of the way until you click, and reports are fully anonymous.
          Nothing links one back to you. Report a few prices on things you were
          buying anyway. The more people checking the same products around the same
          time, the sharper the picture gets, and the next study gets to be the
          interesting one.
        </p>

        <div className={styles.ctaRow}>
          <a className={styles.cta} href={EXTENSION_URL}>
            Add PriceOut to Chrome
          </a>
          <Link className={styles.ctaGhost} href="/dashboard">
            See the transparency dashboard
          </Link>
        </div>

        <Link href="/blog" className={styles.backLink}>
          &larr; Back to the blog
        </Link>
      </main>
      <Footer variant="light" />
    </div>
  );
}
