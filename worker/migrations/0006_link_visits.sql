-- The bio link page (/links): who opened it, per day. Page opens come from page_views.
CREATE TABLE IF NOT EXISTS link_visits (
  day TEXT NOT NULL,
  vid TEXT NOT NULL,
  PRIMARY KEY (day, vid)
);
