import { Calendar03Icon } from '@hugeicons/core-free-icons';
import { schema } from '@koeda/db';
import { and, asc, eq, gte } from 'drizzle-orm';
import { ChipSelect } from '@/components/chip-select';
import { CsvExport } from '@/components/csv-export';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

type Label = { fr: string };
type Option = { key: string; label: Label };
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
const since = (days: number) => new Date(Date.now() - days * 86_400_000);

/** C-33 : un graphique par question (et par version) ; filtres période, pays, version ; export CSV journalisé. */
export default async function OnboardingFeedback({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const { db } = getDb();
  const q = schema.onboardingQuestions;
  const ans = schema.onboardingAnswers;
  const a = schema.agencies;
  const days = { '30': 30, '90': 90, '365': 365 }[sp.days ?? ''];
  const rows = await db
    .select({ qid: q.id, key: q.key, version: q.version, position: q.position, label: q.label, options: q.options, option: ans.optionKey, agencyId: a.id, agency: a.name, country: a.countryCode, at: ans.createdAt })
    .from(ans)
    .innerJoin(q, eq(q.id, ans.questionId))
    .innerJoin(a, eq(a.id, ans.agencyId))
    .where(and(sp.country ? eq(a.countryCode, sp.country) : undefined, sp.version ? eq(q.version, Number(sp.version)) : undefined, days ? gte(ans.createdAt, since(days)) : undefined))
    .orderBy(asc(q.position));
  const questions = [...new Map(rows.map((r) => [r.qid, r])).values()];
  const agencies = new Set(rows.map((r) => r.agencyId)).size;
  const versions = [...new Set((await db.selectDistinct({ v: q.version }).from(q)).map((x) => x.v))].sort();
  const countries = [...new Set((await db.selectDistinct({ c: a.countryCode }).from(a)).map((x) => x.c))];
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Pilotage</div>
          <h1>Retours d&apos;onboarding</h1>
          <div className="sub">{agencies} agence{agencies > 1 ? 's' : ''} ont répondu{sp.version ? ` · version ${sp.version} du questionnaire` : ''}</div>
        </div>
        <div className="acts">
          <CsvExport what="onboarding" file="koeda-onboarding" rows={rows.map((r) => ({ Agence: r.agency, Pays: r.country, Question: (r.label as Label).fr, Version: r.version, Réponse: (r.options as Option[]).find((o) => o.key === r.option)?.label.fr ?? r.option, Date: r.at.toISOString().slice(0, 10) }))} />
        </div>
      </div>
      <div className="toolbar">
        <ChipSelect param="days" label="Période" icon={Calendar03Icon} options={[{ value: '30', label: '30 derniers jours' }, { value: '90', label: '90 derniers jours' }, { value: '365', label: '12 derniers mois' }]} />
        <ChipSelect param="country" label="Pays" options={countries.map((c) => ({ value: c, label: country(c) }))} />
        <ChipSelect param="version" label="Version" options={versions.map((v) => ({ value: String(v), label: `Version ${v}` }))} />
      </div>
      {questions.length ? (
        <div className="g-2">
          {questions.map((qq) => {
            const opts = qq.options as Option[];
            const counts = opts.map((o) => ({ label: o.label.fr, n: rows.filter((r) => r.qid === qq.qid && r.option === o.key).length }));
            const top = Math.max(1, ...counts.map((c) => c.n));
            return (
              <div key={qq.qid} className="card">
                <div className="card-h"><h3>{(qq.label as Label).fr}</h3>{versions.length > 1 && <span className="cap" style={{ margin: 0 }}>v{qq.version}</span>}</div>
                <div style={{ padding: '12px 16px' }}>
                  {counts.map((c) => (
                    <div key={c.label} className="hbar"><span className="lb">{c.label}</span><span className="bw"><i style={{ width: `${Math.round((c.n / top) * 100)}%` }} /></span><b className="num">{c.n}</b></div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="banner info">Pas encore de réponse pour ces filtres.</div>
      )}
    </>
  );
}
