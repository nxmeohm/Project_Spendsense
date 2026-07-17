import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import { collection, onSnapshot, doc, deleteDoc } from 'firebase/firestore';

const PRIMARY_COLOR = '#D47A2B';
const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';

export default function BudgetHistoryScreen({ navigation }) {
  const { language } = useContext(ThemeContext);
  const [budgets, setBudgets] = useState([]);

  useEffect(() => {
    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      const unsubscribe = onSnapshot(
        collection(db, 'users', uid, 'budgets'),
        (snapshot) => {
          let budgetList = [];
          snapshot.forEach((docItem) =>
            budgetList.push({ id: docItem.id, ...docItem.data() })
          );
          budgetList.sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
          );
          setBudgets(budgetList);
        }
      );
      return () => unsubscribe();
    }
  }, []);

  const handleDeleteBudget = (id) => {
    const deleteAction = () =>
      deleteDoc(doc(db, 'users', auth.currentUser.uid, 'budgets', id));

    if (Platform.OS === 'web') {
      if (
        window.confirm(
          language === 'th'
            ? 'คุณต้องการลบรายการนี้?'
            : 'Delete this budget record?'
        )
      )
        deleteAction();
    } else {
      Alert.alert(
        language === 'th' ? 'ยืนยันการลบ' : 'Confirm Delete',
        language === 'th'
          ? 'คุณต้องการลบรายการนี้ใช่หรือไม่?'
          : 'Are you sure?',
        [
          { text: language === 'th' ? 'ยกเลิก' : 'Cancel', style: 'cancel' },
          {
            text: language === 'th' ? 'ลบ' : 'Delete',
            onPress: deleteAction,
            style: 'destructive',
          },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.mainContainer}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={TEXT_DARK} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {language === 'th'
            ? 'ประวัติการเพิ่มงบทั้งหมด'
            : 'All Budget History'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          {budgets.map((item, index, arr) => {
            const dateObj = new Date(item.createdAt);
            const dateStr = `${dateObj.getFullYear()}-${String(
              dateObj.getMonth() + 1
            ).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;

            return (
              <View
                key={item.id}
                style={[
                  styles.historyItem,
                  index === arr.length - 1 && { borderBottomWidth: 0 },
                ]}>
                <View style={styles.historyLeft}>
                  <View style={styles.historyIconCircle}>
                    <Ionicons name="add" size={24} color={PRIMARY_COLOR} />
                  </View>
                  <View>
                    <Text style={styles.historyItemTitle}>
                      {language === 'th' ? 'เพิ่มงบประมาณ' : 'Added Budget'}
                    </Text>
                    <Text style={styles.historyItemDate}>{dateStr}</Text>
                  </View>
                </View>
                <View style={styles.historyRight}>
                  <View style={{ alignItems: 'flex-end', marginRight: 10 }}>
                    <Text style={styles.historyItemAmount}>
                      +
                      {item.amount
                        ? item.amount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                          })
                        : '0.00'}
                    </Text>
                    <Text style={styles.historyItemUnit}>
                      {language === 'th' ? 'บาท' : 'THB'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteBudget(item.id)}
                    style={styles.deleteBtn}>
                    <Ionicons
                      name="trash-outline"
                      size={22}
                      color={TEXT_DARK}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {budgets.length === 0 && (
            <Text style={styles.emptyText}>
              {language === 'th' ? 'ยังไม่มีประวัติ' : 'No records'}
            </Text>
          )}
        </View>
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
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: TEXT_DARK },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    paddingHorizontal: 15,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1.5,
    borderBottomColor: '#F3F0E6',
  },
  historyLeft: { flexDirection: 'row', alignItems: 'center' },
  historyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
    backgroundColor: '#ffffff',
  },
  historyItemTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 2,
  },
  historyItemDate: { fontSize: 12, color: '#A0AEC0' },
  historyRight: { flexDirection: 'row', alignItems: 'center' },
  historyItemAmount: { fontSize: 16, fontWeight: 'bold', color: '#34A853' },
  historyItemUnit: {
    fontSize: 11,
    color: '#A0AEC0',
    textAlign: 'right',
    marginTop: 2,
  },
  deleteBtn: { padding: 5 },
  emptyText: {
    textAlign: 'center',
    color: '#A0AEC0',
    fontStyle: 'italic',
    marginVertical: 30,
  },
});
