import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "./blog.module.css";
import type { Accent } from "./posts";

const EXTENSION_URL = process.env.NEXT_PUBLIC_EXTENSION_URL ?? "#";

const accentClass: Record<Accent, string> = {
  indigo: styles.accent_indigo,
  violet: styles.accent_violet,
  teal: styles.accent_teal,
  ink: styles.accent_ink,
};

export function PostShell({
  title,
  date,
  accent,
  children,
}: {
  title: string;
  date: string;
  accent: Accent;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="blog" />
      <header className={`${styles.postHero} ${accentClass[accent]}`}>
        <div className={styles.postHeroInner}>
          <Link href="/blog" className={styles.heroBack}>
            &larr; Blog
          </Link>
          <p className={styles.postDate}>{date}</p>
          <h1 className={styles.postTitle}>{title}</h1>
        </div>
      </header>
      <main className={styles.postMain}>
        <article className={styles.article}>{children}</article>

        <div className={styles.ctaRow}>
          <a className={styles.cta} href={EXTENSION_URL}>
            Add PriceOut to Chrome
          </a>
          <Link className={styles.ctaGhost} href="/dashboard">
            See the dashboard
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
