import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Station } from '../../../entities/station/model/types';
import { FORECAST_HORIZONS } from '../../../features/forecast/api/forecastApi';
import type { Forecast, Place, RouteEndpointRole } from '../../../shared/rider-contract/types';
import type { RecentPlace } from '../../../shared/rider-contract/recentPlaceStorage';
import { displayStationName } from '../../../shared/rider-contract/stationName';
import {
  availability, AVAILABILITY_LABEL, distanceLabel, endpointActions, observationLabel, stationOutlook, type Availability,
} from '../../../shared/rider-contract/status';
import { InventoryComparison } from './InventoryComparison';
import { SearchMatchText } from './MapSearch';
import { StationForecast } from './StationForecast';
import { RiderIcon, type RiderIconName } from './MapChrome';
import { ACCENT, lh, strut, useRiderTheme, type RiderPalette } from './theme';

const RADII = [500, 1000, 1500, 3000];
const HORIZONS = [0, ...FORECAST_HORIZONS];
const horizonLabel = (minutes: number) => minutes ? `${minutes}분 후` : '지금';

/** `.primary-button`: the web's filled accent button. */
export function SheetButton({ label, onPress, disabled, icon, iconSize = 17, directions, hint, disabledOpacity = 0.5 }: {
  label: string; onPress: () => void; disabled?: boolean; icon?: RiderIconName; iconSize?: number; directions?: boolean;
  hint?: string | null; disabledOpacity?: number;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={hint ?? undefined} accessibilityState={{ disabled }}
      onPress={onPress} disabled={disabled}
      style={[s.primary, { opacity: disabled ? disabledOpacity : 1 }]}>
      {icon && <RiderIcon name={icon} size={iconSize} color="#FFFFFF" />}
      <Text style={[s.primaryLabel, directions && s.directionsLabel]}>{label}</Text>
    </Pressable>
  );
}

/** `.icon-button`: 36px (44px for the card star and detail actions on mobile). */
export function IconButton({ name, label, onPress, size = 18, color, disabled, large, selected }: {
  name: RiderIconName; label: string; onPress: () => void; size?: number; color?: string; disabled?: boolean;
  large?: boolean; selected?: boolean;
}) {
  const theme = useRiderTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={onPress} style={[s.iconButton, large && s.largeIconButton, disabled && { opacity: 0.5 }]}>
    <RiderIcon name={name} size={size} color={color ?? theme.v('muted', '#878D95')} />
  </Pressable>;
}

/** `.availability-tag` colors. */
function tagColors(theme: RiderPalette, state: Availability) {
  if (state === 'low') return { ink: theme.v('warning', '#B18535'), background: theme.v('warningSurface', '#FBF4E8') };
  if (state === 'empty') return { ink: theme.v('negative', '#BD6556'), background: theme.v('negativeSurface', '#F9EEEB') };
  if (state === 'unknown') return { ink: theme.v('muted', '#8E9196'), background: theme.v('raised', '#EFF0F2') };
  if (state === 'stale') return { ink: theme.v('muted', '#7D828A'), background: theme.v('raised', '#EFF0F2') };
  return { ink: theme.v('blue', '#395780'), background: theme.v('selected', '#EDF1F6') };
}

/** `.station-count` colors. */
function countColor(theme: RiderPalette, state: Availability) {
  if (state === 'low') return theme.v('warning', '#BD8C3A');
  if (state === 'empty') return theme.v('negative', '#BF6C58');
  if (state === 'unknown') return theme.v('muted', '#95999E');
  if (state === 'stale') return theme.v('muted', '#8A8F96');
  return theme.v('blue', '#284670');
}

/** `.detail-inventory` colors. */
function inventoryColors(theme: RiderPalette, state: Availability) {
  if (state === 'low') return { ink: theme.v('warning', '#B28639'), background: theme.v('warningSurface', '#FAF5EB') };
  if (state === 'empty') return { ink: theme.v('negative', '#B56D5A'), background: theme.v('negativeSurface', '#FBF0EC') };
  if (state === 'unknown' || state === 'stale') return { ink: theme.v('muted', '#8A9098'), background: theme.v('raised', '#EFF1F3') };
  return { ink: theme.v('blue', '#314D75'), background: theme.v('selected', '#ECF1F7') };
}

function InventoryTag({ state }: { state: Availability }) {
  const theme = useRiderTheme();
  const { ink, background } = tagColors(theme, state);
  const stale = state === 'stale';
  return <View style={[s.tag, { backgroundColor: background }, stale && [s.staleTag, { borderColor: ink }]]}>
    <View style={[s.tagDot, stale ? { borderColor: ink, borderWidth: 1 } : { backgroundColor: ink }]} />
    <Text style={[s.tagText, { color: ink }]}>{AVAILABILITY_LABEL[state]}</Text>
  </View>;
}

