import { createSummaryWriter } from '../src/lib/summaryWriter.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('contractor financial module migration creates scoped tables and accepts app statuses', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE SCHEMA storage;
      CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
      CREATE TABLE public.profiles(id UUID PRIMARY KEY, role TEXT NOT NULL);
      CREATE TABLE public.organizations(id UUID PRIMARY KEY);
      CREATE TABLE public.user_organizations(user_id UUID, organization_id UUID);
      CREATE TABLE public.leads(id UUID PRIMARY KEY, organization_id UUID REFERENCES public.organizations(id));
      CREATE TABLE storage.buckets(id TEXT PRIMARY KEY, name TEXT, public BOOLEAN, file_size_limit BIGINT, allowed_mime_types TEXT[]);
      CREATE TABLE storage.objects(id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT, name TEXT);
      CREATE FUNCTION storage.foldername(TEXT) RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array($1, '/') $$;
      GRANT USAGE ON SCHEMA auth, public, storage TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public, storage TO authenticated;
      INSERT INTO organizations(id) VALUES ('10000000-0000-4000-8000-000000000001');
      INSERT INTO leads(id, organization_id) VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
    `);
    for (const file of ['schema_contractor_claim_finances.sql', 'schema_contractor_payment_receipts.sql', 'schema_contractor_financial_module.sql']) {
      await db.exec(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
    }
    await db.exec(await readFile(new URL('../schema_contractor_financial_module.sql', import.meta.url), 'utf8'));

    const columns = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'contractor_claim_financials'
    `);
    assert.ok(columns.rows.some(row => row.column_name === 'depreciation_release_date'));
    assert.ok(columns.rows.some(row => row.column_name === 'total_squares'));

    await db.exec(`
      INSERT INTO contractor_claim_payments(claim_id, organization_id, payment_type, payer_type, status, amount, received_date)
      VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'supplement', 'insurance', 'deposited', 350, '2026-09-15');
      INSERT INTO contractor_claim_supplements(claim_id, organization_id, entry_number, requested_amount, approved_amount, fee_amount)
      VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 1, 500, 350, 45);
      INSERT INTO contractor_claim_costs(claim_id, organization_id, category, amount, is_return_credit)
      VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Devolución', 45, TRUE);
    `);
    // Exercise the same partial upserts as the contractor summary against the actual schema.
    const client = {
      from: table => ({
        upsert: (row, { onConflict }) => ({
          select: columns => ({
            single: async () => {
              const keys = Object.keys(row);
              const updates = keys.filter(k => !['claim_id', 'organization_id'].includes(k));
              const result = await db.query(
                `INSERT INTO ${table} (${keys}) VALUES (${keys.map((_, i) => '$' + (i + 1))})
                 ON CONFLICT (${onConflict}) DO UPDATE SET ${updates.map(k => k + '=excluded.' + k)}
                 RETURNING to_jsonb(${table}) AS saved`, Object.values(row));
              const saved = result.rows[0].saved;
              return { data: Object.fromEntries(columns.split(',').map(k => [k, saved[k]])) };
            },
          }),
        }),
      }),
    };
    const write = createSummaryWriter(client, '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
    const values = {
      rcv: 21821.44, non_recoverable_depreciation: 125.67, op_amount: 400.21,
      retail_upgrades: 350.45, total_squares: 21.75, contract_signed_date: '2026-01-01',
      approval_date: '2026-02-02', construction_date: '2026-03-03',
      coc_sent_date: '2026-04-04', depreciation_release_date: '2026-05-05',
    };
    for (const [key, value] of Object.entries(values)) await write({ [key]: value });
    const read = async () => (await db.query('SELECT to_jsonb(f) AS saved FROM contractor_claim_financials f')).rows[0].saved;
    const saved = await read();
    for (const [key, value] of Object.entries(values)) assert.equal(saved[key], value);
    await write({ op_amount: 0, coc_sent_date: null });
    assert.equal((await read()).op_amount, 0);
    assert.equal((await read()).coc_sent_date, null);
    assert.equal((await read()).rcv, values.rcv);

    const payments = await db.query('SELECT status FROM contractor_claim_payments');
    assert.equal(payments.rows[0].status, 'deposited');
    const supplements = await db.query('SELECT entry_number, approved_amount FROM contractor_claim_supplements');
    assert.equal(supplements.rows[0].entry_number, 1);
    assert.equal(Number(supplements.rows[0].approved_amount), 350);
    const costs = await db.query('SELECT is_return_credit FROM contractor_claim_costs');
    assert.equal(costs.rows[0].is_return_credit, true);
  } finally {
    await db.close();
  }
});
