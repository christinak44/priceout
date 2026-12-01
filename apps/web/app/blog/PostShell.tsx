import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "./blog.module.css";
import { POSTS, type Accent } from "./posts";

const EXTENSION_URL = process.env.NEXT_PUBLIC_EXTENSION_URL ?? "#";

const accentClass: Record<Accent, string> = {
  indigo: styles.accent_indigo,
  violet: styles.accent_violet,
  teal: styles.accent_teal,
  ink: styles.accent_ink,
};

export function PostShell({
  slug,
  title,
  date,
  accent,
  single,
  children,
}: {
  slug: string;
  title: string;
  date: string;
  accent: Accent;
  single?: boolean; // force one column (use for longer entries)
  children: React.ReactNode;
}) {
  const others = POSTS.filter((p) => p.slug !== slug).slice(0, 3);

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

      <div className={styles.postLayout}>
        <main className={styles.postMain}>
          <article
            className={single ? `${styles.article} ${styles.articleSingle}` : styles.article}
          >
            {children}
          </article>
          <Link href="/blog" className={styles.backLink}>
            &larr; Back to the blog
          </Link>
        </main>

        <aside className={styles.sidebar}>
          <p className={styles.sidebarTitle}>More from the blog</p>
          <ul className={styles.sidebarList}>
            {others.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className={styles.sidebarCard}>
                  <span className={`${styles.sidebarDot} ${accentClass[p.accent]}`} />
                  <span>
                    <span className={styles.sidebarTag}>{p.tag}</span>
                    <span className={styles.sidebarCardTitle}>{p.title}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <section className={`${styles.ctaBand} ${accentClass[accent]}`}>
        <div className={styles.ctaBandInner}>
          <h3 className={styles.ctaBandTitle}>See the price behind your price</h3>
          <p className={styles.ctaBandText}>
            PriceOut runs on Amazon, Target, and Walmart. Report a few prices and
            help the crowd keep retailers honest.
          </p>
          <div className={styles.ctaRow}>
            <a className={styles.ctaOnDark} href={EXTENSION_URL}>
              Add PriceOut to Chrome
            </a>
            <Link className={styles.ctaGhostOnDark} href="/dashboard">
              See the dashboard
            </Link>
          </div>
        </div>
      </section>

      <Footer variant="light" />
    </div>
  );
}
