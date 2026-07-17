import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function MapScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>🗺️ แผนที่ไม่รองรับการแสดงผลบนเว็บ</Text>
      <Text style={styles.subtext}>กรุณาเปิดใช้งานผ่านแอปพลิเคชันบนมือถือ</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FEFCF3' },
  text: { fontSize: 18, fontWeight: 'bold', color: '#2D3748', marginBottom: 10 },
  subtext: { fontSize: 14, color: '#A0AEC0' }
});