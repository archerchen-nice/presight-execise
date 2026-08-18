CREATE TABLE nationalities (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE CHECK (length(trim(name)) > 0)
);

CREATE UNIQUE INDEX ux_nationalities_name_nocase
  ON nationalities(name COLLATE NOCASE);

CREATE TABLE hobbies (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE CHECK (length(trim(name)) > 0)
);

CREATE UNIQUE INDEX ux_hobbies_name_nocase
  ON hobbies(name COLLATE NOCASE);

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  avatar_url TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (typeof(age) = 'integer' AND age BETWEEN 0 AND 120),
  nationality_id INTEGER NOT NULL,
  FOREIGN KEY (nationality_id) REFERENCES nationalities(id)
);

CREATE TABLE user_hobbies (
  user_id INTEGER NOT NULL,
  hobby_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, hobby_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (hobby_id) REFERENCES hobbies(id) ON DELETE CASCADE
);

CREATE INDEX idx_users_first_name_id
  ON users(first_name COLLATE NOCASE, id);

CREATE INDEX idx_users_last_name_id
  ON users(last_name COLLATE NOCASE, id);

CREATE INDEX idx_users_age_id
  ON users(age, id);

CREATE INDEX idx_users_nationality_id
  ON users(nationality_id, id);

CREATE INDEX idx_user_hobbies_hobby_user
  ON user_hobbies(hobby_id, user_id);
