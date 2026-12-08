import { BATCH_SNAPSHOT_DATE } from "@/lib/website-batch-results";
import { BATCH_RESYNC_HIGHLIGHTS } from "@/lib/website-batch-resync-highlights";

export function BatchResyncStrip() {
  const { resyncDate, flips, note } = BATCH_RESYNC_HIGHLIGHTS;
  if (resyncDate !== BATCH_SNAPSHOT_DATE) {
    return null;
  }

  return (
    <aside
      className="batch-resync-strip"
      aria-labelledby="batch-resync-heading"
    >
      <div className="batch-resync-strip-head">
        <p id="batch-resync-heading" className="batch-resync-kicker">
          Changed this resync · {resyncDate}
        </p>
        <p className="batch-resync-lede">
          {flips.length > 0
            ? `${flips.length} Pass/Fail flips vs the previous snapshot — live axe on all 28 URLs.`
            : note}
        </p>
      </div>
      {flips.length > 0 ? (
        <ul className="batch-resync-flips">
          {flips.map((flip) => (
            <li key={flip.id} className="batch-resync-flip">
              <span className="batch-resync-flip-id">#{flip.id}</span>
              <strong className="batch-resync-flip-name">{flip.name}</strong>
              <span
                className={`batch-resync-flip-arrow batch-resync-flip-${flip.to.toLowerCase()}`}
              >
                {flip.from} → {flip.to}
              </span>
              <span className="batch-resync-flip-why">{flip.why}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </aside>
  );
}