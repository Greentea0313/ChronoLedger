// Builds sql/checks/CHECK_SCHEMA_DRIFT.sql (R169): a read-only query that lists where a database differs from sql/SCHEMA.sql.
// Run it against a database that was just installed from sql/SCHEMA.sql, never against production:
//   node scripts/ops/build-schema-check.mjs [psql command, default "psql"]
//   node scripts/ops/build-schema-check.mjs docker exec -i supabase_db_chronoledger-local psql -U postgres -d postgres
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const schemaFile = new URL("../../sql/SCHEMA.sql", import.meta.url)
const checkFile = new URL("../../sql/checks/CHECK_SCHEMA_DRIFT.sql", import.meta.url)

/** Hash of SCHEMA.sql stored in the check file, so a stale check fails scripts/ops/build-schema-check.test.ts. */
export const schemaHash = (sql) => createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex")

// (kind, name, value) of every object the repository owns. Comments and whitespace in function bodies are ignored, and
// public./extensions. prefixes are dropped because their output depends on search_path. Long values become a hash.
export const snapshotSql = String.raw`
    SELECT o.kind, o.name,
        CASE WHEN length(n.value) <= 80 THEN n.value ELSE left(md5(n.value), 12) END AS value
    FROM (
        SELECT 'table' AS kind, c.relname::text AS name,
            'type=' || c.relkind::text || ' rls=' || c.relrowsecurity || ' force=' || c.relforcerowsecurity AS value
        FROM pg_class c
        WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
        UNION ALL
        SELECT 'table grant', c.relname || ' ' || r.role,
            concat_ws(',', CASE WHEN has_table_privilege(r.role, c.oid, 'SELECT') THEN 'SELECT' END,
                CASE WHEN has_table_privilege(r.role, c.oid, 'INSERT') THEN 'INSERT' END,
                CASE WHEN has_table_privilege(r.role, c.oid, 'UPDATE') THEN 'UPDATE' END,
                CASE WHEN has_table_privilege(r.role, c.oid, 'DELETE') THEN 'DELETE' END)
        FROM pg_class c CROSS JOIN (VALUES ('anon'), ('authenticated'), ('service_role')) r(role)
        WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
        UNION ALL
        SELECT 'column', c.relname || '.' || a.attname,
            format_type(a.atttypid, a.atttypmod) || CASE WHEN a.attnotnull THEN ' NOT NULL' ELSE '' END
                || coalesce(' DEFAULT ' || pg_get_expr(ad.adbin, ad.adrelid), '') || a.attidentity::text || a.attgenerated::text
        FROM pg_class c
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        LEFT JOIN pg_attrdef ad ON ad.adrelid = c.oid AND ad.adnum = a.attnum
        WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
        UNION ALL
        SELECT 'column grant', c.relname || '.' || a.attname || ' ' || coalesce(r.rolname, 'PUBLIC'),
            string_agg(x.privilege_type, ',' ORDER BY x.privilege_type)
        FROM pg_class c
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        CROSS JOIN LATERAL aclexplode(a.attacl) x
        LEFT JOIN pg_roles r ON r.oid = x.grantee
        WHERE c.relnamespace = 'public'::regnamespace
        GROUP BY c.relname, a.attname, r.rolname
        UNION ALL
        SELECT 'constraint', c.relname || '.' || k.conname, pg_get_constraintdef(k.oid)
        FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid
        WHERE k.connamespace = 'public'::regnamespace AND k.contype IN ('c', 'f', 'p', 'u', 'x')
        UNION ALL
        SELECT 'index', c.relname || '.' || i.relname, pg_get_indexdef(x.indexrelid) || ' valid=' || x.indisvalid
        FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid JOIN pg_class c ON c.oid = x.indrelid
        WHERE c.relnamespace = 'public'::regnamespace
            AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = x.indexrelid AND k.contype IN ('p', 'u', 'x'))
        UNION ALL
        SELECT 'function', p.proname || '(' || oidvectortypes(p.proargtypes) || ')',
            concat_ws(' ', pg_get_function_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile,
                p.proisstrict, p.proconfig::text, regexp_replace(p.prosrc, '--[^\n]*', '', 'g'))
        FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang
        WHERE p.pronamespace = 'public'::regnamespace
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
        UNION ALL
        SELECT 'function grant', p.proname || '(' || oidvectortypes(p.proargtypes) || ')',
            concat_ws(',', CASE WHEN has_function_privilege('anon', p.oid, 'EXECUTE') THEN 'anon' END,
                CASE WHEN has_function_privilege('authenticated', p.oid, 'EXECUTE') THEN 'authenticated' END,
                CASE WHEN has_function_privilege('service_role', p.oid, 'EXECUTE') THEN 'service_role' END)
        FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
        UNION ALL
        SELECT 'trigger', s.nspname || '.' || c.relname || '.' || t.tgname, pg_get_triggerdef(t.oid) || ' enabled=' || t.tgenabled::text
        FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace s ON s.oid = c.relnamespace
        WHERE NOT t.tgisinternal AND 'public'::regnamespace IN (p.pronamespace, c.relnamespace)
        UNION ALL
        SELECT 'policy', schemaname || '.' || tablename || '.' || policyname,
            concat_ws(' ', permissive, roles::text, cmd, 'USING', qual, 'CHECK', with_check)
        FROM pg_policies WHERE schemaname IN ('public', 'storage')
        UNION ALL
        SELECT 'bucket', b.id, concat_ws(' ', 'public=' || b.public, b.file_size_limit, b.allowed_mime_types::text)
        FROM storage.buckets b
        UNION ALL
        SELECT 'cron', j.jobname::text, concat_ws(' ', 'active=' || coalesce(to_jsonb(j) ->> 'active', 'true'), j.schedule, j.command)
        FROM cron.job j WHERE j.jobname LIKE 'chronoledger-%'
    ) o
    CROSS JOIN LATERAL (
        SELECT btrim(regexp_replace(regexp_replace(o.value, '\m(public|extensions)\.', '', 'g'), '\s+', ' ', 'g')) AS value
    ) n`

