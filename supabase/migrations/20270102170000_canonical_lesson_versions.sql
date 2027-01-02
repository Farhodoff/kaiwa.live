-- Stable lesson and step IDs from the 140 bundled Japanese lessons.
CREATE TABLE public.canonical_lesson_catalog (
  lesson_id text PRIMARY KEY,
  steps jsonb NOT NULL
);

INSERT INTO public.canonical_lesson_catalog (lesson_id, steps) VALUES
  ('ja-minna-l1', '[["ja-minna-l1-s1","learn"],["ja-minna-l1-s2","practice"],["ja-minna-l1-s3","test"],["ja-minna-l1-s4","test"]]'),
  ('ja-minna-l2', '[["ja-minna-l2-s1","learn"],["ja-minna-l2-s2","practice"],["ja-minna-l2-s3","test"],["ja-minna-l2-s4","test"]]'),
  ('ja-minna-l3', '[["ja-minna-l3-s1","learn"],["ja-minna-l3-s2","practice"],["ja-minna-l3-s3","test"],["ja-minna-l3-s4","test"]]'),
  ('ja-minna-l4', '[["ja-minna-l4-s1","learn"],["ja-minna-l4-s2","practice"],["ja-minna-l4-s3","test"],["ja-minna-l4-s4","test"]]'),
  ('ja-minna-l5', '[["ja-minna-l5-s1","learn"],["ja-minna-l5-s2","practice"],["ja-minna-l5-s3","test"],["ja-minna-l5-s4","test"]]'),
  ('ja-minna-l6', '[["ja-minna-l6-s1","learn"],["ja-minna-l6-s2","practice"],["ja-minna-l6-s3","test"],["ja-minna-l6-s4","test"]]'),
  ('ja-minna-l7', '[["ja-minna-l7-s1","learn"],["ja-minna-l7-s2","practice"],["ja-minna-l7-s3","test"],["ja-minna-l7-s4","test"]]'),
  ('ja-minna-l8', '[["ja-minna-l8-s1","learn"],["ja-minna-l8-s2","practice"],["ja-minna-l8-s3","test"],["ja-minna-l8-s4","test"]]'),
  ('ja-minna-l9', '[["ja-minna-l9-s1","learn"],["ja-minna-l9-s2","practice"],["ja-minna-l9-s3","test"],["ja-minna-l9-s4","test"]]'),
  ('ja-minna-l10', '[["ja-minna-l10-s1","learn"],["ja-minna-l10-s2","practice"],["ja-minna-l10-s3","test"],["ja-minna-l10-s4","test"]]'),
  ('ja-minna-l11', '[["ja-minna-l11-s1","learn"],["ja-minna-l11-s2","practice"],["ja-minna-l11-s3","test"],["ja-minna-l11-s4","test"]]'),
  ('ja-minna-l12', '[["ja-minna-l12-s1","learn"],["ja-minna-l12-s2","practice"],["ja-minna-l12-s3","test"],["ja-minna-l12-s4","test"]]'),
  ('ja-minna-l13', '[["ja-minna-l13-s1","learn"],["ja-minna-l13-s2","practice"],["ja-minna-l13-s3","test"],["ja-minna-l13-s4","test"]]'),
  ('ja-minna-l14', '[["ja-minna-l14-s1","learn"],["ja-minna-l14-s2","practice"],["ja-minna-l14-s3","test"],["ja-minna-l14-s4","test"]]'),
  ('ja-minna-l15', '[["ja-minna-l15-s1","learn"],["ja-minna-l15-s2","practice"],["ja-minna-l15-s3","test"],["ja-minna-l15-s4","test"]]'),
  ('ja-minna-l16', '[["ja-minna-l16-s1","learn"],["ja-minna-l16-s2","practice"],["ja-minna-l16-s3","test"],["ja-minna-l16-s4","test"]]'),
  ('ja-minna-l17', '[["ja-minna-l17-s1","learn"],["ja-minna-l17-s2","practice"],["ja-minna-l17-s3","test"],["ja-minna-l17-s4","test"]]'),
  ('ja-minna-l18', '[["ja-minna-l18-s1","learn"],["ja-minna-l18-s2","practice"],["ja-minna-l18-s3","test"],["ja-minna-l18-s4","test"]]'),
  ('ja-minna-l19', '[["ja-minna-l19-s1","learn"],["ja-minna-l19-s2","practice"],["ja-minna-l19-s3","test"],["ja-minna-l19-s4","test"]]'),
  ('ja-minna-l20', '[["ja-minna-l20-s1","learn"],["ja-minna-l20-s2","practice"],["ja-minna-l20-s3","test"],["ja-minna-l20-s4","test"]]'),
  ('ja-minna-l21', '[["ja-minna-l21-s1","learn"],["ja-minna-l21-s2","practice"],["ja-minna-l21-s3","test"],["ja-minna-l21-s4","test"]]'),
  ('ja-minna-l22', '[["ja-minna-l22-s1","learn"],["ja-minna-l22-s2","practice"],["ja-minna-l22-s3","test"],["ja-minna-l22-s4","test"]]'),
  ('ja-minna-l23', '[["ja-minna-l23-s1","learn"],["ja-minna-l23-s2","practice"],["ja-minna-l23-s3","test"],["ja-minna-l23-s4","test"]]'),
  ('ja-minna-l24', '[["ja-minna-l24-s1","learn"],["ja-minna-l24-s2","practice"],["ja-minna-l24-s3","test"],["ja-minna-l24-s4","test"]]'),
  ('ja-minna-l25', '[["ja-minna-l25-s1","learn"],["ja-minna-l25-s2","practice"],["ja-minna-l25-s3","test"],["ja-minna-l25-s4","test"]]'),
  ('ja-minna-l26', '[["ja-minna-l26-s1","learn"],["ja-minna-l26-s2","practice"],["ja-minna-l26-s3","test"],["ja-minna-l26-s4","test"]]'),
  ('ja-minna-l27', '[["ja-minna-l27-s1","learn"],["ja-minna-l27-s2","practice"],["ja-minna-l27-s3","test"],["ja-minna-l27-s4","test"]]'),
  ('ja-minna-l28', '[["ja-minna-l28-s1","learn"],["ja-minna-l28-s2","practice"],["ja-minna-l28-s3","test"],["ja-minna-l28-s4","test"]]'),
  ('ja-minna-l29', '[["ja-minna-l29-s1","learn"],["ja-minna-l29-s2","practice"],["ja-minna-l29-s3","test"],["ja-minna-l29-s4","test"]]'),
  ('ja-minna-l30', '[["ja-minna-l30-s1","learn"],["ja-minna-l30-s2","practice"],["ja-minna-l30-s3","test"],["ja-minna-l30-s4","test"]]'),
  ('ja-minna-l31', '[["ja-minna-l31-s1","learn"],["ja-minna-l31-s2","practice"],["ja-minna-l31-s3","test"],["ja-minna-l31-s4","test"]]'),
  ('ja-minna-l32', '[["ja-minna-l32-s1","learn"],["ja-minna-l32-s2","practice"],["ja-minna-l32-s3","test"],["ja-minna-l32-s4","test"]]'),
  ('ja-minna-l33', '[["ja-minna-l33-s1","learn"],["ja-minna-l33-s2","practice"],["ja-minna-l33-s3","test"],["ja-minna-l33-s4","test"]]'),
  ('ja-minna-l34', '[["ja-minna-l34-s1","learn"],["ja-minna-l34-s2","practice"],["ja-minna-l34-s3","test"],["ja-minna-l34-s4","test"]]'),
  ('ja-minna-l35', '[["ja-minna-l35-s1","learn"],["ja-minna-l35-s2","practice"],["ja-minna-l35-s3","test"],["ja-minna-l35-s4","test"]]'),
  ('ja-minna-l36', '[["ja-minna-l36-s1","learn"],["ja-minna-l36-s2","practice"],["ja-minna-l36-s3","test"],["ja-minna-l36-s4","test"]]'),
  ('ja-minna-l37', '[["ja-minna-l37-s1","learn"],["ja-minna-l37-s2","practice"],["ja-minna-l37-s3","test"],["ja-minna-l37-s4","test"]]'),
  ('ja-minna-l38', '[["ja-minna-l38-s1","learn"],["ja-minna-l38-s2","practice"],["ja-minna-l38-s3","test"],["ja-minna-l38-s4","test"]]'),
  ('ja-minna-l39', '[["ja-minna-l39-s1","learn"],["ja-minna-l39-s2","practice"],["ja-minna-l39-s3","test"],["ja-minna-l39-s4","test"]]'),
  ('ja-minna-l40', '[["ja-minna-l40-s1","learn"],["ja-minna-l40-s2","practice"],["ja-minna-l40-s3","test"],["ja-minna-l40-s4","test"]]'),
  ('ja-minna-l41', '[["ja-minna-l41-s1","learn"],["ja-minna-l41-s2","practice"],["ja-minna-l41-s3","test"],["ja-minna-l41-s4","test"]]'),
  ('ja-minna-l42', '[["ja-minna-l42-s1","learn"],["ja-minna-l42-s2","practice"],["ja-minna-l42-s3","test"],["ja-minna-l42-s4","test"]]'),
  ('ja-minna-l43', '[["ja-minna-l43-s1","learn"],["ja-minna-l43-s2","practice"],["ja-minna-l43-s3","test"],["ja-minna-l43-s4","test"]]'),
  ('ja-minna-l44', '[["ja-minna-l44-s1","learn"],["ja-minna-l44-s2","practice"],["ja-minna-l44-s3","test"],["ja-minna-l44-s4","test"]]'),
  ('ja-minna-l45', '[["ja-minna-l45-s1","learn"],["ja-minna-l45-s2","practice"],["ja-minna-l45-s3","test"],["ja-minna-l45-s4","test"]]'),
  ('ja-minna-l46', '[["ja-minna-l46-s1","learn"],["ja-minna-l46-s2","practice"],["ja-minna-l46-s3","test"],["ja-minna-l46-s4","test"]]'),
  ('ja-minna-l47', '[["ja-minna-l47-s1","learn"],["ja-minna-l47-s2","practice"],["ja-minna-l47-s3","test"],["ja-minna-l47-s4","test"]]'),
  ('ja-minna-l48', '[["ja-minna-l48-s1","learn"],["ja-minna-l48-s2","practice"],["ja-minna-l48-s3","test"],["ja-minna-l48-s4","test"]]'),
  ('ja-minna-l49', '[["ja-minna-l49-s1","learn"],["ja-minna-l49-s2","practice"],["ja-minna-l49-s3","test"],["ja-minna-l49-s4","test"]]'),
  ('ja-minna-l50', '[["ja-minna-l50-s1","learn"],["ja-minna-l50-s2","practice"],["ja-minna-l50-s3","test"],["ja-minna-l50-s4","test"]]'),
  ('ja-n3-u1-l1', '[["ja-n3-u1-l1-s1","learn"],["ja-n3-u1-l1-s2","practice"],["ja-n3-u1-l1-s3","test"]]'),
  ('ja-n3-u1-l2', '[["ja-n3-u1-l2-s1","learn"],["ja-n3-u1-l2-s2","practice"],["ja-n3-u1-l2-s3","test"]]'),
  ('ja-n3-u1-l3', '[["ja-n3-u1-l3-s1","learn"],["ja-n3-u1-l3-s2","practice"],["ja-n3-u1-l3-s3","test"]]'),
  ('ja-n3-u1-l4', '[["ja-n3-u1-l4-s1","learn"],["ja-n3-u1-l4-s2","practice"],["ja-n3-u1-l4-s3","test"]]'),
  ('ja-n3-u1-l5', '[["ja-n3-u1-l5-s1","learn"],["ja-n3-u1-l5-s2","practice"],["ja-n3-u1-l5-s3","test"]]'),
  ('ja-n3-u2-l1', '[["ja-n3-u2-l1-s1","learn"],["ja-n3-u2-l1-s2","practice"],["ja-n3-u2-l1-s3","test"]]'),
  ('ja-n3-u2-l2', '[["ja-n3-u2-l2-s1","learn"],["ja-n3-u2-l2-s2","practice"],["ja-n3-u2-l2-s3","test"]]'),
  ('ja-n3-u2-l3', '[["ja-n3-u2-l3-s1","learn"],["ja-n3-u2-l3-s2","practice"],["ja-n3-u2-l3-s3","test"]]'),
  ('ja-n3-u2-l4', '[["ja-n3-u2-l4-s1","learn"],["ja-n3-u2-l4-s2","practice"],["ja-n3-u2-l4-s3","test"]]'),
  ('ja-n3-u2-l5', '[["ja-n3-u2-l5-s1","learn"],["ja-n3-u2-l5-s2","practice"],["ja-n3-u2-l5-s3","test"]]'),
  ('ja-n3-u3-l1', '[["ja-n3-u3-l1-s1","learn"],["ja-n3-u3-l1-s2","practice"],["ja-n3-u3-l1-s3","test"]]'),
  ('ja-n3-u3-l2', '[["ja-n3-u3-l2-s1","learn"],["ja-n3-u3-l2-s2","practice"],["ja-n3-u3-l2-s3","test"]]'),
  ('ja-n3-u3-l3', '[["ja-n3-u3-l3-s1","learn"],["ja-n3-u3-l3-s2","practice"],["ja-n3-u3-l3-s3","test"]]'),
  ('ja-n3-u3-l4', '[["ja-n3-u3-l4-s1","learn"],["ja-n3-u3-l4-s2","practice"],["ja-n3-u3-l4-s3","test"]]'),
  ('ja-n3-u3-l5', '[["ja-n3-u3-l5-s1","learn"],["ja-n3-u3-l5-s2","practice"],["ja-n3-u3-l5-s3","test"]]'),
  ('ja-n3-u4-l1', '[["ja-n3-u4-l1-s1","learn"],["ja-n3-u4-l1-s2","practice"],["ja-n3-u4-l1-s3","test"]]'),
  ('ja-n3-u4-l2', '[["ja-n3-u4-l2-s1","learn"],["ja-n3-u4-l2-s2","practice"],["ja-n3-u4-l2-s3","test"]]'),
  ('ja-n3-u4-l3', '[["ja-n3-u4-l3-s1","learn"],["ja-n3-u4-l3-s2","practice"],["ja-n3-u4-l3-s3","test"]]'),
  ('ja-n3-u4-l4', '[["ja-n3-u4-l4-s1","learn"],["ja-n3-u4-l4-s2","practice"],["ja-n3-u4-l4-s3","test"]]'),
  ('ja-n3-u4-l5', '[["ja-n3-u4-l5-s1","learn"],["ja-n3-u4-l5-s2","practice"],["ja-n3-u4-l5-s3","test"]]'),
  ('ja-n3-u5-l1', '[["ja-n3-u5-l1-s1","learn"],["ja-n3-u5-l1-s2","practice"],["ja-n3-u5-l1-s3","test"]]'),
  ('ja-n3-u5-l2', '[["ja-n3-u5-l2-s1","learn"],["ja-n3-u5-l2-s2","practice"],["ja-n3-u5-l2-s3","test"]]'),
  ('ja-n3-u5-l3', '[["ja-n3-u5-l3-s1","learn"],["ja-n3-u5-l3-s2","practice"],["ja-n3-u5-l3-s3","test"]]'),
  ('ja-n3-u5-l4', '[["ja-n3-u5-l4-s1","learn"],["ja-n3-u5-l4-s2","practice"],["ja-n3-u5-l4-s3","test"]]'),
  ('ja-n3-u5-l5', '[["ja-n3-u5-l5-s1","learn"],["ja-n3-u5-l5-s2","practice"],["ja-n3-u5-l5-s3","test"]]'),
  ('ja-n3-u6-l1', '[["ja-n3-u6-l1-s1","learn"],["ja-n3-u6-l1-s2","practice"],["ja-n3-u6-l1-s3","test"]]'),
  ('ja-n3-u6-l2', '[["ja-n3-u6-l2-s1","learn"],["ja-n3-u6-l2-s2","practice"],["ja-n3-u6-l2-s3","test"]]'),
  ('ja-n3-u6-l3', '[["ja-n3-u6-l3-s1","learn"],["ja-n3-u6-l3-s2","practice"],["ja-n3-u6-l3-s3","test"]]'),
  ('ja-n3-u6-l4', '[["ja-n3-u6-l4-s1","learn"],["ja-n3-u6-l4-s2","practice"],["ja-n3-u6-l4-s3","test"]]'),
  ('ja-n3-u6-l5', '[["ja-n3-u6-l5-s1","learn"],["ja-n3-u6-l5-s2","practice"],["ja-n3-u6-l5-s3","test"]]'),
  ('ja-n2-u1-l1', '[["ja-n2-u1-l1-s1","learn"],["ja-n2-u1-l1-s2","practice"],["ja-n2-u1-l1-s3","test"]]'),
  ('ja-n2-u1-l2', '[["ja-n2-u1-l2-s1","learn"],["ja-n2-u1-l2-s2","practice"],["ja-n2-u1-l2-s3","test"]]'),
  ('ja-n2-u1-l3', '[["ja-n2-u1-l3-s1","learn"],["ja-n2-u1-l3-s2","practice"],["ja-n2-u1-l3-s3","test"]]'),
  ('ja-n2-u1-l4', '[["ja-n2-u1-l4-s1","learn"],["ja-n2-u1-l4-s2","practice"],["ja-n2-u1-l4-s3","test"]]'),
  ('ja-n2-u1-l5', '[["ja-n2-u1-l5-s1","learn"],["ja-n2-u1-l5-s2","practice"],["ja-n2-u1-l5-s3","test"]]'),
  ('ja-n2-u2-l1', '[["ja-n2-u2-l1-s1","learn"],["ja-n2-u2-l1-s2","practice"],["ja-n2-u2-l1-s3","test"]]'),
  ('ja-n2-u2-l2', '[["ja-n2-u2-l2-s1","learn"],["ja-n2-u2-l2-s2","practice"],["ja-n2-u2-l2-s3","test"]]'),
  ('ja-n2-u2-l3', '[["ja-n2-u2-l3-s1","learn"],["ja-n2-u2-l3-s2","practice"],["ja-n2-u2-l3-s3","test"]]'),
  ('ja-n2-u2-l4', '[["ja-n2-u2-l4-s1","learn"],["ja-n2-u2-l4-s2","practice"],["ja-n2-u2-l4-s3","test"]]'),
  ('ja-n2-u2-l5', '[["ja-n2-u2-l5-s1","learn"],["ja-n2-u2-l5-s2","practice"],["ja-n2-u2-l5-s3","test"]]'),
  ('ja-n2-u3-l1', '[["ja-n2-u3-l1-s1","learn"],["ja-n2-u3-l1-s2","practice"],["ja-n2-u3-l1-s3","test"]]'),
  ('ja-n2-u3-l2', '[["ja-n2-u3-l2-s1","learn"],["ja-n2-u3-l2-s2","practice"],["ja-n2-u3-l2-s3","test"]]'),
  ('ja-n2-u3-l3', '[["ja-n2-u3-l3-s1","learn"],["ja-n2-u3-l3-s2","practice"],["ja-n2-u3-l3-s3","test"]]'),
  ('ja-n2-u3-l4', '[["ja-n2-u3-l4-s1","learn"],["ja-n2-u3-l4-s2","practice"],["ja-n2-u3-l4-s3","test"]]'),
  ('ja-n2-u3-l5', '[["ja-n2-u3-l5-s1","learn"],["ja-n2-u3-l5-s2","practice"],["ja-n2-u3-l5-s3","test"]]'),
  ('ja-n2-u4-l1', '[["ja-n2-u4-l1-s1","learn"],["ja-n2-u4-l1-s2","practice"],["ja-n2-u4-l1-s3","test"]]'),
  ('ja-n2-u4-l2', '[["ja-n2-u4-l2-s1","learn"],["ja-n2-u4-l2-s2","practice"],["ja-n2-u4-l2-s3","test"]]'),
  ('ja-n2-u4-l3', '[["ja-n2-u4-l3-s1","learn"],["ja-n2-u4-l3-s2","practice"],["ja-n2-u4-l3-s3","test"]]'),
  ('ja-n2-u4-l4', '[["ja-n2-u4-l4-s1","learn"],["ja-n2-u4-l4-s2","practice"],["ja-n2-u4-l4-s3","test"]]'),
  ('ja-n2-u4-l5', '[["ja-n2-u4-l5-s1","learn"],["ja-n2-u4-l5-s2","practice"],["ja-n2-u4-l5-s3","test"]]'),
  ('ja-n2-u5-l1', '[["ja-n2-u5-l1-s1","learn"],["ja-n2-u5-l1-s2","practice"],["ja-n2-u5-l1-s3","test"]]'),
  ('ja-n2-u5-l2', '[["ja-n2-u5-l2-s1","learn"],["ja-n2-u5-l2-s2","practice"],["ja-n2-u5-l2-s3","test"]]'),
  ('ja-n2-u5-l3', '[["ja-n2-u5-l3-s1","learn"],["ja-n2-u5-l3-s2","practice"],["ja-n2-u5-l3-s3","test"]]'),
  ('ja-n2-u5-l4', '[["ja-n2-u5-l4-s1","learn"],["ja-n2-u5-l4-s2","practice"],["ja-n2-u5-l4-s3","test"]]'),
  ('ja-n2-u5-l5', '[["ja-n2-u5-l5-s1","learn"],["ja-n2-u5-l5-s2","practice"],["ja-n2-u5-l5-s3","test"]]'),
  ('ja-n2-u6-l1', '[["ja-n2-u6-l1-s1","learn"],["ja-n2-u6-l1-s2","practice"],["ja-n2-u6-l1-s3","test"]]'),
  ('ja-n2-u6-l2', '[["ja-n2-u6-l2-s1","learn"],["ja-n2-u6-l2-s2","practice"],["ja-n2-u6-l2-s3","test"]]'),
  ('ja-n2-u6-l3', '[["ja-n2-u6-l3-s1","learn"],["ja-n2-u6-l3-s2","practice"],["ja-n2-u6-l3-s3","test"]]'),
  ('ja-n2-u6-l4', '[["ja-n2-u6-l4-s1","learn"],["ja-n2-u6-l4-s2","practice"],["ja-n2-u6-l4-s3","test"]]'),
  ('ja-n2-u6-l5', '[["ja-n2-u6-l5-s1","learn"],["ja-n2-u6-l5-s2","practice"],["ja-n2-u6-l5-s3","test"]]'),
  ('ja-n1-u1-l1', '[["ja-n1-u1-l1-s1","learn"],["ja-n1-u1-l1-s2","practice"],["ja-n1-u1-l1-s3","test"]]'),
  ('ja-n1-u1-l2', '[["ja-n1-u1-l2-s1","learn"],["ja-n3-u1-l2-s2","practice"],["ja-n1-u1-l2-s3","test"]]'),
  ('ja-n1-u1-l3', '[["ja-n1-u1-l3-s1","learn"],["ja-n1-u1-l3-s2","practice"],["ja-n1-u1-l3-s3","test"]]'),
  ('ja-n1-u1-l4', '[["ja-n1-u1-l4-s1","learn"],["ja-n1-u1-l4-s2","practice"],["ja-n1-u1-l4-s3","test"]]'),
  ('ja-n1-u1-l5', '[["ja-n1-u1-l5-s1","learn"],["ja-n1-u1-l5-s2","practice"],["ja-n1-u1-l5-s3","test"]]'),
  ('ja-n1-u2-l1', '[["ja-n1-u2-l1-s1","learn"],["ja-n1-u2-l1-s2","practice"],["ja-n1-u2-l1-s3","test"]]'),
  ('ja-n1-u2-l2', '[["ja-n1-u2-l2-s1","learn"],["ja-n1-u2-l2-s2","practice"],["ja-n1-u2-l2-s3","test"]]'),
  ('ja-n1-u2-l3', '[["ja-n1-u2-l3-s1","learn"],["ja-n1-u2-l3-s2","practice"],["ja-n1-u2-l3-s3","test"]]'),
  ('ja-n1-u2-l4', '[["ja-n1-u2-l4-s1","learn"],["ja-n1-u2-l4-s2","practice"],["ja-n1-u2-l4-s3","test"]]'),
  ('ja-n1-u2-l5', '[["ja-n1-u2-l5-s1","learn"],["ja-n1-u2-l5-s2","practice"],["ja-n1-u2-l5-s3","test"]]'),
  ('ja-n1-u3-l1', '[["ja-n1-u3-l1-s1","learn"],["ja-n1-u3-l1-s2","practice"],["ja-n1-u3-l1-s3","test"]]'),
  ('ja-n1-u3-l2', '[["ja-n1-u3-l2-s1","learn"],["ja-n1-u3-l2-s2","practice"],["ja-n1-u3-l2-s3","test"]]'),
  ('ja-n1-u3-l3', '[["ja-n1-u3-l3-s1","learn"],["ja-n1-u3-l3-s2","practice"],["ja-n1-u3-l3-s3","test"]]'),
  ('ja-n1-u3-l4', '[["ja-n1-u3-l4-s1","learn"],["ja-n1-u3-l4-s2","practice"],["ja-n1-u3-l4-s3","test"]]'),
  ('ja-n1-u3-l5', '[["ja-n1-u3-l5-s1","learn"],["ja-n1-u3-l5-s2","practice"],["ja-n1-u3-l5-s3","test"]]'),
  ('ja-n1-u4-l1', '[["ja-n1-u4-l1-s1","learn"],["ja-n1-u4-l1-s2","practice"],["ja-n1-u4-l1-s3","test"]]'),
  ('ja-n1-u4-l2', '[["ja-n1-u4-l2-s1","learn"],["ja-n1-u4-l2-s2","practice"],["ja-n1-u4-l2-s3","test"]]'),
  ('ja-n1-u4-l3', '[["ja-n1-u4-l3-s1","learn"],["ja-n1-u4-l3-s2","practice"],["ja-n1-u4-l3-s3","test"]]'),
  ('ja-n1-u4-l4', '[["ja-n1-u4-l4-s1","learn"],["ja-n1-u4-l4-s2","practice"],["ja-n1-u4-l4-s3","test"]]'),
  ('ja-n1-u4-l5', '[["ja-n1-u4-l5-s1","learn"],["ja-n1-u4-l5-s2","practice"],["ja-n1-u4-l5-s3","test"]]'),
  ('ja-n1-u5-l1', '[["ja-n1-u5-l1-s1","learn"],["ja-n1-u5-l1-s2","practice"],["ja-n1-u5-l1-s3","test"]]'),
  ('ja-n1-u5-l2', '[["ja-n1-u5-l2-s1","learn"],["ja-n1-u5-l2-s2","practice"],["ja-n1-u5-l2-s3","test"]]'),
  ('ja-n1-u5-l3', '[["ja-n1-u5-l3-s1","learn"],["ja-n1-u5-l3-s2","practice"],["ja-n1-u5-l3-s3","test"]]'),
  ('ja-n1-u5-l4', '[["ja-n1-u5-l4-s1","learn"],["ja-n1-u5-l4-s2","practice"],["ja-n1-u5-l4-s3","test"]]'),
  ('ja-n1-u5-l5', '[["ja-n1-u5-l5-s1","learn"],["ja-n1-u5-l5-s2","practice"],["ja-n1-u5-l5-s3","test"]]'),
  ('ja-n1-u6-l1', '[["ja-n1-u6-l1-s1","learn"],["ja-n1-u6-l1-s2","practice"],["ja-n1-u6-l1-s3","test"]]'),
  ('ja-n1-u6-l2', '[["ja-n1-u6-l2-s1","learn"],["ja-n1-u6-l2-s2","practice"],["ja-n1-u6-l2-s3","test"]]'),
  ('ja-n1-u6-l3', '[["ja-n1-u6-l3-s1","learn"],["ja-n1-u6-l3-s2","practice"],["ja-n1-u6-l3-s3","test"]]'),
  ('ja-n1-u6-l4', '[["ja-n1-u6-l4-s1","learn"],["ja-n1-u6-l4-s2","practice"],["ja-n1-u6-l4-s3","test"]]'),
  ('ja-n1-u6-l5', '[["ja-n1-u6-l5-s1","learn"],["ja-n1-u6-l5-s2","practice"],["ja-n1-u6-l5-s3","test"]]');