/** A plain-text eyebrow inside a 16px block: its line box is the block's strut (`.list-heading .eyebrow`, route planner). */
export function StrutEyebrow({ children, size }: { children: ReactNode; size: number }) {
  const theme = useRiderTheme();
  return <View style={strut(size)}>
    <Text style={[s.eyebrow, { fontSize: size, lineHeight: lh(size), color: theme.v('muted', '#8A9099') }]}>{children}</Text>
  </View>;
}

/** Native checkbox (13px, `accent-color`) as Chrome draws it. */
function Checkbox({ checked }: { checked: boolean }) {
  const theme = useRiderTheme();
  return <View style={[s.checkbox, checked
    ? { backgroundColor: theme.v('accentText'), borderColor: theme.v('accentText') }
    : { backgroundColor: theme.pick('#FFFFFF', '#3B3B3B'), borderColor: theme.pick('#767676', '#858585') }]}>
    {checked && <View style={[s.checkmark, { borderColor: theme.pick('#FFFFFF', '#000000') }]} />}
  </View>;
}

/** `.skeletons > div`: a 110° three-stop gradient that pulses between full and half opacity. */
function Skeleton() {
  const theme = useRiderTheme();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => {
      if (cancelled || reduced) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]));
      loop.start();
    });
    return () => { cancelled = true; loop?.stop(); };
  }, [pulse]);
  const [edge, middle] = theme.dark ? [[0x39, 0x39, 0x3E], [0x49, 0x49, 0x4F]] : [[0xED, 0xF0, 0xF4], [0xF9, 0xFA, 0xFC]];
  const bands = 16;
  return <Animated.View style={[s.skeleton, { opacity: pulse }]}>
    {Array.from({ length: bands }, (_, index) => {
      const t = 1 - Math.abs((index + 0.5) / bands * 2 - 1);
      const [r, g, b] = edge.map((value, channel) => Math.round(value + (middle[channel] - value) * t));
      return <View key={index} style={[s.skeletonBand, { backgroundColor: `rgb(${r},${g},${b})` }]} />;
    })}
  </Animated.View>;
}

/** Chrome's `<select>` opens a native single-choice dialog on Android. */
function SelectDialog({ visible, title, options, value, onChoose, onClose }: {
  visible: boolean; title: string; options: number[]; value: number; onChoose: (value: number) => void; onClose: () => void;
}) {
  const theme = useRiderTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.dialogBackdrop}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={`${title} 닫기`} onPress={onClose} />
      <View accessibilityViewIsModal accessibilityLabel={title} style={[s.dialog, { backgroundColor: theme.v('surface', '#FFFFFF') }]}>
        {options.map((option) => {
          const selected = option === value;
          return <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            onPress={() => onChoose(option)} style={s.dialogOption}>
            <View style={[s.radio, { borderColor: selected ? theme.v('accentText') : theme.v('muted', '#68788F') }]}>
              {selected && <View style={[s.radioDot, { backgroundColor: theme.v('accentText') }]} />}
            </View>
            <Text style={[s.dialogText, { color: theme.v('text') }]}>{horizonLabel(option)}</Text>
          </Pressable>;
        })}
      </View>
    </View>
  </Modal>;
}

