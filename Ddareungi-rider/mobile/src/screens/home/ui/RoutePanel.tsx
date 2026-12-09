import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Station } from '../../../entities/station/model/types';
import type { Endpoint } from '../../../features/route-planning/model/endpoints';
import { useSearchSuggestions } from '../../../features/station-search/model/useSearchSuggestions';
import type { SearchSuggestion } from '../../../shared/rider-contract/searchSuggestions';
import { displayStationName } from '../../../shared/rider-contract/stationName';
import { availability, AVAILABILITY_LABEL, distanceLabel, observationLabel } from '../../../shared/rider-contract/status';
import type { BikeRoute, Coordinates, RouteEndpointRole, RouteStep } from '../../../shared/rider-contract/types';
import { RiderIcon } from './MapChrome';
import { SearchField, SearchResults } from './MapSearch';
import { SheetButton, StrutEyebrow } from './StationPanels';
import { lh, strut, useRiderTheme } from './theme';

const ROLES = ['origin', 'destination'] as const;
const LABELS = { origin: '출발지', destination: '목적지' };
const SELECTED_BORDER = '#8DA7CE';
const minutes = (seconds: number) => `${Math.max(0, Math.ceil(seconds / 60))}분`;
// `<b>` (12px, line-height 1.6) inside a 16px button shares the button's strut.
const STATION_NAME_STRUT = strut(12, lh(12, 1.6));

function endpointTitle(endpoint?: Endpoint): string | undefined {
  return endpoint?.displayName ?? (endpoint?.stationId ? displayStationName(endpoint.name) : endpoint?.name);
}

interface RoutePanelProps {
  center: Coordinates;
  active: RouteEndpointRole;
  onActive: (role: RouteEndpointRole) => void;
  endpoints: Partial<Record<RouteEndpointRole, Endpoint>>;
  drafts: Partial<Record<RouteEndpointRole, string>>;
  onDraft: (role: RouteEndpointRole, text: string) => void;
  onChoose: (role: RouteEndpointRole, result: SearchSuggestion, term: string) => void;
  onUnpin: (role: RouteEndpointRole) => void;
  favorites: Station[];
  favoritesLoading: boolean;
  favoritesError: boolean;
  nearby: Station[];
  nearbyLoading?: boolean;
  nearbyError?: boolean;
  onRetryNearby?: () => void;
  onChooseStation: (role: RouteEndpointRole, station: Station) => void;
  onInspectStation: (station: Station) => void;
  onLocate: (role: RouteEndpointRole) => void;
  onPick: (role: RouteEndpointRole) => void;
  onSubmit: () => void;
  busy: boolean;
  locating: boolean;
  locationAccuracy?: number;
  configured?: boolean;
  error?: string;
  route?: BikeRoute;
  routes: BikeRoute[];
  routeIndex: number;
  onRouteIndex: (index: number) => void;
  routeStations?: Station[];
  partial?: boolean;
  inventoryError?: boolean;
  onResultLayout: (position: number) => void;
}

