import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import {
  LIMA_DEFAULT_CENTER,
  SAFEMEET_MAP_STYLE,
} from '../../../core/config/mapConfig';
import { colors } from '../../../core/theme/tokens';
import type { Coordinates } from '../../../store/useLocationStore';
import type {
  GroupMidpoint,
  GroupParticipant,
  GroupVenue,
} from '../../../store/useGroupStore';
import type { MapIncident } from '../data/mockIncidents';
import type { SafeRouteResult } from '../../routing/services/routingService';

export interface SafeMeetMapRef {
  zoomIn: () => void;
  zoomOut: () => void;
  centerOn: (lat: number, lng: number, zoom?: number) => void;
  fitCoordinates: (coords: [number, number][]) => void;
  resetNorth: () => void;
}

interface SafeMeetMapViewProps {
  userLocation: Coordinates;
  heading: number;
  incidents: MapIncident[];
  routeResult?: SafeRouteResult | null;
  destination?: Coordinates | null;
  showDetourPreview?: boolean;
  groupParticipants?: GroupParticipant[];
  groupMidpoint?: GroupMidpoint | null;
  groupVenues?: GroupVenue[];
  selectedVenueId?: string | null;
  onMapReady?: (loadTimeMs: number) => void;
  onMapError?: (message: string) => void;
  onSelectIncident?: (incident: MapIncident) => void;
}

const MapWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

