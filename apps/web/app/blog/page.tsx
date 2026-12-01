import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "./blog.module.css";
import { POSTS, type Accent } from "./posts";

export const metadata = {
  title: "PriceOut — Blog",
  description:
    "Notes from the people building PriceOut: what the crowd is finding, how the method works, and where it falls short.",
};

const accentClass: Record<Accent, string> = {
  indigo: styles.accent_indigo,
  violet: styles.accent_violet,
  teal: styles.accent_teal,
  ink: styles.accent_ink,
};

export default function BlogPage() {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="blog" />
      <main className={styles.indexMain}>
        <div className={styles.indexHeader}>
          <span className={styles.eyebrow}>PriceOut Blog</span>
          <h1 className={styles.indexTitle}>What the crowd is finding</h1>
          <p className={styles.indexLead}>
            Notes from the people building PriceOut. How the method works, what we
            find when real shoppers check the same prices, and where it falls short.
          </p>
        </div>

        <div className={styles.grid}>
          {POSTS.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className={styles.card}
            >
              <div className={`${styles.cardCover} ${accentClass[post.accent]}`}>
                <span className={styles.cardTag}>{post.tag}</span>
                <h2 className={styles.cardCoverTitle}>{post.title}</h2>
              </div>
              <div className={styles.cardBody}>
                <span className={styles.cardDate}>{post.date}</span>
                <p className={styles.cardExcerpt}>{post.excerpt}</p>
                <span className={styles.cardRead}>Read &rarr;</span>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <Footer variant="light" />
    </div>
  );
}