export function RoutePanel({
  center, active, onActive, endpoints, drafts, onDraft, onChoose, onUnpin, favorites, favoritesLoading, favoritesError,
  nearby, nearbyLoading, nearbyError, onRetryNearby, onChooseStation, onInspectStation, onLocate, onPick, onSubmit,
  busy, locating, locationAccuracy, configured, error, route, routes, routeIndex, onRouteIndex, routeStations, partial,
  inventoryError, onResultLayout,
}: RoutePanelProps) {
  const theme = useRiderTheme();
  const [open, setOpen] = useState<RouteEndpointRole>();
  // Panel offset inside the sheet's scroll content, so the result scrolls to its own top like `scrollIntoView`.
  const panelTop = useRef(0);
  const draft = open ? drafts[open] ?? endpointTitle(endpoints[open]) ?? '' : '';
  const search = useSearchSuggestions(draft, center);
  const roleLabel = LABELS[active];
  const selectedStationId = endpoints[active]?.stationId;
  const text = theme.v('text');
  const muted = theme.v('muted', '#52657C');
  const accent = theme.v('accentText');
  const warning = theme.v('warning', '#937B57');
  const chooseStation = (station: Station) => {
    setOpen(undefined);
    onChooseStation(active, station);
  };

  return (
    <View style={s.panel} onLayout={({ nativeEvent }) => { panelTop.current = nativeEvent.layout.y; }}>
      <StrutEyebrow size={10}>도보 → 따릉이 → 도보</StrutEyebrow>
      <Text style={[s.headline, { color: text }]} accessibilityRole="header">목적지까지 따릉이로</Text>
      <Text style={[s.intro, { color: muted }]}>걸어서 대여하고, 목적지 근처에서 반납하세요.</Text>
      {ROLES.map((role) => {
        const endpoint = endpoints[role];
        const title = endpointTitle(endpoint);
        const value = drafts[role] ?? title ?? '';
        const showSuggestions = open === role && draft.trim().length >= 2;
        return (
          <View key={role} style={[s.endpoint, showSuggestions && s.endpointExpanded]}>
            <Text style={[s.label, { color: role === active ? accent : text }]}>{LABELS[role]}</Text>
            <View>
              <SearchField text={value} label={`${LABELS[role]} 장소 또는 주소 검색`} route active={role === active}
                onChange={(next) => { onDraft(role, next); setOpen(role); }}
                onFocus={() => { onActive(role); setOpen(endpoint ? undefined : role); }}
                onClear={() => { onActive(role); onDraft(role, ''); setOpen(undefined); }}
                onSubmit={() => {
                  onActive(role);
                  if (value !== title) onDraft(role, value);
                  setOpen(role);
                }}
              />
              {showSuggestions && <View style={s.suggestions}>
                <SearchResults query={search} onChoose={(result) => { onChoose(role, result, draft.trim()); setOpen(undefined); }} />
              </View>}
            </View>
            {endpoint && <Text style={[s.selected, { color: muted }]}>
              선택됨{endpoint.address ? ` · ${endpoint.address}` : ''}
            </Text>}
          </View>
        );
      })}
      <View style={[s.tools, { borderColor: theme.v('border'), backgroundColor: theme.v('raised', '#F7F9FC') }]}>
        <Text accessibilityLiveRegion="polite" style={[s.toolTarget, { color: accent }]}>{roleLabel} 선택 중</Text>
        <View style={s.savedRow}>
          <View accessibilityLabel="즐겨찾기"><RiderIcon name="star" size={16} color={muted} /></View>
          {favorites.length ? (
            <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
              style={s.grow} contentContainerStyle={s.chips}>
              {favorites.map((station) => {
                const selected = station.stationId === selectedStationId;
                return <Pressable key={station.stationId} accessibilityRole="button" accessibilityState={{ selected }}
                  onPress={() => chooseStation(station)} style={[s.chip, {
                    backgroundColor: selected ? theme.v('selected', '#EAF0F8') : theme.v('surface', '#FFFFFF'),
                    borderColor: selected ? SELECTED_BORDER : theme.v('line', '#CDD7E5'),
                  }]}>
                  <Text style={[s.text12, selected ? { color: theme.v('blue', '#203C60'), fontWeight: '700' } : { color: muted }]}>
                    {displayStationName(station.stationName)}
                  </Text>
                </Pressable>;
              })}
            </ScrollView>
          ) : <Text accessibilityLiveRegion="polite" style={[s.text12, s.favoritesEmpty, { color: muted }]}>
            {favoritesLoading ? '불러오는 중…' : favoritesError ? '즐겨찾기를 불러오지 못했어요' : '저장된 대여소가 없어요'}
          </Text>}
        </View>
        <View style={s.toolsActions}>
          <Pressable style={[s.toolAction, locating && s.disabled]} accessibilityRole="button" accessibilityState={{ disabled: locating }}
            disabled={locating} onPress={() => { setOpen(undefined); onLocate(active); }}>
            <RiderIcon name="locate" size={15} color={accent} />
            <Text style={[s.text12, { color: accent }]}>{locating ? '확인 중…' : '현재 위치'}</Text>
          </Pressable>
          <Pressable style={s.toolAction} accessibilityRole="button" onPress={() => { setOpen(undefined); onPick(active); }}>
            <RiderIcon name="pin" size={15} color={accent} />
            <Text style={[s.text12, { color: accent }]}>지도에서 선택</Text>
          </Pressable>
        </View>
        {locationAccuracy !== undefined && <Text accessibilityLiveRegion="polite" style={[s.notice, s.accuracyNotice, { color: warning }]}>
          위치 정확도 약 {distanceLabel(locationAccuracy)}{locationAccuracy > 100 && ' · 실제 위치와 다르면 장소를 검색해 주세요.'}
        </Text>}
      </View>
      {ROLES.map((role) => {
        const endpoint = endpoints[role];
        if (!endpoint?.stationId) return null;
        return <View key={role} style={[s.pinned, { backgroundColor: theme.v('selected', '#EDF3FA') }]}>
          <View style={s.pinnedText}>
            <Text style={[s.text12, { color: text }]}>{role === 'origin' ? '출발 대여소' : '도착 대여소'}</Text>
            <Text style={[s.pinnedName, { color: text }]}>{endpointTitle(endpoint)}</Text>
          </View>
          <Pressable accessibilityRole="button" style={s.unpin} onPress={() => onUnpin(role)}>
            <Text style={[s.text11, { color: accent }]}>자동 선택</Text>
          </Pressable>
        </View>;
      })}
      <View style={s.submit}>
        <SheetButton label={busy ? '이동 경로를 비교하고 있어요…' : route ? '수량 확인하고 다시 검색' : '따릉이 경로 찾기'}
          icon={busy ? 'refresh' : 'arrow'} iconSize={18} disabledOpacity={0.55}
          disabled={!endpoints.origin || !endpoints.destination || busy || locating}
          onPress={() => { setOpen(undefined); onSubmit(); }} />
      </View>
      {configured === false && <Text accessibilityLiveRegion="polite" style={[s.notice, { color: warning }]}>
        길찾기 연결을 준비하고 있어요. 장소와 대여소 조회는 계속 이용할 수 있어요.
      </Text>}
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[s.notice, { color: warning }]}>{error}</Text>}
      {!route && <View style={[s.nearby, { borderTopColor: theme.v('border') }]}>
        <Text accessibilityRole="header" style={[s.nearbyHeading, { color: text }]}>
          {endpoints[active] ? `${roleLabel} 주변 대여소` : '지도 주변 대여소'}
        </Text>
        <Text style={[s.nearbyNotice, { color: muted }]}>1km 이내 · 대여 가능한 곳부터 · 직선거리순</Text>
        {nearbyLoading ? <Text accessibilityLiveRegion="polite" style={[s.nearbyNotice, { color: muted }]}>주변 대여소를 찾고 있어요…</Text>
          : nearbyError ? <Text accessibilityLiveRegion="polite" style={[s.nearbyNotice, { color: muted }]}>
            대여소를 불러오지 못했어요.{' '}
            {onRetryNearby && <Text accessibilityRole="button" onPress={onRetryNearby} style={[s.retry, { color: accent }]}>다시 시도</Text>}
          </Text>
          : nearby.length ? <View style={s.stationList}>
            {nearby.map((station) => {
              const state = availability(station);
              const selected = station.stationId === selectedStationId;
              return <Pressable key={station.stationId} accessibilityRole="button" accessibilityState={{ selected }}
                onPress={() => chooseStation(station)} style={[s.nearStation, {
                  backgroundColor: selected ? theme.v('selected', '#EAF0F8') : theme.v('surface', '#FFFFFF'),
                  borderColor: selected ? SELECTED_BORDER : theme.v('line', '#DCE3ED'),
                }]}>
                <View style={s.nearStationText}>
                  <View style={STATION_NAME_STRUT}>
                    <Text style={[s.stationName, { color: text }]}>{displayStationName(station.stationName)}</Text>
                  </View>
                  <Text style={[s.stationDetail, { color: muted }]}>
                    {distanceLabel(station.distanceMeters)} · {AVAILABILITY_LABEL[state]}
                  </Text>
                </View>
                <View style={s.stock}>
                  <Text style={[s.stockCount, { color: accent }]}>
                    {state === 'unknown' ? '수량 미확인' : `${station.parkingBikeTotCnt}대`}
                  </Text>
                  <Text style={[s.stationDetail, s.alignEnd, { color: muted }]}>{roleLabel}로 선택</Text>
                </View>
              </Pressable>;
            })}
          </View> : <Text style={[s.nearbyNotice, { color: muted }]}>1km 이내에 대여소가 없어요. 다른 장소를 검색해 주세요.</Text>}
      </View>}
      {route && <View onLayout={({ nativeEvent }) => onResultLayout(
        panelTop.current + nativeEvent.layout.y + resultLeadingMargin(routes.length, Boolean(partial || inventoryError)))}>
        <RouteResult route={route} routes={routes} routeIndex={routeIndex} onRouteIndex={onRouteIndex}
          endpoints={endpoints} stations={routeStations} onStation={onInspectStation} partial={partial} inventoryError={inventoryError} />
      </View>}
    </View>
  );
}