export const SafeMeetMapView = forwardRef<SafeMeetMapRef, SafeMeetMapViewProps>(
  (
    {
      userLocation,
      heading,
      incidents,
      routeResult = null,
      destination = null,
      showDetourPreview = false,
      groupParticipants = [],
      groupMidpoint = null,
      groupVenues = [],
      selectedVenueId = null,
      onMapReady,
      onMapError,
      onSelectIncident,
    },
    ref
  ) => {
    const webViewRef = useRef<WebView>(null);
    const isLoadedRef = useRef(false);
    const mountTimeRef = useRef(Date.now());

    const sendCommand = (type: string, payload?: Record<string, unknown>) => {
      if (!webViewRef.current || !isLoadedRef.current) return;
      const script = `window.handleNativeCommand && window.handleNativeCommand(${JSON.stringify(
        { type, payload }
      )}); true;`;
      webViewRef.current.injectJavaScript(script);
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => sendCommand('ZOOM_IN'),
      zoomOut: () => sendCommand('ZOOM_OUT'),
      centerOn: (lat, lng, zoom = 16) =>
        sendCommand('CENTER_ON', { lat, lng, zoom }),
      fitCoordinates: (coords) => sendCommand('FIT_COORDS', { coords }),
      resetNorth: () => sendCommand('RESET_NORTH'),
    }));

    // Actualizar posición y orientación del peatón sin tocar el transform raíz del Marker
    useEffect(() => {
      sendCommand('UPDATE_USER_LOCATION', {
        lat: userLocation.latitude,
        lng: userLocation.longitude,
        heading,
      });
    }, [userLocation.latitude, userLocation.longitude, heading]);

    // Actualizar incidentes en capa GeoJSON nativa (fijos en coordenadas reales)
    useEffect(() => {
      sendCommand('UPDATE_INCIDENTS', { incidents });
    }, [incidents]);

    // Actualizar ruta segura, tramos penalizados y desvío
    useEffect(() => {
      sendCommand('UPDATE_ROUTE', {
        routeResult,
        destination,
        showDetourPreview,
      });
    }, [routeResult, destination, showDetourPreview]);

    // Actualizar marcadores, punto medio y locales de sala grupal (Release 2 Sprint 2, 3 y 4)
    useEffect(() => {
      sendCommand('UPDATE_GROUP_PARTICIPANTS', {
        participants: groupParticipants,
        midpoint: groupMidpoint,
        venues: groupVenues,
        selectedVenueId,
      });
    }, [groupParticipants, groupMidpoint, groupVenues, selectedVenueId]);

    const htmlContent = useMemo(() => {
      const styleJson = JSON.stringify(SAFEMEET_MAP_STYLE);
      const initialIncidents = JSON.stringify(incidents);
      const initialCenter = JSON.stringify([
        LIMA_DEFAULT_CENTER.longitude,
        LIMA_DEFAULT_CENTER.latitude,
      ]);

      return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map {
      width: 100%;
      height: 100%;
      background-color: #171123;
      overflow: hidden;
      touch-action: none;
    }
    .maplibregl-ctrl-bottom-left,
    .maplibregl-ctrl-bottom-right {
      display: none !important;
    }
    /* El elemento raíz del Marker NO debe tener transform propio porque MapLibre lo usa para posicionar */
    .user-puck-root {
      width: 48px;
      height: 48px;
      pointer-events: none;
      z-index: 20;
    }
    .user-puck-rotator {
      width: 48px;
      height: 48px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s linear;
    }
    .user-puck-halo {
      position: absolute;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: rgba(18, 116, 117, 0.38);
      animation: pulse 2.2s ease-in-out infinite;
    }
    .user-puck-core {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #127475;
      border: 3px solid #F5F3F7;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
      z-index: 2;
    }
    .user-puck-cone {
      position: absolute;
      top: 1px;
      left: 50%;
      transform: translateX(-50%);
      width: 0;
      height: 0;
      border-left: 7px solid transparent;
      border-right: 7px solid transparent;
      border-bottom: 12px solid #D3D949;
      z-index: 1;
    }
    @keyframes pulse {
      0%, 100% { transform: scale(0.95); opacity: 0.9; }
      50% { transform: scale(1.25); opacity: 0.35; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script>
    (function() {
      const post = (type, payload) => {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
        }
      };

      if (typeof maplibregl === 'undefined') {
        post('MAP_ERROR', { message: 'No se pudo cargar el motor vectorial MapLibre.' });
        return;
      }

      const map = new maplibregl.Map({
        container: 'map',
        style: ${styleJson},
        center: ${initialCenter},
        zoom: ${LIMA_DEFAULT_CENTER.zoom},
        attributionControl: false,
        pitchWithRotate: true,
        dragRotate: true,
        touchZoomRotate: true
      });

      // User Puck Marker con elemento interno para rotación segura
      const puckRoot = document.createElement('div');
      puckRoot.className = 'user-puck-root';
      const puckRotator = document.createElement('div');
      puckRotator.className = 'user-puck-rotator';
      puckRotator.innerHTML = '<div class="user-puck-halo"></div><div class="user-puck-cone"></div><div class="user-puck-core"></div>';
      puckRoot.appendChild(puckRotator);

      const userMarker = new maplibregl.Marker({
        element: puckRoot,
        anchor: 'center'
      })
        .setLngLat(${initialCenter})
        .addTo(map);

      let incidentsLookup = {};

      function toIncidentsGeoJSON(list) {
        incidentsLookup = {};
        const features = (list || []).map(inc => {
          incidentsLookup[inc.id] = inc;
          return {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [inc.longitude, inc.latitude]
            },
            properties: {
              id: inc.id,
              category: inc.category,
              symbol: inc.category === 'insecurity' ? '!' : '•',
              confirmations: inc.confirmations
            }
          };
        });
        return { type: 'FeatureCollection', features };
      }

      const emptyFC = { type: 'FeatureCollection', features: [] };

      map.on('load', () => {
        // 1. Capas de Rutas y Tramos Penalizados (Sprint 2)
        map.addSource('penalized-routes', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'penalized-routes-glow',
          type: 'line',
          source: 'penalized-routes',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#CC4113',
            'line-width': 12,
            'line-opacity': 0.25
          }
        });
        map.addLayer({
          id: 'penalized-routes-line',
          type: 'line',
          source: 'penalized-routes',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#CC4113',
            'line-width': 5,
            'line-opacity': 0.95
          }
        });

        map.addSource('detour-route', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'detour-route-line',
          type: 'line',
          source: 'detour-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#A7D49B',
            'line-width': 4,
            'line-dasharray': [2, 2],
            'line-opacity': 0.85
          }
        });

        map.addSource('safe-route', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'safe-route-casing',
          type: 'line',
          source: 'safe-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#171123',
            'line-width': 9
          }
        });
        map.addLayer({
          id: 'safe-route-line',
          type: 'line',
          source: 'safe-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#A7D49B',
            'line-width': 5.5
          }
        });

        // 2. Pin de Destino (GeoJSON nativo)
        map.addSource('destination-pin', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'destination-pin-halo',
          type: 'circle',
          source: 'destination-pin',
          paint: {
            'circle-radius': 18,
            'circle-color': '#D3D949',
            'circle-opacity': 0.25
          }
        });
        map.addLayer({
          id: 'destination-pin-core',
          type: 'circle',
          source: 'destination-pin',
          paint: {
            'circle-radius': 9,
            'circle-color': '#D3D949',
            'circle-stroke-width': 3,
            'circle-stroke-color': '#171123'
          }
        });

        // 3. Incidentes fijados en Canvas WebGL (no se mueven ni siguen al usuario)
        map.addSource('incidents-source', {
          type: 'geojson',
          data: toIncidentsGeoJSON(${initialIncidents})
        });

        map.addLayer({
          id: 'incidents-halo',
          type: 'circle',
          source: 'incidents-source',
          paint: {
            'circle-radius': 20,
            'circle-color': [
              'match',
              ['get', 'category'],
              'insecurity', '#CC4113',
              '#D3D949'
            ],
            'circle-opacity': 0.22
          }
        });

        map.addLayer({
          id: 'incidents-core',
          type: 'circle',
          source: 'incidents-source',
          paint: {
            'circle-radius': 11,
            'circle-color': [
              'match',
              ['get', 'category'],
              'insecurity', '#CC4113',
              '#D3D949'
            ],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#171123'
          }
        });

        map.addLayer({
          id: 'incidents-symbol',
          type: 'symbol',
          source: 'incidents-source',
          layout: {
            'text-field': ['get', 'symbol'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 13,
            'text-allow-overlap': true,
            'text-ignore-placement': true
          },
          paint: {
            'text-color': [
              'match',
              ['get', 'category'],
              'insecurity', '#F5F3F7',
              '#171123'
            ]
          }
        });

        map.on('click', 'incidents-core', (e) => {
          if (e.features && e.features.length > 0) {
            const id = e.features[0].properties.id;
            if (incidentsLookup[id]) {
              post('SELECT_INCIDENT', incidentsLookup[id]);
            }
          }
        });

        // 4. Participantes y Punto Medio de Sala Grupal (Release 2 Sprint 2 & 3)
        map.addSource('group-midpoint-lines', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'group-midpoint-lines-layer',
          type: 'line',
          source: 'group-midpoint-lines',
          paint: {
            'line-color': '#A7D49B',
            'line-width': 2.5,
            'line-dasharray': [2, 2],
            'line-opacity': 0.8
          }
        });

        map.addSource('group-midpoint-zone', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'group-midpoint-radius',
          type: 'circle',
          source: 'group-midpoint-zone',
          paint: {
            'circle-radius': 46,
            'circle-color': '#127475',
            'circle-opacity': 0.2,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#A7D49B'
          }
        });
        map.addLayer({
          id: 'group-midpoint-core',
          type: 'circle',
          source: 'group-midpoint-zone',
          paint: {
            'circle-radius': 10,
            'circle-color': '#127475',
            'circle-stroke-width': 3,
            'circle-stroke-color': '#F5F3F7'
          }
        });

        map.addSource('group-venues', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'group-venues-circle',
          type: 'circle',
          source: 'group-venues',
          paint: {
            'circle-radius': ['case', ['get', 'selected'], 15, 11],
            'circle-color': ['case', ['get', 'selected'], '#D3D949', '#F5F3F7'],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#171123'
          }
        });
        map.addLayer({
          id: 'group-venues-label',
          type: 'symbol',
          source: 'group-venues',
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 11,
            'text-offset': [0, 1.8],
            'text-allow-overlap': false
          },
          paint: {
            'text-color': ['case', ['get', 'selected'], '#D3D949', '#F5F3F7'],
            'text-halo-color': '#171123',
            'text-halo-width': 2
          }
        });

        map.addSource('group-participants', { type: 'geojson', data: emptyFC });
        map.addLayer({
          id: 'group-participants-circle',
          type: 'circle',
          source: 'group-participants',
          paint: {
            'circle-radius': 15,
            'circle-color': ['get', 'color'],
            'circle-stroke-width': 3,
            'circle-stroke-color': '#171123'
          }
        });
        map.addLayer({
          id: 'group-participants-label',
          type: 'symbol',
          source: 'group-participants',
          layout: {
            'text-field': ['get', 'label'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 12,
            'text-offset': [0, 1.8],
            'text-allow-overlap': true
          },
          paint: {
            'text-color': '#F5F3F7',
            'text-halo-color': '#171123',
            'text-halo-width': 2
          }
        });

        post('MAP_READY', {});
      });

      map.on('error', (e) => {
        if (e && e.error && e.error.message) {
          post('MAP_ERROR', { message: e.error.message });
        }
      });

      window.handleNativeCommand = function(cmd) {
        if (!cmd || !map) return;
        switch (cmd.type) {
          case 'ZOOM_IN':
            map.zoomIn({ duration: 250 });
            break;
          case 'ZOOM_OUT':
            map.zoomOut({ duration: 250 });
            break;
          case 'CENTER_ON':
            map.flyTo({
              center: [cmd.payload.lng, cmd.payload.lat],
              zoom: cmd.payload.zoom || 16,
              duration: 500
            });
            break;
          case 'FIT_COORDS': {
            const coords = cmd.payload.coords;
            if (coords && coords.length >= 2) {
              const bounds = coords.reduce(
                (b, c) => b.extend(c),
                new maplibregl.LngLatBounds(coords[0], coords[0])
              );
              map.fitBounds(bounds, { padding: { top: 140, bottom: 260, left: 48, right: 48 }, duration: 600 });
            }
            break;
          }
          case 'RESET_NORTH':
            map.resetNorth({ duration: 300 });
            break;
          case 'UPDATE_USER_LOCATION':
            userMarker.setLngLat([cmd.payload.lng, cmd.payload.lat]);
            if (typeof cmd.payload.heading === 'number') {
              puckRotator.style.transform = 'rotate(' + Math.round(cmd.payload.heading) + 'deg)';
            }
            break;
          case 'UPDATE_INCIDENTS': {
            const src = map.getSource('incidents-source');
            if (src) {
              src.setData(toIncidentsGeoJSON(cmd.payload.incidents));
            }
            break;
          }
          case 'UPDATE_ROUTE': {
            const { routeResult, destination, showDetourPreview } = cmd.payload;
            const safeSrc = map.getSource('safe-route');
            const penSrc = map.getSource('penalized-routes');
            const detourSrc = map.getSource('detour-route');
            const destSrc = map.getSource('destination-pin');

            if (safeSrc) {
              safeSrc.setData(
                routeResult && routeResult.safeCoordinates
                  ? {
                      type: 'FeatureCollection',
                      features: [{
                        type: 'Feature',
                        geometry: { type: 'LineString', coordinates: routeResult.safeCoordinates },
                        properties: {}
                      }]
                    }
                  : emptyFC
              );
            }

            if (penSrc) {
              penSrc.setData(
                routeResult && routeResult.penalizedSegments
                  ? {
                      type: 'FeatureCollection',
                      features: routeResult.penalizedSegments.map(seg => ({
                        type: 'Feature',
                        geometry: { type: 'LineString', coordinates: seg.coordinates },
                        properties: { id: seg.id }
                      }))
                    }
                  : emptyFC
              );
            }

            if (detourSrc) {
              detourSrc.setData(
                showDetourPreview && routeResult && routeResult.detourCoordinates
                  ? {
                      type: 'FeatureCollection',
                      features: [{
                        type: 'Feature',
                        geometry: { type: 'LineString', coordinates: routeResult.detourCoordinates },
                        properties: {}
                      }]
                    }
                  : emptyFC
              );
            }

            if (destSrc) {
              destSrc.setData(
                destination
                  ? {
                      type: 'FeatureCollection',
                      features: [{
                        type: 'Feature',
                        geometry: { type: 'Point', coordinates: [destination.longitude, destination.latitude] },
                        properties: {}
                      }]
                    }
                  : emptyFC
              );
            }
            break;
          }
          case 'UPDATE_GROUP_PARTICIPANTS': {
            const src = map.getSource('group-participants');
            const zoneSrc = map.getSource('group-midpoint-zone');
            const linesSrc = map.getSource('group-midpoint-lines');
            const venuesSrc = map.getSource('group-venues');
            const palette = ['#127475', '#D3D949', '#A7D49B', '#B8A8C9'];
            const list = (cmd.payload.participants || []).filter(
              p => typeof p.latitude === 'number' && typeof p.longitude === 'number'
            );
            const midpoint = cmd.payload.midpoint;
            const venues = cmd.payload.venues || [];
            const selectedVenueId = cmd.payload.selectedVenueId;

            if (venuesSrc) {
              venuesSrc.setData({
                type: 'FeatureCollection',
                features: venues.map(v => ({
                  type: 'Feature',
                  geometry: { type: 'Point', coordinates: [v.longitude, v.latitude] },
                  properties: {
                    id: v.id,
                    name: v.name,
                    selected: v.id === selectedVenueId
                  }
                }))
              });
            }

            if (src) {
              src.setData({
                type: 'FeatureCollection',
                features: list.map((p, idx) => ({
                  type: 'Feature',
                  geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
                  properties: {
                    id: p.id,
                    label: p.name,
                    color: palette[idx % palette.length]
                  }
                }))
              });
            }

            if (zoneSrc) {
              zoneSrc.setData(
                midpoint
                  ? {
                      type: 'FeatureCollection',
                      features: [{
                        type: 'Feature',
                        geometry: { type: 'Point', coordinates: [midpoint.longitude, midpoint.latitude] },
                        properties: {}
                      }]
                    }
                  : emptyFC
              );
            }

            if (linesSrc) {
              linesSrc.setData(
                midpoint && list.length > 0
                  ? {
                      type: 'FeatureCollection',
                      features: list.map(p => ({
                        type: 'Feature',
                        geometry: {
                          type: 'LineString',
                          coordinates: [
                            [p.longitude, p.latitude],
                            [midpoint.longitude, midpoint.latitude]
                          ]
                        },
                        properties: {}
                      }))
                    }
                  : emptyFC
              );
            }
            break;
          }
        }
      };
    })();
  </script>
