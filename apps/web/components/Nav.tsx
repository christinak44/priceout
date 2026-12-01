import Link from "next/link";
import { API_BASE } from "@/lib/api";
import styles from "./Nav.module.css";

type Variant = "light" | "dark";
type Active = "home" | "dashboard" | "privacy" | "help" | "blog";

export function Nav({ variant, active }: { variant: Variant; active: Active }) {
  const variantClass = variant === "light" ? styles.light : styles.dark;
  return (
    <nav className={`${styles.nav} ${variantClass}`}>
      <Link href="/" className={styles.brand}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/priceout-logo.png" width={28} height={28} alt="" />
        <span>
          <span className={styles.brandPrice}>Price</span>
          <span className={styles.brandPrism}>Out</span>
        </span>
      </Link>
      <div className={styles.links}>
        {active !== "home" && <Link href="/">Home</Link>}
        <Link
          href="/dashboard"
          className={active === "dashboard" ? styles.active : undefined}
        >
          Dashboard
        </Link>
        <Link
          href="/help"
          className={active === "help" ? styles.active : undefined}
        >
          Help
        </Link>
        <Link
          href="/blog"
          className={active === "blog" ? styles.active : undefined}
        >
          Blog
        </Link>
        <a href={`${API_BASE}/docs`} target="_blank" rel="noopener noreferrer">API</a>
        <Link
          href="/privacy"
          className={active === "privacy" ? styles.active : undefined}
        >
          Privacy
        </Link>
      </div>
    </nav>
  );
}
