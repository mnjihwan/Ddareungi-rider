import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FORECAST_HORIZONS, forecastPath } from '../../../features/forecast/api/forecastApi';
import { useStationForecast } from '../../../features/forecast/model/useStationForecasts';
import { forecastAt } from '../../../shared/rider-contract/status';
import { RiderIcon } from './MapChrome';
import { lh, useRiderTheme } from './theme';

const timeFormat = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit' });
// An inline 24px icon with margin-bottom 8 sits on a 16px strut, whose descent adds to the line box.
const ICON_LINE_DESCENT = 0.244 * 16;

export function StationForecast({ stationId, now = Date.now() }: { stationId: string; now?: number }) {
  const [minutes, setMinutes] = useState<number>(15);
  const theme = useRiderTheme();
  const forecast = useStationForecast(stationId);
  if (!forecastPath) return null;

  const data = forecast.data;
  const prediction = data ? forecastAt(data, minutes, now) : null;
  const predictionColor = theme.v('blue', '#4D6280');
  const placeholderColor = theme.v('muted', '#929CA9');

  return <View>
    <View style={s.titleRow}>
      <View style={s.title}>
        <RiderIcon name="spark" size={18} color={theme.v('text')} />
        <Text accessibilityRole="header" style={[s.titleText, { color: theme.v('text') }]}>도착할 때는 어떨까요?</Text>
      </View>
      <View style={[s.badge, { backgroundColor: theme.v('raised', '#ECF0F5') }]}>
        <Text style={[s.badgeText, { color: theme.v('muted', '#778292') }]}>AI 예측</Text>
      </View>
    </View>
    <View accessibilityLabel="도착 예상 시간" style={s.horizons}>
      {FORECAST_HORIZONS.map((value) => {
        const selected = minutes === value;
        return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }}
          onPress={() => setMinutes(value)} style={[s.horizon, {
            backgroundColor: selected ? theme.v('selected', '#E0E7F1') : theme.v('raised', '#F3F5F8'),
          }]}>
          <Text style={[s.horizonText, selected
            ? { color: theme.v('blue', '#3F5B83'), fontWeight: '700' }
            : { color: theme.v('muted', '#8892A1') }]}>{value}분</Text>
        </Pressable>;
      })}
    </View>
    {prediction && data ? <>
      <View accessibilityLiveRegion="polite" style={[s.result, { backgroundColor: theme.v('selected', '#EDF1F7') }]}>
        <Text style={[s.caption, { color: predictionColor }]}>{timeFormat.format(new Date(prediction.targetTime))} 예상 수량</Text>
        <Text style={[s.count, { color: predictionColor }]}>약 {prediction.count}<Text style={s.unit}>대</Text></Text>
        <Text style={[s.caption, { color: predictionColor }]}>기준 {timeFormat.format(new Date(data.baseTime))}</Text>
      </View>
      <Text style={[s.footnote, { color: theme.v('muted', '#8E98A5') }]}>예상 수량은 도착 시 대여를 보장하지 않아요.</Text>
    </> : <View accessibilityLiveRegion="polite" style={[s.unavailable, {
      backgroundColor: theme.v('raised', '#F7F9FB'), borderColor: theme.v('line', '#DAE0E8'),
    }]}>
      <View style={s.placeholderIcon}><RiderIcon name="spark" size={24} color={placeholderColor} /></View>
      <Text style={[s.unavailableTitle, { color: theme.v('muted', '#748092') }]}>
        {forecast.isFetching ? '예상 수량을 확인하고 있어요' : '예측 정보를 준비하고 있어요'}
      </Text>
      <Text style={[s.unavailableText, { color: placeholderColor }]}>
        {minutes}분 후 예상 수량은 준비되는 대로 보여드릴게요.{'\n'}지금은 현재 대여 수를 확인해 주세요.
      </Text>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 5 },
  titleText: { fontSize: 12, lineHeight: lh(12), flexShrink: 1 },
  badge: { paddingHorizontal: 6, paddingVertical: 4, borderRadius: 5 },
  badgeText: { fontSize: 8, lineHeight: lh(8), fontWeight: '500' },
  horizons: { flexDirection: 'row', gap: 4, marginVertical: 16 },
  horizon: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 6 },
  horizonText: { fontSize: 10, lineHeight: lh(10) },
  result: { padding: 16, borderRadius: 9 },
  caption: { fontSize: 9, lineHeight: lh(9) },
  count: { marginVertical: 8, fontSize: 28, lineHeight: lh(28), fontWeight: '700' },
  unit: { fontSize: 12, lineHeight: lh(12) },
  footnote: { marginTop: 8, fontSize: 9, lineHeight: lh(9) },
  unavailable: { alignItems: 'center', paddingVertical: 17, paddingHorizontal: 8, borderWidth: 1, borderStyle: 'dashed', borderRadius: 9 },
  placeholderIcon: { marginBottom: 8 + ICON_LINE_DESCENT },
  unavailableTitle: { fontSize: 11, lineHeight: lh(11), fontWeight: '500', textAlign: 'center' },
  unavailableText: { marginTop: 8, fontSize: 9, lineHeight: lh(9, 1.8), textAlign: 'center' },
});
