// Event map (BRQ-14 S3): Event Location and Meeting Point as separate labelled markers,
// "Route" opens a map app with the destination, the OpenStreetMap attribution is always visible.
// Tiles come from the URL in /v1/app-config; map requests carry only tile coordinates (R7).
import { useEffect, useRef, useState } from 'react';
import { useAppConfig, DEFAULT_MAP } from '../lib/appConfig';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export interface MapPoint {
  lat: number;
  lng: number;
  kind: 'event' | 'meet';
  label: string;
}

const TILE = 256;
const HEIGHT = 240;

function project(lat: number, lng: number, z: number) {
  const scale = TILE * 2 ** z;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
}

export function routeUrl(p: MapPoint): string {
  const mobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (mobile) return `geo:${p.lat},${p.lng}?q=${p.lat},${p.lng}(${encodeURIComponent(p.label)})`;
  return `https://www.openstreetmap.org/directions?route=%3B${p.lat}%2C${p.lng}#map=16/${p.lat}/${p.lng}`;
}

export function MapView({ points }: { points: MapPoint[] }) {
  const { t } = useI18n();
  const cfg = useAppConfig()?.map ?? DEFAULT_MAP;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [zoomDelta, setZoomDelta] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const destination = points.find((p) => p.kind === 'meet') ?? points[0];
  const markerLabel = (p: MapPoint) => (p.kind === 'meet' ? t('mapMeetMarker') : t('mapEventMarker'));

  // Biggest zoom at which every marker fits with a margin.
  let baseZoom = Math.min(cfg.max_zoom, 16);
  if (width > 0 && points.length > 1) {
    while (baseZoom > cfg.min_zoom) {
      const ps = points.map((p) => project(p.lat, p.lng, baseZoom));
      const dx = Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x));
      const dy = Math.max(...ps.map((p) => p.y)) - Math.min(...ps.map((p) => p.y));
      if (dx < width - 120 && dy < HEIGHT - 100) break;
      baseZoom--;
    }
  }
  const z = Math.max(cfg.min_zoom, Math.min(cfg.max_zoom, baseZoom + zoomDelta));
  const projected = points.map((p) => ({ ...p, ...project(p.lat, p.lng, z) }));
  const cx = (Math.min(...projected.map((p) => p.x)) + Math.max(...projected.map((p) => p.x))) / 2;
  // Markers point down to their spot and carry a label above, so keep extra room at the top.
  const cy = (Math.min(...projected.map((p) => p.y)) + Math.max(...projected.map((p) => p.y))) / 2 - 28;
  const left = cx - width / 2;
  const top = cy - HEIGHT / 2;

  const tiles: { key: string; src: string; x: number; y: number }[] = [];
  if (width > 0 && !failed) {
    const n = 2 ** z;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + HEIGHT) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        const wrapped = ((tx % n) + n) % n;
        const src = cfg.tile_url_template.replace('{z}', String(z)).replace('{x}', String(wrapped)).replace('{y}', String(ty)).replace('{s}', 'a');
        tiles.push({ key: `${z}/${tx}/${ty}`, src, x: tx * TILE - left, y: ty * TILE - top });
      }
    }
  }

  return (
    <figure className="map">
      <div className="map__canvas" ref={box} style={{ height: HEIGHT }} role="img" aria-label={points.map((p) => `${markerLabel(p)}: ${p.label}`).join('; ')}>
        {failed && <p className="map__fallback">{t('mapUnavailable')}</p>}
        {tiles.map((tile) => (
          <img key={tile.key} className="map__tile" src={tile.src} alt="" width={TILE} height={TILE} style={{ left: tile.x, top: tile.y }} onError={() => setFailed(true)} draggable={false} />
        ))}
        {width > 0 &&
          projected.map((p) => (
            <span key={p.kind} className={`map__marker map__marker--${p.kind}`} style={{ left: p.x - left, top: p.y - top }}>
              <svg width="28" height="36" viewBox="0 0 28 36" aria-hidden="true">
                <path d="M14 1C7 1 1.5 6.4 1.5 13.3 1.5 22 14 35 14 35s12.5-13 12.5-21.7C26.5 6.4 21 1 14 1Z" fill="currentColor" stroke="#fff" strokeWidth="2" />
                <circle cx="14" cy="13" r="4.5" fill="#fff" />
              </svg>
              <span className="map__label">{markerLabel(p)}</span>
            </span>
          ))}
        <div className="map__zoom">
          <button type="button" className="icon-btn icon-btn--surface" aria-label={t('mapZoomIn')} onClick={() => setZoomDelta((d) => d + 1)} disabled={z >= cfg.max_zoom}>
            <Icon name="add" size={20} />
          </button>
          <button type="button" className="icon-btn icon-btn--surface" aria-label={t('mapZoomOut')} onClick={() => setZoomDelta((d) => d - 1)} disabled={z <= cfg.min_zoom}>
            <Icon name="remove" size={20} />
          </button>
        </div>
        <a className="map__attribution" href={cfg.attribution_url} target="_blank" rel="noopener noreferrer">
          {cfg.attribution_text}
        </a>
      </div>
      <figcaption className="map__footer">
        <ul className="map__legend">
          {points.map((p) => (
            <li key={p.kind}>
              <span className={`legend-dot legend-dot--${p.kind}`} aria-hidden="true" />
              {markerLabel(p)}
            </li>
          ))}
        </ul>
        {destination && (
          <a className="btn btn--tonal btn--small" href={routeUrl(destination)} target="_blank" rel="noopener noreferrer">
            <Icon name="map_pin" size={18} />
            {t('mapRoute')}
          </a>
        )}
      </figcaption>
    </figure>
  );
}