const OPTIONS_MARGIN_TOP = 18;
const SUMMARY_MARGIN_TOP = 24;

/** `.route-result` has no padding, so its first child's top margin collapses outside it, where `scrollIntoView` aligns. */
function resultLeadingMargin(routeCount: number, notice: boolean) {
  if (routeCount > 1) return OPTIONS_MARGIN_TOP;
  return notice ? 0 : SUMMARY_MARGIN_TOP;
}

function RouteResult({ route, routes, routeIndex, onRouteIndex, endpoints, stations, onStation, partial, inventoryError }: {
  route: BikeRoute; routes: BikeRoute[]; routeIndex: number; onRouteIndex: (index: number) => void;
  endpoints: RoutePanelProps['endpoints'];
  stations?: Station[]; onStation: (station: Station) => void; partial?: boolean; inventoryError?: boolean;
}) {
  const theme = useRiderTheme();
  const text = theme.v('text');
  const muted = theme.v('muted', '#52657C');
  const warning = theme.v('warning', '#937B57');
  const legEndpoints = [
    endpointTitle(endpoints.origin),
    displayStationName(route.departureStation.stationName),
    displayStationName(route.arrivalStation.stationName),
    endpointTitle(endpoints.destination),
  ];
  return (
    <View>
      {routes.length > 1 && <View style={s.options} accessibilityLabel="경로 후보">
        {routes.map((candidate, index) => {
          const selected = routeIndex === index;
          return <Pressable key={candidate.routeId} accessibilityRole="button" accessibilityState={{ selected }}
            onPress={() => onRouteIndex(index)} style={[s.option, {
              borderColor: selected ? SELECTED_BORDER : theme.v('line', '#DCE3ED'),
              backgroundColor: selected ? theme.v('selected', '#EAF0F8') : theme.v('surface', '#FFFFFF'),
            }]}>
            <Text style={[s.optionHeading, { color: text }]}>
              {index ? `대안 ${index}` : '추천'} · {minutes(candidate.durationSeconds)}
            </Text>
            <Text style={[s.optionDetails, { color: muted }]}>
              {distanceLabel(candidate.distanceMeters)} · 도보 {distanceLabel(candidate.walkingDistanceMeters)}
            </Text>
            <Text style={[s.optionDetails, { color: muted }]}>
              {displayStationName(candidate.departureStation.stationName)} → {displayStationName(candidate.arrivalStation.stationName)}
            </Text>
          </Pressable>;
        })}
      </View>}
      {partial && <Text accessibilityLiveRegion="polite" style={[s.notice, { color: warning }]}>
        일부 대여소 조합은 경로 서비스 응답이 없어 비교하지 못했어요.
      </Text>}
      {inventoryError && <Text accessibilityLiveRegion="polite" style={[s.notice, { color: warning }]}>
        경로 대여·반납 대여소의 수량을 갱신하지 못했어요.
      </Text>}
      <View style={[s.summary, { backgroundColor: theme.v('selected', '#EDF3FA') }]}>
        {[{ label: '예상 이동 시간', value: minutes(route.durationSeconds) }, { label: '총 이동 거리', value: distanceLabel(route.distanceMeters) }]
          .map(({ label, value }) => <View key={label}>
            <Text style={[s.text11, { color: muted }]}>{label}</Text>
            <Text style={[s.summaryValue, { color: theme.v('blue', '#203C60') }]}>{value}</Text>
          </View>)}
      </View>
      <Text style={[s.routeNote, s.firstNote, { color: muted }]}>
        대여·반납 시간은 별도예요. 가까운 대여소 후보 중 이동 시간이 짧은 경로를 골랐어요.
      </Text>
      <View style={s.legs}>
        {route.legs.map((leg, index) => {
          const rental = index === 0;
          const station = index < 2 ? stations?.[index] ?? (rental ? route.departureStation : route.arrivalStation) : undefined;
          const bike = leg.mode === 'bicycle';
          const color = bike ? theme.v('teal', '#00758F') : theme.v('blue', '#2563A6');
          return <View key={index} style={[s.leg, bike && s.bikeLeg]}>
            {bike ? <View pointerEvents="none" style={s.bikeLine} /> : <View pointerEvents="none" style={s.walkLine}>
              {/* Clip to one edge so the dashed border uses equal widths on iOS. */}
              <View style={s.dashedBorder} />
            </View>}
            <View style={s.legHeading}>
              <RiderIcon name={bike ? 'bike' : 'walk'} size={21} color={color} />
              <Text style={[s.legTitle, { color }]}>{bike ? '자전거' : '도보'} {minutes(leg.durationSeconds)}</Text>
              <Text style={[s.legDistance, { color: muted }]}>{distanceLabel(leg.distanceMeters)}</Text>
            </View>
            <Text style={[s.legPath, { color: text }]}>{legEndpoints[index]} → {legEndpoints[index + 1]}</Text>
            {station && <Pressable accessibilityRole="button" onPress={() => onStation(station)}
              style={[s.station, { backgroundColor: theme.v('raised', '#F3F6FA') }]}>
              <View style={STATION_NAME_STRUT}>
                <Text style={[s.stationName, { color: text }]}>
                  {rental ? '대여' : '반납'} · {displayStationName(station.stationName)}
                </Text>
              </View>
              <Text style={[s.stationNote, { color: muted }]}>
                {rental ? rentalObservation(route) : '현장에서 반납 가능 여부를 확인해 주세요.'}
              </Text>
            </Pressable>}
            {!!leg.steps.length && <RouteSteps steps={leg.steps} />}
          </View>;
        })}
      </View>
      <Text style={[s.routeNote, s.lastNote, { color: muted }]}>
        수량은 이동 중 바뀔 수 있어요. 출발 전에 다시 확인해 주세요. 지도 경로의 예상 시간이며 현장 통행 표지를 우선해 주세요.
      </Text>
      {!!route.attribution && <Text style={[s.attribution, { color: muted }]}>{route.attribution}</Text>}
    </View>
  );
}

