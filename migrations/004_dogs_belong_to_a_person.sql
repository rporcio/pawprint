-- Every dog belongs to one person (ticket #44).
--
-- Dogs that already exist have no owner yet: nobody may have signed in so far.
-- The app gives them to the first person who opens it signed in (see
-- claimDogsWithoutOwner in src/server/db.ts).
--
-- Because of REFERENCES, a person who still has dogs can't be deleted.
ALTER TABLE dogs ADD COLUMN owner_id TEXT REFERENCES "user" ("id");
CREATE INDEX dogs_owner_id_idx ON dogs (owner_id);

-- New dogs must have an owner from the start, so dogs are handed out only once.
CREATE TRIGGER dogs_need_an_owner BEFORE INSERT ON dogs
WHEN NEW.owner_id IS NULL
BEGIN
  SELECT RAISE(ABORT, 'A dog must have an owner');
END;
