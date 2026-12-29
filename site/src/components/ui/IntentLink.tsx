"use client";

import Link from "next/link";
import { forwardRef, useState, type ComponentPropsWithoutRef } from "react";

/**
 * Repeated navigation and directory links prefetch on demonstrated intent,
 * not all at once on initial paint. The Next Link transition stays intact.
 */
export const IntentLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<typeof Link>>(function IntentLink(
  { onMouseEnter, onFocus, ...props },
  ref,
) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      {...props}
      ref={ref}
      prefetch={intent ? null : false}
      onMouseEnter={(event) => { setIntent(true); onMouseEnter?.(event); }}
      onFocus={(event) => { setIntent(true); onFocus?.(event); }}
    />
  );
});