CREATE TABLE public.canonical_lesson_versions (
  lesson_id text NOT NULL REFERENCES public.canonical_lesson_catalog(lesson_id),
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL CHECK (status IN ('draft', 'review', 'published')),
  content jsonb,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  restored_from integer,
  PRIMARY KEY (lesson_id, version),
  CHECK (content IS NOT NULL OR (status = 'published' AND restored_from IS NOT NULL)),
  CHECK (restored_from IS NULL OR status = 'published')
);

ALTER TABLE public.canonical_lesson_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canonical_lesson_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.canonical_lesson_catalog, public.canonical_lesson_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.canonical_lesson_versions TO authenticated;
CREATE POLICY "Admins read canonical lesson versions"
  ON public.canonical_lesson_versions FOR SELECT TO authenticated USING (public.is_admin());

CREATE INDEX canonical_lesson_published_versions
  ON public.canonical_lesson_versions (lesson_id, version DESC) WHERE status = 'published';

CREATE FUNCTION public.validate_canonical_lesson_content(p_content jsonb, p_steps jsonb, p_ready boolean)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  step jsonb;
  section jsonb;
  items jsonb;
  item jsonb;
  answer jsonb;
  shape jsonb;
  test_step boolean;
  listening_step boolean;
  step_index integer := 0;