function StationRow({ station, now, saved, term, forecastMinutes, predictedCount, onSelect, onSave }: {
  station: Station; now: number; saved: boolean; term: string; onSelect: () => void; onSave: () => void;
  forecastMinutes: number; predictedCount: number | null;
}) {
  const theme = useRiderTheme();
  const state = availability(station, now);
  const muted = theme.v('muted', '#52657C');
  const count = state === 'unknown' ? '—' : station.parkingBikeTotCnt;
  const name = displayStationName(station.stationName);
  const ink = countColor(theme, state);
  return (
    <View style={[s.stationCard, { borderColor: theme.v('line', '#E2E6EB'), backgroundColor: theme.v('surface', '#FFFFFF') }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} 상세 보기`} onPress={onSelect} style={s.stationSelect}>
        <View style={[s.row, s.stationHeader]}>
          <InventoryTag state={state} />
          <Text style={[s.small10, { color: muted }]}>{distanceLabel(station.distanceMeters)}</Text>
        </View>
        <View style={[s.row, s.stationTitle]}>
          <Text style={[s.stationName, { color: theme.v('text') }]}><SearchMatchText name={name} term={term} /></Text>
          <View style={[s.countRow, state === 'stale' && { opacity: 0.75 }]}>
            <Text style={[s.stationCount, { color: ink }]}>{count}</Text>
            <Text style={[s.stationUnit, { color: ink }]}>대</Text>
          </View>
        </View>
        {forecastMinutes > 0 && <Text style={[s.stationParagraph, { color: muted }]}>
          {forecastMinutes}분 후 예상 · {predictedCount === null ? '예측 정보 없음' : `약 ${predictedCount}대`}{' '}
          <Text style={s.smaller}>(위 수량은 현재 기준)</Text>
        </Text>}
        <Text style={[s.stationParagraph, { color: muted }]}>{station.address || '주소 정보 없음'}</Text>
        <View style={[s.row, s.stationFooter, { borderTopColor: theme.v('line', '#E9ECF0') }]}>
          <View style={s.inline}>
            <RiderIcon name="clock" size={12} color={muted} />
            <Text style={[s.small9, { color: muted }]}>{observationLabel(station, now)}</Text>
          </View>
          <View style={s.inline}>
            <Text style={[s.small9, { color: muted }]}>거치대 {station.rackTotCnt ?? '—'}개</Text>
            <RiderIcon name="chevron" size={14} color={muted} />
          </View>
        </View>
      </Pressable>
      <View style={s.cardStar}>
        <IconButton name={saved ? 'star-saved' : 'star'} label={`${name} ${saved ? '즐겨찾기 해제' : '즐겨찾기 추가'}`}
          onPress={onSave} size={19} large selected={saved} />
      </View>
    </View>
  );
}

function ShortcutChip({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) {
  const theme = useRiderTheme();
  return <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress}
    style={[s.chip, { backgroundColor: theme.v('raised', '#F0F3F6') }]}>
    <Text numberOfLines={1} style={[s.chipText, { color: theme.v('muted', '#656F7C') }]}>{label}</Text>
  </Pressable>;
}

export function ListPanel({
  favorites, sample, title, rows, radius, changeRadius, filter, changeFilter, forecast, skeleton, refresh, now,
  favoriteIds, missingFavorites, select, toggleFavorite, subway, subwayMessage, chooseSubway, reliableLocation, recent, onRecent, clearRecent,
  searched, empty, notice, errorNotice, footer, selectedPlace, choosePlaceEndpoint, nearbyLimit,
  moreLabel, showMore,
}: {
  favorites: boolean; sample: boolean; title: string; rows: Station[]; radius: number; changeRadius: (radius: number) => void;
  filter: boolean; changeFilter: () => void; skeleton: boolean; refresh: () => void; now: number;
  forecast: { minutes: number; change: (value: number) => void; effectiveMinutes: number; notice?: string; forecastMap: ReadonlyMap<string, Forecast> };
  favoriteIds: string[]; missingFavorites: string[]; select: (station: Station) => void; toggleFavorite: (id: string) => void;
  subway: Place[]; subwayMessage?: string; chooseSubway: (place: Place) => void; reliableLocation: boolean;
  recent: RecentPlace[]; onRecent: (query: string) => void; clearRecent: () => void; searched: string;
  empty: boolean; notice?: ReactNode; errorNotice?: ReactNode; footer?: ReactNode; selectedPlace?: Place; nearbyLimit: number | null;
  choosePlaceEndpoint?: (role: RouteEndpointRole) => void;
  moreLabel?: string; showMore: () => void;
}) {
  const theme = useRiderTheme();
  const [horizons, setHorizons] = useState(false);
  const [legend, setLegend] = useState(false);
  const text = theme.v('text');
  const shortcutLabel = [s.shortcutLabel, { color: theme.v('muted', '#8F949A') }];
  const legendColor = theme.v('muted', '#68788F');
  return (
    <View style={s.list}>
      {selectedPlace && <View style={[s.searchedPlace, { borderColor: theme.v('line', '#D8E1ED'), backgroundColor: theme.v('raised', '#F6F8FB') }]}>
        <Text style={[s.eyebrow, s.placeEyebrow, { color: theme.v('muted', '#8A9099') }]}>선택한 장소</Text>
        <Text style={[s.placeName, { color: text }]}>{selectedPlace.name}</Text>
        <View style={s.placeAddress}>
          {!!selectedPlace.address && <Text style={[s.placeAddressText, { color: theme.v('muted', '#68788F') }]}>{selectedPlace.address}</Text>}
        </View>
        <View style={s.twoColumns}>
          <View style={s.column}><SheetButton label="출발지로" onPress={() => choosePlaceEndpoint?.('origin')} /></View>
          <View style={s.column}><SheetButton label="도착지로" onPress={() => choosePlaceEndpoint?.('destination')} /></View>
        </View>
      </View>}
      <View style={s.row}>
        <View style={s.column}>
          <StrutEyebrow size={8}>{searched ? '검색 결과' : favorites ? '나만의 자전거 정류장' : 'NEARBY STATIONS'}</StrutEyebrow>
          <View style={s.headingRow}>
            <Text numberOfLines={1} style={[s.heading, { color: text }]} accessibilityRole="header">{title}</Text>
            <View style={[s.headingCount, { backgroundColor: theme.v('raised', '#E9EEF4') }]}>
              <Text style={[s.headingCountText, { color: theme.v('muted', '#586980') }]}>{rows.length}</Text>
            </View>
          </View>
        </View>
        <IconButton name="refresh" label="대여소 새로고침" onPress={refresh} />
      </View>
      {!favorites && !searched && <View style={s.radii} accessibilityLabel="검색 반경">
        {RADII.map((value) => {
          const active = radius === value;
          return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: active }}
            onPress={() => changeRadius(value)} style={[s.radius, {
              backgroundColor: active ? theme.v('selected', '#EBEFF5') : 'transparent',
              borderColor: active ? '#96A7BF' : theme.v('line', '#E0E4E9'),
            }]}>
            <Text style={[s.radiusText, active
              ? { fontWeight: '700', color: theme.v('blue', '#394F6F') }
              : { color: theme.v('muted', '#828890') }]}>
              {value < 1000 ? `${value}m` : `${value / 1000}km`}
            </Text>
          </Pressable>;
        })}
      </View>}
      <View style={s.forecast}>
        <View style={s.forecastRow}>
          <Text style={[s.text13, { color: text }]}>대여 예정 시간</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`대여 예정 시간 ${horizonLabel(forecast.minutes)}`}
            accessibilityState={{ expanded: horizons }} onPress={() => setHorizons(true)}
            style={[s.select, { borderColor: theme.v('line', '#D7DCE3'), backgroundColor: theme.v('surface', '#FFFFFF') }]}>
            <Text numberOfLines={1} style={[s.text13, { color: text }]}>{horizonLabel(forecast.minutes)}</Text>
            <View style={s.selectArrow}><RiderIcon name="chevron-down" size={12} color={theme.pick('#203C60', '#8FBFFF')} /></View>
          </Pressable>
        </View>
        {forecast.notice && <Text accessibilityLiveRegion="polite" style={[s.forecastNotice, { color: theme.v('muted', '#68788F') }]}>
          {forecast.notice}
        </Text>}
      </View>
      <SelectDialog visible={horizons} title="대여 예정 시간" options={HORIZONS} value={forecast.minutes}
        onChoose={(minute) => { forecast.change(minute); setHorizons(false); }} onClose={() => setHorizons(false)} />
      <View style={s.mapInfo}>
        <View style={s.shortcuts}>
          {!!recent.length && <View style={s.shortcutRow}>
            <Text style={shortcutLabel}>최근 장소</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
              style={s.recentItems} contentContainerStyle={s.chips}>
              {recent.slice(0, 2).map(({ query }) => <ShortcutChip key={query} label={query} onPress={() => onRecent(query)} />)}
            </ScrollView>
            <IconButton name="close" label="최근 장소 지우기" size={12} large color={theme.v('muted', '#656F7C')} onPress={clearRecent} />
          </View>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            contentContainerStyle={[s.shortcutRow, s.chips]}>
            <Text style={shortcutLabel}>{reliableLocation ? '내 주변역' : '지도 주변역'}</Text>
            {subway.map((item, i) => <ShortcutChip key={`${item.name}:${i}`} label={item.name} hint={item.address} onPress={() => chooseSubway(item)} />)}
            {!!subwayMessage && <Text style={shortcutLabel} accessibilityLiveRegion="polite">{subwayMessage}</Text>}
          </ScrollView>
        </View>
        <Pressable style={s.summary} accessibilityRole="button" accessibilityState={{ expanded: legend }} onPress={() => setLegend((show) => !show)}>
          <View style={s.marker}>
            <View style={[legend ? s.triangleOpen : s.triangleClosed, legend
              ? { borderTopColor: legendColor } : { borderLeftColor: legendColor }]} />
          </View>
          <Text style={[s.legendText, { color: legendColor }]}>지도 수량 표시 안내</Text>
        </Pressable>
        {legend && <Text style={[s.legendCopy, { color: legendColor }]}>
          파랑 4대 이상 · 노랑 1–3대 · 빨강 0대 · 회색 점선 갱신 지연(대여 가능 여부 미확인) · 회색 정보 없음
        </Text>}
      </View>
      <View style={[s.row, s.filters]}>
        <Text style={[s.filterText, { color: theme.v('muted', '#52657C') }]}>
          {favorites && !searched ? '이 기기에 저장돼요' : !searched && nearbyLimit !== null
            ? `대여 가능 우선 · ${nearbyLimit}곳 · 그룹 내 거리순` : '대여 가능 → 0대 → 정보 없음 · 그룹 내 거리순'}
        </Text>
        <Pressable style={s.filterLabel} accessibilityRole="checkbox" accessibilityState={{ checked: filter }} onPress={changeFilter}>
          <Checkbox checked={filter} />
          <Text style={[s.filterText, { color: theme.v('muted', '#656D78') }]}>{forecast.effectiveMinutes > 0 ? '예상 대여 가능만' : '대여 가능만'}</Text>
        </Pressable>
      </View>
      {sample && <View style={[s.sampleNotice, { backgroundColor: theme.v('warningSurface', '#FAF6EB') }]}>
        <RiderIcon name="info" size={15} color={theme.v('warning', '#8A7955')} />
        <Text style={[s.sampleText, { color: theme.v('warning', '#8A7955') }]}>샘플 모드 · 표시 수량은 실제 데이터가 아니에요.</Text>
      </View>}
      {notice}
      {skeleton && <View accessibilityLabel="대여소 불러오는 중" accessibilityLiveRegion="polite">
        {[1, 2, 3].map((key) => <Skeleton key={key} />)}
      </View>}
      {errorNotice}
      {rows.map((station) => <StationRow key={station.stationId} station={station} now={now}
        term={searched}
        forecastMinutes={forecast.effectiveMinutes}
        predictedCount={stationOutlook(station, forecast.forecastMap.get(station.stationId), forecast.effectiveMinutes, now).count}
        saved={favoriteIds.includes(station.stationId)} onSelect={() => select(station)}
        onSave={() => toggleFavorite(station.stationId)} />)}
      {moreLabel && <Pressable accessibilityRole="button" onPress={showMore}
        style={[s.showMore, { borderColor: theme.v('border'), backgroundColor: theme.v('selected', '#F0F6FF') }]}>
        <Text style={[s.text12, { color: theme.v('accentText') }]}>{moreLabel}</Text>
      </Pressable>}
      {empty && <View style={s.empty}>
        <RiderIcon name={favorites ? 'star' : 'bike'} color={theme.v('muted', '#9BA3AE')} size={35} />
        <Text style={[s.emptyTitle, { color: theme.v('muted', '#677485') }]}>
          {favorites && !searched ? '자주 가는 대여소를 저장해 보세요' : '조건에 맞는 대여소가 없어요'}
        </Text>
        <Text style={[s.emptyCopy, { color: theme.v('muted', '#9BA3AE') }]}>
          {favorites ? '대여소 옆 별을 누르면 여기에 모아볼 수 있어요.' : '검색 반경을 넓히거나 다른 장소를 찾아보세요.'}
        </Text>
      </View>}
      {missingFavorites.map((id) => <View key={id} style={[s.row, s.missingFavorite]}>
        <Text style={[s.text11, { color: text }]}>{id} · 대여소 정보 없음</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${id} 저장 해제`} onPress={() => toggleFavorite(id)}>
          <Text style={[s.text11, { color: theme.v('accentText') }]}>저장 해제</Text>
        </Pressable>
      </View>)}
      <View style={s.listFootnote}>
        <RiderIcon name="refresh" color={theme.v('muted', '#9FA4AB')} size={12} />
        <Text style={[s.small9, { color: theme.v('muted', '#9FA4AB') }]}>화면을 보고 있는 동안 1분마다 수량을 확인해요</Text>
      </View>
      {footer}
    </View>
  );
}

