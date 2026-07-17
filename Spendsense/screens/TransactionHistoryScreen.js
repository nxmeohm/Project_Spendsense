import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import { collection, onSnapshot } from 'firebase/firestore';

const PRIMARY_COLOR = '#D47A2B';
const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';

export default function TransactionHistoryScreen({ navigation }) {
  const { language } = useContext(ThemeContext);
  const [groupedTransactions, setGroupedTransactions] = useState([]);

  useEffect(() => {
    if (auth.currentUser) {
      const uid = auth.currentUser.uid;

      // ดึงข้อมูลรายจ่ายทั้งหมด
      const unsubscribe = onSnapshot(
        collection(db, 'users', uid, 'expenses'),
        (snapshot) => {
          let allExp = [];
          snapshot.forEach((docItem) => {
            const data = docItem.data();
            if (data.type !== 'income') {
              allExp.push({ id: docItem.id, ...data });
            }
          });

          // เรียงจากล่าสุดไปเก่าสุด
          allExp.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

          // ฟังก์ชันแปลงวันที่ให้เป็น YYYY-MM-DD ตามเวลา Local
          const getLocalYYYYMMDD = (dateString) => {
            if (!dateString) return 'Unknown';
            const d = new Date(dateString);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
              2,
              '0'
            )}-${String(d.getDate()).padStart(2, '0')}`;
          };

          const todayStr = getLocalYYYYMMDD(new Date().toISOString());

          // จัดกลุ่มตามวันที่
          const groups = {};
          allExp.forEach((tx) => {
            const dateStr = getLocalYYYYMMDD(tx.createdAt);
            // ตรวจสอบว่าเป็นวันนี้หรือไม่
            const title =
              dateStr === todayStr
                ? language === 'th'
                  ? 'วันนี้'
                  : 'Today'
                : dateStr;

            if (!groups[title]) {
              groups[title] = [];
            }
            groups[title].push(tx);
          });

          // แปลง Object เป็น Array เพื่อเอาไป Map แสดงผล
          const groupArray = Object.keys(groups).map((date) => ({
            title: date,
            data: groups[date],
          }));

          setGroupedTransactions(groupArray);
        });

      return () => unsubscribe();
    }
  }, [language]);

  // ฟังก์ชันสุ่มเลือกไอคอน (ถ้าเป็นค่าอาหารให้แสดงช้อนส้อม)
  const getIconName = (detail) => {
    if (!detail) return 'receipt-outline';
    if (detail.includes('อาหาร') || detail.toLowerCase().includes('food'))
      return 'restaurant-outline';
    return 'receipt-outline';
  };

  return (
    <SafeAreaView style={styles.mainContainer}>
      {/* 🌟 Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color="#1A202C" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {language === 'th' ? 'รายการทั้งหมด' : 'All Transactions'}
        </Text>
        <View style={{ width: 40 }} />{' '}
        {/* กล่องเปล่าเพื่อดันให้ Title อยู่ตรงกลาง */}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {groupedTransactions.length > 0 ? (
          groupedTransactions.map((group, index) => (
            <View key={index} style={styles.groupContainer}>
              {/* 🌟 วันที่ของกลุ่ม (เช่น วันนี้, 2026-03-09) */}
              <Text style={styles.groupDate}>{group.title}</Text>

              {/* 🌟 การ์ดสีขาวขอบส้มที่ครอบรายการในวันนั้นๆ */}
              <View style={styles.card}>
                {group.data.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.transactionItem,
                      idx === group.data.length - 1 && { borderBottomWidth: 0 },
                    ]}>
                    <View style={styles.txLeft}>
                      <View style={styles.iconOutlineBox}>
                        <Ionicons
                          name={getIconName(item.detail)}
                          size={24}
                          color={PRIMARY_COLOR}
                        />
                      </View>
                      <View>
                        <Text style={styles.txDetail}>
                          {item.detail || 'ไม่ระบุ'}
                        </Text>
                        <Text style={styles.txDate}>
                          {item.date || item.createdAt?.split('T')[0]}
                        </Text>
                      </View>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.txAmount}>
                        -
                        {item.amount
                          ? item.amount.toLocaleString('en-US')
                          : '0'}
                      </Text>
                      <Text style={styles.txUnit}>
                        {language === 'th' ? 'บาท' : 'THB'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>
            {language === 'th' ? 'ไม่มีประวัติรายการ' : 'No transactions found'}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingTop: Platform.OS === 'ios' ? 10 : 30,
    paddingBottom: 20,
  },
  backBtn: { padding: 5 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: TEXT_DARK },

  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },

  groupContainer: { marginBottom: 25 },
  groupDate: {
    fontSize: 18,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 10,
    marginLeft: 5,
  },

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#E5C9A6',
    paddingHorizontal: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 3,
  },

  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    borderBottomWidth: 1.5,
    borderBottomColor: '#F0EBE1',
  },
  txLeft: { flexDirection: 'row', alignItems: 'center' },
  iconOutlineBox: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
    backgroundColor: '#ffffff',
  },

  txDetail: {
    fontSize: 15,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 4,
  },
  txDate: { fontSize: 12, color: '#A0AEC0' },

  txAmount: { fontSize: 18, fontWeight: 'bold', color: '#E53E3E' },
  txUnit: { fontSize: 11, color: '#A0AEC0', textAlign: 'right', marginTop: 2 },

  emptyText: {
    textAlign: 'center',
    color: '#A0AEC0',
    fontStyle: 'italic',
    marginTop: 50,
    fontSize: 16,
  },
});
