import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "./privacy.module.css";

export const metadata = {
  title: "PriceOut — Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="privacy" />
      <main className={styles.main}>
        <h1 className={styles.h1}>PriceOut Privacy Policy</h1>
        <p className={styles.updated}>Last updated: July 2026</p>

        <p>
          PriceOut is a crowd-powered price-transparency tool. This policy describes exactly
          what the browser extension and backend collect — and, just as importantly, what they
          never collect.
        </p>

        <h2 className={styles.h2}>What we collect</h2>
        <p>
          Only when you click <strong>Report Current Page</strong> — nothing is transmitted before
          that explicit action:
        </p>
        <ul>
          <li>
            <strong>Product URL</strong>, sanitized before storage: tracking and auth parameters (
            <code>utm_*</code>, <code>fbclid</code>, <code>gclid</code>, <code>session_id</code>,{" "}
            <code>auth_token</code>, etc.) are stripped; the fragment and host case are normalized.
          </li>
          <li>
            <strong>The price</strong> you saw (and the &ldquo;was&rdquo; price, if visible).
          </li>
          <li>
            <strong>Optional coarse context you choose to provide:</strong> broad region (e.g.
            &ldquo;US — West&rdquo;), and checkboxes for logged-in and loyalty/Prime status.
          </li>
          <li>
            <strong>Device type</strong> — a coarse bucket (desktop / mobile / tablet) derived from
            your browser&rsquo;s User-Agent string.
          </li>
        </ul>

        <h2 className={styles.h2}>What we never collect</h2>
        <ul>
          <li>No name, email, or account identifier.</li>
          <li>
            No cookies, session data, or login credentials — all requests are sent with{" "}
            <code>credentials: &apos;omit&apos;</code>.
          </li>
          <li>No precise location, no IP-based geolocation, no persistent user ID.</li>
          <li>Nothing is read from the retailer page&rsquo;s DOM to infer who you are.</li>
        </ul>
        <p>
          Your IP address is read only momentarily to rate-limit abuse of the API.
          PriceOut does not store it, write it to application logs, link it to your
          reports, or use it to locate you.
        </p>

        <h2 className={styles.h2}>How your data is used</h2>
        <p>
          Reports are aggregated across the crowd to measure price dispersion and likely
          personalized pricing for a given product. Findings are published only in{" "}
          <strong>aggregate</strong> — never as user-level data and never as accusations about
          individuals.
        </p>

        <h2 className={styles.h2}>Sharing</h2>
        <p>
          We do not sell per-user data. Any commercial product is derived aggregate analysis,
          subject to legal review. We earn no affiliate commissions.
        </p>

        <h2 className={styles.h2}>Retention &amp; contact</h2>
        <p>
          Aggregate reports are retained to build the price-transparency dataset. Questions or
          deletion requests: <a href="mailto:hello@priceout.app">hello@priceout.app</a>.
        </p>
      </main>
      <Footer variant="light" />
    </div>
  );
}
