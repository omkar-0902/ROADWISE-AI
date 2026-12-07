import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Drawer } from '../../components/app/Drawer';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import {
  ResponsibilityDisclaimer,
  RoadResponsibilityBadge,
} from '../../components/app/RoadResponsibilityBadge';
import { SegmentTag } from '../../components/app/SegmentTag';
import { StatusChip } from '../../components/app/StatusChip';
import { appConfig, resolveMediaUrl } from '../../config/appConfig';
import { usePrefersReducedMotion } from '../../motion';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { InspectionMapMarker, PriorityBand, RecurrenceFlag, Road } from '../../types/domain';

const BAND_COLORS: Record<PriorityBand, string> = {
  Critical: '#B42318',
  High: '#B54708',
  Medium: '#8A6A00',
  Low: '#41537A',
};

function createMarkerIcon(band: PriorityBand, selected: boolean): L.DivIcon {
  const color = BAND_COLORS[band];
  const size = selected ? 26 : 20;
  const shapeSvg =
    band === 'Critical'
      ? `<polygon points="10,1 19,10 10,19 1,10" fill="${color}" stroke="#FFFFFF" stroke-width="2" />`
      : band === 'High'
      ? `<polygon points="10,2 19,18 1,18" fill="${color}" stroke="#FFFFFF" stroke-width="2" />`
      : band === 'Medium'
      ? `<rect x="3" y="3" width="14" height="14" fill="${color}" stroke="#FFFFFF" stroke-width="2" />`
      : `<circle cx="10" cy="10" r="7" fill="${color}" stroke="#FFFFFF" stroke-width="2" />`;

  return L.divIcon({
    className: 'rw-map-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" style="display:block;${
      selected ? 'filter: drop-shadow(0 0 0 2px #0058DD);' : ''
    }">${shapeSvg}</svg>`,
  });
}

