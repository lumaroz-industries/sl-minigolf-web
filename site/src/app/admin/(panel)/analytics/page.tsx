"use client";

import { PageHead, SetupNotice } from "@/components/admin/Page";
import { AnalyticsBoard, type Stats } from "@/components/admin/AnalyticsBoard";
import { api } from "@/components/admin/client";
import { Loading, useLoad } from "@/components/admin/data";

export default function AnalyticsPage() {
  const r = useLoad(async () => {
    const res = await api("GET", "/api/admin/analytics");
    if (!res.ok) throw new Error(res.message ?? "Could not load the numbers.");
    return res.stats as Stats;
  });
  return (
    <>
      <title>Analytics — Admin</title>
      <PageHead kicker="Website" title="Analytics" lede="Who's on the website right now, visits over the last day, week and month, and the Android app. Updates by itself every 15 seconds." />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && <AnalyticsBoard initial={r.data} />}
    </>
  );
}
