import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import BottomMenu from '../ButtomMenu';
import DateTimePicker from '@react-native-community/datetimepicker';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  deleteDoc,
  addDoc,
} from 'firebase/firestore';

const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';

export default function BudgetScreen({ navigation }) {
  const { language, themeColor } = useContext(ThemeContext) || {};
  const PRIMARY_COLOR = themeColor || '#D47A2B';

  const [budgets, setBudgets] = useState([]);
  const [totalBudget, setTotalBudget] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);

  const [isModalVisible, setModalVisible] = useState(false);
  const [amount, setAmount] = useState('');

  // 🌟 State สำหรับรายการทั้งหมดและตัวกรองวันที่ 🌟
  const [isAllHistoryModalVisible, setAllHistoryModalVisible] = useState(false);
  const [filterDate, setFilterDate] = useState('');
  const [showFilterDatePicker, setShowFilterDatePicker] = useState(false);

  // 📖 พจนานุกรมรองรับ 2 ภาษา
  const t = {
    th: {
      title: 'จัดการงบประมาณ',
      summary: 'สรุปงบประมาณ',
      total: 'งบประมาณรวม :',
      used: 'ใช้ไปแล้ว :',
      remaining: 'คงเหลือ :',
      addBudget: 'เพิ่มงบประมาณ',
      history: 'ประวัติการเพิ่มงบ',
      seeAll: 'ดูทั้งหมด >',
      allHistory: 'ประวัติทั้งหมด',
      unit: 'บาท',
      noHistory: 'ยังไม่มีประวัติการเพิ่มงบ',
      filterDate: 'กรองตามวันที่:',
      selectDate: 'เลือกวันที่',
      clear: 'ล้าง',
      noData: 'ไม่พบข้อมูลในวันที่เลือก',
      cancel: 'ยกเลิก',
      save: 'บันทึก',
      enterAmount: 'ระบุยอดเงินที่ต้องการเพิ่มเข้าระบบ',
      confirmDelTitle: 'ยืนยัน',
      confirmDelMsg: 'ต้องการลบรายการนี้ใช่หรือไม่?',
      warningTitle: 'แจ้งเตือน',
      warningMsg: 'กรุณากรอกจำนวนเงินให้ถูกต้อง',
      successTitle: 'สำเร็จ',
      successMsg: 'เพิ่มงบประมาณสำเร็จ!',
    },
    en: {
      title: 'Manage Budget',
      summary: 'Budget Summary',
      total: 'Total Budget :',
      used: 'Used :',
      remaining: 'Remaining :',
      addBudget: 'Add Budget',
      history: 'Budget History',
      seeAll: 'See All >',
      allHistory: 'All History',
      unit: 'THB',
      noHistory: 'No budget history.',
      filterDate: 'Filter by Date:',
      selectDate: 'Select Date',
      clear: 'Clear',
      noData: 'No data found on this date',
      cancel: 'Cancel',
      save: 'Save',
      enterAmount: 'Enter amount to add',
      confirmDelTitle: 'Confirm',
      confirmDelMsg: 'Delete this record?',
      warningTitle: 'Warning',
      warningMsg: 'Please enter a valid amount',
      successTitle: 'Success',
      successMsg: 'Budget added successfully!',
    },
  }[language || 'en'];

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    const unsubBudgets = onSnapshot(
      collection(db, 'users', uid, 'budgets'),
      (snap) => {
        let list = [];
        let sum = 0;
        snap.forEach((docItem) => {
          const data = docItem.data();
          list.push({ id: docItem.id, ...data });
          sum += parseFloat(data.amount) || 0;
        });
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setBudgets(list);
        setTotalBudget(sum);
      }
    );

    const unsubExpenses = onSnapshot(
      collection(db, 'users', uid, 'expenses'),
      (snap) => {
        let sum = 0;
        snap.forEach((docItem) => {
          const data = docItem.data();
          if (data.type !== 'income') {
            sum += parseFloat(data.amount) || 0;
          }
        });
        setTotalExpense(sum);
      }
    );

    return () => {
      unsubBudgets();
      unsubExpenses();
    };
  }, []);

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') window.alert(`${title}\n${message}`);
    else Alert.alert(title, message);
  };

  const handleSave = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      showPopup(t.warningTitle, t.warningMsg);
      return;
    }
    addDoc(collection(db, 'users', auth.currentUser.uid, 'budgets'), {
        amount: amt,
        createdAt: new Date().toISOString(),
      })
      .then(() => {
        setAmount('');
        setModalVisible(false);
        showPopup(t.successTitle, t.successMsg);
      })
      .catch((err) => showPopup('Error', err.message));
  };

  const handleDelete = (id) => {
    const del = () =>
      deleteDoc(doc(db, 'users', auth.currentUser.uid, 'budgets', id));
    if (Platform.OS === 'web') {
      if (window.confirm(t.confirmDelMsg)) del();
    } else {
      Alert.alert(t.confirmDelTitle, t.confirmDelMsg, [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.confirmDelTitle === 'ยืนยัน' ? 'ลบ' : 'Delete',
          onPress: del,
          style: 'destructive',
        },
      ]);
    }
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // 🌟 Helper กรองข้อมูลและแยกวัน 🌟
  const filteredBudgets = filterDate
    ? budgets.filter((b) => formatDate(b.createdAt) === filterDate)
    : budgets;
  let lastHeaderDate = '';

  // 🌟 Helper วาด Component รายการประวัติ 🌟
  const renderBudgetItem = (item, index, isLast) => (
    <View
      key={item.id}
      style={[styles.historyItem, isLast && { borderBottomWidth: 0 }]}>
      <View style={styles.historyLeft}>
        <View style={[styles.iconCircle, { borderColor: PRIMARY_COLOR }]}>
          <Ionicons name="add" size={20} color={PRIMARY_COLOR} />
        </View>
        <View>
          <Text style={styles.historyItemTitle}>{t.addBudget}</Text>
          <Text style={styles.historyItemDate}>
            {formatDate(item.createdAt)}
          </Text>
        </View>
      </View>
      <View style={styles.historyRight}>
        <View style={{ alignItems: 'flex-end', marginRight: 15 }}>
          <Text style={[styles.historyAmount, { color: '#34A853' }]}>
            +
            {parseFloat(item.amount).toLocaleString('en-US', {
              minimumFractionDigits: 2,
            })}
          </Text>
          <Text style={styles.historyUnit}>{t.unit}</Text>
        </View>
        <TouchableOpacity
          onPress={() => handleDelete(item.id)}
          style={{ padding: 5 }}>
          <Ionicons name="trash-outline" size={22} color={TEXT_DARK} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.mainContainer}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>{t.title}</Text>
        </View>

        <View style={[styles.summaryCard, { borderColor: PRIMARY_COLOR }]}>
          <Text style={styles.cardHeader}>{t.summary}</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{t.total}</Text>
            <Text style={[styles.summaryValue, { color: PRIMARY_COLOR }]}>
              {totalBudget.toLocaleString('en-US', {
                minimumFractionDigits: 2,
              })}{' '}
              {t.unit}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{t.used}</Text>
            <Text style={[styles.summaryValue, { color: '#E53E3E' }]}>
              {totalExpense.toLocaleString('en-US', {
                minimumFractionDigits: 2,
              })}{' '}
              {t.unit}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { fontWeight: 'bold' }]}>
              {t.remaining}
            </Text>
            <Text
              style={[
                styles.summaryValue,
                { color: '#34A853', fontWeight: 'bold', fontSize: 18 },
              ]}>
              {(totalBudget - totalExpense).toLocaleString('en-US', {
                minimumFractionDigits: 2,
              })}{' '}
              {t.unit}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.addBudgetBtn, { backgroundColor: PRIMARY_COLOR }]}
          onPress={() => setModalVisible(true)}>
          <Ionicons
            name="add-circle"
            size={24}
            color="#fff"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.addBudgetBtnText}>{t.addBudget}</Text>
        </TouchableOpacity>

        {/* 🌟 ประวัติหน้าหลัก (แสดง 5 รายการ) 🌟 */}
        <View style={styles.historySection}>
          <View style={styles.recentHeader}>
            <Text style={styles.historyTitle}>{t.history}</Text>
            <TouchableOpacity onPress={() => setAllHistoryModalVisible(true)}>
              <Text style={styles.seeAllText}>{t.seeAll}</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.historyCard, { borderColor: PRIMARY_COLOR }]}>
            {budgets
              .slice(0, 5)
              .map((item, index, arr) =>
                renderBudgetItem(item, index, index === arr.length - 1)
              )}
            {budgets.length === 0 && (
              <Text style={styles.emptyText}>{t.noHistory}</Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modal เพิ่มงบประมาณ */}
      <Modal visible={isModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View
              style={[styles.modalHeaderIcon, { borderColor: PRIMARY_COLOR }]}>
              <Ionicons name="wallet" size={32} color={PRIMARY_COLOR} />
            </View>
            <Text style={styles.modalTitle}>{t.addBudget}</Text>
            <Text style={styles.modalSubtitle}>{t.enterAmount}</Text>
            <View
              style={[
                styles.amountInputContainer,
                { borderColor: PRIMARY_COLOR },
              ]}>
              <Text style={[styles.currencyPrefix, { color: PRIMARY_COLOR }]}>
                ฿
              </Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="0.00"
                placeholderTextColor="#A0AEC0"
                autoFocus={true}
              />
            </View>
            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: PRIMARY_COLOR }]}
                onPress={() => {
                  setModalVisible(false);
                  setAmount('');
                }}>
                <Text style={[styles.cancelBtnText, { color: PRIMARY_COLOR }]}>
                  {t.cancel}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: PRIMARY_COLOR }]}
                onPress={handleSave}>
                <Text style={styles.confirmBtnText}>{t.save}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 🌟 MODAL: ประวัติทั้งหมด (พร้อมตัวกรองวันที่) 🌟 */}
      <Modal
        visible={isAllHistoryModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlayTx}>
          <View style={styles.modalContentFixedTx}>
            <View style={styles.modalHeaderTx}>
              <Text style={styles.modalTitleTx}>{t.allHistory}</Text>
              <TouchableOpacity
                onPress={() => {
                  setAllHistoryModalVisible(false);
                  setFilterDate('');
                }}
                style={styles.closeModalBtnTx}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>

            <View style={styles.filterContainerTx}>
              <Text style={styles.filterLabelTx}>{t.filterDate}</Text>
              <View style={styles.datePickerRowTx}>
                {Platform.OS === 'web' ? (
                  <TouchableOpacity
                    style={[
                      styles.mobileDateBtnTx,
                      { borderColor: PRIMARY_COLOR, position: 'relative' },
                    ]}
                    onPress={() =>
                      document
                        .getElementById('webFilterDatePickerBudget')
                        .showPicker()
                    }>
                    <Ionicons
                      name="calendar-outline"
                      size={20}
                      color={PRIMARY_COLOR}
                      style={{ marginRight: 10 }}
                    />
                    <Text
                      style={{
                        color: filterDate ? TEXT_DARK : '#A0AEC0',
                        fontSize: 15,
                      }}>
                      {filterDate || t.selectDate}
                    </Text>
                    <input
                      id="webFilterDatePickerBudget"
                      type="date"
                      value={filterDate}
                      onChange={(e) => setFilterDate(e.target.value)}
                      style={{
                        position: 'absolute',
                        opacity: 0,
                        width: '100%',
                        height: '100%',
                        cursor: 'pointer',
                        left: 0,
                        top: 0,
                      }}
                    />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => setShowFilterDatePicker(true)}
                    style={[
                      styles.mobileDateBtnTx,
                      { borderColor: PRIMARY_COLOR },
                    ]}>
                    <Ionicons
                      name="calendar-outline"
                      size={20}
                      color={PRIMARY_COLOR}
                      style={{ marginRight: 10 }}
                    />
                    <Text
                      style={{
                        color: filterDate ? TEXT_DARK : '#A0AEC0',
                        fontSize: 15,
                      }}>
                      {filterDate || t.selectDate}
                    </Text>
                  </TouchableOpacity>
                )}
                {filterDate !== '' && (
                  <TouchableOpacity
                    onPress={() => setFilterDate('')}
                    style={styles.clearBtnTx}>
                    <Text style={styles.clearBtnTextTx}>{t.clear}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={true} style={{ flex: 1 }}>
              <View
                style={[
                  styles.historyCard,
                  { borderWidth: 0, paddingHorizontal: 0, elevation: 0 },
                ]}>
                {filteredBudgets.map((item, index) => {
                  const itemDate = formatDate(item.createdAt);
                  const showHeader = itemDate !== lastHeaderDate;
                  lastHeaderDate = itemDate;
                  return (
                    <View key={item.id}>
                      {showHeader && (
                        <View
                          style={[
                            styles.dateHeaderTx,
                            { borderLeftColor: PRIMARY_COLOR },
                          ]}>
                          <Text style={styles.dateHeaderTextTx}>
                            {itemDate}
                          </Text>
                        </View>
                      )}
                      {renderBudgetItem(
                        item,
                        index,
                        index === filteredBudgets.length - 1
                      )}
                    </View>
                  );
                })}
                {filteredBudgets.length === 0 && (
                  <Text style={styles.emptyText}>{t.noData}</Text>
                )}
              </View>
            </ScrollView>
          </View>
        </View>

        {showFilterDatePicker && Platform.OS !== 'web' && (
          <DateTimePicker
            value={filterDate ? new Date(filterDate) : new Date()}
            mode="date"
            display="default"
            onChange={(e, date) => {
              setShowFilterDatePicker(false);
              if (date) {
                const yyyy = date.getFullYear();
                const mm = String(date.getMonth() + 1).padStart(2, '0');
                const dd = String(date.getDate()).padStart(2, '0');
                setFilterDate(`${yyyy}-${mm}-${dd}`);
              }
            }}
          />
        )}
      </Modal>

      <BottomMenu />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 110 },
  headerContainer: {
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 10 : 40,
    marginBottom: 25,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: TEXT_DARK },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 20,
  },
  cardHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: TEXT_DARK,
    textAlign: 'center',
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryLabel: { fontSize: 14, color: TEXT_DARK },
  summaryValue: { fontSize: 15, fontWeight: 'bold' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 15 },
  addBudgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 55,
    borderRadius: 28,
    marginBottom: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 4,
  },
  addBudgetBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 },
  historySection: { flex: 1 },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  historyTitle: { fontSize: 16, fontWeight: 'bold', color: TEXT_DARK },
  seeAllText: { fontSize: 14, fontWeight: 'bold', color: '#718096' },
  historyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    paddingHorizontal: 15,
    paddingVertical: 5,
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
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
    backgroundColor: '#FDFBF4',
  },
  historyItemTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 2,
  },
  historyItemDate: { fontSize: 12, color: '#A0AEC0' },
  historyRight: { flexDirection: 'row', alignItems: 'center' },
  historyAmount: { fontSize: 16, fontWeight: 'bold' },
  historyUnit: {
    fontSize: 11,
    color: '#A0AEC0',
    textAlign: 'right',
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    color: '#A0AEC0',
    fontStyle: 'italic',
    paddingVertical: 20,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 28,
    padding: 25,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 15,
  },
  modalHeaderIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FDFBF4',
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 5,
  },
  modalSubtitle: { fontSize: 12, color: '#A0AEC0', marginBottom: 25 },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    height: 60,
    width: '100%',
    marginBottom: 25,
  },
  currencyPrefix: { fontSize: 22, fontWeight: 'bold', marginRight: 10 },
  amountInput: { flex: 1, fontSize: 20, color: TEXT_DARK, fontWeight: 'bold' },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  cancelBtnText: { fontWeight: 'bold', fontSize: 16 },
  confirmBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  confirmBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 },

  // 🌟 Modal ประวัติทั้งหมด Styles 🌟
  modalOverlayTx: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContentFixedTx: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    width: '100%',
    height: '90%',
    display: 'flex',
    flexDirection: 'column',
  },
  modalHeaderTx: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
    paddingBottom: 15,
  },
  modalTitleTx: { fontSize: 20, fontWeight: 'bold', color: TEXT_DARK },
  closeModalBtnTx: {
    backgroundColor: '#F3F0E6',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterContainerTx: {
    marginBottom: 25,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterLabelTx: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 10,
  },
  datePickerRowTx: { flexDirection: 'row', alignItems: 'center' },
  mobileDateBtnTx: {
    flex: 1,
    height: 48,
    borderWidth: 1.5,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    backgroundColor: '#fff',
  },
  clearBtnTx: {
    marginLeft: 12,
    paddingHorizontal: 18,
    backgroundColor: '#FDECEC',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
  },
  clearBtnTextTx: { color: '#E53E3E', fontWeight: 'bold', fontSize: 14 },
  dateHeaderTx: {
    backgroundColor: '#FDFBF4',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 10,
    marginTop: 15,
    marginBottom: 5,
    borderLeftWidth: 4,
  },
  dateHeaderTextTx: { fontSize: 13, fontWeight: 'bold', color: TEXT_DARK },
});
