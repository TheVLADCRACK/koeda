import { InformationCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { schema } from '@koeda/db';
import { asc, eq } from 'drizzle-orm';
import { QuestionnaireEditor } from '@/components/questionnaire-editor';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

type Label = { fr: string; en: string };
type Option = { key: string; label: Label };

/** C-26 : questionnaire d'onboarding, versionné ; les réponses déjà données gardent leur version. */
export default async function Questionnaire() {
  const admin = await requireAdmin();
  const q = schema.onboardingQuestions;
  const rows = await getDb().db.select().from(q).where(eq(q.active, true)).orderBy(asc(q.position));
  const version = Math.max(1, ...rows.map((r) => r.version));
  return (
    <>
      <div className="sec">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <h3>Questionnaire obligatoire · version {version}</h3>
            <div className="sd" style={{ marginBottom: 0 }}>Posé à chaque nouvelle agence · {rows.length} questions</div>
          </div>
          <QuestionnaireEditor canWrite={admin.role === 'super_admin'} current={rows.map((r) => ({ key: r.key, label: r.label as Label, options: (r.options as Option[]).map((o) => ({ key: o.key, label: o.label })) }))} />
        </div>
      </div>
      <div className="qlist">
        {rows.map((r, i) => (
          <div key={r.id} className="qi">
            <span className="qn">{i + 1}</span>
            <div className="grow">
              <b>{(r.label as Label).fr}</b>
              <div className="reasons">{(r.options as Option[]).map((o) => <span key={o.key}>{o.label.fr}</span>)}</div>
            </div>
            <span className="pill2">choix unique</span>
          </div>
        ))}
      </div>
      <div className="banner info" style={{ marginTop: 12 }}><HugeiconsIcon icon={InformationCircleIcon} className="ico ic-in" /> Modifier une question crée une nouvelle version : les réponses déjà données gardent la leur.</div>
    </>
  );
}
