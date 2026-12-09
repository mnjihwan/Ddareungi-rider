import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { matchingParts, type SearchSuggestion } from '../../../shared/rider-contract/searchSuggestions';
import { searchMatchLabel } from '../../../shared/rider-contract/koreanSearch';
import { displayStationName } from '../../../shared/rider-contract/stationName';
import type { useSearchSuggestions } from '../../../features/station-search/model/useSearchSuggestions';
import type { Place } from '../../../shared/rider-contract/types';
import { RiderIcon } from './MapChrome';
import { ACCENT, lh, useRiderTheme } from './theme';

const ROUTE_INPUT_HEIGHT = lh(13) + 24;

export function SearchField({ text, label, onChange, onFocus, onSubmit, onClear, route, active }: {
  text: string; label: string; onChange: (value: string) => void; onFocus?: () => void;
  onSubmit: () => void; onClear?: () => void; route?: boolean; active?: boolean;
}) {
  const theme = useRiderTheme();
  const [focused, setFocused] = useState(false);
  const accent = theme.v('accentText');
  const placeholder = theme.pick('#757575', '#BDBDC6');
  const shortLabel = label.replace(' 장소 또는 주소 검색', '');
  if (route) {
    return (
      <View>
        {focused && <View pointerEvents="none" style={styles.routeFocus} />}
        <View style={[styles.routeField, {
          backgroundColor: theme.v('raised', '#F7F9FC'),
          borderColor: active ? theme.v('accentText', '#8DA7CE') : theme.v('line', '#CDD7E5'),
        }]}>
          <RiderIcon name="pin" size={17} color={theme.v('text')} />
          <TextInput
            accessibilityLabel={shortLabel}
            value={text}
            placeholder={label}
            placeholderTextColor={placeholder}
            onChangeText={onChange}
            onFocus={() => { setFocused(true); onFocus?.(); }}
            onBlur={() => setFocused(false)}
            onSubmitEditing={onSubmit}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            maxLength={100}
            style={[styles.input, styles.routeInput, { color: theme.v('text') }]}
          />
          {!!text && onClear && <Pressable accessibilityRole="button" accessibilityLabel={`${shortLabel} 지우기`}
            onPress={onClear} style={styles.routeButton}><RiderIcon name="close" size={17} color={accent} /></Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel={`${shortLabel} 검색`} onPress={onSubmit} style={styles.routeButton}>
            <RiderIcon name="search" size={19} color={accent} />
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <View>
      {focused && <View pointerEvents="none" style={styles.mainFocus} />}
      <View style={[styles.mainField, !focused && styles.mainShadow, { backgroundColor: theme.v('surface', '#FFFFFF') }]}>
        <RiderIcon name="search" size={20} color={theme.v('muted', '#727A86')} />
        <TextInput
          accessibilityLabel={label}
          value={text}
          placeholder={label}
          placeholderTextColor={placeholder}
          onChangeText={onChange}
          onFocus={() => { setFocused(true); onFocus?.(); }}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={100}
          style={[styles.input, styles.mainInput, { color: theme.v('text', '#2B3543') }]}
        />
        {!!text && onClear && <Pressable accessibilityRole="button" accessibilityLabel="검색어 지우기"
          onPress={onClear} style={styles.mainButton}><RiderIcon name="close" size={17} color={accent} /></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="검색" onPress={onSubmit} style={styles.mainButton}>
          <RiderIcon name="arrow" size={19} color={accent} />
        </Pressable>
      </View>
    </View>
  );
}

export function SearchResults({ query, onChoose, disabled, floating }: {
  query: ReturnType<typeof useSearchSuggestions>;
  onChoose: (result: SearchSuggestion) => void;
  disabled?: (result: SearchSuggestion) => boolean;
  floating?: boolean;
}) {
  const theme = useRiderTheme();
  const { places, stations } = query;
  const { height } = useWindowDimensions();
  const failed = places.isError && stations.isError;
  const placesUnavailable = query.enabled && !failed && places.isError;
  const stationsUnavailable = query.enabled && !failed && stations.isError;
  const muted = theme.v('muted', '#64758A');
  return (
    <ScrollView
      nestedScrollEnabled keyboardShouldPersistTaps="handled"
      style={[styles.results, {
        borderRadius: floating ? 12 : 10,
        maxHeight: floating ? Math.min(440, height * 0.45) : Math.min(280, height * 0.35),
        backgroundColor: theme.v('surface', '#FFFFFF'), borderColor: theme.v('border'),
      }]}
    >
      {query.pending && <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: muted }]}>장소를 찾고 있어요…</Text>}
      {query.enabled && !query.pending && failed && <Pressable accessibilityRole="button" onPress={() => {
        void places.refetch(); void stations.refetch();
      }}>
        <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: muted }]}>
          검색에 연결하지 못했어요. 다시 입력하거나 검색해 주세요.
        </Text>
      </Pressable>}
      {query.enabled && !query.pending && !query.results.length && !failed &&
        <Text style={[styles.notice, { color: muted }]}>일치하는 장소가 없어요. 다른 이름으로 검색해 주세요.</Text>}
      <View style={styles.list}>
        {query.results.map((item, index) => {
          const unavailable = disabled?.(item) ?? false;
          const kind = item.kind === 'station' ? '대여소' : item.place.categoryGroupCode === 'SW8' ? '지하철역' : '장소';
          const address = [searchMatchLabel(item.name, item.address, query.term), item.address].filter(Boolean).join(' · ');
          return (
            <Pressable accessibilityRole="button" key={item.key} onPress={() => onChoose(item)} disabled={unavailable}
              style={[styles.result, index > 0 && { borderTopWidth: 1, borderTopColor: theme.v('line', '#F0F3F6') },
                { opacity: unavailable ? 0.5 : 1 }]}>
              <RiderIcon name={item.kind === 'station' ? 'bike' : 'search'} size={17} color={theme.v('muted', '#8190A2')} />
              <View style={styles.resultText}>
                <Text style={[styles.resultName, { color: theme.v('text') }]}>
                  <SearchMatchText name={item.kind === 'station' ? displayStationName(item.name) : item.name} term={query.term} />
                </Text>
                {/* An empty <small> takes no height on the web. */}
                {!!address && <Text numberOfLines={1} style={[styles.resultAddress, { color: muted }]}>{address}</Text>}
              </View>
              <View style={[styles.kind, { backgroundColor: theme.v('raised', '#F0F3F7') }]}>
                <Text style={[styles.kindText, { color: muted }]}>{kind}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {!query.pending && (placesUnavailable || stationsUnavailable) && <Pressable accessibilityRole="button"
        onPress={() => void (placesUnavailable ? places.refetch() : stations.refetch())}>
        <Text style={[styles.notice, styles.subtle, { color: muted }]}>
          {placesUnavailable ? '장소 연결을 확인하지 못해 대여소만 표시해요.' : '대여소 연결을 확인하지 못해 장소만 표시해요.'}
        </Text>
      </Pressable>}
    </ScrollView>
  );
}

export function SearchMatchText({ name, term }: { name: string; term: string }) {
  const theme = useRiderTheme();
  return <>{matchingParts(name, term).map((part, index) =>
    <Text key={index} style={part.matched ? { color: theme.v('accentText'), fontWeight: '800' } : undefined}>{part.text}</Text>
  )}</>;
}

export function SubmittedPlaceRow({ place, term, onPress }: { place: Place; term: string; onPress: () => void }) {
  const theme = useRiderTheme();
  const details = [searchMatchLabel(place.name, place.address, term), place.address].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.submittedPlace, { borderBottomColor: theme.v('border') }]}>
      <View style={[styles.placeIcon, { backgroundColor: theme.v('raised', '#E9EEF5') }]}>
        <RiderIcon name="pin" color={theme.v('blue', '#556986')} size={18} />
      </View>
      <View style={styles.resultText}>
        <Text style={[styles.placeName, { color: theme.v('text') }]}>{place.name}</Text>
        <Text style={[styles.placeDetails, { color: theme.v('muted', '#8E949D') }]}>{details}</Text>
      </View>
      <RiderIcon name="arrow" size={17} color={theme.v('text')} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mainField: { height: 49, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, paddingHorizontal: 13 },
  // box-shadow: 0 4px 20px #36425316
  mainShadow: { elevation: 3, shadowColor: '#364253', shadowOpacity: 0.09, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  // .search-form:focus-within { box-shadow: 0 0 0 3px #edf0f5 }
  mainFocus: { position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderRadius: 13, backgroundColor: '#EDF0F5' },
  mainInput: { fontSize: 12 },
  mainButton: { minWidth: 32, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  routeField: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingVertical: 4, paddingHorizontal: 10 },
  // .route-place-input form:focus-within { outline: 2px solid #2563a6; outline-offset: 2px }
  routeFocus: { position: 'absolute', top: -4, left: -4, right: -4, bottom: -4, borderRadius: 14, borderWidth: 2, borderColor: ACCENT },
  routeInput: { height: ROUTE_INPUT_HEIGHT, fontSize: 13 },
  routeButton: { padding: 8, alignItems: 'center', justifyContent: 'center' },
  // The field wrapper draws the focus state, as the web inputs set `outline: none`.
  input: { flex: 1, minWidth: 0, alignSelf: 'stretch', paddingVertical: 0, paddingHorizontal: 0, margin: 0, includeFontPadding: false, outlineWidth: 0 },
  results: { borderWidth: 1, marginTop: 6,
    // box-shadow: 0 8px 24px #18355522
    elevation: 4, shadowColor: '#183555', shadowOpacity: 0.13, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  list: { paddingVertical: 4 },
  notice: { padding: 12, fontSize: 12, lineHeight: lh(12) },
  subtle: { lineHeight: lh(12, 1.7) },
  result: { minHeight: 56, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultText: { flex: 1, minWidth: 0 },
  resultName: { fontSize: 13, lineHeight: 19.5, fontWeight: '500' },
  resultAddress: { fontSize: 11, lineHeight: 16.5 },
  kind: { paddingVertical: 3, paddingHorizontal: 5, borderRadius: 4 },
  kindText: { fontSize: 10, lineHeight: lh(10) },
  submittedPlace: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: 1 },
  placeIcon: { borderRadius: 8, padding: 9 },
  placeName: { fontSize: 12, lineHeight: lh(12), fontWeight: '700' },
  placeDetails: { fontSize: 10, lineHeight: lh(10), marginTop: 5 },
});
