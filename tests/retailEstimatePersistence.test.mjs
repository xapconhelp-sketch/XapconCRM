import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { publicEstimate } from '../src/lib/estimatePrivacy.js';

test('retail estimates persist for the correct organization and reject stale revisions', async () => {
  const db = new PGlite();
  const company = '10000000-0000-4000-8000-000000000001';
  const otherCompany = '10000000-0000-4000-8000-000000000002';
  const lead = '20000000-0000-4000-8000-000000000001';
  const insuranceLead = '20000000-0000-4000-8000-000000000002';
  const revision = '30000000-0000-4000-8000-000000000001';
  const nextRevision = '30000000-0000-4000-8000-000000000002';

  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS
      $$ SELECT '40000000-0000-4000-8000-000000000001'::uuid $$;
      CREATE FUNCTION public.can_access_xapcon_org(org UUID) RETURNS BOOLEAN LANGUAGE sql STABLE AS
      $$ SELECT org = '${company}'::uuid $$;
      CREATE TABLE public.leads (
        id UUID PRIMARY KEY, organization_id UUID NOT NULL, is_insurance_claim BOOLEAN,
        estimate JSONB, name TEXT NOT NULL, address TEXT, phone TEXT, email TEXT
      );
      INSERT INTO leads(id, organization_id, is_insurance_claim, name)
      VALUES ('${lead}', '${company}', false, 'Cliente anterior'),
        ('${insuranceLead}', '${company}', true, 'Reclamo');
      ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
      CREATE POLICY tenant ON leads FOR ALL TO authenticated
        USING (public.can_access_xapcon_org(organization_id))
        WITH CHECK (public.can_access_xapcon_org(organization_id));
      GRANT USAGE ON SCHEMA auth TO authenticated;
      GRANT SELECT, UPDATE ON public.leads TO authenticated;
    `);
    const migration = await readFile(new URL('../schema_retail_estimate_persistence.sql', import.meta.url), 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      CREATE FUNCTION public.project_estimate() RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN NEW.estimate := public.public_xapcon_estimate(NEW.estimate); RETURN NEW; END $$;
      CREATE TRIGGER project_estimate BEFORE UPDATE OF estimate ON leads
        FOR EACH ROW EXECUTE FUNCTION public.project_estimate();
      SET ROLE authenticated;
    `);

    const payload = {
      leadId: lead, clientName: 'Cliente nuevo', address: 'Dirección de prueba', status: 'Approved',
      retailRevision: revision, total: 500, projectCharges: 30,
      items: [{ id: 'item-1', category: 'material', total: 400 }],
      retailDraft: { trades: ['roofing'], rows: { roofing: [{ included: true }] }, warranty: 'Garantía de prueba' },
      profitMargin: 42,
    };
    const write = (target, org, expected, estimate) => db.query(
      'SELECT public.save_xapcon_retail_estimate($1,$2,$3,$4) AS estimate',
      [target, org, expected, JSON.stringify(estimate)],
    );
    const saved = (await write(lead, company, null, payload)).rows[0].estimate;
    assert.deepEqual(saved, publicEstimate(payload));
    const [stored] = (await db.query('SELECT name, address, estimate FROM leads WHERE id = $1', [lead])).rows;
    assert.equal(stored.name, 'Cliente nuevo');
    assert.equal(stored.address, payload.address);
    assert.deepEqual(stored.estimate, saved);
    assert.deepEqual((await write(lead, company, null, payload)).rows[0].estimate, saved);

    const next = { ...payload, retailRevision: nextRevision, total: 650 };
    await assert.rejects(write(lead, company, null, next), { code: '40001' });
    await assert.rejects(write(lead, otherCompany, revision, next), { code: '42501' });
    await assert.rejects(write(insuranceLead, company, null, next), { code: '42501' });
    await assert.rejects(write(lead, company, revision, { ...next, retailDraft: {} }), { code: '22023' });
    assert.equal((await write(lead, company, revision, next)).rows[0].estimate.total, 650);
  } finally {
    await db.close();
  }
});
