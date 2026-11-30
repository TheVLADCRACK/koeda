import { MediaLibrary } from '@/components/admin/media-library';

export const metadata = { title: 'Médiathèque' };
export default function Medias() {
  return (
    <>
      <div className="ah"><div><h1>Médiathèque</h1><p>Images des articles, stockées dans Neon Object Storage. Une image utilisée ne peut pas être supprimée.</p></div></div>
      <MediaLibrary />
    </>
  );
}