export function StationPanel({ station, now, sample, modeUnknown, retryMode, saved, onSave, onClose, onEndpoint, detailNotice }: {
  station: Station; now: number; sample: boolean; modeUnknown: boolean; retryMode?: () => void;
  saved: boolean; onSave: () => void; onClose: () => void;
  onEndpoint: (role: RouteEndpointRole) => void; detailNotice?: string;
}) {
  const theme = useRiderTheme();
  const state: Availability = modeUnknown ? 'unknown' : availability(station, now);
  const { ink, background } = inventoryColors(theme, state);
  // Later detail rules override the shared #52657c muted group in the web stylesheet.
  const factMuted = theme.v('muted', '#8F96A0');
  const metaMuted = theme.v('muted', '#969CA5');
  const blockWhileUnknown = { disabled: true, reason: '데이터 모드를 확인한 뒤 길찾기를 이용해 주세요.' };
  const actions = modeUnknown ? { departure: blockWhileUnknown, arrival: blockWhileUnknown } : endpointActions(station, sample, now);
  const sharedReason = !!actions.departure.reason && actions.departure.reason === actions.arrival.reason;
  const count = state === 'unknown' ? '—' : station.parkingBikeTotCnt;
  const notes = theme.v('muted', '#6F7782');
  return (
    <View style={s.detail}>
      <View style={[s.row, s.detailTop]}>
        <Text style={[s.eyebrow, s.detailEyebrow, { color: theme.v('muted', '#8A9099') }]}>선택한 대여소</Text>
        <View style={s.detailIcons}>
          <IconButton name={saved ? 'star-saved' : 'star'} label={saved ? '즐겨찾기 해제' : '즐겨찾기 추가'}
            onPress={onSave} size={20} large selected={saved} />
          <IconButton name="close" label="대여소 상세 닫기" onPress={onClose} size={20} large />
        </View>
      </View>
      <Text accessibilityRole="header" textBreakStrategy="balanced" style={[s.stationTitleText, { color: theme.v('text') }]}>
        {displayStationName(station.stationName)}
      </Text>
      <Text style={[s.address, { color: factMuted }]}>{station.address || '주소 정보 없음'}</Text>
      <View style={[s.inventory, { backgroundColor: background }, state === 'stale' && [s.staleInventory, { borderColor: ink }]]}>
        <View>
          <View style={strut(10)}>
            <Text style={[s.small10, { color: ink }]}>{modeUnknown ? '대여 수량의 데이터 모드 확인 중'
              : sample ? '샘플 대여 수량 · 실제 데이터 아님' : '지금 대여 가능한 자전거'}</Text>
          </View>
          <View style={[s.inventoryCount, state === 'stale' && { opacity: 0.75 }]}>
            <Text style={[s.inventoryNumber, { color: ink }]}>{count}</Text>
            <Text style={[s.inventoryUnit, { color: ink }]}>{state === 'unknown' ? '정보 없음' : '대'}</Text>
          </View>
        </View>
        <View style={{ opacity: 0.55 }}><RiderIcon name="bike" size={38} color={ink} /></View>
      </View>
      <View style={[s.row, s.detailMeta]}>
        {!modeUnknown && <>
          <InventoryTag state={state} />
          <View style={s.inline}><RiderIcon name="clock" size={13} color={metaMuted} />
            <Text style={[s.small9, { color: metaMuted }]}>{observationLabel(station, now)}</Text>
          </View>
        </>}
        {retryMode && <Pressable accessibilityRole="button" onPress={retryMode}>
          <Text accessibilityLiveRegion="polite" style={[s.endpointNote, { color: theme.v('accentText') }]}>
            데이터 모드를 확인하지 못했어요. 다시 시도
          </Text>
        </Pressable>}
      </View>
      <View style={[s.facts, { borderBottomColor: theme.v('border') }]}>
        <View style={s.fact}>
          <RiderIcon name="walk" color={factMuted} />
          <View>
            <Text style={[s.small9, { color: factMuted }]}>검색 위치에서</Text>
            <Text style={[s.factValue, { color: theme.v('text', '#4E5968') }]}>{distanceLabel(station.distanceMeters)}{' '}
              <Text style={[s.factUnit, { color: theme.v('muted', '#9199A3') }]}>직선거리</Text>
            </Text>
          </View>
        </View>
        <View style={s.fact}>
          <RiderIcon name="bike" color={factMuted} />
          <View>
            <Text style={[s.small9, { color: factMuted }]}>거치대</Text>
            <Text style={[s.factValue, { color: theme.v('text', '#4E5968') }]}>{station.rackTotCnt ?? '—'}개</Text>
          </View>
        </View>
      </View>
      <InventoryComparison station={station} sample={sample} modeUnknown={modeUnknown} />
      {!sample && !modeUnknown && <StationForecast stationId={station.stationId} now={now} />}
      <View style={[s.twoColumns, s.directions]}>
        <View style={s.column}><SheetButton label="출발지" directions disabled={actions.departure.disabled}
          hint={actions.departure.reason} onPress={() => onEndpoint('origin')} /></View>
        <View style={s.column}><SheetButton label="도착지" directions disabled={actions.arrival.disabled}
          hint={actions.arrival.reason} onPress={() => onEndpoint('destination')} /></View>
      </View>
      {(actions.departure.reason || actions.arrival.reason || detailNotice) && <View style={s.endpointNotes} accessibilityLiveRegion="polite">
        {sharedReason ? <Text style={[s.endpointNote, { color: notes }]}>{actions.departure.reason}</Text> : <>
          {actions.departure.reason && <Text style={[s.endpointNote, { color: notes }]}>출발: {actions.departure.reason}</Text>}
          {actions.arrival.reason && <Text style={[s.endpointNote, { color: notes }]}>도착: {actions.arrival.reason}</Text>}
        </>}
        {detailNotice && <Text style={[s.endpointNote, { color: notes }]}>{detailNotice}</Text>}
      </View>}
    </View>
  );
}