function rentalObservation({ departureStation, rentalAvailability }: BikeRoute): string {
  const note = rentalAvailability === 'AVAILABLE_AT_FETCH' ? ''
    : rentalAvailability === 'UNAVAILABLE_AT_FETCH' ? ' · 조회 시 대여 가능한 자전거 없음' : ' · 대여 가능 여부 미확인';
  return `조회 시 ${departureStation.parkingBikeTotCnt ?? '—'}대 · ${observationLabel(departureStation)}${note}`;
}

/** `<details class="route-steps">` with Chrome's disclosure marker and a decimal list. */
function RouteSteps({ steps }: { steps: RouteStep[] }) {
  const theme = useRiderTheme();
  const [expanded, setExpanded] = useState(false);
  const accent = theme.v('accentText');
  return <View style={s.steps}>
    <Pressable style={s.stepsSummary} accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
      <View style={s.stepsMarker}>
        <View style={expanded ? [s.triangleOpen, { borderTopColor: accent }] : [s.triangleClosed, { borderLeftColor: accent }]} />
      </View>
      <Text style={[s.stepText, { color: accent }]}>구간별 안내</Text>
    </Pressable>
    {expanded && <View style={s.stepList}>
      {steps.map((step, index) => <View key={index} style={s.stepItem}>
        <Text style={[s.stepText, s.stepNumber, { color: theme.v('text') }]}>{index + 1}.</Text>
        <Text style={[s.stepText, { color: theme.v('text') }]}>
          {step.instruction}{' '}
          <Text style={[s.stepDistance, { color: theme.v('muted', '#52657C') }]}>{distanceLabel(step.distanceMeters)}</Text>
        </Text>
      </View>)}
    </View>}
  </View>;
}

