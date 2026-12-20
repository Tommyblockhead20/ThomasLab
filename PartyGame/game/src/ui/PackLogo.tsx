import { PACK } from '../../shared/pack';

/** Three-part logo: "Thomas" in script, "Complete" stamped below and to the right, "SUPER PACK" big underneath. */
export function PackLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div className={`tcsp tcsp-${size}`} role="img" aria-label={PACK.name}>
      <div className="tcsp-top">
        <span className="tcsp-thomas">{PACK.logo.top}</span>
        <span className="tcsp-complete">{PACK.logo.mid}</span>
      </div>
      <div className="tcsp-main">
        {PACK.logo.main.split('').map((c, i) => (c === ' ' ? <i key={i} className="tcsp-gap" /> : <b key={i} style={{ animationDelay: `${i * 0.07}s` }}>{c}</b>))}
      </div>
    </div>
  );
}
