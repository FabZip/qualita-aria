-- Widen event types without changing source identities, coordinates or review data.
CREATE TABLE tree_events_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_key TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT 'roma',
  year INTEGER NOT NULL,
  event_date TEXT,
  location_name TEXT NOT NULL DEFAULT 'Roma',
  district TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('planting', 'decrement', 'pruning_or_decrement', 'unknown')),
  quantity INTEGER,
  status TEXT NOT NULL CHECK (status IN ('completed', 'emergency_completed', 'planned', 'reported', 'unknown')),
  validation TEXT NOT NULL CHECK (validation IN ('automatic_confirmed', 'automatic_pending', 'manual_confirmed', 'manual_rejected')),
  title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_published_at TEXT,
  first_seen_at TEXT NOT NULL,
  last_checked_at TEXT NOT NULL,
  raw_excerpt TEXT,
  updated_at TEXT NOT NULL
, latitude REAL, longitude REAL, geocode_precision TEXT, geocode_label TEXT, geocoded_at TEXT, locations_json TEXT, location_points_json TEXT, parent_source_key TEXT, split_parent INTEGER NOT NULL DEFAULT 0, event_end_date TEXT, source_kind TEXT NOT NULL DEFAULT 'notice', calendar_url TEXT);
CREATE TABLE tree_events_sequence_0014 AS SELECT seq FROM sqlite_sequence WHERE name='tree_events';
INSERT INTO tree_events_new (id,source_key,city,year,event_date,location_name,district,event_type,quantity,status,validation,title,source_url,source_published_at,first_seen_at,last_checked_at,raw_excerpt,updated_at,latitude,longitude,geocode_precision,geocode_label,geocoded_at,locations_json,location_points_json,parent_source_key,split_parent,event_end_date,source_kind,calendar_url) SELECT id,source_key,city,year,event_date,location_name,district,event_type,quantity,status,validation,title,source_url,source_published_at,first_seen_at,last_checked_at,raw_excerpt,updated_at,latitude,longitude,geocode_precision,geocode_label,geocoded_at,locations_json,location_points_json,parent_source_key,split_parent,event_end_date,source_kind,calendar_url FROM tree_events;
DROP TABLE tree_events;
ALTER TABLE tree_events_new RENAME TO tree_events;
UPDATE sqlite_sequence SET seq=MAX(seq,COALESCE((SELECT MAX(seq) FROM tree_events_sequence_0014),0)) WHERE name='tree_events';
DROP TABLE tree_events_sequence_0014;
CREATE INDEX idx_tree_events_city_year
  ON tree_events(city, year);
CREATE INDEX idx_tree_events_validation
  ON tree_events(validation, status);
CREATE INDEX idx_tree_events_pending_geocode
  ON tree_events(city, geocoded_at);
CREATE INDEX idx_tree_events_parent ON tree_events(parent_source_key);
CREATE INDEX idx_tree_events_split_source ON tree_events(source_url,split_parent);
CREATE INDEX idx_tree_events_interval ON tree_events(city,event_date,event_end_date);

-- Reclassify only automatic calendar records with explicit mixed work.
UPDATE tree_events SET event_type='pruning_or_decrement',quantity=NULL
WHERE source_kind='calendar' AND validation IN ('automatic_pending','automatic_confirmed')
AND event_type IN ('unknown','decrement') AND lower(title) LIKE '%potatur%' AND lower(title) LIKE '%abbatt%';