export const RoadMapPage: React.FC = () => {
  const { requestContext } = useAuth();
  const navigate = useNavigate();
  const reduced = usePrefersReducedMotion();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [roads, setRoads] = useState<Road[]>([]);
  const [markers, setMarkers] = useState<InspectionMapMarker[]>([]);
  const [recurrenceFlags, setRecurrenceFlags] = useState<RecurrenceFlag[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<PriorityBand | 'ALL'>('ALL');
  const [selected, setSelected] = useState<InspectionEnriched | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMap = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const [roadList, markerList, recFlags] = await Promise.all([
        dataRepository.listRoads(requestContext),
        dataRepository.listMapMarkers(requestContext),
        dataRepository.listRecurrenceFlags(requestContext),
      ]);
      setRoads(roadList);
      setMarkers(markerList);
      setRecurrenceFlags(recFlags);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load road map data.');
    } finally {
      setLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    loadMap();
  }, [loadMap]);

  const filteredMarkers =
    priorityFilter === 'ALL'
      ? markers
      : markers.filter((m) => m.priorityBand === priorityFilter);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [12.9716, 77.605],
      zoom: 12,
      zoomControl: true,
    });
    L.tileLayer(appConfig.mapTileUrl, {
      attribution: appConfig.mapAttribution,
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Render roads, markers, and recurrence links
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    // Draw road segments by responsibility
    for (const road of roads) {
      if (!road.geometryGeoJson) continue;
      const latLngs: L.LatLngExpression[] = road.geometryGeoJson.coordinates.map(
        ([lng, lat]) => [lat, lng]
      );
      const isExternal = road.responsibilityType === 'external';
      const isContract = road.responsibilityType === 'contract';
      L.polyline(latLngs, {
        color: isExternal ? '#6985B4' : '#0058DD',
        weight: isExternal ? 3 : 4,
        dashArray: isExternal ? '4 6' : isContract ? '8 6' : undefined,
        opacity: 0.85,
      })
        .bindTooltip(`${road.code} · ${road.name} (${road.responsibilityType})`)
        .addTo(group);
    }

    // Draw recurrence links
    for (const flag of recurrenceFlags) {
      const a = markers.find((m) => m.id === flag.newInspectionId);
      const b = markers.find((m) => m.id === flag.priorInspectionId);
      if (a && b) {
        L.polyline(
          [
            [a.latitude, a.longitude],
            [b.latitude, b.longitude],
          ],
          { color: '#B54708', weight: 2, dashArray: '3 4' }
        ).addTo(group);
      }
    }

    // Draw report markers
    const bounds: L.LatLngTuple[] = [];
    for (const m of filteredMarkers) {
      const band = m.priorityBand ?? 'Low';
      const latLng: L.LatLngTuple = [m.latitude, m.longitude];
      bounds.push(latLng);
      const marker = L.marker(latLng, {
        icon: createMarkerIcon(band, selected?.inspection.id === m.id),
        title: `${m.code} · ${m.roadCode} (${band})`,
      });
      marker.on('click', () => {
        if (!requestContext) return;
        dataRepository.getInspection(requestContext, m.id).then((detail) => {
          if (detail) setSelected(detail);
        });
      });
      marker.addTo(group);
    }

    if (bounds.length > 0 && !selected) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [roads, filteredMarkers, recurrenceFlags, markers, selected, requestContext]);

  const handleSelectRow = (m: InspectionMapMarker) => {
    if (!requestContext) return;
    dataRepository.getInspection(requestContext, m.id).then((detail) => {
      if (detail) setSelected(detail);
    });
    const map = mapRef.current;
    if (map) {
      const target: L.LatLngExpression = [m.latitude, m.longitude];
      if (reduced) {
        map.setView(target, 15, { animate: false });
      } else {
        map.flyTo(target, 15, { duration: 0.4 });
      }
    }
  };

  return (
    <div className="space-y-[16px]">
      <PageHeader
        eyebrow="Road Intelligence"
        title="Road Map"
        subtitle="OpenStreetMap view of road responsibility segments, priority-coded inspection markers, and recurrence links."
        actions={
          <select
            aria-label="Filter map by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as PriorityBand | 'ALL')}
            className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
          >
            <option value="ALL">All priorities ({markers.length})</option>
            <option value="Critical">Critical (Diamond)</option>
            <option value="High">High (Triangle)</option>
            <option value="Medium">Medium (Square)</option>
            <option value="Low">Low (Circle)</option>
          </select>
        }
      />

      {/* Legend */}
      <div className="border border-outline bg-surface px-[14px] py-[10px] flex flex-wrap items-center justify-between gap-[12px] text-[12px] text-on-surface-secondary">
        <div className="flex flex-wrap items-center gap-x-[16px] gap-y-[6px]">
          <span>
            <strong className="text-[#B42318]">◆</strong> Critical
          </span>
          <span>
            <strong className="text-[#B54708]">▲</strong> High
          </span>
          <span>
            <strong className="text-[#8A6A00]">■</strong> Medium
          </span>
          <span>
            <strong className="text-on-surface-secondary">●</strong> Low
          </span>
          <span className="border-l border-outline pl-[12px]">
            Solid blue = Client-owned · Dashed blue = Contract · Dashed grey = External
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-[#B42318]/40 bg-[#FEF3F2] px-[14px] py-[12px] flex items-center justify-between gap-[10px] text-[13px] text-[#B42318]"
        >
          <span className="inline-flex items-center gap-[8px]">
            <AlertTriangle className="w-[16px] h-[16px] shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadMap}
            className="px-[10px] py-[5px] rounded bg-[#B42318] text-white text-[12px] font-medium"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px]">
        {/* Map Canvas */}
        <div className="lg:col-span-8 border border-outline bg-surface">
          <div
            ref={mapContainerRef}
            aria-label="Road intelligence interactive map"
            className="w-full h-[380px] sm:h-[520px] z-0"
          />
        </div>

        {/* Synchronised Accessible List */}
        <div className="lg:col-span-4 border border-outline bg-surface flex flex-col max-h-[520px]">
          <div className="px-[14px] py-[10px] border-b border-outline bg-surface-soft font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
            Visible Reports ({filteredMarkers.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-outline">
            {loading ? (
              <div className="p-[14px] text-[13px] text-on-surface-secondary">
                Loading map markers…
              </div>
            ) : filteredMarkers.length === 0 ? (
              <div className="p-[18px] text-[13px] text-on-surface-secondary">
                No inspection markers match the selected priority filter.
              </div>
            ) : (
              filteredMarkers.map((m) => {
                const isSel = selected?.inspection.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectRow(m)}
                    className={`w-full text-left px-[14px] py-[10px] space-y-[4px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                      isSel ? 'bg-primary-tint/60' : 'hover:bg-surface-soft'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-[8px]">
                      <SegmentTag>{m.code}</SegmentTag>
                      <StatusChip status={m.status} isOverdue={m.isOverdue} />
                    </div>
                    <div className="text-[13px] font-medium text-on-surface">
                      {m.roadCode} · {m.roadName}
                    </div>
                    <div className="font-mono text-[11px] text-on-surface-secondary">
                      {m.priorityBand ? `${m.priorityBand} (${m.priorityScore}/100)` : 'Unscored'}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Selected Marker Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.inspection.code} · ${selected.road.code}` : ''}
        subtitle={selected?.road.name}
        footer={
          selected && (
            <button
              type="button"
              onClick={() => navigate(`/app/inspections/${selected.inspection.id}`)}
              className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
            >
              Open full record
              <ExternalLink className="w-[14px] h-[14px]" />
            </button>
          )
        }
      >
        {selected && (
          <div className="space-y-[16px]">
            <div className="bg-asphalt-950 border border-asphalt-700 p-[4px]">
              <img
                src={resolveMediaUrl(selected.inspection.imageUrl)}
                alt={selected.inspection.code}
                className="w-full h-[200px] object-cover rounded-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-[8px]">
              <StatusChip status={selected.inspection.status} isOverdue={selected.isOverdue} />
              <RoadResponsibilityBadge type={selected.road.responsibilityType} />
            </div>
            <p className="text-[14px] text-on-surface">{selected.inspection.notes}</p>
            {selected.priority && (
              <PriorityBar
                score={selected.priority.score}
                band={selected.priority.band}
                factors={selected.priority.factors}
                showBreakdown
              />
            )}
            <ResponsibilityDisclaimer />
          </div>
        )}
      </Drawer>
    </div>
  );
};