</body>
</html>`;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === 'MAP_READY') {
          isLoadedRef.current = true;
          const loadTime = Date.now() - mountTimeRef.current;
          onMapReady?.(loadTime);
          sendCommand('UPDATE_USER_LOCATION', {
            lat: userLocation.latitude,
            lng: userLocation.longitude,
            heading,
          });
          sendCommand('UPDATE_INCIDENTS', { incidents });
          if (routeResult || destination) {
            sendCommand('UPDATE_ROUTE', {
              routeResult,
              destination,
              showDetourPreview,
            });
          }
          if (groupParticipants.length > 0 || groupMidpoint) {
            sendCommand('UPDATE_GROUP_PARTICIPANTS', {
              participants: groupParticipants,
              midpoint: groupMidpoint,
            });
          }
        } else if (msg.type === 'MAP_ERROR') {
          onMapError?.(
            msg.payload?.message || 'Error al cargar teselas del mapa.'
          );
        } else if (msg.type === 'SELECT_INCIDENT') {
          onSelectIncident?.(msg.payload as MapIncident);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return (
      <View style={styles.container}>
        <MapWebView
          ref={webViewRef}
          source={{ html: htmlContent }}
          style={styles.webview}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['*']}
          scrollEnabled={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  }
);

SafeMeetMapView.displayName = 'SafeMeetMapView';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
});
