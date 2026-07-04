import Link from "next/link";
import { Nav } from "@/components/Nav";
import { API_BASE } from "@/lib/api";
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="home" />
      <main className={styles.main}>
        <div className={styles.wrap}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.logo} src="/priceprism-logo.png" alt="Priceprism" />
          <h1 className={styles.title}>
            Price<span className={styles.prism}>prism</span>
          </h1>
          <p className={styles.tagline}>See the price behind your price.</p>
          <p className={styles.sub}>
            Retailers increasingly set prices around who they think you are.
            Priceprism compares what real shoppers report across the crowd to
            surface likely <strong>personalized / surveillance pricing</strong> —
            published as aggregate findings, never user-level data.
          </p>
          <div className={styles.ctas}>
            <Link className={`${styles.btn} ${styles.primary}`} href="/dashboard">
              View the transparency dashboard
            </Link>
            <a className={`${styles.btn} ${styles.ghost}`} href={`${API_BASE}/docs`}>
              Explore the data API
            </a>
          </div>
          <p className={styles.foot}>
            Crowd-sourced from volunteer reports. No affiliate links, no scraping,
            no personal data. An independent price-transparency project.
          </p>
        </div>
      </main>
    </div>
  );
}
