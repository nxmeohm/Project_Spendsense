import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker } from 'react-native-maps';
import { ThemeContext } from '../ThemeContext';

export default function MapScreen({ navigation }) {
  const { language, themeColor } = useContext(ThemeContext) || {};
  const CURRENT_PRIMARY_COLOR = themeColor || '#D47A2B';

  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState('Locating...');
  const [loading, setLoading] = useState(true);

  const t = {
    th: {
      search: 'ค้นหาร้านค้าหรือสถานที่ใกล้เคียง...',
      title: 'ตำแหน่งปัจจุบัน (GPS)',
      finding: 'กำลังค้นหาตำแหน่งของคุณ...',
      cancel: 'ยกเลิก',
      confirm: 'ใช้ตำแหน่งนี้',
      here: 'คุณอยู่ที่นี่',
    },
    en: {
      search: 'Search nearby places...',
      title: 'Current Location (GPS)',
      finding: 'Finding your location...',
      cancel: 'Cancel',
      confirm: 'Use this location',
      here: 'You are here',
    },
  }[language || 'en'];

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setAddress(
          language === 'th'
            ? 'กรุณาเปิดการเข้าถึงตำแหน่ง'
            : 'Please enable location access'
        );
        setLoading(false);
        return;
      }

      let currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation.coords);

      try {
        let reverseResult = await Location.reverseGeocodeAsync({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });

        if (reverseResult.length > 0) {
          const p = reverseResult[0];
          setAddress(
            `${p.name || ''} ${p.street || ''} ${p.district || ''} ${
              p.city || ''
            }`
          );
        }
      } catch (e) {
        setAddress(
          language === 'th'
            ? 'พบตำแหน่งแล้ว แต่ไม่สามารถระบุที่อยู่ได้'
            : 'Location found, address unavailable'
        );
      }
      setLoading(false);
    })();
  }, []);

  const region = {
    latitude: location?.latitude || 13.7563,
    longitude: location?.longitude || 100.5018,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  };

  return (
    <View style={styles.mainContainer}>
      <View style={styles.searchBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ padding: 5 }}>
          <Ionicons
            name="chevron-back"
            size={24}
            color={CURRENT_PRIMARY_COLOR}
          />
        </TouchableOpacity>
        <TextInput
          style={styles.searchInput}
          placeholder={t.search}
          placeholderTextColor="#A0AEC0"
        />
        <TouchableOpacity style={{ padding: 5 }}>
          <Ionicons name="search" size={20} color={CURRENT_PRIMARY_COLOR} />
        </TouchableOpacity>
      </View>

      <View style={styles.mapContainer}>
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={CURRENT_PRIMARY_COLOR} />
            <Text style={{ marginTop: 10, color: '#718096' }}>{t.finding}</Text>
          </View>
        ) : location ? (
          <MapView
            style={{ width: '100%', height: '100%' }}
            initialRegion={region}
            showsUserLocation={true}>
            <Marker
              coordinate={location}
              title={t.here}
              description={address}
            />
          </MapView>
        ) : (
          <View style={styles.loadingBox}>
            <Text style={{ color: '#718096' }}>{address}</Text>
          </View>
        )}
      </View>

      <View style={styles.bottomPanel}>
        <Text style={styles.panelTitle}>{t.title}</Text>
        <Text style={styles.panelSubtitle} numberOfLines={2}>
          {address}
        </Text>
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.cancelBtn, { borderColor: CURRENT_PRIMARY_COLOR }]}
            onPress={() => navigation.goBack()}>
            <Text style={[styles.cancelText, { color: CURRENT_PRIMARY_COLOR }]}>
              {t.cancel}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.confirmBtn,
              { backgroundColor: CURRENT_PRIMARY_COLOR },
            ]}
            onPress={() => navigation.goBack()}>
            <Text style={styles.confirmText}>{t.confirm}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#FEFCF3' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: Platform.OS === 'ios' ? 50 : 30,
    paddingHorizontal: 15,
    height: 55,
    borderRadius: 28,
    elevation: 5,
    zIndex: 10,
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
  },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 15, color: '#2D3748' },
  mapContainer: { flex: 1, zIndex: 0 },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  bottomPanel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 25,
    paddingTop: 25,
    paddingBottom: 40,
    elevation: 15,
  },
  panelTitle: { fontSize: 18, fontWeight: 'bold', color: '#2D3748' },
  panelSubtitle: {
    fontSize: 14,
    color: '#A0AEC0',
    marginBottom: 25,
    marginTop: 5,
  },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 15 },
  cancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontWeight: 'bold', fontSize: 16 },
  confirmBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