BEGIN
  IF jsonb_typeof(p_content) IS DISTINCT FROM 'object'
    OR p_content - ARRAY['title', 'description', 'steps'] <> '{}'::jsonb
    OR jsonb_typeof(p_content->'title') IS DISTINCT FROM 'string'
    OR length(btrim(p_content->>'title')) < 1
    OR jsonb_typeof(p_content->'description') IS DISTINCT FROM 'string'
    OR jsonb_typeof(p_content->'steps') IS DISTINCT FROM 'array'
    OR octet_length(p_content::text) > 512000
  THEN RAISE EXCEPTION 'Invalid lesson title, description or content size'; END IF;

  SELECT jsonb_agg(jsonb_build_array(value->'id', value->'type') ORDER BY ord)
    INTO shape FROM jsonb_array_elements(p_content->'steps') WITH ORDINALITY AS s(value, ord);
  IF shape IS DISTINCT FROM p_steps THEN
    RAISE EXCEPTION 'Canonical step IDs, types and order must be preserved';
  END IF;

  IF NOT p_ready THEN RETURN; END IF;

  FOR step IN SELECT value FROM jsonb_array_elements(p_content->'steps') LOOP
    step_index := step_index + 1;
    IF jsonb_typeof(step->'title') IS DISTINCT FROM 'string'
      OR btrim(step->>'title') = ''
      OR jsonb_typeof(step->'estimatedMinutes') IS DISTINCT FROM 'number'
      OR (step->>'estimatedMinutes')::numeric < 0
    THEN RAISE EXCEPTION 'Invalid step title or duration'; END IF;

    IF step->>'type' = 'learn' THEN
      section := step->'learnData';
      IF step ?| ARRAY['practiceData', 'testData']
        OR jsonb_typeof(section->'title') IS DISTINCT FROM 'string'
        OR btrim(section->>'title') = ''
        OR jsonb_typeof(section->'explanation') IS DISTINCT FROM 'string'
        OR btrim(section->>'explanation') = ''
        OR jsonb_typeof(section->'vocabulary') IS DISTINCT FROM 'array'
        OR jsonb_typeof(section->'grammarRules') IS DISTINCT FROM 'array'
      THEN RAISE EXCEPTION 'Invalid learn step'; END IF;
      IF jsonb_array_length(section->'vocabulary') = 0
        OR jsonb_array_length(section->'grammarRules') = 0
        OR EXISTS (
          SELECT FROM jsonb_array_elements(section->'vocabulary') AS v(value)
          WHERE jsonb_typeof(value->'term') IS DISTINCT FROM 'string' OR btrim(value->>'term') = ''
             OR jsonb_typeof(value->'meaning') IS DISTINCT FROM 'string' OR btrim(value->>'meaning') = ''
        )
        OR EXISTS (
          SELECT FROM jsonb_array_elements(section->'grammarRules') AS g(value)
          WHERE jsonb_typeof(value->'pattern') IS DISTINCT FROM 'string' OR btrim(value->>'pattern') = ''
             OR jsonb_typeof(value->'meaning') IS DISTINCT FROM 'string' OR btrim(value->>'meaning') = ''
             OR jsonb_typeof(value->'examples') IS DISTINCT FROM 'array'
        )
      THEN RAISE EXCEPTION 'Invalid vocabulary or grammar content'; END IF;
      CONTINUE;
    END IF;

    test_step := step->>'type' = 'test';
    listening_step := test_step AND step_index = 4;
    section := CASE WHEN test_step THEN step->'testData' ELSE step->'practiceData' END;
    items := CASE WHEN test_step THEN section->'questions' ELSE section->'exercises' END;
    IF step ? 'learnData'
      OR (test_step AND step ? 'practiceData')
      OR (NOT test_step AND step ? 'testData')
      OR jsonb_typeof(section->'instructions') IS DISTINCT FROM 'string'
      OR btrim(section->>'instructions') = ''
      OR jsonb_typeof(items) IS DISTINCT FROM 'array'
    THEN RAISE EXCEPTION 'Invalid assessment section'; END IF;
    IF jsonb_array_length(items) < (CASE WHEN listening_step THEN 1 WHEN test_step THEN 4 ELSE 2 END)
      OR (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(items)) <> jsonb_array_length(items)
      OR (test_step AND (jsonb_typeof(section->'passingScorePercentage') IS DISTINCT FROM 'number'
        OR (section->>'passingScorePercentage')::numeric NOT BETWEEN 0 AND 100))
    THEN RAISE EXCEPTION 'Invalid assessment size, score or item IDs'; END IF;

    FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
      IF jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR btrim(item->>'id') = ''
        OR jsonb_typeof(item->(CASE WHEN test_step THEN 'question' ELSE 'prompt' END)) IS DISTINCT FROM 'string'
        OR btrim(coalesce(item->>'question', item->>'prompt')) = ''
        OR (test_step AND (jsonb_typeof(item->'explanation') IS DISTINCT FROM 'string' OR btrim(item->>'explanation') = ''))
        OR (NOT test_step AND (item->>'type' IS NULL OR item->>'type' NOT IN ('multiple-choice', 'fill-in-blank')))
      THEN RAISE EXCEPTION 'Invalid item %', item->>'id'; END IF;

      IF EXISTS (
        SELECT FROM unnest(ARRAY['audioTitle', 'audioScript', 'audioTranscript', 'audioUrl']) AS field(key)
        WHERE item ? key AND jsonb_typeof(item->key) IS DISTINCT FROM 'string'
      ) OR (listening_step AND coalesce(nullif(btrim(item->>'audioUrl'), ''), nullif(btrim(item->>'audioScript'), '')) IS NULL)
      THEN RAISE EXCEPTION 'Invalid audio fields for %', item->>'id'; END IF;

      IF test_step OR item->>'type' = 'multiple-choice' THEN
        IF jsonb_typeof(item->'options') IS DISTINCT FROM 'array' THEN
          RAISE EXCEPTION 'Missing choices for %', item->>'id';
        END IF;
        answer := CASE WHEN test_step THEN item->'correctAnswerIndex' ELSE item->'correctAnswer' END;
        IF jsonb_array_length(item->'options') < 2
          OR EXISTS (SELECT FROM jsonb_array_elements(item->'options') AS o(value)
            WHERE jsonb_typeof(value) <> 'string' OR btrim(value #>> '{}') = '')
          OR (SELECT count(DISTINCT btrim(value)) FROM jsonb_array_elements_text(item->'options')) <> jsonb_array_length(item->'options')
          OR jsonb_typeof(answer) IS DISTINCT FROM 'number'
          OR (answer::text)::numeric <> trunc((answer::text)::numeric)
          OR (answer::text)::numeric NOT BETWEEN 0 AND jsonb_array_length(item->'options') - 1
        THEN RAISE EXCEPTION 'Invalid choices or answer for %', item->>'id'; END IF;
      ELSIF jsonb_typeof(item->'correctAnswer') IS DISTINCT FROM 'string' OR btrim(item->>'correctAnswer') = '' THEN
        RAISE EXCEPTION 'Missing fill-in answer for %', item->>'id';
      END IF;
    END LOOP;
  END LOOP;
END;
$$;

CREATE FUNCTION public.write_canonical_lesson_version(
  p_lesson_id text,
  p_expected_version integer,
  p_action text,
  p_content jsonb DEFAULT NULL,
  p_restore_version integer DEFAULT NULL
)
RETURNS SETOF public.canonical_lesson_versions LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  step_shape jsonb;
  latest public.canonical_lesson_versions;
  result public.canonical_lesson_versions;
  next_status text;
  next_content jsonb;
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Admin permission required' USING ERRCODE = '42501';
  END IF;
  SELECT steps INTO step_shape FROM public.canonical_lesson_catalog
    WHERE lesson_id = p_lesson_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown canonical lesson'; END IF;

  SELECT * INTO latest FROM public.canonical_lesson_versions
    WHERE lesson_id = p_lesson_id ORDER BY version DESC LIMIT 1;
  IF coalesce(latest.version, 0) IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'Lesson version changed. Reload before retrying.' USING ERRCODE = '40001';
  END IF;

  CASE p_action
    WHEN 'save' THEN
      PERFORM public.validate_canonical_lesson_content(p_content, step_shape, false);
      next_status := 'draft';
      next_content := p_content;
    WHEN 'submit' THEN
      IF latest.status IS DISTINCT FROM 'draft' THEN RAISE EXCEPTION 'A saved draft is required'; END IF;
      PERFORM public.validate_canonical_lesson_content(latest.content, step_shape, true);
      next_status := 'review';
      next_content := latest.content;
    WHEN 'publish' THEN
      IF latest.status IS DISTINCT FROM 'review' THEN RAISE EXCEPTION 'Review is required'; END IF;
      PERFORM public.validate_canonical_lesson_content(latest.content, step_shape, true);
      next_status := 'published';
      next_content := latest.content;
    WHEN 'rollback' THEN
      IF latest.status IS DISTINCT FROM 'published' OR p_restore_version IS NULL
        OR p_restore_version < 0 OR p_restore_version >= latest.version
      THEN RAISE EXCEPTION 'Select an earlier published version'; END IF;
      IF p_restore_version > 0 THEN
        SELECT content INTO next_content FROM public.canonical_lesson_versions
          WHERE lesson_id = p_lesson_id AND version = p_restore_version AND status = 'published';
        IF NOT FOUND THEN RAISE EXCEPTION 'Published version not found'; END IF;
      END IF;
      next_status := 'published';
    ELSE RAISE EXCEPTION 'Unknown lesson workflow action';
  END CASE;

  INSERT INTO public.canonical_lesson_versions (lesson_id, version, status, content, actor_id, restored_from)
    VALUES (p_lesson_id, p_expected_version + 1, next_status, next_content, auth.uid(),
      CASE WHEN p_action = 'rollback' THEN p_restore_version END)
    RETURNING * INTO result;
  RETURN NEXT result;
END;
$$;

CREATE FUNCTION public.get_published_canonical_lesson(p_lesson_id text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT content FROM public.canonical_lesson_versions
    WHERE lesson_id = p_lesson_id AND status = 'published' ORDER BY version DESC LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.validate_canonical_lesson_content(jsonb, jsonb, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.write_canonical_lesson_version(text, integer, text, jsonb, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_published_canonical_lesson(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.write_canonical_lesson_version(text, integer, text, jsonb, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_published_canonical_lesson(text) TO anon, authenticated;

CREATE FUNCTION public.list_published_canonical_lesson_metadata(p_lesson_ids text[])
RETURNS TABLE (lesson_id text, title text, description text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT latest.lesson_id, latest.content->>'title', latest.content->>'description'
  FROM (
    SELECT DISTINCT ON (v.lesson_id) v.lesson_id, v.content
    FROM public.canonical_lesson_versions AS v
    WHERE v.lesson_id = ANY(p_lesson_ids) AND v.status = 'published'
    ORDER BY v.lesson_id, v.version DESC
  ) AS latest
  WHERE latest.content IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.list_published_canonical_lesson_metadata(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_published_canonical_lesson_metadata(text[]) TO anon, authenticated;
