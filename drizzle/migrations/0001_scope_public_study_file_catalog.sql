ALTER POLICY "Anyone can read the file list" ON public.study_files TO anon, authenticated USING (
  category IN ('papers', 'material') AND (
    (cycle = 'chemistry' AND subject_id IN ('maths', 'chemistry', 'electronics', 'mechanics', 'cyber-security', 'web-tech', 'english')) OR
    (cycle = 'physics' AND subject_id IN ('physics', 'mechanical', 'maths-2', 'iot', 'electrical', 'python', 'c-programming'))
  )
);
COMMENT ON POLICY "Anyone can read the file list" ON public.study_files IS 'Public educational catalog only: supported cycle/subject pairs and papers/material categories. Admin uploads remain passcode protected.';