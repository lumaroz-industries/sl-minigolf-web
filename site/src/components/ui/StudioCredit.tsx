import styles from "./StudioCredit.module.css";

/** The approved LUMAROZ profile artwork; this is authorship, not ownership. */
export function StudioCredit({ caption = "Design & engineering by", compact = false, className }: {
  caption?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={[styles.credit, className].filter(Boolean).join(" ")} data-compact={compact || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/social/lumaroz-profile.webp" alt="" width={32} height={32} />
      <span className={styles.text}>
        <span className={styles.caption}>{caption}</span>
        <strong className={styles.name}>LUMAROZ</strong>
      </span>
    </span>
  );
}
