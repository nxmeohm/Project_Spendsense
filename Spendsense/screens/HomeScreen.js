import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  AppState,
  Modal,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import BottomMenu from '../ButtomMenu';
import DateTimePicker from '@react-native-community/datetimepicker';
import { 
  signOut, 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  getDoc,
} from 'firebase/firestore';

const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';

export default function HomeScreen({ navigation }) {
  const { themeColor, language } = useContext(ThemeContext) || {};
  const CURRENT_PRIMARY_COLOR = themeColor || '#D47A2B';

  const [username, setUsername] = useState('User');
  const [avatar, setAvatar] = useState('😊');
  const [totalBudget, setTotalBudget] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [transactions, setTransactions] = useState([]);
  
  // States: การแจ้งเตือน
  const [announcements, setAnnouncements] = useState([]);
  const [dismissedAnnounceId, setDismissedAnnounceId] = useState(null);
  const [isNotifModalVisible, setNotifModalVisible] = useState(false);
  const [directMessage, setDirectMessage] = useState('');
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [messageTimestamp, setMessageTimestamp] = useState(null);

  // States: ดูทั้งหมด & ลบรายการ
  const [isAllTxModalVisible, setAllTxModalVisible] = useState(false);
  const [filterDate, setFilterDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isTxDetailModalVisible, setTxDetailModalVisible] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);

  // 🌟 States: ระบบภารกิจ (Challenges) 🌟
  const [globalChallenges, setGlobalChallenges] = useState([]);
  const [joinedChallenges, setJoinedChallenges] = useState([]);
  const [isChallengeModalVisible, setChallengeModalVisible] = useState(false);
  const [isFundModalVisible, setFundModalVisible] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [fundAmount, setFundAmount] = useState('');

  const t = {
    th: {
      hi: 'สวัสดี',
      remaining: 'ยอดเงินคงเหลือ (Remaining)',
      totalBudget: 'งบประมาณรวม',
      used: 'ใช้ไปแล้ว',
      recent: 'รายการล่าสุด',
      seeAll: 'ดูทั้งหมด >',
      allTxTitle: 'ประวัติทั้งหมด',
      unit: 'บาท',
      notifTitle: 'การแจ้งเตือน',
      noNotif: 'ไม่มีการแจ้งเตือนใหม่ในขณะนี้',
      adminPost: 'ประกาศจากระบบ',
      filterByDate: 'ค้นหาตามวันที่:',
      clear: 'ล้าง',
      selectDate: 'เลือกวันที่',
      noData: 'ไม่พบรายการในวันที่เลือก',
      confirmDelTitle: 'ยืนยันการลบ',
      confirmDelMsg: 'คุณแน่ใจหรือไม่ว่าต้องการลบรายการนี้?',
      cancel: 'ยกเลิก',
      delete: 'ลบ',
      directMessageTitle: 'ข้อความถึงคุณ',
      suspendedTitle: 'บัญชีถูกระงับ',
      suspendedMsg: 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
      txDetailTitle: 'รายละเอียดรายการ',
      txDetailCategory: 'รายละเอียด / หมวดหมู่',
      txDetailDate: 'วันที่',
      txDetailTime: 'เวลา',
      txDetailLocation: 'สถานที่',
    },
    en: {
      hi: 'Hello',
      remaining: 'Remaining Balance',
      totalBudget: 'Total Budget',
      used: 'Total Spent',
      recent: 'Recent Transactions',
      seeAll: 'See All >',
      allTxTitle: 'All Transactions',
      unit: 'THB',
      notifTitle: 'Notifications',
      noNotif: 'No new notifications at this time',
      adminPost: 'System Announcement',
      filterByDate: 'Filter by Date:',
      clear: 'Clear',
      selectDate: 'Select Date',
      noData: 'No transactions on this date',
      confirmDelTitle: 'Confirm Delete',
      confirmDelMsg: 'Are you sure you want to delete this transaction?',
      cancel: 'Cancel',
      delete: 'Delete',
      directMessageTitle: 'Direct Message',
      suspendedTitle: 'Account Suspended',
      suspendedMsg: 'Your account has been suspended. Please contact the administrator.',
      txDetailTitle: 'Transaction Details',
      txDetailCategory: 'Detail / Category',
      txDetailDate: 'Date',
      txDetailTime: 'Time',
      txDetailLocation: 'Location',
    },
  }[language || 'th'];

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    setDoc(doc(db, 'users', uid), { isOnline: true }, { merge: true });

    const handleAppStateChange = (nextStatus) => {
      setDoc(doc(db, 'users', uid), { isOnline: nextStatus === 'active' }, { merge: true });
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    const handleBeforeUnload = () => {
      setDoc(doc(db, 'users', uid), { isOnline: false }, { merge: true });
    };

    if (Platform.OS === 'web') {
      window.addEventListener('beforeunload', handleBeforeUnload);
    }

    return () => {
      subscription.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      }
      setDoc(doc(db, 'users', uid), { isOnline: false }, { merge: true });
    };
  }, []);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    const unsubUser = onSnapshot(doc(db, 'users', uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.isSuspended === true) {
          if (Platform.OS === 'web') window.alert(`${t.suspendedTitle}\n${t.suspendedMsg}`);
          else Alert.alert(t.suspendedTitle, t.suspendedMsg);
          signOut(auth).then(() => navigation.replace('Login'));
          return;
        }
        if (data.username) setUsername(data.username);
        if (data.avatar) setAvatar(data.avatar);
        if (data.dismissedAnnounceId) setDismissedAnnounceId(data.dismissedAnnounceId);
        setDirectMessage(data.directMessage || '');
        setHasNewMessage(data.hasNewMessage || false);
        setMessageTimestamp(data.messageTimestamp || null);
      }
    });

    const unsubBudgets = onSnapshot(collection(db, 'users', uid, 'budgets'), (snap) => {
      let sum = 0;
      snap.forEach((d) => (sum += d.data().amount || 0));
      setTotalBudget(sum);
    });

    const unsubExpenses = onSnapshot(collection(db, 'users', uid, 'expenses'), (snap) => {
      let expSum = 0;
      let list = [];
      snap.forEach((docItem) => {
        const data = docItem.data();
        list.push({ id: docItem.id, ...data });
        if (data.type === 'expense') expSum += data.amount || 0;
      });
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setTotalExpense(expSum);
      setTransactions(list);
    });

    const unsubAnnounce = onSnapshot(doc(db, 'settings', 'announcement'), (docSnap) => {
      if (docSnap.exists() && docSnap.data().isActive === true) {
        const data = docSnap.data();
        const announceId = data.updatedAt ? `announce_${data.updatedAt}` : 'global_announce';
        setAnnouncements([{ id: announceId, ...data }]);
      } else {
        setAnnouncements([]);
      }
    });

    const unsubGlobalChallenges = onSnapshot(collection(db, 'challenges'), (snap) => {
      let list = [];
      snap.forEach(docItem => list.push({ id: docItem.id, ...docItem.data() }));
      setGlobalChallenges(list);
    });

    const unsubJoinedChallenges = onSnapshot(collection(db, 'users', uid, 'joinedChallenges'), (snap) => {
      let list = [];
      snap.forEach(docItem => list.push({ id: docItem.id, ...docItem.data() }));
      setJoinedChallenges(list);
    });

    return () => {
      unsubUser();
      unsubBudgets();
      unsubExpenses();
      unsubAnnounce();
      unsubGlobalChallenges();
      unsubJoinedChallenges();
    };
  }, []);

  const handleDismissBanner = (id) => {
    setDismissedAnnounceId(id);
    if (auth.currentUser) {
      setDoc(doc(db, 'users', auth.currentUser.uid), { dismissedAnnounceId: id }, { merge: true });
    }
  };

  const handleOpenNotifModal = () => {
    setNotifModalVisible(true);
    if (hasNewMessage && auth.currentUser) {
      updateDoc(doc(db, 'users', auth.currentUser.uid), { hasNewMessage: false });
    }
  };

  const handleClearDirectMessage = () => {
    if (!auth.currentUser) return;
    setDirectMessage('');
    setHasNewMessage(false);
    updateDoc(doc(db, 'users', auth.currentUser.uid), {
      directMessage: '',
      hasNewMessage: false,
      messageTimestamp: null
    });
  };

  const handleDeleteTransaction = (id) => {
    const deleteAction = () => {
      deleteDoc(doc(db, 'users', auth.currentUser.uid, 'expenses', id));
      setTxDetailModalVisible(false);
    };
    if (Platform.OS === 'web') {
      if (window.confirm(t.confirmDelMsg)) deleteAction();
    } else {
      Alert.alert(t.confirmDelTitle, t.confirmDelMsg, [
        { text: t.cancel, style: 'cancel' },
        { text: t.delete, onPress: deleteAction, style: 'destructive' },
      ]);
    }
  };

  // 🌟 ฟังก์ชันเข้าร่วมภารกิจ
  const handleJoinChallenge = (challenge) => {
    if (!auth.currentUser) return;
    setDoc(doc(db, 'users', auth.currentUser.uid, 'joinedChallenges', challenge.id), {
      title: challenge.title,
      targetAmount: challenge.targetAmount,
      rewardBadge: challenge.rewardBadge || '🏆',
      savedAmount: 0,
      joinedAt: new Date().toISOString()
    }).then(() => {
      if (Platform.OS === 'web') window.alert('เข้าร่วมภารกิจสำเร็จ!');
      else Alert.alert('สำเร็จ', 'เข้าร่วมภารกิจสำเร็จ!');
    });
  };

  // 🌟 ฟังก์ชันหยอดกระปุกภารกิจ
  const handleFundChallenge = async () => {
    const amt = parseFloat(fundAmount);
    if (!amt || amt <= 0) {
      if (Platform.OS === 'web') window.alert('กรุณากรอกจำนวนเงินให้ถูกต้อง');
      else Alert.alert('แจ้งเตือน', 'กรุณากรอกจำนวนเงินให้ถูกต้อง');
      return;
    }
    if (amt > remaining) {
      if (Platform.OS === 'web') window.alert('ยอดเงินคงเหลือไม่เพียงพอ!');
      else Alert.alert('แจ้งเตือน', 'ยอดเงินคงเหลือไม่เพียงพอ!');
      return;
    }

    try {
      const docRef = doc(db, 'users', auth.currentUser.uid, 'joinedChallenges', selectedChallenge.id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        await updateDoc(docRef, {
          savedAmount: (parseFloat(docSnap.data().savedAmount) || 0) + amt
        });
        setFundAmount('');
        setFundModalVisible(false);
        if (Platform.OS === 'web') window.alert('หยอดกระปุกสำเร็จ!');
        else Alert.alert('สำเร็จ', 'หยอดกระปุกสำเร็จ!');
      }
    } catch (error) {
      if (Platform.OS === 'web') window.alert(error.message);
      else Alert.alert('Error', error.message);
    }
  };

  // 🌟 ฟังก์ชันถอนเงินจากภารกิจ (ลบข้อมูลและคืนเงินสู่ระบบหลัก)
  const handleWithdrawChallenge = (challengeId, title) => {
    const executeWithdraw = async () => {
      try {
        await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'joinedChallenges', challengeId));
        if (Platform.OS === 'web') window.alert(`ถอนเงินจากภารกิจ "${title}" สำเร็จ!\nเงินออมถูกคืนสู่งบประมาณหลักแล้ว`);
        else Alert.alert('สำเร็จ', `ถอนเงินจากภารกิจ "${title}" สำเร็จ!\nเงินออมถูกคืนสู่งบประมาณหลักแล้ว`);
      } catch (error) {
        if (Platform.OS === 'web') window.alert(error.message);
        else Alert.alert('Error', error.message);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`คุณต้องการถอนเงินออมจากภารกิจ "${title}" กลับสู่งบประมาณหลักใช่หรือไม่?`)) executeWithdraw();
    } else {
      Alert.alert('ถอนเงินภารกิจ', `คุณต้องการถอนเงินออมจากภารกิจ "${title}" กลับสู่งบประมาณหลักใช่หรือไม่?`, [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ถอนเงิน', style: 'default', onPress: executeWithdraw }
      ]);
    }
  };

  // รวมยอดเงินในภารกิจทั้งหมดเพื่อนำไปหักลบออกจาก remaining budget
  const totalJoinedGoalsAllocated = joinedChallenges.reduce((sum, ch) => sum + (parseFloat(ch.savedAmount) || 0), 0);

  const latestAnnounce = announcements.length > 0 ? announcements[0] : null;
  const showBanner = latestAnnounce && latestAnnounce.id !== dismissedAnnounceId;
  const remaining = totalBudget - totalExpense - totalJoinedGoalsAllocated; 
  
  const d = new Date();
  const todayDateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

  const filteredTransactions = filterDate
    ? transactions.filter((tx) => tx.date === filterDate)
    : transactions;
  let lastHeaderDate = '';

  const renderTxItem = (item, index, isLast) => {
    const dateObj = new Date(item.createdAt);
    const dateStr =
      item.date ||
      `${dateObj.getFullYear()}-${String(
        dateObj.getMonth() + 1
      ).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
    const isIncome = item.type === 'income';

    return (
      <TouchableOpacity
        key={item.id}
        activeOpacity={0.6}
        style={[styles.txItem, isLast && { borderBottomWidth: 0 }]}
        onPress={() => {
          setSelectedTx(item);
          setTxDetailModalVisible(true);
        }}
      >
        <View style={styles.txLeft}>
          <View style={[styles.txIconCircle, { borderColor: CURRENT_PRIMARY_COLOR }]}>
            <Ionicons name={isIncome ? 'wallet-outline' : 'receipt-outline'} size={22} color={CURRENT_PRIMARY_COLOR} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.txName} numberOfLines={1}>
              {item.detail || item.categoryName || 'ไม่ระบุ'}
            </Text>
            <Text style={styles.txDate}>{dateStr}</Text>
          </View>
        </View>
        
        <View style={styles.txRight}>
          <View style={{ alignItems: 'flex-end', marginRight: 10 }}>
            <Text style={[styles.txAmount, { color: isIncome ? '#34A853' : '#E53E3E' }]}>
              {isIncome ? '+' : '-'}{item.amount?.toLocaleString('en-US', { minimumFractionDigits: 0 })}
            </Text>
            <Text style={styles.txUnit}>{t.unit}</Text>
          </View>
          <TouchableOpacity
            onPress={(e) => {
              if (Platform.OS === 'web') e.stopPropagation();
              handleDeleteTransaction(item.id);
            }}
            style={{ padding: 8, zIndex: 10 }}>
            <Ionicons name="trash-outline" size={22} color="#1e293b" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.mainContainer}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.headerContainer}>
          <View style={styles.userInfo}>
            <View style={[styles.avatarCircle, { borderColor: CURRENT_PRIMARY_COLOR }]}>
              <Text style={styles.avatarText}>{avatar}</Text>
            </View>
            <Text style={styles.greetingText}>{t.hi}, {username}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            
            {/* ปุ่ม ภารกิจส่วนรวม */}
            <TouchableOpacity onPress={() => setChallengeModalVisible(true)} style={{ marginRight: 15 }}>
              <Ionicons name="trophy-outline" size={26} color={CURRENT_PRIMARY_COLOR} />
            </TouchableOpacity>

            <TouchableOpacity onPress={handleOpenNotifModal} style={{ marginRight: 15 }}>
              <Ionicons name="notifications-outline" size={26} color={CURRENT_PRIMARY_COLOR} />
              {(showBanner || hasNewMessage) && <View style={styles.notifBadge} />}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
              <Ionicons name="settings-outline" size={26} color={CURRENT_PRIMARY_COLOR} />
            </TouchableOpacity>
          </View>
        </View>

        {hasNewMessage && directMessage !== '' && (
          <View style={[styles.announcementBanner, { backgroundColor: '#E53E3E', marginBottom: 10 }]}>
            <Ionicons name="warning" size={22} color="#fff" />
            <Text style={styles.announcementText} numberOfLines={2}>
              {t.directMessageTitle}: {directMessage}
            </Text>
            <TouchableOpacity onPress={handleOpenNotifModal}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13, marginRight: 15, textDecorationLine: 'underline' }}>อ่าน</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleClearDirectMessage}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        )}

        {showBanner && (
          <View style={styles.announcementBanner}>
            <Ionicons name="megaphone" size={22} color="#fff" />
            <Text style={styles.announcementText} numberOfLines={2}>
              {latestAnnounce.message}
            </Text>
            <TouchableOpacity onPress={() => handleDismissBanner(latestAnnounce.id)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.mainCard, { backgroundColor: CURRENT_PRIMARY_COLOR }]}>
          <Text style={styles.cardLabel}>{t.remaining}</Text>
          <Text style={styles.mainAmount}>
            {remaining.toLocaleString('en-US', { minimumFractionDigits: 2 })} <Text style={styles.currencyText}>{t.unit}</Text>
          </Text>
          <View style={styles.datePill}>
            <Text style={styles.datePillText}>{todayDateStr}</Text>
          </View>
        </View>

        <View style={[styles.summaryRow, { borderColor: CURRENT_PRIMARY_COLOR }]}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryTitle}>{t.totalBudget}</Text>
            <Text style={[styles.summaryAmount, { color: CURRENT_PRIMARY_COLOR }]}>{totalBudget.toLocaleString()}</Text>
            <Text style={styles.summaryUnit}>{t.unit}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryTitle}>{t.used}</Text>
            <Text style={[styles.summaryAmount, { color: '#E53E3E' }]}>{totalExpense.toLocaleString()}</Text>
            <Text style={styles.summaryUnit}>{t.unit}</Text>
          </View>
        </View>

        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentTitle}>{t.recent}</Text>
            <TouchableOpacity onPress={() => setAllTxModalVisible(true)}>
              <Text style={styles.seeAllText}>{t.seeAll}</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.txList, { borderColor: CURRENT_PRIMARY_COLOR }]}>
            {transactions.slice(0, 4).map((item, index) => renderTxItem(item, index, index === 3))}
            {transactions.length === 0 && <Text style={styles.emptyText}>{t.noData}</Text>}
          </View>
        </View>
      </ScrollView>

      {/* 🌟 MODAL: ภารกิจส่วนรวม 🌟 */}
      <Modal visible={isChallengeModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContentFixed, { height: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🏆 ภารกิจส่วนรวม</Text>
              <TouchableOpacity onPress={() => setChallengeModalVisible(false)} style={styles.closeModalBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: '#718096', marginBottom: 15 }}>เข้าร่วมภารกิจที่แอดมินสร้างไว้ เพื่อสร้างวินัยในการออมเงินร่วมกัน!</Text>
            
            <ScrollView showsVerticalScrollIndicator={false}>
              {globalChallenges.map(challenge => {
                const joinedData = joinedChallenges.find(j => j.id === challenge.id);
                
                // หากเข้าร่วมแล้ว
                if (joinedData) {
                  const progress = Math.min((joinedData.savedAmount / joinedData.targetAmount) * 100, 100);
                  const isCompleted = progress >= 100;

                  return (
                    <View key={challenge.id} style={[styles.challengeCard, { borderColor: isCompleted ? '#34A853' : CURRENT_PRIMARY_COLOR }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <Text style={styles.challengeTitle}>{challenge.title}</Text>
                        <Text style={{ fontSize: 20 }}>{challenge.rewardBadge || '🏆'}</Text>
                      </View>
                      {challenge.description ? <Text style={styles.challengeDesc}>{challenge.description}</Text> : null}
                      
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                        <Text style={{ fontSize: 13, color: '#718096', fontWeight: 'bold' }}>ความคืบหน้า</Text>
                        <Text style={{ fontSize: 13, color: TEXT_DARK, fontWeight: 'bold' }}>
                          {Number(joinedData.savedAmount).toLocaleString()} / {Number(joinedData.targetAmount).toLocaleString()} บาท
                        </Text>
                      </View>
                      
                      <View style={styles.progressBg}>
                        <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: isCompleted ? '#34A853' : CURRENT_PRIMARY_COLOR }]} />
                      </View>

                      {isCompleted ? (
                        <View style={{ marginTop: 10 }}>
                          <View style={{ backgroundColor: '#E6FFEA', padding: 10, borderRadius: 8, alignItems: 'center', marginBottom: 10 }}>
                            <Text style={{ color: '#34A853', fontWeight: 'bold' }}>🎉 ทำภารกิจสำเร็จแล้ว!</Text>
                          </View>
                          {/* 🌟 ปุ่มใหม่: ถอนเงินเข้ากระเป๋าหลัก 🌟 */}
                          <TouchableOpacity 
                            style={[styles.fundChallengeBtn, { backgroundColor: '#34A853' }]}
                            onPress={() => handleWithdrawChallenge(joinedData.id, joinedData.title)}
                          >
                            <Text style={{ color: '#fff', fontWeight: 'bold' }}>ถอนเงินเข้ากระเป๋าหลัก</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity 
                          style={[styles.fundChallengeBtn, { backgroundColor: CURRENT_PRIMARY_COLOR }]}
                          onPress={() => { setSelectedChallenge(joinedData); setFundModalVisible(true); }}
                        >
                          <Text style={{ color: '#fff', fontWeight: 'bold' }}>หยอดกระปุก</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                } 
                
                // หากยังไม่ได้เข้าร่วม
                else {
                  return (
                    <View key={challenge.id} style={[styles.challengeCard, { borderColor: '#E2E8F0' }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <Text style={styles.challengeTitle}>{challenge.title}</Text>
                        <Text style={{ fontSize: 20 }}>{challenge.rewardBadge || '🏆'}</Text>
                      </View>
                      {challenge.description ? <Text style={styles.challengeDesc}>{challenge.description}</Text> : null}
                      
                      <Text style={{ fontWeight: 'bold', color: CURRENT_PRIMARY_COLOR, marginBottom: 15 }}>
                        เป้าหมาย: {Number(challenge.targetAmount).toLocaleString()} บาท
                      </Text>
                      
                      <TouchableOpacity 
                        style={[styles.fundChallengeBtn, { backgroundColor: '#FDFBF4', borderWidth: 1, borderColor: CURRENT_PRIMARY_COLOR }]}
                        onPress={() => handleJoinChallenge(challenge)}
                      >
                        <Text style={{ color: CURRENT_PRIMARY_COLOR, fontWeight: 'bold' }}>เข้าร่วมภารกิจ</Text>
                      </TouchableOpacity>
                    </View>
                  );
                }
              })}
              
              {globalChallenges.length === 0 && (
                <Text style={styles.emptyText}>ยังไม่มีภารกิจในระบบขณะนี้</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 🌟 MODAL: หยอดกระปุกภารกิจ 🌟 */}
      <Modal visible={isFundModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentFixedTx}>
            <View style={styles.modalHeaderTx}>
              <Text style={styles.modalTitleTx}>หยอดกระปุกภารกิจ</Text>
              <TouchableOpacity onPress={() => setFundModalVisible(false)} style={styles.closeModalBtnTx}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: TEXT_DARK, marginBottom: 15, fontWeight: 'bold', fontSize: 16 }}>
              ภารกิจ: {selectedChallenge?.title}
            </Text>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>ระบุจำนวนเงิน (บาท)</Text>
            </View>
            <View style={{ borderWidth: 1.5, borderColor: CURRENT_PRIMARY_COLOR, borderRadius: 12, paddingHorizontal: 15, marginBottom: 25, backgroundColor: '#fff', height: 55, justifyContent: 'center' }}>
              <TextInput
                style={{ fontSize: 18, color: TEXT_DARK, fontWeight: 'bold' }}
                value={fundAmount}
                onChangeText={setFundAmount}
                keyboardType="numeric"
                placeholder="0"
                autoFocus={true}
              />
            </View>
            
            <TouchableOpacity 
              style={{ backgroundColor: CURRENT_PRIMARY_COLOR, padding: 15, borderRadius: 12, alignItems: 'center' }}
              onPress={handleFundChallenge}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>ยืนยันการหยอดกระปุก</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: ดูประวัติทั้งหมด */}
      <Modal visible={isAllTxModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentFixed}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t.allTxTitle}</Text>
              <TouchableOpacity
                onPress={() => { setAllTxModalVisible(false); setFilterDate(''); }}
                style={styles.closeModalBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <View style={styles.filterContainer}>
              <Text style={styles.filterLabel}>{t.filterByDate}</Text>
              <View style={styles.datePickerRow}>
                {Platform.OS === 'web' ? (
                  <TouchableOpacity
                    style={[styles.mobileDateBtn, { borderColor: CURRENT_PRIMARY_COLOR, position: 'relative' }]}
                    onPress={() => document.getElementById('webDatePicker').showPicker()}>
                    <Ionicons name="calendar-outline" size={20} color={CURRENT_PRIMARY_COLOR} style={{ marginRight: 10 }} />
                    <Text style={{ color: filterDate ? TEXT_DARK : '#A0AEC0', fontSize: 15 }}>{filterDate || t.selectDate}</Text>
                    <input
                      id="webDatePicker"
                      type="date"
                      value={filterDate}
                      onChange={(e) => setFilterDate(e.target.value)}
                      style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', cursor: 'pointer', left: 0, top: 0 }}
                    />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity onPress={() => setShowDatePicker(true)} style={[styles.mobileDateBtn, { borderColor: CURRENT_PRIMARY_COLOR }]}>
                    <Ionicons name="calendar-outline" size={20} color={CURRENT_PRIMARY_COLOR} style={{ marginRight: 10 }} />
                    <Text style={{ color: filterDate ? TEXT_DARK : '#A0AEC0', fontSize: 15 }}>{filterDate || t.selectDate}</Text>
                  </TouchableOpacity>
                )}
                {filterDate !== '' && (
                  <TouchableOpacity onPress={() => setFilterDate('')} style={styles.clearBtn}>
                    <Text style={styles.clearBtnText}>{t.clear}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
            <ScrollView showsVerticalScrollIndicator={true} style={{ flex: 1 }}>
              <View style={[styles.txList, { borderWidth: 0, paddingHorizontal: 0, elevation: 0 }]}>
                {filteredTransactions.map((item, index) => {
                  const showHeader = item.date !== lastHeaderDate;
                  lastHeaderDate = item.date;
                  return (
                    <View key={item.id}>
                      {showHeader && (
                        <View style={[styles.dateHeader, { borderLeftColor: CURRENT_PRIMARY_COLOR }]}>
                          <Text style={styles.dateHeaderText}>{item.date}</Text>
                        </View>
                      )}
                      {renderTxItem(item, index, index === filteredTransactions.length - 1)}
                    </View>
                  );
                })}
                {filteredTransactions.length === 0 && <Text style={styles.emptyText}>{t.noData}</Text>}
              </View>
            </ScrollView>
          </View>
        </View>
        {showDatePicker && Platform.OS !== 'web' && (
          <DateTimePicker
            value={filterDate ? new Date(filterDate) : new Date()}
            mode="date"
            display="default"
            onChange={(e, date) => {
              setShowDatePicker(false);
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

      {/* MODAL: รายละเอียดธุรกรรม */}
      <Modal visible={isTxDetailModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlayTx}>
          <View style={[styles.modalContentFixedTx, { height: 'auto', padding: 30, borderRadius: 28 }]}>
            <View style={styles.modalHeaderTx}>
              <Text style={styles.modalTitleTx}>{t.txDetailTitle}</Text>
              <TouchableOpacity onPress={() => setTxDetailModalVisible(false)} style={styles.closeModalBtnTx}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            {selectedTx && (
              <View style={{ paddingVertical: 10 }}>
                <View style={{ alignItems: 'center', marginBottom: 25 }}>
                  <View style={[styles.txIconCircle, { width: 70, height: 70, borderRadius: 35, marginBottom: 15, borderWidth: 2, borderColor: CURRENT_PRIMARY_COLOR, backgroundColor: '#FDFBF4' }]}>
                    <Ionicons name={selectedTx.type === 'income' ? 'wallet' : 'receipt'} size={34} color={CURRENT_PRIMARY_COLOR} />
                  </View>
                  <Text style={{ fontSize: 32, fontWeight: 'bold', color: selectedTx.type === 'income' ? '#34A853' : '#E53E3E' }}>
                    {selectedTx.type === 'income' ? '+' : '-'}{selectedTx.amount?.toLocaleString('en-US')} <Text style={{fontSize: 20}}>{t.unit}</Text>
                  </Text>
                </View>
                <View style={{ backgroundColor: '#FDFBF4', borderRadius: 16, padding: 20, borderWidth: 1.5, borderColor: '#E5C9A6' }}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t.txDetailCategory}:</Text>
                    <Text style={styles.detailValue}>{selectedTx.detail || selectedTx.categoryName || '-'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t.txDetailDate}:</Text>
                    <Text style={styles.detailValue}>{selectedTx.date || '-'}</Text>
                  </View>
                  {selectedTx.time && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{t.txDetailTime}:</Text>
                      <Text style={styles.detailValue}>{selectedTx.time}</Text>
                    </View>
                  )}
                  <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                    <Text style={styles.detailLabel}>{t.txDetailLocation}:</Text>
                    <Text style={styles.detailValue}>{selectedTx.locationName || '-'}</Text>
                  </View>
                </View>
                
                <TouchableOpacity 
                  onPress={() => handleDeleteTransaction(selectedTx.id)}
                  style={{ marginTop: 20, backgroundColor: '#FDECEC', padding: 15, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E53E3E' }}>
                  <Text style={{ color: '#E53E3E', fontWeight: 'bold', fontSize: 16 }}>
                    <Ionicons name="trash" size={16} /> {t.delete}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* MODAL: การแจ้งเตือน */}
      <Modal visible={isNotifModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t.notifTitle}</Text>
              <TouchableOpacity onPress={() => setNotifModalVisible(false)} style={styles.closeModalBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {directMessage !== '' && (
                <View style={[styles.notifItem, { borderColor: '#E53E3E', backgroundColor: '#FDECEC' }]}>
                  <View style={[styles.notifIconWrapper, { backgroundColor: '#fff' }]}>
                    <Ionicons name="warning" size={20} color="#E53E3E" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.notifTitleText, { color: '#E53E3E' }]}>{t.directMessageTitle}</Text>
                    <Text style={[styles.notifMessage, { color: '#C53030' }]}>{directMessage}</Text>
                    {messageTimestamp && (
                      <Text style={{ fontSize: 11, color: '#E53E3E', marginTop: 4, opacity: 0.8 }}>
                        {new Date(messageTimestamp).toLocaleString('en-GB')}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={handleClearDirectMessage} style={{ padding: 5, justifyContent: 'center' }}>
                    <Ionicons name="trash-outline" size={22} color="#E53E3E" />
                  </TouchableOpacity>
                </View>
              )}
              {announcements.map((item) => (
                <View key={item.id} style={styles.notifItem}>
                  <View style={styles.notifIconWrapper}>
                    <Ionicons name="megaphone" size={20} color="#E53E3E" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitleText}>{t.adminPost}</Text>
                    <Text style={styles.notifMessage}>{item.message}</Text>
                  </View>
                </View>
              ))}
              {announcements.length === 0 && directMessage === '' && (
                <Text style={styles.emptyText}>{t.noNotif}</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <BottomMenu />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 110 },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 20,
    marginTop: Platform.OS === 'ios' ? 10 : 30,
  },
  userInfo: { flexDirection: 'row', alignItems: 'center' },
  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fff',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  avatarText: { fontSize: 28 },
  greetingText: { fontSize: 18, fontWeight: 'bold', color: TEXT_DARK },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    backgroundColor: '#E53E3E',
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: APP_BG_COLOR,
  },
  announcementBanner: {
    flexDirection: 'row',
    backgroundColor: '#E30000',
    paddingVertical: 15,
    paddingHorizontal: 15,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: 'center',
  },
  announcementText: { 
     color: '#fff', 
     marginLeft: 10, 
     fontSize: 14, 
     fontWeight: 'bold', 
     flex: 1 
   },
  mainCard: {
    borderRadius: 20,
    padding: 25,
    position: 'relative',
    marginBottom: 25,
  },
  cardLabel: {
    fontSize: 14,
    color: '#fff',
    fontWeight: 'bold',
    marginBottom: 10,
  },
  mainAmount: { fontSize: 36, color: '#fff', fontWeight: 'bold' },
  currencyText: { fontSize: 18, fontWeight: 'normal' },
  datePill: {
    position: 'absolute',
    top: 25,
    right: 20,
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#fff',
  },
  datePillText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  summaryRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1.5,
    paddingVertical: 15,
    marginBottom: 25,
  },
  summaryCol: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  divider: { width: 1, backgroundColor: '#E2E8F0', height: '80%' },
  summaryTitle: {
    fontSize: 13,
    color: '#718096',
    fontWeight: 'bold',
    marginBottom: 5,
  },
  summaryAmount: { fontSize: 18, fontWeight: 'bold' },
  summaryUnit: { fontSize: 11, color: '#A0AEC0', marginTop: 2 },
  recentSection: { flex: 1 },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  recentTitle: { fontSize: 18, fontWeight: 'bold', color: TEXT_DARK },
  seeAllText: { fontSize: 14, fontWeight: 'bold', color: '#718096' },
  txList: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 5,
    borderWidth: 1.5,
  },
  txItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1.5,
    borderBottomColor: '#F3F0E6',
  },
  txLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  txIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
    backgroundColor: '#FDFBF4',
  },
  txName: { fontSize: 15, fontWeight: 'bold', color: TEXT_DARK },
  txDate: { fontSize: 12, color: '#A0AEC0' },
  txRight: { flexDirection: 'row', alignItems: 'center' },
  txAmount: { fontSize: 16, fontWeight: 'bold' },
  txUnit: { fontSize: 11, color: '#A0AEC0', textAlign: 'right' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    maxHeight: '80%',
  },
  modalContentFixed: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    width: '100%',
    height: '90%',
    display: 'flex',
    flexDirection: 'column',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
    paddingBottom: 15,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: TEXT_DARK },
  closeModalBtn: {
    backgroundColor: '#F3F0E6',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifItem: {
    flexDirection: 'row',
    backgroundColor: '#FDFBF4',
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E5C9A6',
    marginBottom: 15,
  },
  notifIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FDECEC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  notifTitleText: { fontSize: 14, fontWeight: 'bold', color: TEXT_DARK },
  notifMessage: { fontSize: 13, color: '#4A5568', lineHeight: 20 },
  emptyText: { textAlign: 'center', color: '#A0AEC0', paddingVertical: 20 },
  filterContainer: {
    marginBottom: 25,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 10,
  },
  datePickerRow: { flexDirection: 'row', alignItems: 'center' },
  mobileDateBtn: {
    flex: 1,
    height: 48,
    borderWidth: 1.5,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    backgroundColor: '#fff',
  },
  clearBtn: {
    marginLeft: 12,
    paddingHorizontal: 18,
    backgroundColor: '#FDECEC',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
  },
  clearBtnText: { color: '#E53E3E', fontWeight: 'bold', fontSize: 14 },
  dateHeader: {
    backgroundColor: '#FDFBF4',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 10,
    marginTop: 15,
    marginBottom: 5,
    borderLeftWidth: 4,
  },
  dateHeaderText: { fontSize: 13, fontWeight: 'bold', color: TEXT_DARK },
  modalOverlayTx: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    paddingHorizontal: 15,
  },
  modalContentFixedTx: {
    backgroundColor: '#fff',
    borderRadius: 30,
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
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5C9A6',
  },
  detailLabel: { fontSize: 15, color: '#718096', fontWeight: 'bold' },
  detailValue: { fontSize: 15, color: TEXT_DARK, fontWeight: 'bold', flex: 1, textAlign: 'right', marginLeft: 10 },

  // 🌟 Styles ใหม่สำหรับระบบภารกิจ 🌟
  challengeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 20,
    marginBottom: 15,
  },
  challengeTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: TEXT_DARK,
    flex: 1,
  },
  challengeDesc: {
    fontSize: 13,
    color: '#718096',
    marginBottom: 15,
  },
  progressBg: {
    width: '100%',
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 15,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  fundChallengeBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 5,
  }
});