const quote = (text) => `'${text.replace(/'/g, "''")}'`

export function buildCheck(rows, hash) {
  return `-- R169: lists where this database differs from sql/SCHEMA.sql. Read-only: it reads catalogs, bucket settings and cron jobs, no user data.
-- Paste the whole file into the SQL Editor and run it. No rows = no difference.
-- Generated by scripts/ops/build-schema-check.mjs. Do not edit by hand.
-- SCHEMA.sql sha256: ${hash}
WITH actual AS MATERIALIZED (${snapshotSql}
), expected(kind, name, value) AS (VALUES
${rows.map((row) => `    (${row.map(quote).join(", ")})`).join(",\n")}
)
SELECT
    coalesce(e.kind, a.kind) AS "종류",
    coalesce(e.name, a.name) AS "이름",
    CASE WHEN a.name IS NULL THEN 'DB에 없음' WHEN e.name IS NULL THEN '저장소에 없음' ELSE '내용 다름' END AS "상태",
    e.value AS "저장소",
    a.value AS "이 DB",
    count(*) OVER () AS "전체 건수"
FROM expected e
FULL JOIN actual a ON a.kind = e.kind AND a.name = e.name
WHERE a.value IS DISTINCT FROM e.value
ORDER BY 1, 2;
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.length > 2 ? process.argv.slice(2) : ["psql"]
  const query = `SET client_encoding = 'UTF8';
SELECT json_build_array(kind, name, value) FROM (${snapshotSql}
) s ORDER BY kind COLLATE "C", name COLLATE "C";`
  const result = spawnSync(command, [...args, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"], { input: query, encoding: "utf8", maxBuffer: 1 << 26 })
  if (result.error || result.status !== 0) {
    console.error(result.error?.message ?? result.stderr)
    process.exit(1)
  }
  const rows = result.stdout.trim().split(/\r?\n/).map((line) => JSON.parse(line))
  writeFileSync(checkFile, buildCheck(rows, schemaHash(readFileSync(schemaFile, "utf8"))))
  console.log(`${rows.length} objects written to ${fileURLToPath(checkFile)}`)
}
