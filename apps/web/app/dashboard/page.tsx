import { Nav } from "@/components/Nav";
import { DashboardView } from "./DashboardView";
import styles from "./dashboard.module.css";

export const metadata = {
  title: "Priceprism — Price Transparency Report",
};

export default function DashboardPage() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Nav variant="dark" active="dashboard" />
        <DashboardView />
      </div>
    </div>
  );
}
