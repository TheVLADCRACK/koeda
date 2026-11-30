/** FAQ en <details> natifs : lisible sans JavaScript, au clavier, et indexable. */
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((i) => (
        <details key={i.q} className="faq-i">
          <summary>
            <span>{i.q}</span>
            <span className="faq-plus" aria-hidden="true" />
          </summary>
          <p>{i.a}</p>
        </details>
      ))}
    </div>
  );
}
