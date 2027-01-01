'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [23.7925, 90.402]; // Dhaka

/**
 * Reusable interactive Leaflet + OpenStreetMap component (SSR-safe).
 * Supports:
 * - Restaurant marker exploration (markers + selectedMarkerId + onMarkerClick)
 * - Interactive pin picker (pickerMode + pickedLocation + onPickLocation)
 * - Route polyline between pickup & drop-off (routePoints: [[lat, lng], [lat, lng]])
 * - User live GPS marker (userLocation: { lat, lng })
 */
export default function LeafletMap({
  height = 360,
  center = DEFAULT_CENTER,
  zoom = 12,
  markers = [],
  selectedMarkerId = null,
  onMarkerClick = null,
  userLocation = null,
  pickerMode = false,
  pickedLocation = null,
  onPickLocation = null,
  routePoints = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onPickLocationRef = useRef(onPickLocation);

  onMarkerClickRef.current = onMarkerClick;
  onPickLocationRef.current = onPickLocation;

  // Initialize Leaflet map once on mount
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      const L = (await import('leaflet')).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center,
        zoom,
        scrollWheelZoom: true,
      });

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxZoom: 19,
        }
      ).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = { map, L };
      layerGroupRef.current = group;

      if (pickerMode) {
        map.on('click', (e) => {
          if (onPickLocationRef.current) {
            onPickLocationRef.current({
              lat: Number(e.latlng.lat.toFixed(6)),
              lng: Number(e.latlng.lng.toFixed(6)),
            });
          }
        });
      }

      // Render initial layers right after mount
      renderLayers();
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.map.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function makePinIcon(L, { bg, label = '', ring = false }) {
    return L.divIcon({
      className: '',
      html: `<div style="
        display:flex;align-items:center;justify-content:center;
        width:${ring ? 30 : 24}px;height:${ring ? 30 : 24}px;
        border-radius:50%;
        background:${bg};
        color:#ffffff;
        font-size:11px;font-weight:700;
        border:2.5px solid #ffffff;
        box-shadow:0 3px 10px rgba(18,18,18,0.28);
        transform:translate(-50%,-50%);
      ">${label}</div>`,
      iconSize: [0, 0],
    });
  }

  function renderLayers() {
    if (!mapRef.current || !layerGroupRef.current) return;
    const { map, L } = mapRef.current;
    const group = layerGroupRef.current;
    group.clearLayers();

    const bounds = [];

    // 1. Restaurant / custom markers
    markers.forEach((m) => {
      if (!Number.isFinite(Number(m.lat)) || !Number.isFinite(Number(m.lng))) return;
      const isSelected = selectedMarkerId && m.id === selectedMarkerId;
      const bg = m.color || (isSelected ? '#121212' : '#d95d39');
      const icon = makePinIcon(L, {
        bg,
        label: m.badge || '',
        ring: Boolean(isSelected),
      });
      const marker = L.marker([Number(m.lat), Number(m.lng)], { icon }).addTo(group);
      if (m.popup) {
        marker.bindTooltip(m.popup, { direction: 'top', offset: [0, -14] });
      }
      if (onMarkerClickRef.current) {
        marker.on('click', () => onMarkerClickRef.current(m));
      }
      bounds.push([Number(m.lat), Number(m.lng)]);
    });

    // 2. User live GPS location
    if (
      userLocation &&
      Number.isFinite(Number(userLocation.lat)) &&
      Number.isFinite(Number(userLocation.lng))
    ) {
      const userIcon = L.divIcon({
        className: '',
        html: `<div style="
          width:16px;height:16px;border-radius:50%;
          background:#2563eb;border:3px solid #ffffff;
          box-shadow:0 0 0 5px rgba(37,99,235,0.25);
          transform:translate(-50%,-50%);
        "></div>`,
        iconSize: [0, 0],
      });
      L.marker([Number(userLocation.lat), Number(userLocation.lng)], { icon: userIcon })
        .bindTooltip('Your Location', { direction: 'top', offset: [0, -10] })
        .addTo(group);
      bounds.push([Number(userLocation.lat), Number(userLocation.lng)]);
    }

    // 3. Picked location pin (for Checkout / Admin)
    if (
      pickedLocation &&
      Number.isFinite(Number(pickedLocation.lat)) &&
      Number.isFinite(Number(pickedLocation.lng))
    ) {
      const pickIcon = makePinIcon(L, { bg: '#d95d39', label: '', ring: true });
      const marker = L.marker([Number(pickedLocation.lat), Number(pickedLocation.lng)], {
        icon: pickIcon,
        draggable: pickerMode,
      })
        .bindTooltip('Delivery Pin (drag or click map to move)', {
          direction: 'top',
          offset: [0, -14],
        })
        .addTo(group);

      if (pickerMode) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          if (onPickLocationRef.current) {
            onPickLocationRef.current({
              lat: Number(pos.lat.toFixed(6)),
              lng: Number(pos.lng.toFixed(6)),
            });
          }
        });
      }
      map.setView([Number(pickedLocation.lat), Number(pickedLocation.lng)], Math.max(map.getZoom(), 14));
      return;
    }

    // 4. Route polyline between pickup & drop-off
    if (Array.isArray(routePoints) && routePoints.length >= 2) {
      L.polyline(routePoints, {
        color: '#d95d39',
        weight: 3.5,
        dashArray: '8, 8',
        opacity: 0.9,
      }).addTo(group);
      routePoints.forEach((pt) => bounds.push(pt));
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    }
  }

  useEffect(() => {
    renderLayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, selectedMarkerId, userLocation, pickedLocation, routePoints]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: `${height}px`,
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
        border: '1px solid var(--border)',
        background: 'var(--surface-subtle)',
        zIndex: 1,
      }}
    />
  );
}