const s = StyleSheet.create({
  list: { paddingTop: 7, paddingHorizontal: 20, paddingBottom: 24 },
  detail: { paddingTop: 5, paddingHorizontal: 22, paddingBottom: 28 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  column: { flex: 1 },
  twoColumns: { flexDirection: 'row', gap: 8 },
  text11: { fontSize: 11, lineHeight: lh(11) },
  text12: { fontSize: 12, lineHeight: lh(12) },
  text13: { fontSize: 13, lineHeight: lh(13) },
  small9: { fontSize: 9, lineHeight: lh(9) },
  small10: { fontSize: 10, lineHeight: lh(10) },
  eyebrow: { fontWeight: '600', letterSpacing: 1.2, includeFontPadding: false },
  detailEyebrow: { fontSize: 10, lineHeight: lh(10) },
  placeEyebrow: { fontSize: 10, lineHeight: lh(10), marginBottom: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 4 },
  heading: { fontSize: 20, lineHeight: lh(20), letterSpacing: -0.8, fontWeight: '700', flexShrink: 1, includeFontPadding: false },
  headingCount: { borderRadius: 6, paddingVertical: 4, paddingHorizontal: 7 },
  headingCountText: { fontSize: 12, lineHeight: lh(12), fontWeight: '700' },
  iconButton: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  largeIconButton: { width: 44, height: 44 },
  radii: { flexDirection: 'row', gap: 6, marginTop: 15 },
  radius: { flex: 1, minHeight: 36, paddingVertical: 8, paddingHorizontal: 16, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  radiusText: { fontSize: 11, lineHeight: lh(11) },
  forecast: { marginTop: 20, marginBottom: 18 },
  forecastRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  select: { minWidth: 132, minHeight: 34, paddingVertical: 6, paddingLeft: 12, paddingRight: 34, borderWidth: 1, borderRadius: 8, justifyContent: 'center' },
  selectArrow: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  forecastNotice: { fontSize: 13, lineHeight: lh(13, 1.5) },
  dialogBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#00000066', padding: 24 },
  dialog: { width: '100%', maxWidth: 312, borderRadius: 8, paddingVertical: 8, elevation: 24,
    shadowColor: '#000000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  dialogOption: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 20 },
  dialogText: { fontSize: 16, lineHeight: lh(16) },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  mapInfo: { marginBottom: 16 },
  shortcuts: { gap: 5, marginBottom: 12 },
  shortcutRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shortcutLabel: { fontSize: 10, lineHeight: lh(10), flexShrink: 0 },
  recentItems: { flex: 1, minWidth: 0 },
  chips: { gap: 6, alignItems: 'center' },
  chip: { borderRadius: 5, paddingVertical: 5, paddingHorizontal: 8, maxWidth: 150 },
  chipText: { fontSize: 10, lineHeight: lh(10) },
  summary: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, alignSelf: 'flex-start' },
  // Chrome's disclosure marker: a small triangle in an 11.64px-wide marker box at 11px.
  marker: { width: 11.64, height: lh(11), justifyContent: 'center' },
  triangleClosed: { width: 0, height: 0, borderTopWidth: 3, borderBottomWidth: 3, borderLeftWidth: 5.2,
    borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  triangleOpen: { width: 0, height: 0, borderLeftWidth: 3, borderRightWidth: 3, borderTopWidth: 5.2,
    borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  legendText: { fontSize: 11, lineHeight: lh(11) },
  legendCopy: { fontSize: 11, lineHeight: lh(11, 1.6), marginVertical: 4 },
  filters: { gap: 6, marginBottom: 10 },
  filterText: { flexShrink: 1, fontSize: 10, lineHeight: lh(10) },
  filterLabel: { minHeight: 34, flexDirection: 'row', gap: 3, alignItems: 'center' },
  checkbox: { width: 13, height: 13, marginTop: 3, marginRight: 3, marginBottom: 3, marginLeft: 4, borderWidth: 1, borderRadius: 2,
    alignItems: 'center', justifyContent: 'center' },
  checkmark: { width: 4, height: 7.5, marginTop: -1.5, borderRightWidth: 1.8, borderBottomWidth: 1.8, transform: [{ rotate: '45deg' }] },
  sampleNotice: { flexDirection: 'row', gap: 5, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 7, marginBottom: 12 },
  sampleText: { flexShrink: 1, fontSize: 9, lineHeight: lh(9, 1.5) },
  stationCard: { borderWidth: 1, borderRadius: 12, marginBottom: 12 },
  stationSelect: { padding: 16 },
  stationHeader: { paddingRight: 31 },
  stationTitle: { marginTop: 11, gap: 10 },
  stationName: { flexShrink: 1, fontSize: 14, lineHeight: lh(14, 1.45), letterSpacing: -0.5, fontWeight: '700', includeFontPadding: false },
  countRow: { flexDirection: 'row', alignItems: 'baseline' },
  stationCount: { fontSize: 26, lineHeight: lh(26), fontWeight: '700', includeFontPadding: false },
  stationUnit: { fontSize: 10, lineHeight: lh(10), marginLeft: 4, includeFontPadding: false },
  stationParagraph: { fontSize: 10, lineHeight: lh(10, 1.6), marginTop: 5, includeFontPadding: false },
  // <small> inherits the paragraph's unitless 1.6 line height.
  smaller: { fontSize: 8.33, lineHeight: lh(8.33, 1.6) },
  stationFooter: { borderTopWidth: 1, marginTop: 14, paddingTop: 11 },
  cardStar: { position: 'absolute', top: 5, right: 3 },
  tag: { paddingVertical: 4, paddingHorizontal: 6, gap: 5, borderRadius: 5, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  staleTag: { paddingVertical: 3, paddingHorizontal: 5, borderWidth: 1, borderStyle: 'dashed' },
  tagDot: { width: 5, height: 5, borderRadius: 2.5 },
  tagText: { fontSize: 10, lineHeight: lh(10), fontWeight: '600', includeFontPadding: false },
  empty: { paddingVertical: 35, paddingHorizontal: 6, alignItems: 'center' },
  emptyTitle: { fontSize: 13, lineHeight: lh(13), marginTop: 16, marginBottom: 9, fontWeight: '500', textAlign: 'center' },
  emptyCopy: { fontSize: 10, lineHeight: lh(10, 1.7), textAlign: 'center' },
  skeleton: { height: 145, borderRadius: 12, marginBottom: 12, overflow: 'hidden', flexDirection: 'row' },
  skeletonBand: { flex: 1 },
  missingFavorite: { paddingVertical: 16 },
  listFootnote: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  showMore: { borderWidth: 1, borderRadius: 10, padding: 14, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  searchedPlace: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 24 },
  placeName: { fontSize: 16, lineHeight: lh(16), fontWeight: '700' },
  placeAddress: { marginTop: 6, marginBottom: 12 },
  placeAddressText: { fontSize: 12, lineHeight: lh(12) },
  detailTop: { marginBottom: 8 },
  detailIcons: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  stationTitleText: { fontSize: 22, lineHeight: lh(22, 1.5), letterSpacing: -0.6, fontWeight: '700', includeFontPadding: false },
  address: { marginTop: 6, fontSize: 10, lineHeight: lh(10, 1.6) },
  inventory: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 11, padding: 17, marginTop: 16 },
  staleInventory: { padding: 16, borderWidth: 1, borderStyle: 'dashed' },
  inventoryCount: { flexDirection: 'row', alignItems: 'baseline', marginTop: 6 },
  inventoryNumber: { fontSize: 43, lineHeight: lh(43, 1.3), fontWeight: '700', includeFontPadding: false },
  inventoryUnit: { fontSize: 12, lineHeight: lh(12), marginLeft: 6, includeFontPadding: false },
  detailMeta: { marginTop: 11 },
  facts: { flexDirection: 'row', gap: 25, paddingVertical: 17, marginBottom: 16, borderBottomWidth: 1 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  factValue: { fontSize: 13, lineHeight: lh(13), fontWeight: '700', marginTop: 4 },
  factUnit: { fontSize: 8, lineHeight: lh(8), fontWeight: '400' },
  directions: { marginTop: 20 },
  endpointNotes: { marginTop: 8 },
  endpointNote: { fontSize: 11, lineHeight: lh(11, 1.6) },
  primary: { backgroundColor: ACCENT, minHeight: 48, borderRadius: 9, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 15, gap: 9 },
  primaryLabel: { color: '#FFFFFF', fontWeight: '600', fontSize: 12, lineHeight: lh(12), textAlign: 'center' },
  directionsLabel: { fontSize: 14, lineHeight: 18 },
});
