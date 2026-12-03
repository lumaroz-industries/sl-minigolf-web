-- Bio link opens, counted from when the Bio link card went live (not from page_views,
-- which also has opens from before). Rows already here count as one open each.
ALTER TABLE link_visits ADD COLUMN opens INTEGER NOT NULL DEFAULT 1;
