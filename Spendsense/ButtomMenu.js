import React, { useContext } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
// 👇 บรรทัดนี้สำคัญมาก! ใช้จุดเดียว (.) เพราะไฟล์อยู่ระดับเดียวกัน
import { ThemeContext } from './ThemeContext';

const PRIMARY_COLOR = '#D47A2B';
const APP_BG_COLOR = '#FEFCF3';

export default function BottomMenu() {
  const navigation = useNavigation();
  const route = useRoute();
  const { language } = useContext(ThemeContext);

  const currentRoute = route.name;

  return (
    <View style={styles.bottomMenu}>
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('AddExpense')}>
        <Ionicons
          name="add-circle-outline"
          size={24}
          color={
            currentRoute === 'AddExpense' ? '#ffffff' : 'rgba(255,255,255,0.7)'
          }
        />
        <Text
          style={[
            styles.menuText,
            currentRoute === 'AddExpense' && {
              color: '#ffffff',
              fontWeight: 'bold',
            },
          ]}>
          {language === 'th' ? 'บันทึก' : 'Add'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('Budget')}>
        <Ionicons
          name="wallet-outline"
          size={24}
          color={
            currentRoute === 'Budget' ? '#ffffff' : 'rgba(255,255,255,0.7)'
          }
        />
        <Text
          style={[
            styles.menuText,
            currentRoute === 'Budget' && {
              color: '#ffffff',
              fontWeight: 'bold',
            },
          ]}>
          {language === 'th' ? 'งบประมาณ' : 'Budget'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.centerMenuItem}
        onPress={() => navigation.navigate('Home')}>
        <View style={styles.centerMenuCircle}>
          <Ionicons name="home" size={28} color="#ffffff" />
        </View>
        <Text
          style={[styles.menuText, { color: '#ffffff', fontWeight: 'bold' }]}>
          {language === 'th' ? 'หน้าหลัก' : 'Home'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('Category')}>
        <Ionicons
          name="folder-outline"
          size={24}
          color={
            currentRoute === 'Category' ? '#ffffff' : 'rgba(255,255,255,0.7)'
          }
        />
        <Text
          style={[
            styles.menuText,
            currentRoute === 'Category' && {
              color: '#ffffff',
              fontWeight: 'bold',
            },
          ]}>
          {language === 'th' ? 'หมวดหมู่' : 'Category'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('Dashboard')}>
        <Ionicons
          name="bar-chart-outline"
          size={24}
          color={
            currentRoute === 'Dashboard' ? '#ffffff' : 'rgba(255,255,255,0.7)'
          }
        />
        <Text
          style={[
            styles.menuText,
            currentRoute === 'Dashboard' && {
              color: '#ffffff',
              fontWeight: 'bold',
            },
          ]}>
          {language === 'th' ? 'สรุปยอด' : 'Dashboard'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomMenu: {
    flexDirection: 'row',
    backgroundColor: PRIMARY_COLOR,
    paddingBottom: Platform.OS === 'ios' ? 25 : 15,
    paddingTop: 10,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 15,
    position: 'absolute',
    bottom: 0,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },
  menuItem: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 5,
  },
  menuText: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  centerMenuItem: {
    alignItems: 'center',
    flex: 1.2,
    justifyContent: 'flex-end',
    marginTop: -30,
    paddingBottom: 5,
  },
  centerMenuCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: PRIMARY_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: APP_BG_COLOR,
    marginBottom: 5,
  },
});
