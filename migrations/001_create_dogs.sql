CREATE TABLE dogs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  breed TEXT,
  birth_date TEXT, -- ISO date, e.g. 2020-05-17 (we store birth date, never age)
  description TEXT,
  photo_path TEXT
);