const s = StyleSheet.create({
  panel: { paddingHorizontal: 22, paddingVertical: 18 },
  text11: { fontSize: 11, lineHeight: lh(11) },
  text12: { fontSize: 12, lineHeight: lh(12) },
  headline: { fontSize: 21, lineHeight: lh(21), fontWeight: '700', letterSpacing: -0.7, marginTop: 8 },
  intro: { fontSize: 12, lineHeight: lh(12, 1.7), marginTop: 10 },
  endpoint: { marginTop: 16 },
  endpointExpanded: { zIndex: 2 },
  suggestions: { position: 'absolute', top: '100%', left: 0, right: 0 },
  label: { fontWeight: '700', fontSize: 13, lineHeight: lh(13), marginBottom: 8 },
  selected: { marginTop: 7, fontSize: 11, lineHeight: lh(11, 1.6) },
  tools: { padding: 12, marginTop: 14, borderWidth: 1, borderRadius: 10 },
  toolTarget: { fontSize: 11, lineHeight: lh(11), fontWeight: '600' },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  grow: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingHorizontal: 2 },
  chip: { borderWidth: 1, borderRadius: 8, minHeight: 32, paddingVertical: 5, paddingHorizontal: 9, justifyContent: 'center' },
  favoritesEmpty: { paddingVertical: 8 },
  toolsActions: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  toolAction: { flexDirection: 'row', gap: 5, alignItems: 'center', minHeight: 44, paddingVertical: 7 },
  disabled: { opacity: 0.5 },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 12, marginTop: 15 },
  pinnedText: { flexShrink: 1 },
  pinnedName: { marginTop: 5, fontSize: 12, lineHeight: lh(12, 1.5), fontWeight: '700' },
  unpin: { padding: 8 },
  submit: { marginTop: 22 },
  notice: { fontSize: 11, lineHeight: lh(11, 1.7), paddingVertical: 12 },
  accuracyNotice: { paddingBottom: 0 },
  nearby: { marginTop: 28, paddingTop: 20, borderTopWidth: 1 },
  nearbyHeading: { fontSize: 15, lineHeight: lh(15), fontWeight: '700' },
  nearbyNotice: { fontSize: 11, lineHeight: lh(11, 1.7), marginTop: 8, marginBottom: 12 },
  retry: { textDecorationLine: 'underline' },
  stationList: { gap: 8 },
  nearStation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 13 },
  nearStationText: { flexShrink: 1 },
  stationName: { fontSize: 12, lineHeight: lh(12, 1.6), fontWeight: '700' },
  stationDetail: { fontSize: 10, lineHeight: lh(10), marginTop: 4 },
  alignEnd: { textAlign: 'right' },
  stock: { flexShrink: 0, alignItems: 'flex-end' },
  stockCount: { fontSize: 14, lineHeight: lh(14), fontWeight: '700', textAlign: 'right' },
  options: { gap: 8, marginTop: OPTIONS_MARGIN_TOP },
  option: { gap: 3, borderWidth: 1, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 12 },
  optionHeading: { fontSize: 13, lineHeight: lh(13), fontWeight: '700' },
  optionDetails: { fontSize: 10, lineHeight: lh(10) },
  summary: { flexDirection: 'row', flexWrap: 'wrap', padding: 18, gap: 35, borderRadius: 12, marginTop: SUMMARY_MARGIN_TOP },
  summaryValue: { fontWeight: '700', fontSize: 24, lineHeight: lh(24), marginTop: 5 },
  routeNote: { fontSize: 11, lineHeight: lh(11, 1.8) },
  firstNote: { marginTop: 13 },
  lastNote: { marginBottom: 13 },
  // Collapsed margins: note 13 / list 16 / item 15.
  legs: { gap: 15, marginVertical: 16 },
  leg: { paddingLeft: 17, paddingTop: 8, paddingBottom: 16 },
  bikeLeg: { paddingLeft: 18 },
  bikeLine: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 4, backgroundColor: '#0087A8' },
  walkLine: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 3, overflow: 'hidden' },
  dashedBorder: { position: 'absolute', top: -3, bottom: -3, left: 0, width: 20, borderWidth: 3, borderStyle: 'dashed', borderColor: '#2563A6' },
  legHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legTitle: { fontSize: 14, lineHeight: lh(14), fontWeight: '700', flex: 1 },
  legDistance: { fontSize: 12, lineHeight: lh(12) },
  legPath: { fontSize: 12, lineHeight: lh(12, 1.8), marginTop: 10 },
  station: { borderRadius: 8, padding: 12, marginTop: 10 },
  stationNote: { fontSize: 11, lineHeight: lh(11, 1.7), marginTop: 4 },
  steps: { marginTop: 10 },
  stepsSummary: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  // Chrome's disclosure marker box at 12px.
  stepsMarker: { width: 12.7, height: lh(12, 1.8), justifyContent: 'center' },
  triangleClosed: { width: 0, height: 0, borderTopWidth: 3.3, borderBottomWidth: 3.3, borderLeftWidth: 5.7,
    borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  triangleOpen: { width: 0, height: 0, borderLeftWidth: 3.3, borderRightWidth: 3.3, borderTopWidth: 5.7,
    borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  stepText: { flexShrink: 1, fontSize: 12, lineHeight: lh(12, 1.8) },
  stepList: { paddingLeft: 19, marginVertical: 12, gap: 8 },
  stepItem: { flexDirection: 'row' },
  // The outside decimal marker ("1. ") ends at the item's start edge.
  stepNumber: { position: 'absolute', right: '100%', marginRight: 3.3, textAlign: 'right' },
  // <small> inherits the list's unitless 1.8 line height.
  stepDistance: { fontSize: 10, lineHeight: lh(10, 1.8) },
  attribution: { fontSize: 10, lineHeight: lh(10, 1.7) },
});
