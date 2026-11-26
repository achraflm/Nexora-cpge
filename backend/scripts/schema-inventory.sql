-- One JSON object definition per line for a read-only, order-independent comparison.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog;

WITH namespaces AS (
  SELECT oid, nspname FROM pg_namespace
  WHERE nspname IN ('auth', 'catalog', 'exam', 'analytics', 'contact', 'qcm')
), relations AS (
  SELECT c.oid, n.nspname, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c JOIN namespaces n ON n.oid = c.relnamespace
  WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND c.relname <> '_prisma_migrations'
), objects(kind, schema_name, parent, name, definition) AS (
  SELECT 'relation', nspname, '', relname,
    jsonb_build_array(relkind, relrowsecurity, relforcerowsecurity,
      CASE WHEN relkind IN ('v', 'm') THEN pg_get_viewdef(oid) END)
  FROM relations
  UNION ALL
  SELECT 'column', r.nspname, r.relname, a.attname,
    jsonb_build_array(format_type(a.atttypid, a.atttypmod), a.attnotnull,
      a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid),
      CASE WHEN a.attcollation <> 0 THEN a.attcollation::regcollation::text END)
  FROM relations r JOIN pg_attribute a ON a.attrelid = r.oid
  LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE a.attnum > 0 AND NOT a.attisdropped
  UNION ALL
  SELECT 'constraint', r.nspname, r.relname, c.conname,
    jsonb_build_array(c.contype, c.convalidated, pg_get_constraintdef(c.oid))
  FROM relations r JOIN pg_constraint c ON c.conrelid = r.oid
  UNION ALL
  SELECT 'index', r.nspname, r.relname, c.relname,
    jsonb_build_array(i.indisvalid, i.indisready, pg_get_indexdef(i.indexrelid))
  FROM relations r JOIN pg_index i ON i.indrelid = r.oid
  JOIN pg_class c ON c.oid = i.indexrelid
  UNION ALL
  SELECT 'enum', n.nspname, '', t.typname, jsonb_agg(e.enumlabel ORDER BY e.enumsortorder)
  FROM namespaces n JOIN pg_type t ON t.typnamespace = n.oid
  JOIN pg_enum e ON e.enumtypid = t.oid
  GROUP BY n.nspname, t.typname
  UNION ALL
  SELECT 'sequence', n.nspname, '', c.relname,
    jsonb_build_array(format_type(s.seqtypid, NULL), s.seqstart, s.seqincrement,
      s.seqmin, s.seqmax, s.seqcache, s.seqcycle,
      owner_table.oid::regclass::text, owner_column.attname)
  FROM namespaces n JOIN pg_class c ON c.relnamespace = n.oid
  JOIN pg_sequence s ON s.seqrelid = c.oid
  LEFT JOIN pg_depend d ON d.classid = 'pg_class'::regclass AND d.objid = c.oid
    AND d.refclassid = 'pg_class'::regclass AND d.deptype IN ('a', 'i')
  LEFT JOIN pg_class owner_table ON owner_table.oid = d.refobjid
  LEFT JOIN pg_attribute owner_column ON owner_column.attrelid = d.refobjid AND owner_column.attnum = d.refobjsubid
  UNION ALL
  SELECT 'trigger', r.nspname, r.relname, t.tgname, jsonb_build_array(t.tgenabled, pg_get_triggerdef(t.oid))
  FROM relations r JOIN pg_trigger t ON t.tgrelid = r.oid
  WHERE NOT t.tgisinternal
  UNION ALL
  SELECT 'routine', n.nspname, '', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
    to_jsonb(pg_get_functiondef(p.oid))
  FROM namespaces n JOIN pg_proc p ON p.pronamespace = n.oid
  WHERE p.prokind <> 'a'
  UNION ALL
  SELECT 'schema', nspname, '', '', 'null'::jsonb FROM namespaces
)
SELECT jsonb_build_array(kind, schema_name, parent, name, definition)
FROM objects
ORDER BY kind COLLATE "C", schema_name COLLATE "C", parent COLLATE "C", name COLLATE "C";

COMMIT;
