-- Every dog must have a breed and a birth date (ticket #18).
--
-- SQLite can't make an existing column required, so this rebuilds the table:
-- create dogs_new with the stricter rules, copy every dog over, then swap.
-- The migration runner wraps this file in a transaction, so if anything fails
-- the database is left exactly as it was.

CREATE TABLE dogs_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  breed TEXT NOT NULL CHECK (trim(breed) <> ''),
  birth_date TEXT NOT NULL CHECK (trim(birth_date) <> ''), -- ISO date, e.g. 2020-05-17 (we store birth date, never age)
  description TEXT,
  photo_path TEXT
);

-- Stop with a clear message, naming the dog, if an existing dog is missing a
-- breed or birth date. We don't invent values: a made-up birth date would give
-- the dog a wrong age. Fix the dog, then restart the app to run this again.
CREATE TEMP TRIGGER dogs_new_needs_breed BEFORE INSERT ON dogs_new
WHEN NEW.breed IS NULL OR trim(NEW.breed) = ''
BEGIN
  SELECT RAISE(ABORT, 'Dog "' || NEW.name || '" (id ' || NEW.id || ') has no breed. Add one, then restart the app.');
END;

CREATE TEMP TRIGGER dogs_new_needs_birth_date BEFORE INSERT ON dogs_new
WHEN NEW.birth_date IS NULL OR trim(NEW.birth_date) = ''
BEGIN
  SELECT RAISE(ABORT, 'Dog "' || NEW.name || '" (id ' || NEW.id || ') has no birth date. Add one, then restart the app.');
END;

-- Copy every dog, keeping its id.
INSERT INTO dogs_new (id, name, breed, birth_date, description, photo_path)
SELECT id, name, breed, birth_date, description, photo_path FROM dogs ORDER BY id;

DROP TRIGGER dogs_new_needs_breed;
DROP TRIGGER dogs_new_needs_birth_date;

-- Keep the "next id" counter, so ids of dogs deleted earlier are never reused.
DELETE FROM sqlite_sequence WHERE name = 'dogs_new';
INSERT INTO sqlite_sequence (name, seq)
SELECT 'dogs_new', seq FROM sqlite_sequence WHERE name = 'dogs';

DROP TABLE dogs;
ALTER TABLE dogs_new RENAME TO dogs;
