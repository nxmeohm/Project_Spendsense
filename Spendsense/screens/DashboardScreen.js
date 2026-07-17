import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import BottomMenu from '../ButtomMenu';
import { collection, onSnapshot } from 'firebase/firestore';

const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';
const COLOR_INCOME = '#60D669'; // Green for Income
const COLOR_EXPENSE = '#E30000'; // Red for Expense

export default function DashboardScreen({ navigation }) {
  const { language, themeColor } = useContext(ThemeContext);
  const CURRENT_PRIMARY_COLOR = themeColor || '#D47A2B';

  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [transactions, setTransactions] = useState([]);

  const [activePeriod, setActivePeriod] = useState('Day'); 
  const [chartType, setChartType] = useState('expense');

  // 📖 Dictionary รองรับ 2 ภาษา
  const t = {
    th: {
      title: 'สรุปยอด (Dashboard)',
      income: 'รายรับ',
      expense: 'รายจ่าย',
      chartTitle: 'สถิติการใช้งาน',
      tableHeaderPeriod: 'ช่วงเวลา',
      noData: 'ไม่มีข้อมูล',
      addBudget: 'เพิ่มงบประมาณ',
      periods: {
        Day: 'วัน',
        Week: 'สัปดาห์',
        Month: 'เดือน',
        Year: 'ปี',
      },
    },
    en: {
      title: 'Dashboard',
      income: 'Income',
      expense: 'Expense',
      chartTitle: 'Usage Statistics',
      tableHeaderPeriod: 'Period',
      noData: 'No data available',
      addBudget: 'Add Budget',
      periods: {
        Day: 'Day',
        Week: 'Week',
        Month: 'Month',
        Year: 'Year',
      },
    }
  }[language || 'en'];

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    let expensesData = [];
    let budgetsData = [];

    const mergeAndCalculate = (exps, buds) => {
      let merged = [...exps, ...buds];
      merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      let incSum = 0;
      let expSum = 0;

      merged.forEach((tx) => {
        const amt = parseFloat(tx.amount) || 0;
        if (tx.type === 'income') incSum += amt;
        else expSum += amt;
      });

      setTotalIncome(incSum);
      setTotalExpense(expSum);
      setTransactions(merged);
    };

    const unsubExp = onSnapshot(
      collection(db, 'users', uid, 'expenses'),
      (snap) => {
        expensesData = snap.docs.map((docItem) => ({
          id: docItem.id,
          ...docItem.data(),
        }));
        mergeAndCalculate(expensesData, budgetsData);
      }
    );

    const unsubBud = onSnapshot(
      collection(db, 'users', uid, 'budgets'),
      (snap) => {
        budgetsData = snap.docs.map((docItem) => {
          const data = docItem.data();
          return {
            id: docItem.id,
            amount: parseFloat(data.amount) || 0,
            type: 'income',
            detail: t.addBudget, // 🌟 เปลี่ยนภาษาชื่อรายการเพิ่มงบ
            createdAt: data.createdAt || new Date().toISOString(),
          };
        });
        mergeAndCalculate(expensesData, budgetsData);
      }
    );

    return () => {
      unsubExp();
      unsubBud();
    };
  }, [language]); // 🌟 รีโหลดข้อมูลถ้าระบบมีการสลับภาษา

  const processDataByPeriod = () => {
    const grouped = {};
    transactions.forEach((tx) => {
      const d = new Date(tx.createdAt);
      let key = '';
      let sortKey = 0;

      if (activePeriod === 'Day') {
        key = `${d.getDate()}/${d.getMonth() + 1}`;
        sortKey = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      } else if (activePeriod === 'Week') {
        const weekOfMonth = Math.ceil(d.getDate() / 7);
        key = `W${weekOfMonth} ${d.getMonth() + 1}/${d.getFullYear().toString().slice(2)}`;
        sortKey = new Date(d.getFullYear(), d.getMonth(), (weekOfMonth - 1) * 7 + 1).getTime();
      } else if (activePeriod === 'Month') {
        // 🌟 เปลี่ยนชื่อเดือนให้ตรงกับภาษาที่เลือก
        const monthNames = language === 'th' 
          ? ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
          : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        
        key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`;
        sortKey = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      } else if (activePeriod === 'Year') {
        key = `${d.getFullYear()}`;
        sortKey = new Date(d.getFullYear(), 0, 1).getTime();
      }

      if (!grouped[key]) {
        grouped[key] = { label: key, income: 0, expense: 0, sortKey: sortKey };
      }
      const amt = parseFloat(tx.amount) || 0;
      if (tx.type === 'income') grouped[key].income += amt;
      else grouped[key].expense += amt;
    });

    let sortedData = Object.values(grouped).sort((a, b) => b.sortKey - a.sortKey);
    return sortedData.slice(0, 7);
  };

  const tableData = processDataByPeriod();
  const chartData = [...tableData].reverse();
  const chartLabels = chartData.map((item) => item.label);
  const chartValues = chartData.map((item) => chartType === 'expense' ? item.expense : item.income);

  const maxChartVal = Math.max(...chartValues, 10);
  const maxValue = maxChartVal * 1.2;
  const gridLines = [maxValue, maxValue * 0.75, maxValue * 0.5, maxValue * 0.25, 0].map((v) => Math.round(v));

  return (
    <SafeAreaView style={styles.mainContainer}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>{t.title}</Text>
        </View>

        {/* Summary Boxes */}
        <View style={styles.summaryTopRow}>
          <View style={[styles.summaryBox, { backgroundColor: COLOR_INCOME }]}>
            <Text style={styles.summaryBoxLabel}>{t.income}</Text>
            <Text style={styles.summaryBoxValue} numberOfLines={1}>
              {totalIncome.toLocaleString()} <Text style={{ fontSize: 16 }}>฿</Text>
            </Text>
          </View>
          <View style={{ width: 10 }} />
          <View style={[styles.summaryBox, { backgroundColor: COLOR_EXPENSE }]}>
            <Text style={styles.summaryBoxLabel}>{t.expense}</Text>
            <Text style={styles.summaryBoxValue} numberOfLines={1}>
              {totalExpense.toLocaleString()} <Text style={{ fontSize: 16 }}>฿</Text>
            </Text>
          </View>
        </View>

        {/* Period Tabs */}
        <View style={[styles.periodTabsContainer, { backgroundColor: CURRENT_PRIMARY_COLOR }]}>
          {['Day', 'Week', 'Month', 'Year'].map((period) => (
            <TouchableOpacity
              key={period}
              style={[styles.periodTab, activePeriod === period && styles.periodTabActive]}
              onPress={() => setActivePeriod(period)}>
              <Text style={[styles.periodTabText, activePeriod === period && { color: CURRENT_PRIMARY_COLOR }]}>
                {t.periods[period]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Chart Card */}
        <View style={[styles.chartCard, { borderColor: CURRENT_PRIMARY_COLOR }]}>
          <View style={styles.chartHeader}>
            <Text style={styles.cardTitle}>{t.chartTitle}</Text>
            <View style={styles.chartToggleBox}>
              <TouchableOpacity
                style={[styles.chartToggleBtn, chartType === 'expense' && { backgroundColor: COLOR_EXPENSE }]}
                onPress={() => setChartType('expense')}>
                <Text style={[styles.chartToggleText, chartType === 'expense' && { color: '#fff' }]}>{t.expense}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chartToggleBtn, chartType === 'income' && { backgroundColor: COLOR_INCOME }]}
                onPress={() => setChartType('income')}>
                <Text style={[styles.chartToggleText, chartType === 'income' && { color: '#fff' }]}>{t.income}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.chartArea}>
            <View style={styles.gridLinesContainer}>
              {gridLines.map((val, idx) => (
                <View key={idx} style={styles.gridLineRow}>
                  <Text style={styles.gridLineText} numberOfLines={1}>
                    {val > 1000 ? (val / 1000).toFixed(1) + 'k' : val}
                  </Text>
                  <View style={styles.gridLine} />
                </View>
              ))}
            </View>
            <View style={styles.barsContainer}>
              {chartValues.map((val, idx) => {
                const heightPercent = (val / maxValue) * 100;
                return (
                  <View key={idx} style={styles.barCol}>
                    {val > 0 && (
                      <Text
                        style={[styles.barValueText, { color: chartType === 'expense' ? COLOR_EXPENSE : COLOR_INCOME }]}
                        numberOfLines={1}>
                        {val > 1000 ? (val / 1000).toFixed(1) + 'k' : val}
                      </Text>
                    )}
                    <View style={styles.barWrapper}>
                      <View style={[styles.barFill, { height: `${heightPercent}%`, backgroundColor: chartType === 'expense' ? COLOR_EXPENSE : COLOR_INCOME, borderRadius: 4 }]} />
                    </View>
                    <Text style={styles.barLabel} numberOfLines={1}>{chartLabels[idx]}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* Data Table */}
        <View style={[styles.tableCard, { borderColor: CURRENT_PRIMARY_COLOR }]}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, { flex: 1 }]}>{t.tableHeaderPeriod}</Text>
            <Text style={[styles.tableHeaderText, { flex: 1.5, textAlign: 'center', color: COLOR_INCOME }]}>{t.income}</Text>
            <Text style={[styles.tableHeaderText, { flex: 1.5, textAlign: 'right', color: COLOR_EXPENSE }]}>{t.expense}</Text>
          </View>

          {tableData.length > 0 ? (
            tableData.map((item, index) => (
              <View key={index} style={styles.tableRow}>
                <Text style={[styles.tableRowText, { flex: 1, fontWeight: 'bold' }]} numberOfLines={1}>{item.label}</Text>
                <Text style={[styles.tableRowText, { flex: 1.5, textAlign: 'center', color: COLOR_INCOME, fontWeight: 'bold' }]}>+{item.income.toLocaleString()}</Text>
                <Text style={[styles.tableRowText, { flex: 1.5, textAlign: 'right', color: COLOR_EXPENSE, fontWeight: 'bold' }]}>-{item.expense.toLocaleString()}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>{t.noData}</Text>
          )}
        </View>
      </ScrollView>
      <BottomMenu />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120 },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 10 : 40,
    marginBottom: 20,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: TEXT_DARK },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  summaryBox: {
    flex: 1,
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBoxLabel: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  summaryBoxValue: { fontSize: 22, color: '#ffffff', fontWeight: 'bold' },
  periodTabsContainer: {
    flexDirection: 'row',
    borderRadius: 25,
    padding: 5,
    marginBottom: 20,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
  periodTabActive: { backgroundColor: '#ffffff' },
  periodTabText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
  chartCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 20,
    marginBottom: 20,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: TEXT_DARK },
  chartToggleBox: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 15,
    padding: 3,
  },
  chartToggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 15,
    borderRadius: 12,
  },
  chartToggleText: { fontSize: 12, fontWeight: 'bold', color: '#A0AEC0' },
  chartArea: { height: 180, position: 'relative' },
  gridLinesContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 20,
    justifyContent: 'space-between',
  },
  gridLineRow: { flexDirection: 'row', alignItems: 'center' },
  gridLineText: {
    width: 28,
    fontSize: 10,
    color: '#A0AEC0',
    textAlign: 'right',
    marginRight: 10,
  },
  gridLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  barsContainer: {
    flexDirection: 'row',
    position: 'absolute',
    left: 38,
    right: 0,
    bottom: 0,
    top: 0,
    justifyContent: 'space-between',
    paddingHorizontal: 5,
  },
  barCol: { alignItems: 'center', justifyContent: 'flex-end', flex: 1 },
  barValueText: { fontSize: 9, fontWeight: 'bold', marginBottom: 5 },
  barWrapper: { flex: 1, width: 20, justifyContent: 'flex-end', minHeight: 1 },
  barFill: { width: '100%', minHeight: 2 },
  barLabel: {
    fontSize: 9,
    color: '#A0AEC0',
    marginTop: 10,
    fontWeight: 'bold',
  },
  tableCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1.5,
    borderBottomColor: '#E5C9A6',
    paddingBottom: 15,
    marginBottom: 10,
  },
  tableHeaderText: { fontSize: 14, fontWeight: 'bold', color: '#718096' },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
    paddingVertical: 15,
  },
  tableRowText: { fontSize: 14, color: TEXT_DARK },
  emptyText: {
    textAlign: 'center',
    color: '#A0AEC0',
    fontStyle: 'italic',
    paddingVertical: 20,
  },
});