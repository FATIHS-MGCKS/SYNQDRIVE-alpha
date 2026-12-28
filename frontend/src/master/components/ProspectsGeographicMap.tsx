import { useEffect, useMemo, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import type { FeatureCollection, Point } from 'geojson';
import { isValidCoord } from '../../lib/geospatial';
import { useLanguage } from '../../i18n/LanguageContext';

if (typeof document !== 'undefined' && !document.getElementById('mapbox-gl-css')) {
  const link = document.createElement('link');
  link.id = 'mapbox-gl-css';
  link.rel = 'stylesheet';
  link.href = 'https://api.mapbox.com/mapbox-gl-js/v3.19.1/mapbox-gl.css';
  document.head.appendChild(link);
}

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';
const MAPBOX_STYLE_LIGHT = import.meta.env.VITE_MAPBOX_STYLE_URL || 'mapbox://styles/mapbox/light-v11';
const MAPBOX_STYLE_DARK = 'mapbox://styles/mapbox/dark-v11';
const DEFAULT_CENTER: [number, number] = [10.4515, 51.1657];
const DEFAULT_ZOOM = 5;

const SOURCE_ID = 'synq-prospects-pins';
const CLUSTER_LAYER_ID = 'synq-prospects-clusters';
const CLUSTER_COUNT_LAYER_ID = 'synq-prospects-cluster-count';
const PIN_LAYER_ID = 'synq-prospects-pins-layer';

export type ProspectMapPin = {
  id: string;
  companyName: string;
  latitude: number;
  longitude: number;
  priority: 'Low' | 'Medium' | 'High';
};

export type ProspectsGeographicMapProps = {
  pins: ProspectMapPin[];
  selectedId?: string | null;
  onSelectPin: (id: string) => void;
  className?: string;
};

function resolveMapStyle(): string {
  if (typeof document === 'undefined') return MAPBOX_STYLE_LIGHT;
  return document.documentElement.classList.contains('dark') ? MAPBOX_STYLE_DARK : MAPBOX_STYLE_LIGHT;
}

function fitMapToPins(map: mapboxgl.Map, pins: ProspectMapPin[]): void {
  const valid = pins.filter((p) => isValidCoord(p.latitude, p.longitude));
  if (valid.length === 0) {
    map.jumpTo({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM });
    return;
  }
  if (valid.length === 1) {
    map.jumpTo({
      center: [valid[0].longitude, valid[0].latitude],
      zoom: 12,
    });
    return;
  }
  const bounds = new mapboxgl.LngLatBounds();
  for (const p of valid) {
    bounds.extend([p.longitude, p.latitude]);
  }
  map.fitBounds(bounds, { padding: 48, maxZoom: 14, duration: 0 });
}

export function ProspectsGeographicMap({
  pins,
  selectedId,
  onSelectPin,
  className,
}: ProspectsGeographicMapProps) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const onSelectRef = useRef(onSelectPin);
  onSelectRef.current = onSelectPin;

  const geoJson = useMemo((): FeatureCollection<Point> => {
    return {
      type: 'FeatureCollection',
      features: pins
        .filter((p) => isValidCoord(p.latitude, p.longitude))
        .map((p) => ({
          type: 'Feature',
          properties: {
            id: p.id,
            companyName: p.companyName,
            priority: p.priority,
            selected: p.id === selectedId,
          },
          geometry: {
            type: 'Point',
            coordinates: [p.longitude, p.latitude],
          },
        })),
    };
  }, [pins, selectedId]);

  useEffect(() => {
    if (!containerRef.current || !MAPBOX_TOKEN) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: resolveMapStyle(),
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
    });
    mapRef.current = map;

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: geoJson,
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
      });

      map.addLayer({
        id: CLUSTER_LAYER_ID,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#6366f1',
          'circle-radius': ['step', ['get', 'point_count'], 18, 10, 24, 30, 30],
          'circle-opacity': 0.85,
        },
      });

      map.addLayer({
        id: CLUSTER_COUNT_LAYER_ID,
        type: 'symbol',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-size': 12,
        },
        paint: {
          'text-color': '#ffffff',
        },
      });

      map.addLayer({
        id: PIN_LAYER_ID,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'match',
            ['get', 'priority'],
            'High',
            '#dc2626',
            'Medium',
            '#d97706',
            'Low',
            '#2563eb',
            '#6366f1',
          ],
          'circle-radius': ['case', ['get', 'selected'], 10, 7],
          'circle-stroke-width': ['case', ['get', 'selected'], 2, 1],
          'circle-stroke-color': '#ffffff',
        },
      });

      fitMapToPins(map, pins);

      map.on('click', CLUSTER_LAYER_ID, (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER_ID] });
        const clusterId = features[0]?.properties?.cluster_id;
        const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource;
        if (clusterId == null || !source) return;
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom == null) return;
          const geometry = features[0]?.geometry;
          if (geometry?.type !== 'Point') return;
          map.easeTo({ center: geometry.coordinates as [number, number], zoom });
        });
      });

      const onPinClick = (e: mapboxgl.MapLayerMouseEvent) => {
        const feature = e.features?.[0];
        const id = feature?.properties?.id;
        if (typeof id === 'string') onSelectRef.current(id);
      };
      map.on('click', PIN_LAYER_ID, onPinClick);
      map.on('mouseenter', CLUSTER_LAYER_ID, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', CLUSTER_LAYER_ID, () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('mouseenter', PIN_LAYER_ID, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', PIN_LAYER_ID, () => {
        map.getCanvas().style.cursor = '';
      });
    });

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
      if (!source) return;
      source.setData(geoJson);
      fitMapToPins(map, pins);
    };
    if (map.isStyleLoaded()) apply();
    else map.once('load', apply);
  }, [geoJson, pins]);

  if (!MAPBOX_TOKEN) {
    return (
      <div
        className={`flex h-full min-h-[420px] items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 px-6 text-center text-sm text-muted-foreground ${className ?? ''}`}
      >
        {t('master.prospects.map.missingToken')}
      </div>
    );
  }

  return <div ref={containerRef} className={`h-full min-h-[420px] w-full ${className ?? ''}`} />;
}