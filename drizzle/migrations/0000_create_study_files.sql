CREATE TABLE public.study_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle text NOT NULL,
  subject_id text NOT NULL,
  category text NOT NULL CHECK (category IN ('papers', 'material')),
  filename text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  size_bytes bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX study_files_subject_idx ON public.study_files (subject_id, category, filename);
GRANT SELECT ON public.study_files TO anon, authenticated;
GRANT ALL ON public.study_files TO service_role;
ALTER TABLE public.study_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read the file list" ON public.study_files FOR SELECT TO anon, authenticated USING (true);