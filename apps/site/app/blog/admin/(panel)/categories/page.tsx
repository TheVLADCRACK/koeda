import { deleteCategory, saveCategory } from '../../actions/manage';
import { ActionForm } from '@/components/admin/action-form';
import { CategoryOrder } from '@/components/admin/category-order';
import { Confirm } from '@/components/admin/confirm';
import { categoriesWithCounts } from '@/lib/blog';

export const metadata = { title: 'Catégories' };

function Fields({ c }: { c?: Awaited<ReturnType<typeof categoriesWithCounts>>[number] }) {
  return (
    <>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="form-grid two">
        <div className="field"><label>Nom</label><input className="input" name="name" defaultValue={c?.name} required maxLength={80} /></div>
        <div className="field"><label>Adresse (slug)</label><input className="input" name="slug" defaultValue={c?.slug} maxLength={80} placeholder="automatique" /></div>
        <div className="field"><label>Titre SEO</label><input className="input" name="seoTitle" defaultValue={c?.seoTitle ?? ''} maxLength={80} /></div>
        <div className="field"><label>Méta-description</label><input className="input" name="seoDescription" defaultValue={c?.seoDescription ?? ''} maxLength={200} /></div>
      </div>
      <div className="field"><label>Description courte</label><input className="input" name="description" defaultValue={c?.description ?? ''} maxLength={400} /></div>
      <div className="field"><label>Texte d’introduction (haut de la page catégorie)</label><textarea className="textarea" name="intro" defaultValue={c?.intro ?? ''} maxLength={1500} /></div>
    </>
  );
}

export default async function Categories() {
  const cats = await categoriesWithCounts();
  return (
    <>
      <div className="ah"><div><h1>Catégories</h1><p>Glissez-déposez (ou utilisez les flèches) pour l’ordre d’affichage. Changer une adresse crée une redirection 301.</p></div></div>
      <div className="split">
        <div className="stack">
          <CategoryOrder items={cats.map((c) => ({ id: c.id, name: c.name, n: c.n, slug: c.slug }))} />
          {cats.map((c) => (
            <details key={c.id} className="panel">
              <summary className="panel-h" style={{ cursor: 'pointer' }}>{c.name} <span className="muted">/{c.slug} · {c.n} article(s)</span></summary>
              <div className="panel-b stack">
                <ActionForm action={saveCategory}><Fields c={c} /></ActionForm>
                <Confirm label="Supprimer la catégorie" title="Supprimer cette catégorie ?" body="Les articles resteront publiés, sans catégorie." action={deleteCategory.bind(null, c.id)} />
              </div>
            </details>
          ))}
        </div>
        <div className="panel"><div className="panel-h">Nouvelle catégorie</div><div className="panel-b"><ActionForm action={saveCategory} submit="Créer"><Fields /></ActionForm></div></div>
      </div>
    </>
  );
}
