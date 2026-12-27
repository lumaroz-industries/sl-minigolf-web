import Link from "next/link";
import { navigation } from "@/config/navigation";
import s from "./Explore.module.css";

/** The public association hub. Hidden and coming-soon routes never become cards. */
export function Explore() {
  const order = ["/updates", "/articles", "/gallery", "/players", "/officials", "/social-media", "/contact"];
  const destinations = order.flatMap((href) => navigation.filter((item) => item.href === href && item.status === "live"));

  return (
    <section className={s.section} aria-labelledby="explore-title">
      <div className="container">
        <header className={s.header}>
          <h2 id="explore-title">Explore SL Mini Golf</h2>
        </header>
        <ul className={s.grid}>
          {destinations.map((item) => (
            <li key={item.href}>
              <Link className={s.card} href={item.href}>
                <div className={s.copy}>
                  <h3>{item.label}</h3>
                  <p>{item.summary}</p>
                </div>
                <span className={s.arrow} aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="21" height="21">
                    <path d="M5 19 19 5M8 5h11v11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
