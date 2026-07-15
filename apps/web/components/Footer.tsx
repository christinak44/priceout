import styles from "./Footer.module.css";

export function Footer({ variant }: { variant: "light" | "dark" }) {
  const cls = variant === "light" ? styles.light : styles.dark;
  return (
    <footer className={`${styles.footer} ${cls}`}>
      © {new Date().getFullYear()} Omoi Project LLC · PriceOut
    </footer>
  );
}
