import { type ReactNode, useMemo, useRef } from 'react';
import { Image, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { HEADER_HEIGHT, type SheetLevel } from './geometry';
import { lh, useRiderTheme } from './theme';

export type ViewMode = 'nearby' | 'route' | 'favorites';

// Fixed widths keep the compact (≤380px) tab row identical to the web, whose button widths follow its text metrics.
const MODES: { key: ViewMode; label: string; compactWidth: number }[] = [
  { key: 'nearby', label: '주변 대여소', compactWidth: 66 },
  { key: 'route', label: '길찾기', compactWidth: 41 },
  { key: 'favorites', label: '즐겨찾기', compactWidth: 70 },
];

export type RiderIconName = 'search' | 'arrow' | 'moon' | 'sun' | 'locate' | 'plus' | 'minus'
  | 'refresh' | 'chevron' | 'chevron-down' | 'star' | 'star-saved' | 'close' | 'bike' | 'pin' | 'clock' | 'walk' | 'info' | 'spark';

const icons: Record<RiderIconName, number> = {
  search: require('../../../../assets/web-ui/search.png'),
  arrow: require('../../../../assets/web-ui/arrow.png'),
  moon: require('../../../../assets/web-ui/moon.png'),
  sun: require('../../../../assets/web-ui/sun.png'),
  locate: require('../../../../assets/web-ui/locate.png'),
  plus: require('../../../../assets/web-ui/plus.png'),
  minus: require('../../../../assets/web-ui/minus.png'),
  refresh: require('../../../../assets/web-ui/refresh.png'),
  chevron: require('../../../../assets/web-ui/chevron.png'),
  'chevron-down': require('../../../../assets/web-ui/chevron-down.png'),
  star: require('../../../../assets/web-ui/star.png'),
  'star-saved': require('../../../../assets/web-ui/star-saved.png'),
  close: require('../../../../assets/web-ui/close.png'),
  bike: require('../../../../assets/web-ui/bike.png'),
  pin: require('../../../../assets/web-ui/pin.png'),
  clock: require('../../../../assets/web-ui/clock.png'),
  walk: require('../../../../assets/web-ui/walk.png'),
  info: require('../../../../assets/web-ui/info.png'),
  spark: require('../../../features/forecast/assets/spark.png'),
};
const savedStarDark = require('../../../../assets/web-ui/star-saved-dark.png');

/** The web's stroke icons (24px viewBox, stroke 1.7). `color` follows CSS `currentColor`. */
export function RiderIcon({ name, color, size = 20 }: { name: RiderIconName; color?: string; size?: number }) {
  const theme = useRiderTheme();
  const saved = name === 'star-saved';
  const source = saved && theme.dark ? savedStarDark : icons[name];
  return <Image accessible={false} source={source} fadeDuration={0}
    style={{ width: size, height: size, tintColor: saved ? undefined : color ?? theme.v('text') }} />;
}

export function MapHeader({ view, onView, favorites, dark, onTheme }: {
  view: ViewMode; onView: (view: ViewMode) => void; favorites: number; dark: boolean; onTheme: () => void;
}) {
  const theme = useRiderTheme();
  const compact = useWindowDimensions().width <= 380;
  const fontSize = compact ? 11 : 12;
  return (
    <View style={[styles.header, { backgroundColor: theme.v('surface', '#FFFFFF'), borderBottomColor: theme.v('border') }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="따릉라이더 홈" onPress={() => onView('nearby')}>
        <Image source={dark ? require('../../../../assets/web-ui/brand-symbol-dark.png') : require('../../../../assets/web-ui/brand-symbol.png')}
          style={styles.logo} resizeMode="contain" fadeDuration={0} />
      </Pressable>
      <View style={[styles.tabs, { gap: compact ? 2 : 4 }]} accessibilityRole="tablist">
        {MODES.map(({ key, label, compactWidth }) => {
          const active = view === key;
          const color = active ? theme.v('accentText') : theme.v('muted', '#7B8087');
          return (
            <Pressable key={key} onPress={() => onView(key)} accessibilityRole="tab" accessibilityState={{ selected: active }}
              style={[styles.tab, {
                minWidth: compact ? compactWidth : undefined, paddingHorizontal: compact ? 4 : 8,
                backgroundColor: active ? theme.v('selected', '#EDF1F6') : 'transparent',
              }]}>
              <Text numberOfLines={1} style={[styles.tabLabel, { fontSize, lineHeight: lh(fontSize), color }]}>{label}</Text>
              {key === 'favorites' && <View style={[styles.navCount, { backgroundColor: theme.v('raised', '#E1E4E9') }]}>
                <Text style={[styles.navCountText, { color }]}>{favorites}</Text>
              </View>}
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="switch" accessibilityLabel="다크 모드" accessibilityState={{ checked: dark }}
        accessibilityHint={dark ? '라이트 모드로 전환' : '다크 모드로 전환'} onPress={onTheme} style={styles.themeButton}>
        <View style={[styles.themeIcon, { backgroundColor: theme.v('raised', '#F0F3F7') }]}>
          <RiderIcon name={dark ? 'sun' : 'moon'} color={theme.v('blue', '#395780')} size={21} />
        </View>
      </Pressable>
    </View>
  );
}

export function MapButtons({ bottom, locate, zoom, locating }: {
  bottom: number;
  locate: () => void;
  zoom: (change: number) => void;
  locating: boolean;
}) {
  const theme = useRiderTheme();
  const surface = theme.v('surface', '#FFFFFF');
  const ink = theme.v('text');
  return (
    <View pointerEvents="box-none" style={[styles.mapButtons, { bottom }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="현재 위치에서 대여소 찾기" accessibilityState={{ busy: locating, disabled: locating }}
        onPress={locate} disabled={locating}
        style={[styles.mapButton, styles.location, { backgroundColor: surface, opacity: locating ? 0.5 : 1 }]}>
        <RiderIcon name={locating ? 'refresh' : 'locate'} size={21} color={ink} />
      </Pressable>
      <View style={[styles.zoomGroup, { backgroundColor: surface }]}>
        <Pressable style={styles.mapButton} accessibilityRole="button" accessibilityLabel="지도 확대" onPress={() => zoom(1)}>
          <RiderIcon name="plus" color={ink} />
        </Pressable>
        <Pressable style={[styles.mapButton, styles.zoomOut, { borderTopColor: theme.v('line', '#E4E7EC') }]}
          accessibilityRole="button" accessibilityLabel="지도 축소" onPress={() => zoom(-1)}>
          <RiderIcon name="minus" color={ink} />
        </Pressable>
      </View>
    </View>
  );
}

export function BottomSheet({ level, heights, dragHeight, onDrag, onLevel, children }: {
  level: SheetLevel; heights: Record<SheetLevel, number>; dragHeight?: number;
  onDrag: (height?: number) => void; onLevel: (level: SheetLevel) => void; children: ReactNode;
}) {
  const theme = useRiderTheme();
  const controls = useRef({ level, heights, onDrag, onLevel });
  controls.current = { level, heights, onDrag, onLevel };
  const pan = useMemo(() => {
    function finish(dy: number) {
      const { level, onDrag, onLevel } = controls.current;
      onDrag(undefined);
      if (Math.abs(dy) <= 30) return;
      onLevel(dy < 0 ? level === 'peek' ? 'mid' : 'full' : level === 'full' ? 'mid' : 'peek');
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, { dy }) => {
        const { level, heights, onDrag } = controls.current;
        onDrag(Math.max(heights.peek, Math.min(heights.full, heights[level] - dy)));
      },
      onPanResponderRelease: (_, { dy }) => finish(dy),
      onPanResponderTerminate: () => controls.current.onDrag(undefined),
    });
  }, []);

  const height = dragHeight ?? heights[level];
  const value = level === 'peek' ? 0 : level === 'mid' ? 1 : 2;
  return (
    <View style={[styles.sheet, { height, backgroundColor: theme.v('surface', '#FFFFFF') }]}>
      <View {...pan.panHandlers} style={[styles.handleSurface, level === 'peek' && dragHeight === undefined && styles.peekHandle]}
        accessible accessibilityRole="adjustable" accessibilityLabel="목록 높이"
        accessibilityValue={{ min: 0, max: 2, now: value, text: ['접힘', '중간', '펼쳐짐'][value] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          const { actionName } = nativeEvent;
          if (actionName === 'increment') onLevel(level === 'peek' ? 'mid' : 'full');
          if (actionName === 'decrement') onLevel(level === 'full' ? 'mid' : 'peek');
          if (actionName === 'activate') onLevel(level === 'peek' ? 'mid' : level === 'mid' ? 'full' : 'mid');
        }}>
        <View style={[styles.handle, { backgroundColor: theme.v('raised', '#D7DCE3') }]} />
      </View>
      {height > 48 && children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { zIndex: 2, height: HEADER_HEIGHT, paddingHorizontal: 12, gap: 4, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  logo: { width: 44, height: 44 },
  tabs: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center' },
  tab: { minHeight: 44, paddingVertical: 10, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabLabel: { fontWeight: '600', includeFontPadding: false },
  navCount: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5 },
  navCountText: { fontSize: 8, lineHeight: lh(8), fontWeight: '600', includeFontPadding: false, textAlign: 'center' },
  themeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  themeIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  mapButtons: { position: 'absolute', right: 16, alignItems: 'center', gap: 12, zIndex: 2 },
  mapButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  zoomOut: { borderTopWidth: 1 },
  // box-shadow: 0 3px 12px #323b4816
  location: { borderRadius: 9, elevation: 3, shadowColor: '#323B48', shadowOpacity: 0.09, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  zoomGroup: { borderRadius: 10, elevation: 3, shadowColor: '#323B48', shadowOpacity: 0.09, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  // box-shadow: 0 -5px 30px #29364812
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 4, elevation: 6,
    borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden',
    shadowColor: '#293648', shadowOpacity: 0.07, shadowRadius: 15, shadowOffset: { width: 0, height: -5 },
  },
  handleSurface: { height: 37, alignItems: 'center', justifyContent: 'center' },
  peekHandle: { height: '100%' },
  handle: { width: 34, height: 4, borderRadius: 10 },
});
