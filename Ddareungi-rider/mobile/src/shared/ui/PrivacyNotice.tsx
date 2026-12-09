import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { lh, riderThemes } from '../../screens/home/ui/theme';

const SECTIONS = [
  {
    title: '위치와 검색어',
    body: '앱을 시작하거나 위치 기능을 선택하면 앱 사용 중 위치 권한을 요청합니다. 주변 대여소를 찾거나 길찾기를 할 때 현재 위치 또는 '
      + '선택한 좌표를 따릉라이더 서버로 보냅니다. 장소와 대여소를 검색할 때는 검색어와 검색 기준 좌표를 서버로 보냅니다. '
      + '위치 권한 없이도 장소 검색과 지도를 이용할 수 있습니다.',
  },
  {
    title: '카카오 지도와 길찾기',
    body: '앱의 카카오 지도 SDK는 지도를 표시하는 데 필요한 데이터를 카카오에 요청합니다. 서버는 카카오 서비스로 '
      + '장소를 검색하거나 경로를 계산할 때 필요한 검색어와 좌표를 카카오에 보냅니다.',
  },
  {
    title: '기기에 저장되는 항목',
    body: '즐겨찾기 대여소 ID와 저장 시각, 최근 검색어와 사용 시각, 마지막으로 본 지도의 좌표와 표시 이름은 기기 저장소에 '
      + '보관됩니다. 현재 위치 기능으로 지도를 이동한 경우 그 위치가 다음 실행의 지도 중심으로 사용될 수 있습니다. '
      + '대여소 상세에서 즐겨찾기를 해제하고, 주변 대여소 화면의 최근 장소에서 검색어를 지울 수 있습니다.',
  },
];

/** App-only notice, laid out like the web's station detail sheet. */
export function PrivacyNotice({ onClose, dark = false }: { onClose: () => void; dark?: boolean }) {
  const theme = riderThemes[dark ? 'dark' : 'light'];
  const muted = theme.v('muted', '#52657C');
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.page, { backgroundColor: theme.v('surface', '#FFFFFF') }]}>
        <View style={styles.toolbar}>
          <Text style={[styles.eyebrow, { color: theme.v('muted', '#8A9099') }]}>따릉라이더</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="개인정보 처리 안내 닫기" onPress={onClose} style={styles.close}>
            <Image accessible={false} fadeDuration={0} source={require('../../../assets/web-ui/close.png')}
              style={[styles.closeIcon, { tintColor: theme.v('muted', '#878D95') }]} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.v('text') }]}>개인정보 처리 안내</Text>
          {SECTIONS.map(({ title, body }) => (
            <View key={title} style={[styles.section, { borderTopColor: theme.v('border') }]}>
              <Text accessibilityRole="header" style={[styles.heading, { color: theme.v('text') }]}>{title}</Text>
              <Text style={[styles.body, { color: muted }]}>{body}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 5, paddingHorizontal: 22, marginBottom: 8 },
  eyebrow: { fontSize: 10, lineHeight: lh(10), fontWeight: '600', letterSpacing: 1.2 },
  close: { width: 44, height: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  closeIcon: { width: 20, height: 20 },
  content: { paddingHorizontal: 22, paddingBottom: 28 },
  title: { fontSize: 22, lineHeight: lh(22, 1.5), letterSpacing: -0.6, fontWeight: '700', marginBottom: 6 },
  section: { borderTopWidth: 1, paddingVertical: 17 },
  heading: { fontSize: 14, lineHeight: lh(14), fontWeight: '700', marginBottom: 8 },
  body: { fontSize: 12, lineHeight: lh(12, 1.7) },
});
