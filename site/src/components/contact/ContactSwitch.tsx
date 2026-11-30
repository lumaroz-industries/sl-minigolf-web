"use client";

import { useState } from "react";
import t from "./ContactSwitch.module.css";

/** Two ways to get in touch: a business email (the message form) or a request to be added as a player. */
export function ContactSwitch({ business, join }: { business: React.ReactNode; join: React.ReactNode }) {
  const [tab, setTab] = useState<"business" | "join">("business");
  return (
    <div className={t.wrap}>
      <div className={t.tabs} role="tablist" aria-label="What would you like to do?">
        <button type="button" role="tab" aria-selected={tab === "business"} className={t.tab} onClick={() => setTab("business")}>
          <b>Business email</b>
          <span>Enquiries, partnerships, events</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "join"} className={t.tab} onClick={() => setTab("join")}>
          <b>Get added to the website</b>
          <span>Players: send your details and photo</span>
        </button>
      </div>
      <div role="tabpanel">{tab === "business" ? business : join}</div>
    </div>
  );
}
