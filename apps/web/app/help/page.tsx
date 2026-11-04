import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "./help.module.css";

export const metadata = {
  title: "PriceOut — How to Help",
};

// Set NEXT_PUBLIC_EXTENSION_URL in Vercel (the live Chrome Web Store link).
// Kept out of the repo so the link can change without a code deploy.
const EXTENSION_URL = process.env.NEXT_PUBLIC_EXTENSION_URL ?? "#";

export default function HelpPage() {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="help" />
      <main className={styles.main}>
        <h1 className={styles.h1}>Help keep retailers honest</h1>
        <p className={styles.lead}>
          PriceOut is a crowd-powered price-transparency project. Shoppers report
          the price they actually see on a product page; we compare those reports
          across everyone to check whether different people are shown different
          prices for the same thing — and we publish only aggregate findings,
          never anyone&rsquo;s individual data.
        </p>

        <h2 className={styles.h2}>Why this matters now</h2>
        <p>
          Retailers are rolling out AI-driven and dynamic pricing, and shoppers
          are right to ask whether they&rsquo;re charged based on who they are.
          Companies say they &ldquo;price the product, not the person.&rdquo;
          Regulators are starting to ask questions. But right now there&rsquo;s no
          independent way for the public to <em>check</em> any of it. That&rsquo;s
          the gap PriceOut fills — and it only works with your reports.
        </p>

        <h2 className={styles.h2}>How to help — three steps</h2>
        <ol className={styles.steps}>
          <li className={styles.step}>
            <strong>Install the extension</strong> (desktop Chrome). It runs only
            on supported retailers — Amazon, Target, and Walmart — and does nothing
            until you click to report.
            <br />
            <a className={styles.cta} href={EXTENSION_URL}>
              Add PriceOut to Chrome
            </a>
          </li>
          <li className={styles.step}>
            <strong>Report a price.</strong> When you&rsquo;re on a product page,
            click the PriceOut icon &rarr; <strong>Report Current Page</strong>{" "}
            &rarr; confirm the detected price. That&rsquo;s it — nothing is sent
            until you confirm.
          </li>
          <li className={styles.step}>
            <strong>Add optional context.</strong> Your broad region, and whether
            you&rsquo;re logged in or a loyalty/Prime member. All optional,
            self-reported, and never tied to your identity. This context is what
            lets us separate real personalized pricing from ordinary regional or
            sale differences.
          </li>
        </ol>
        <p className={styles.ctaNote}>
          Tip: reporting on products others are already tracking helps most — the{" "}
          <Link href="/dashboard">transparency dashboard</Link> shows what has
          coverage. The more people who report the same product around the same
          time, the clearer the picture.
        </p>

        <div className={styles.callout}>
          <h2 className={styles.h2}>&ldquo;No difference&rdquo; is also an answer</h2>
          <p className={styles.calloutText}>
            We&rsquo;re not here to manufacture a scandal. If the crowd reports
            consistent prices, that&rsquo;s a real, valuable result — it means a
            retailer is keeping its word, and now there&rsquo;s independent
            evidence of it. If the crowd surfaces unexplained person-to-person
            differences, that&rsquo;s worth knowing too. Either way, you&rsquo;re
            replacing suspicion with evidence.
          </p>
        </div>

        <h2 className={styles.h2}>What we collect — and never collect</h2>
        <ul>
          <li>
            <strong>We collect:</strong> the price you saw, the product URL
            (stripped of tracking parameters), and any optional context you choose.
          </li>
          <li>
            <strong>We never collect:</strong> your name, email, login, cookies,
            precise location, or any persistent ID. Reports are sent with no
            credentials, and nothing is read from the page to profile you.
          </li>
        </ul>
        <p>
          Full details are in the <Link href="/privacy">Privacy Policy</Link>.
        </p>

        <p className={styles.contact}>
          Questions? <a href="mailto:hello@priceout.app">hello@priceout.app</a>
        </p>
      </main>
      <Footer variant="light" />
    </div>
  );
}
