CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username varchar(32) UNIQUE NOT NULL,
  email varchar(254) UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  is_verified_teacher boolean NOT NULL DEFAULT false,
  bio text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS problems (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  infoarena_url text NOT NULL,
  io_files text NOT NULL,
  difficulty_level text NOT NULL CHECK (difficulty_level IN ('incepator', 'intermediar', 'avansat')),
  difficulty_stars integer NOT NULL CHECK (difficulty_stars BETWEEN 1 AND 5),
  category text NOT NULL,
  time_limit text NOT NULL,
  memory_limit text NOT NULL,
  time_complexity text NOT NULL,
  memory_complexity text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS articles (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id integer UNIQUE NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  author_id integer NOT NULL REFERENCES users(id),
  summary text NOT NULL,
  content_html text NOT NULL,
  cpp_code text NOT NULL,
  visualizer_type text NOT NULL CHECK (visualizer_type IN ('euclid', 'binary_search', 'sieve', 'bfs_graph', 'dp_lis', 'merge_sort', 'backtracking_perm', 'dfs_graph', 'dijkstra_graph', 'sliding_deque', 'dp_knapsack', 'mst_graph', 'segment_tree', 'none')),
  visualizer_config jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comments (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id integer NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id),
  parent_id integer,
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
  is_pinned_by_teacher boolean NOT NULL DEFAULT false,
  upvotes integer NOT NULL DEFAULT 0 CHECK (upvotes >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (problem_id, id),
  FOREIGN KEY (problem_id, parent_id) REFERENCES comments(problem_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS comments_problem_order ON comments
  (problem_id, is_pinned_by_teacher DESC, created_at, id);

CREATE TABLE IF NOT EXISTS comment_votes (
  comment_id integer REFERENCES comments(id) ON DELETE CASCADE,
  user_id integer REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (comment_id, user_id)
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS python_code TEXT DEFAULT '';
ALTER TABLE articles ADD COLUMN IF NOT EXISTS cpp_school_code TEXT DEFAULT '';
ALTER TABLE problems ADD COLUMN IF NOT EXISTS curriculum_tag VARCHAR(80) DEFAULT '';

CREATE TABLE IF NOT EXISTS lessons (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) UNIQUE NOT NULL,
  grade VARCHAR(10) NOT NULL CHECK (grade IN ('IX', 'X', 'XI', 'XII')),
  unit_order INTEGER NOT NULL DEFAULT 1 CHECK (unit_order > 0),
  unit_title VARCHAR(180) NOT NULL,
  title VARCHAR(200) NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  content_html TEXT NOT NULL,
  python_code TEXT DEFAULT '',
  cpp_school_code TEXT DEFAULT '',
  cpp_stl_code TEXT DEFAULT '',
  sample_input TEXT DEFAULT '',
  related_problem_slugs TEXT DEFAULT '',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_settings (
  key VARCHAR(80) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE lessons ADD COLUMN IF NOT EXISTS sql_schema TEXT DEFAULT '';
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS sql_code TEXT DEFAULT '';

DO $lesson_migration$
BEGIN
  LOCK TABLE lessons IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'lessons'::regclass AND conname = 'lessons_grade_check'
      AND position('XII' IN pg_get_constraintdef(oid)) = 0
  ) THEN
    ALTER TABLE lessons DROP CONSTRAINT lessons_grade_check;
    ALTER TABLE lessons ADD CONSTRAINT lessons_grade_check CHECK (grade IN ('IX', 'X', 'XI', 'XII'));
  END IF;
END
$lesson_migration$;

INSERT INTO app_settings (key, value) VALUES
  ('session_ttl_hours', '24'), ('remember_session_ttl_days', '14')
ON CONFLICT (key) DO NOTHING;

DO $migration$
BEGIN
  LOCK TABLE articles IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'articles'::regclass AND conname = 'articles_visualizer_type_check'
      AND position('segment_tree' IN pg_get_constraintdef(oid)) = 0
  ) THEN
    ALTER TABLE articles DROP CONSTRAINT articles_visualizer_type_check;
    ALTER TABLE articles ADD CONSTRAINT articles_visualizer_type_check
      CHECK (visualizer_type IN ('euclid', 'binary_search', 'sieve', 'bfs_graph', 'dp_lis', 'merge_sort', 'backtracking_perm', 'dfs_graph', 'dijkstra_graph', 'sliding_deque', 'dp_knapsack', 'mst_graph', 'segment_tree', 'none'));
  END IF;
END
$migration$;
