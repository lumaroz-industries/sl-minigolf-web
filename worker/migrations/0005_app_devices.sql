-- "Opened the app": every phone that has opened the public Android app, once each,
-- forever (updates and later opens don't add). Starts empty: the count restarts at 0.
CREATE TABLE IF NOT EXISTS app_devices (
  vid TEXT PRIMARY KEY,
  first_day TEXT NOT NULL
);
