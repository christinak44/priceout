import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import styles from "./blog.module.css";

export const metadata = {
  title: "PriceOut — Blog",
};

export default function BlogPage() {
  return (
    <div className={styles.page}>
      <Nav variant="light" active="blog" />
      <main className={styles.main}>
        <h1 className={styles.h1}>Blog</h1>
        <p className={styles.lead}>
          Notes from the people building PriceOut. What the crowd is finding, how
          the method works, and where it falls short.
        </p>

        <ul className={styles.postList}>
          <li>
            <Link href="/blog/baby-aisle-price-check" className={styles.postCard}>
              <h2 className={styles.postTitle}>
                What 12 shoppers found in the baby aisle
              </h2>
              <p className={styles.postDate}>December 2026</p>
              <p className={styles.postExcerpt}>
                We ran a small paid study. 12 people, 6 baby products, 3
                retailers. The headline: nearly everyone saw the same price. Why
                that&rsquo;s a real result, the one wrinkle we won&rsquo;t
                oversell, and where we&rsquo;re pointing this next.
              </p>
            </Link>
          </li>
        </ul>
      </main>
      <Footer variant="light" />
    </div>
  );
}
