import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  useWindowDimensions,
  Modal,
  TextInput,
  Alert,
  Switch,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import { BarChart } from 'react-native-chart-kit';
import DateTimePicker from '@react-native-community/datetimepicker';
import { doc, setDoc } from 'firebase/firestore'; // เหลือแค่นี้สำหรับ Online Status
import { sendPasswordResetEmail, signOut } from 'firebase/auth';

const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';
const PRIMARY_COLOR = '#D47A2B';
const GREEN_COLOR = '#34A853';

export default function AdminDashboardScreen({ navigation }) {
  const { language } = useContext(ThemeContext) || {};
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  // 🔗 URL ของ API (เปลี่ยน Localhost เป็น IP ได้ถ้าเทสต์บนมือถือจริง)
  const API_BASE_URL = 'http://localhost:3000/api';

  const [totalBalance, setTotalBalance] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [avgPerMonth, setAvgPerMonth] = useState(0);

  const [usersMap, setUsersMap] = useState({});
  const [usersList, setUsersList] = useState([]);
  const [rawExpenses, setRawExpenses] = useState([]);
  const [rawBudgets, setRawBudgets] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);

  // States: Modals & Data
  const [isTxModalVisible, setTxModalVisible] = useState(false);
  const [isUserModalVisible, setUserModalVisible] = useState(false);
  const [isAddUserModalVisible, setAddUserModalVisible] = useState(false);
  const [isEditUserModalVisible, setEditUserModalVisible] = useState(false);
  const [isUserDetailsModalVisible, setUserDetailsModalVisible] =
    useState(false);
  const [isAnnounceModalVisible, setAnnounceModalVisible] = useState(false);
  const [isAlertModalVisible, setAlertModalVisible] = useState(false);
  const [isMessageModalVisible, setMessageModalVisible] = useState(false);
  const [isChallengeModalVisible, setChallengeModalVisible] = useState(false);
  const [isFeedbackModalVisible, setFeedbackModalVisible] = useState(false);

  const [feedbacksList, setFeedbacksList] = useState([]);
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeDesc, setChallengeDesc] = useState('');
  const [challengeTarget, setChallengeTarget] = useState('');
  const [challengesList, setChallengesList] = useState([]);

  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('User');
  const [isSaving, setIsSaving] = useState(false);
  const [selectedRoleTab, setSelectedRoleTab] = useState('User');
  const [editTargetId, setEditTargetId] = useState('');
  const [editTargetUsername, setEditTargetUsername] = useState('');
  const [editTargetEmail, setEditTargetEmail] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [activePeriod, setActivePeriod] = useState('เดือน');
  const [chartFilter, setChartFilter] = useState('income');
  const [chartDataObj, setChartDataObj] = useState({
    labels: [''],
    incData: [0],
    expData: [0],
  });
  const [chartDate, setChartDate] = useState('');
  const [showChartDatePicker, setShowChartDatePicker] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [isAnnounceActive, setIsAnnounceActive] = useState(false);
  const [directMessageText, setDirectMessageText] = useState('');

  const selectedUserForDetails =
    usersList.find((u) => u.id === selectedUserId) || null;

  // Track Online Status
  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    setDoc(doc(db, 'users', uid), { isOnline: true }, { merge: true });
    return () =>
      setDoc(doc(db, 'users', uid), { isOnline: false }, { merge: true });
  }, []);

  // =======================================================
  // 🔵 1. ฟังก์ชันดึงข้อมูลทั้งหมดผ่าน API (Retrieve - 3+ แหล่ง)
  // =======================================================
  const fetchAdminData = async () => {
    try {
      // ดึง Users
      const resUsers = await fetch(`${API_BASE_URL}/users`);
      const dataUsers = await resUsers.json();
      if (dataUsers.success) {
        let uMap = {};
        dataUsers.data.forEach((u) => {
          uMap[u.id] = u;
        });
        setUsersMap(uMap);
        setUsersList(dataUsers.data);
        setTotalUsers(dataUsers.data.length);
      }
      // ดึง Expenses & Budgets
      const resExp = await fetch(`${API_BASE_URL}/admin/expenses`);
      const dataExp = await resExp.json();
      if (dataExp.success) setRawExpenses(dataExp.data);

      const resBud = await fetch(`${API_BASE_URL}/admin/budgets`);
      const dataBud = await resBud.json();
      if (dataBud.success) setRawBudgets(dataBud.data);

      // ดึง Feedbacks
      const resFb = await fetch(`${API_BASE_URL}/admin/feedbacks`);
      const dataFb = await resFb.json();
      if (dataFb.success) setFeedbacksList(dataFb.data);

      // ดึง Challenges
      const resCh = await fetch(`${API_BASE_URL}/admin/challenges`);
      const dataCh = await resCh.json();
      if (dataCh.success) setChallengesList(dataCh.data);

      // ดึง Announcement
      const resAn = await fetch(`${API_BASE_URL}/admin/announcement`);
      const dataAn = await resAn.json();
      if (dataAn.success && dataAn.data) {
        setAnnouncementText(dataAn.data.message || '');
        setIsAnnounceActive(dataAn.data.isActive || false);
      }
    } catch (err) {
      console.error('API Error:', err);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  // คำนวณสถิติ
  useEffect(() => {
    let allTx = [];
    let incSum = 0;
    let expSum = 0;
    rawExpenses.forEach((data) => {
      const uInfo = usersMap[data.uid] || {};
      const amount = parseFloat(data.amount) || 0;
      const date = new Date(data.createdAt);
      allTx.push({
        id: data.id,
        uid: data.uid,
        user: uInfo.username || 'Unknown',
        amount: amount,
        dateStr: `${String(date.getDate()).padStart(2, '0')}-${String(
          date.getMonth() + 1
        ).padStart(2, '0')}-${date.getFullYear()}`,
        createdAt: date.getTime(),
        type: data.type || 'expense',
      });
      if (data.type === 'income') incSum += amount;
      else expSum += amount;
    });
    rawBudgets.forEach((data) => {
      const uInfo = usersMap[data.uid] || {};
      const amount = parseFloat(data.amount) || 0;
      const date = new Date(data.createdAt || Date.now());
      allTx.push({
        id: data.id,
        uid: data.uid,
        user: uInfo.username || 'Unknown',
        amount: amount,
        dateStr: `${String(date.getDate()).padStart(2, '0')}-${String(
          date.getMonth() + 1
        ).padStart(2, '0')}-${date.getFullYear()}`,
        createdAt: date.getTime(),
        type: 'income',
      });
      incSum += amount;
    });
    setTotalBalance(incSum - expSum);
    setAvgPerMonth(expSum / (new Date().getMonth() + 1));
    allTx.sort((a, b) => b.createdAt - a.createdAt);
    setAllTransactions(allTx);
    setRecentTransactions(allTx.slice(0, 5));
  }, [usersMap, rawExpenses, rawBudgets]);

  // คำนวณกราฟ
  useEffect(() => {
    const grouped = {};
    let txToProcess = chartDate
      ? allTransactions.filter(
          (tx) => tx.createdAt <= new Date(chartDate).getTime() + 86399999
        )
      : allTransactions;

    txToProcess.forEach((tx) => {
      const d = new Date(tx.createdAt);
      let key = '';
      let sortKey = 0;
      if (activePeriod === 'วัน') {
        key = `${d.getDate()}/${d.getMonth() + 1}`;
        sortKey = new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate()
        ).getTime();
      } else if (activePeriod === 'สัปดาห์') {
        const w = Math.ceil(d.getDate() / 7);
        key = `W${w} ${d.getMonth() + 1}/${d
          .getFullYear()
          .toString()
          .slice(2)}`;
        sortKey = new Date(
          d.getFullYear(),
          d.getMonth(),
          (w - 1) * 7 + 1
        ).getTime();
      } else if (activePeriod === 'เดือน') {
        key = `${
          [
            'Jan',
            'Feb',
            'Mar',
            'Apr',
            'May',
            'Jun',
            'Jul',
            'Aug',
            'Sep',
            'Oct',
            'Nov',
            'Dec',
          ][d.getMonth()]
        } ${d.getFullYear().toString().slice(2)}`;
        sortKey = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      } else if (activePeriod === 'ปี') {
        key = `${d.getFullYear()}`;
        sortKey = new Date(d.getFullYear(), 0, 1).getTime();
      }

      if (!grouped[key])
        grouped[key] = { label: key, income: 0, expense: 0, sortKey: sortKey };
      const amt = parseFloat(tx.amount) || 0;
      if (tx.type === 'income') grouped[key].income += amt;
      else grouped[key].expense += amt;
    });

    let sortedData = Object.values(grouped)
      .sort((a, b) => b.sortKey - a.sortKey)
      .slice(0, isDesktop ? 6 : 5)
      .reverse();
    setChartDataObj({
      labels: sortedData.length > 0 ? sortedData.map((d) => d.label) : [''],
      incData: sortedData.length > 0 ? sortedData.map((d) => d.income) : [0],
      expData: sortedData.length > 0 ? sortedData.map((d) => d.expense) : [0],
    });
  }, [allTransactions, activePeriod, isDesktop, chartDate]);

  const suspiciousTransactions = allTransactions.filter(
    (tx) => tx.type === 'income' && tx.amount >= 1000000
  );

  const showPopup = (title, msg) => {
    if (Platform.OS === 'web') window.alert(`${title}\n${msg}`);
    else Alert.alert(title, msg);
  };

  const handleLogout = () => {
    signOut(auth).then(() => navigation.replace('Login'));
  };

  // =======================================================
  // 🟢 2. ฟังก์ชันเพิ่มข้อมูล (Create - 3 แหล่ง)
  // =======================================================
  const handleAddUser = async () => {
    if (!newUsername || !newEmail || !newPassword)
      return showPopup('แจ้งเตือน', 'กรุณากรอกข้อมูลให้ครบ');
    setIsSaving(true);
    try {
      // 1. สร้างบัญชีใน Authentication
      const apiKey = auth.app.options.apiKey;
      const resAuth = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: newEmail.trim(),
            password: newPassword,
            returnSecureToken: true,
          }),
        }
      );
      const dataAuth = await resAuth.json();
      if (!resAuth.ok) throw new Error(dataAuth.error.message);

      // 2. สร้างเอกสารด้วย API [Create 1]
      await fetch(`${API_BASE_URL}/admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: dataAuth.localId,
          data: {
            username: newUsername.trim(),
            email: newEmail.trim(),
            role: newRole,
            isOnline: false,
            createdAt: new Date().toISOString(),
          },
        }),
      });
      setAddUserModalVisible(false);
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      fetchAdminData();
      showPopup('สำเร็จ', 'เพิ่มผู้ใช้เรียบร้อย!');
    } catch (err) {
      showPopup('Error', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveChallenge = async () => {
    if (!challengeTitle.trim() || !challengeTarget)
      return showPopup('แจ้งเตือน', 'กรอกข้อมูลให้ครบ');
    setIsSaving(true);
    try {
      // [Create 2]
      await fetch(`${API_BASE_URL}/admin/challenges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: challengeTitle.trim(),
          description: challengeDesc.trim(),
          targetAmount: parseFloat(challengeTarget),
          rewardBadge: '🏆',
          isActive: true,
          createdAt: new Date().toISOString(),
        }),
      });
      setChallengeTitle('');
      setChallengeDesc('');
      setChallengeTarget('');
      fetchAdminData();
      showPopup('สำเร็จ', 'สร้างภารกิจสำเร็จ!');
    } catch (error) {
      showPopup('Error', error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAnnouncement = async () => {
    setIsSaving(true);
    try {
      // [Create 3] (Upsert)
      await fetch(`${API_BASE_URL}/admin/announcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: announcementText.trim(),
          isActive: isAnnounceActive,
          updatedAt: new Date().toISOString(),
        }),
      });
      setAnnounceModalVisible(false);
      fetchAdminData();
      showPopup('สำเร็จ', 'บันทึกประกาศสำเร็จ!');
    } catch (error) {
      showPopup('Error', error.message);
    } finally {
      setIsSaving(false);
    }
  };

  // =======================================================
  // 🟡 3. ฟังก์ชันแก้ไขข้อมูล (Update - 3 แหล่ง)
  // =======================================================
  const handleSaveEditUser = async () => {
    if (!editTargetUsername.trim())
      return showPopup('แจ้งเตือน', 'กรุณากรอกชื่อ');
    setIsSaving(true);
    try {
      // [Update 1]
      await fetch(`${API_BASE_URL}/admin/users/${editTargetId}/edit`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: editTargetUsername.trim() }),
      });
      setEditUserModalVisible(false);
      fetchAdminData();
      showPopup('สำเร็จ', 'แก้ไขชื่อผู้ใช้สำเร็จ!');
    } catch (error) {
      showPopup('Error', error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSuspendUser = async () => {
    if (!selectedUserForDetails) return;
    const isSuspended = selectedUserForDetails.isSuspended || false;
    const msg = `ยืนยันการ ${
      isSuspended ? 'ปลดแบน' : 'ระงับการใช้งาน'
    } บัญชีนี้?`;
    const action = async () => {
      try {
        // [Update 2]
        await fetch(
          `${API_BASE_URL}/admin/users/${selectedUserForDetails.id}/suspend`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isSuspended: !isSuspended }),
          }
        );
        fetchAdminData();
        showPopup('สำเร็จ', 'อัปเดตสถานะบัญชีสำเร็จ!');
      } catch (err) {
        showPopup('Error', err.message);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) action();
    } else
      Alert.alert('ยืนยัน', msg, [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ยืนยัน', onPress: action },
      ]);
  };

  const handleSendDirectMessage = async () => {
    if (!directMessageText.trim())
      return showPopup('แจ้งเตือน', 'พิมพ์ข้อความก่อนส่ง');
    setIsSaving(true);
    try {
      // [Update 3]
      await fetch(`${API_BASE_URL}/admin/users/${selectedUserId}/message`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: directMessageText.trim(),
          timestamp: new Date().toISOString(),
        }),
      });
      setMessageModalVisible(false);
      setDirectMessageText('');
      fetchAdminData();
      showPopup('สำเร็จ', 'ส่งแชทสำเร็จ!');
    } catch (err) {
      showPopup('Error', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // =======================================================
  // 🔴 4. ฟังก์ชันลบข้อมูล (Delete - 3 แหล่ง)
  // =======================================================
  const handleDeleteUser = async (userId, username) => {
    const msg = `ยืนยันการลบผู้ใช้ "${username}" อย่างถาวร?`;
    const action = async () => {
      try {
        // [Delete 1]
        await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
          method: 'DELETE',
        });
        fetchAdminData();
        showPopup('สำเร็จ', 'ลบผู้ใช้สำเร็จ!');
      } catch (error) {
        showPopup('Error', error.message);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) action();
    } else
      Alert.alert('ยืนยัน', msg, [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ลบ', style: 'destructive', onPress: action },
      ]);
  };

  const handleDeleteChallenge = (id) => {
    const action = async () => {
      try {
        // [Delete 2]
        await fetch(`${API_BASE_URL}/admin/challenges/${id}`, {
          method: 'DELETE',
        });
        fetchAdminData();
      } catch (error) {
        showPopup('Error', error.message);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('ลบภารกิจนี้?')) action();
    } else
      Alert.alert('ยืนยัน', 'ลบภารกิจนี้?', [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ลบ', style: 'destructive', onPress: action },
      ]);
  };

  const handleDeleteFeedback = (id) => {
    const action = async () => {
      try {
        // [Delete 3]
        await fetch(`${API_BASE_URL}/admin/feedbacks/${id}`, {
          method: 'DELETE',
        });
        fetchAdminData();
      } catch (error) {
        showPopup('Error', error.message);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('ลบข้อเสนอแนะนี้?')) action();
    } else
      Alert.alert('ยืนยัน', 'ลบข้อเสนอแนะนี้?', [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ลบ', style: 'destructive', onPress: action },
      ]);
  };

  const handleSendResetPassword = () => {
    if (!editTargetEmail || editTargetEmail === 'ไม่มีอีเมล') return;
    sendPasswordResetEmail(auth, editTargetEmail)
      .then(() => showPopup('สำเร็จ', `ส่งลิงก์ไปที่ ${editTargetEmail} แล้ว!`))
      .catch((err) => showPopup('Error', err.message));
  };

  const openEditModal = (user) => {
    setEditTargetId(user.id);
    setEditTargetUsername(user.username || '');
    setEditTargetEmail(user.email || 'ไม่มีอีเมล');
    setEditUserModalVisible(true);
  };
  const openUserDetails = (user) => {
    setSelectedUserId(user.id);
    setUserDetailsModalVisible(true);
  };

  const selectedUserTx = allTransactions.filter(
    (tx) => tx.uid === selectedUserForDetails?.id
  );
  const selectedUserIncome = selectedUserTx
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const selectedUserExpense = selectedUserTx
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const selectedUserBalance = selectedUserIncome - selectedUserExpense;

  const chartWidth = isDesktop ? width * 0.6 - 80 : width - 60;
  const currentChartData =
    chartFilter === 'income' ? chartDataObj.incData : chartDataObj.expData;
  const currentChartColor =
    chartFilter === 'income' ? GREEN_COLOR : PRIMARY_COLOR;

  const formattedFilterDate = filterDate
    ? filterDate.split('-').reverse().join('-')
    : null;
  const displayTransactions = filterDate
    ? allTransactions.filter((tx) => tx.dateStr === formattedFilterDate)
    : allTransactions;

  let currentDateHeader = null;
  let currentUserTxDateHeader = null;

  const displayedUsersList = usersList.filter((user) => {
    const safeEmail = user.email || '';
    const role =
      user.role ||
      (safeEmail.toLowerCase() === 'admin@gmail.com' ? 'Admin' : 'User');
    const displayName =
      user.username || (safeEmail ? safeEmail.split('@')[0] : 'No Name');
    return (
      role === selectedRoleTab &&
      (displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        safeEmail.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  return (
    <SafeAreaView style={styles.mainContainer}>
      <View style={[styles.header, isDesktop && { paddingHorizontal: 40 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="wallet" size={32} color={PRIMARY_COLOR} />
          <Text style={styles.appName}>SpendSense Admin</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => setFeedbackModalVisible(true)}
            style={[
              styles.usersBtn,
              { marginRight: isDesktop ? 10 : 5, position: 'relative' },
            ]}>
            <Ionicons
              name="mail-unread-outline"
              size={20}
              color={PRIMARY_COLOR}
            />
            {feedbacksList.length > 0 && (
              <View style={styles.alertBadge}>
                <Text style={styles.alertBadgeText}>
                  {feedbacksList.length}
                </Text>
              </View>
            )}
            {isDesktop && (
              <Text
                style={{
                  color: PRIMARY_COLOR,
                  fontWeight: 'bold',
                  marginLeft: 5,
                }}>
                ข้อเสนอแนะ
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setChallengeModalVisible(true)}
            style={[styles.usersBtn, { marginRight: isDesktop ? 10 : 5 }]}>
            <Ionicons name="trophy-outline" size={20} color={PRIMARY_COLOR} />
            {isDesktop && (
              <Text
                style={{
                  color: PRIMARY_COLOR,
                  fontWeight: 'bold',
                  marginLeft: 5,
                }}>
                ภารกิจ
              </Text>
            )}
          </TouchableOpacity>

          {isDesktop && (
            <>
              <TouchableOpacity
                onPress={() => setAlertModalVisible(true)}
                style={[styles.usersBtn, { position: 'relative' }]}>
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={PRIMARY_COLOR}
                />
                {suspiciousTransactions.length > 0 && (
                  <View style={styles.alertBadge}>
                    <Text style={styles.alertBadgeText}>
                      {suspiciousTransactions.length}
                    </Text>
                  </View>
                )}
                <Text
                  style={{
                    color: PRIMARY_COLOR,
                    fontWeight: 'bold',
                    marginLeft: 5,
                  }}>
                  แจ้งเตือน
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setAnnounceModalVisible(true)}
                style={styles.usersBtn}>
                <Ionicons
                  name="megaphone-outline"
                  size={20}
                  color={PRIMARY_COLOR}
                />
                <Text
                  style={{
                    color: PRIMARY_COLOR,
                    fontWeight: 'bold',
                    marginLeft: 5,
                  }}>
                  ประกาศ
                </Text>
              </TouchableOpacity>
            </>
          )}

          {!isDesktop && (
            <View style={{ flexDirection: 'row', marginRight: 10 }}>
              <TouchableOpacity
                onPress={() => setAlertModalVisible(true)}
                style={[
                  styles.usersBtn,
                  {
                    marginRight: 5,
                    paddingHorizontal: 10,
                    position: 'relative',
                  },
                ]}>
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={PRIMARY_COLOR}
                />
                {suspiciousTransactions.length > 0 && (
                  <View style={styles.alertBadge}>
                    <Text style={styles.alertBadgeText}>
                      {suspiciousTransactions.length}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setAnnounceModalVisible(true)}
                style={[
                  styles.usersBtn,
                  { marginRight: 0, paddingHorizontal: 10 },
                ]}>
                <Ionicons
                  name="megaphone-outline"
                  size={20}
                  color={PRIMARY_COLOR}
                />
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            onPress={() => setUserModalVisible(true)}
            style={styles.usersBtn}>
            <Ionicons name="people" size={22} color={PRIMARY_COLOR} />
            <Text
              style={{
                color: PRIMARY_COLOR,
                fontWeight: 'bold',
                marginLeft: 5,
                display: isDesktop ? 'flex' : 'none',
              }}>
              สมาชิก
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color="#E53E3E" />
            <Text
              style={{
                color: '#E53E3E',
                fontWeight: 'bold',
                marginLeft: 5,
                display: isDesktop ? 'flex' : 'none',
              }}>
              Logout
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1, width: '100%' }}
        showsVerticalScrollIndicator={true}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && { paddingHorizontal: 40 },
        ]}>
        <View
          style={isDesktop ? styles.cardsRowDesktop : styles.cardsRowMobile}>
          <View
            style={[
              styles.summaryCard,
              isDesktop && { flex: 1, marginRight: 15 },
            ]}>
            <View
              style={[
                styles.cardIconPlaceholder,
                { backgroundColor: '#E6FFEA' },
              ]}>
              <Ionicons name="cash" size={24} color={GREEN_COLOR} />
            </View>
            <View>
              <Text style={styles.cardLabel}>ยอดเงินหมุนเวียนรวม</Text>
              <Text style={styles.cardValue} numberOfLines={1}>
                {totalBalance.toLocaleString(undefined, {
                  maximumFractionDigits: 0,
                })}{' '}
                <Text style={{ fontSize: 14, color: '#A0AEC0' }}>THB</Text>
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.summaryCard,
              isDesktop && { flex: 1, marginRight: 15 },
            ]}
            onPress={() => setUserModalVisible(true)}>
            <View
              style={[
                styles.cardIconPlaceholder,
                { backgroundColor: '#FDFBF4' },
              ]}>
              <Ionicons name="people" size={24} color={PRIMARY_COLOR} />
            </View>
            <View>
              <Text style={styles.cardLabel}>จำนวนผู้ใช้งานทั้งหมด</Text>
              <Text style={styles.cardValue}>
                {totalUsers}{' '}
                <Text style={{ fontSize: 14, color: '#A0AEC0' }}>Users</Text>
              </Text>
            </View>
          </TouchableOpacity>
          <View style={[styles.summaryCard, isDesktop && { flex: 1 }]}>
            <View
              style={[
                styles.cardIconPlaceholder,
                { backgroundColor: '#FDECEC' },
              ]}>
              <Ionicons name="stats-chart" size={24} color="#E53E3E" />
            </View>
            <View>
              <Text style={styles.cardLabel}>รายจ่ายเฉลี่ยแอป/เดือน</Text>
              <Text style={styles.cardValue} numberOfLines={1}>
                {avgPerMonth.toLocaleString(undefined, {
                  maximumFractionDigits: 0,
                })}{' '}
                <Text style={{ fontSize: 14, color: '#A0AEC0' }}>THB</Text>
              </Text>
            </View>
          </View>
        </View>

        <View style={isDesktop ? styles.middleRowDesktop : {}}>
          <View
            style={[
              styles.sectionCard,
              isDesktop && { flex: 6, marginRight: 20 },
            ]}>
            <View style={styles.chartHeaderRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.sectionTitle}>สถิติภาพรวมแอปพลิเคชัน</Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginTop: 8,
                    flexWrap: 'wrap',
                    gap: 10,
                  }}>
                  <View style={[styles.periodTabsContainer, { marginTop: 0 }]}>
                    {['วัน', 'สัปดาห์', 'เดือน', 'ปี'].map((period) => (
                      <TouchableOpacity
                        key={period}
                        style={[
                          styles.periodTab,
                          activePeriod === period && {
                            backgroundColor: PRIMARY_COLOR,
                          },
                        ]}
                        onPress={() => setActivePeriod(period)}>
                        <Text
                          style={[
                            styles.periodTabText,
                            {
                              color:
                                activePeriod === period ? '#fff' : '#A0AEC0',
                            },
                          ]}>
                          {period}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text
                      style={{
                        fontSize: 13,
                        color: '#A0AEC0',
                        marginRight: 8,
                        fontWeight: 'bold',
                      }}>
                      เจาะจงวันที่:
                    </Text>
                    {Platform.OS === 'web' ? (
                      <View
                        style={{
                          width: 160,
                          height: 38,
                          borderWidth: 1.5,
                          borderColor: PRIMARY_COLOR,
                          borderRadius: 8,
                          backgroundColor: '#fff',
                          overflow: 'hidden',
                          justifyContent: 'center',
                        }}>
                        {React.createElement('input', {
                          type: 'date',
                          value: chartDate,
                          onChange: (e) => setChartDate(e.target.value),
                          style: {
                            width: '100%',
                            height: '100%',
                            border: 'none',
                            padding: '0 10px',
                            boxSizing: 'border-box',
                            color: chartDate ? TEXT_DARK : '#718096',
                            fontSize: '14px',
                            outline: 'none',
                            backgroundColor: 'transparent',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          },
                        })}
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => setShowChartDatePicker(true)}
                        style={{
                          width: 160,
                          height: 38,
                          borderWidth: 1.5,
                          borderColor: PRIMARY_COLOR,
                          borderRadius: 8,
                          backgroundColor: '#fff',
                          justifyContent: 'center',
                        }}>
                        <Text
                          style={{
                            color: chartDate ? TEXT_DARK : '#A0AEC0',
                            paddingHorizontal: 10,
                            fontSize: 14,
                          }}>
                          {chartDate
                            ? chartDate.split('-').reverse().join('-')
                            : 'mm/dd/yyyy'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {chartDate !== '' && (
                      <TouchableOpacity
                        onPress={() => setChartDate('')}
                        style={{ marginLeft: 8 }}>
                        <Ionicons
                          name="close-circle"
                          size={22}
                          color="#E53E3E"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
              <View style={styles.chartToggleBox}>
                <TouchableOpacity
                  style={[
                    styles.chartToggleBtn,
                    chartFilter === 'expense' && {
                      backgroundColor: PRIMARY_COLOR,
                    },
                  ]}
                  onPress={() => setChartFilter('expense')}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: chartFilter === 'expense' ? '#fff' : '#A0AEC0',
                    }}>
                    รายจ่าย
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.chartToggleBtn,
                    chartFilter === 'income' && {
                      backgroundColor: GREEN_COLOR,
                    },
                  ]}
                  onPress={() => setChartFilter('income')}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: chartFilter === 'income' ? '#fff' : '#A0AEC0',
                    }}>
                    รายรับ
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ alignItems: 'center', marginTop: 10 }}>
              <BarChart
                data={{
                  labels: chartDataObj.labels,
                  datasets: [
                    {
                      data: currentChartData.some((v) => v > 0)
                        ? currentChartData
                        : [0, 0, 0, 0, 0, 0].slice(
                            0,
                            chartDataObj.labels.length
                          ),
                    },
                  ],
                }}
                width={chartWidth}
                height={260}
                chartConfig={{
                  backgroundGradientFrom: '#fff',
                  backgroundGradientTo: '#fff',
                  color: () => currentChartColor,
                  labelColor: () => `#A0AEC0`,
                  barPercentage: isDesktop ? 0.4 : 0.6,
                  decimalPlaces: 0,
                  fillShadowGradient: currentChartColor,
                  fillShadowGradientOpacity: 1,
                }}
                style={{ borderRadius: 16 }}
                withInnerLines={true}
                fromZero={true}
                showValuesOnTopOfBars={true}
              />
            </View>
          </View>
          <View style={[styles.sectionCard, isDesktop && { flex: 4 }]}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 20,
              }}>
              <Text style={styles.sectionTitle}>
                การเคลื่อนไหวล่าสุด (Global)
              </Text>
              <TouchableOpacity onPress={() => setTxModalVisible(true)}>
                <Text
                  style={{
                    color: PRIMARY_COLOR,
                    fontWeight: 'bold',
                    fontSize: 13,
                  }}>
                  ดูทั้งหมด {'>>'} 
                </Text>
              </TouchableOpacity>
            </View>
            {recentTransactions.map((tx) => (
              <View key={tx.id} style={styles.txRow}>
                <View style={styles.txAvatar}>
                  <Text
                    style={{
                      color: PRIMARY_COLOR,
                      fontWeight: 'bold',
                      fontSize: 16,
                    }}>
                    {tx.user.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txUserText} numberOfLines={1}>
                    {tx.user}
                  </Text>
                  <Text style={styles.txDateText}>{tx.dateStr}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={[
                      styles.txAmountText,
                      { color: tx.type === 'income' ? GREEN_COLOR : '#E53E3E' },
                    ]}>
                    {tx.type === 'income' ? '+' : '-'}
                    {tx.amount.toLocaleString()}
                  </Text>
                </View>
              </View>
            ))}
            {recentTransactions.length === 0 && (
              <Text style={styles.emptyText}>ไม่มีประวัติการทำรายการ</Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* 🌟 MODALS 🌟 */}
      <Modal
        visible={isFeedbackModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              {
                height: '90%',
                maxWidth: 700,
                alignSelf: 'center',
                width: '100%',
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="mail-open"
                  size={26}
                  color={PRIMARY_COLOR}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: 'bold',
                    color: TEXT_DARK,
                  }}>
                  กล่องข้อความ & ข้อเสนอแนะ
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setFeedbackModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flex: 1 }}>
              {feedbacksList.map((item) => {
                const dateObj = new Date(item.createdAt);
                const displayDate = `${String(dateObj.getDate()).padStart(
                  2,
                  '0'
                )}/${String(dateObj.getMonth() + 1).padStart(
                  2,
                  '0'
                )}/${dateObj.getFullYear()} ${String(
                  dateObj.getHours()
                ).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(
                  2,
                  '0'
                )}`;
                const matchedUser = Object.values(usersMap).find(
                  (u) => u.email === item.userEmail
                );
                const displayName =
                  matchedUser?.username ||
                  item.userEmail ||
                  'ผู้ใช้ไม่ระบุตัวตน';
                return (
                  <View key={item.id} style={styles.feedbackCard}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 10,
                        borderBottomWidth: 1,
                        borderBottomColor: '#F1F5F9',
                        paddingBottom: 10,
                      }}>
                      <View
                        style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            marginRight: 10,
                            backgroundColor: PRIMARY_COLOR,
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}>
                          <Text
                            style={{
                              fontSize: 16,
                              fontWeight: 'bold',
                              color: '#fff',
                            }}>
                            {displayName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View>
                          <Text
                            style={{
                              fontWeight: 'bold',
                              color: TEXT_DARK,
                              fontSize: 14,
                            }}>
                            {displayName}
                          </Text>
                          <Text style={{ color: '#A0AEC0', fontSize: 11 }}>
                            {item.userEmail}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ color: '#A0AEC0', fontSize: 12 }}>
                        {displayDate}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: '#4A5568',
                        fontSize: 14,
                        lineHeight: 22,
                        marginBottom: 15,
                      }}>
                      {item.message}
                    </Text>
                    <View style={{ alignItems: 'flex-end' }}>
                      <TouchableOpacity
                        onPress={() => handleDeleteFeedback(item.id)}
                        style={styles.deleteFeedbackBtn}>
                        <Ionicons name="trash" size={16} color="#E53E3E" />
                        <Text
                          style={{
                            color: '#E53E3E',
                            marginLeft: 6,
                            fontWeight: 'bold',
                            fontSize: 13,
                          }}>
                          ลบข้อความนี้
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
              {feedbacksList.length === 0 && (
                <View style={{ alignItems: 'center', padding: 50 }}>
                  <Ionicons
                    name="mail-open-outline"
                    size={60}
                    color="#E2E8F0"
                  />
                  <Text style={styles.emptyText}>กล่องข้อความว่างเปล่า</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isChallengeModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              {
                height: '90%',
                maxWidth: 600,
                alignSelf: 'center',
                width: '100%',
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="trophy"
                  size={24}
                  color={PRIMARY_COLOR}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: 'bold',
                    color: TEXT_DARK,
                  }}>
                  จัดการภารกิจส่วนรวม
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setChallengeModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flex: 1 }}>
              <View
                style={{
                  backgroundColor: '#FDFBF4',
                  padding: 20,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderColor: '#E5C9A6',
                  marginBottom: 25,
                }}>
                <Text
                  style={{
                    fontWeight: 'bold',
                    color: PRIMARY_COLOR,
                    marginBottom: 15,
                    fontSize: 16,
                  }}>
                  + สร้างภารกิจใหม่ให้ User
                </Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>ชื่อภารกิจ</Text>
                  <TextInput
                    style={styles.formInput}
                    value={challengeTitle}
                    onChangeText={setChallengeTitle}
                    placeholder="ระบุชื่อภารกิจ..."
                    placeholderTextColor="#A0AEC0"
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>รายละเอียดสั้นๆ</Text>
                  <TextInput
                    style={styles.formInput}
                    value={challengeDesc}
                    onChangeText={setChallengeDesc}
                    placeholder="อธิบายเพิ่มเติม..."
                    placeholderTextColor="#A0AEC0"
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>เป้าหมายเงินออม</Text>
                  <TextInput
                    style={styles.formInput}
                    value={challengeTarget}
                    onChangeText={setChallengeTarget}
                    placeholder="เช่น 500"
                    keyboardType="numeric"
                    placeholderTextColor="#A0AEC0"
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.saveUserBtn,
                    isSaving && { backgroundColor: '#A0AEC0' },
                  ]}
                  onPress={handleSaveChallenge}
                  disabled={isSaving}>
                  <Text
                    style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                    {isSaving ? 'กำลังสร้าง...' : 'สร้างภารกิจ'}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text
                style={{
                  fontWeight: 'bold',
                  color: TEXT_DARK,
                  marginBottom: 15,
                  fontSize: 16,
                }}>
                รายการภารกิจที่มีอยู่ในระบบ
              </Text>
              {challengesList.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.txRow,
                    {
                      backgroundColor: '#fff',
                      padding: 15,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#F3F0E6',
                      marginBottom: 10,
                    },
                  ]}>
                  <View
                    style={{
                      width: 45,
                      height: 45,
                      borderRadius: 22.5,
                      backgroundColor: '#FDFBF4',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 15,
                      borderWidth: 1,
                      borderColor: '#E5C9A6',
                    }}>
                    <Text style={{ fontSize: 22 }}>
                      {item.rewardBadge || '🏆'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontWeight: 'bold',
                        color: TEXT_DARK,
                        fontSize: 15,
                      }}>
                      {item.title}
                    </Text>
                    <Text
                      style={{ color: '#718096', fontSize: 13, marginTop: 4 }}>
                      เป้าหมาย: {Number(item.targetAmount).toLocaleString()} บาท
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteChallenge(item.id)}
                    style={{
                      padding: 10,
                      backgroundColor: '#FDECEC',
                      borderRadius: 8,
                    }}>
                    <Ionicons name="trash" size={18} color="#E53E3E" />
                  </TouchableOpacity>
                </View>
              ))}
              {challengesList.length === 0 && (
                <Text style={styles.emptyText}>ยังไม่มีภารกิจในระบบ</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isAlertModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              { maxWidth: 600, alignSelf: 'center', width: '100%' },
            ]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="warning"
                  size={28}
                  color="#E53E3E"
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: 'bold',
                    color: TEXT_DARK,
                  }}>
                  การแจ้งเตือนระบบ
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setAlertModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: '#718096', marginBottom: 20, fontSize: 14 }}>
              ระบบตรวจพบการโอนเงินเข้ามากกว่า 1,000,000 บาท
              แอดมินสามารถตรวจสอบความผิดปกติได้ที่นี่
            </Text>
            <ScrollView showsVerticalScrollIndicator={true} style={{ flex: 1 }}>
              {suspiciousTransactions.map((tx) => (
                <View
                  key={tx.id}
                  style={[
                    styles.txRow,
                    {
                      backgroundColor: '#FDECEC',
                      paddingHorizontal: 15,
                      borderRadius: 10,
                      marginBottom: 10,
                      borderWidth: 1,
                      borderColor: '#FC8181',
                    },
                  ]}>
                  <View
                    style={[
                      styles.txAvatar,
                      { borderColor: '#E53E3E', backgroundColor: '#fff' },
                    ]}>
                    <Text
                      style={{
                        color: '#E53E3E',
                        fontWeight: 'bold',
                        fontSize: 16,
                      }}>
                      {tx.user.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.txUserText, { color: '#E53E3E' }]}
                      numberOfLines={1}>
                      {tx.user}
                    </Text>
                    <Text style={[styles.txDateText, { color: '#C53030' }]}>
                      วันที่ทำรายการ: {tx.dateStr}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.txAmountText, { color: '#E53E3E' }]}>
                      +{tx.amount.toLocaleString()} บาท
                    </Text>
                    <TouchableOpacity
                      style={{
                        marginTop: 8,
                        backgroundColor: '#E53E3E',
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 6,
                      }}
                      onPress={() => {
                        setAlertModalVisible(false);
                        const user = usersList.find((u) => u.id === tx.uid);
                        if (user) openUserDetails(user);
                        else
                          Alert.alert(
                            'ข้อผิดพลาด',
                            'ไม่พบข้อมูลผู้ใช้นี้ในระบบแล้ว'
                          );
                      }}>
                      <Text
                        style={{
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 'bold',
                        }}>
                        ดูโปรไฟล์ User
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              {suspiciousTransactions.length === 0 && (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={60}
                    color={GREEN_COLOR}
                  />
                  <Text
                    style={[
                      styles.emptyText,
                      {
                        color: GREEN_COLOR,
                        fontWeight: 'bold',
                        fontSize: 16,
                        marginTop: 10,
                      },
                    ]}>
                    ไม่มีรายการที่ต้องสงสัย
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isTxModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentLarge}>
            <View style={styles.modalHeader}>
              <Text
                style={{ fontSize: 20, fontWeight: 'bold', color: TEXT_DARK }}>
                ประวัติการทำรายการทั้งหมด
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setTxModalVisible(false);
                  setFilterDate('');
                }}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <View style={styles.filterSection}>
              <Ionicons
                name="calendar-outline"
                size={20}
                color={PRIMARY_COLOR}
                style={{ marginRight: 8 }}
              />
              <Text
                style={{
                  fontWeight: 'bold',
                  color: TEXT_DARK,
                  marginRight: 10,
                }}>
                กรองวันที่:
              </Text>
              {Platform.OS === 'web' ? (
                <View
                  style={{
                    width: 160,
                    height: 40,
                    borderWidth: 1.5,
                    borderColor: PRIMARY_COLOR,
                    borderRadius: 8,
                    backgroundColor: '#fff',
                    overflow: 'hidden',
                    justifyContent: 'center',
                  }}>
                  {React.createElement('input', {
                    type: 'date',
                    value: filterDate,
                    onChange: (e) => setFilterDate(e.target.value),
                    style: {
                      width: '100%',
                      height: '100%',
                      border: 'none',
                      padding: '0 10px',
                      boxSizing: 'border-box',
                      color: TEXT_DARK,
                      fontSize: '14px',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    },
                  })}
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setShowDatePicker(true)}
                  style={{
                    width: 160,
                    height: 40,
                    borderWidth: 1.5,
                    borderColor: PRIMARY_COLOR,
                    borderRadius: 8,
                    backgroundColor: '#fff',
                    justifyContent: 'center',
                  }}>
                  <Text
                    style={{
                      color: filterDate ? TEXT_DARK : '#A0AEC0',
                      paddingHorizontal: 10,
                      fontSize: 14,
                    }}>
                    {filterDate ? formattedFilterDate : 'เลือกวันที่'}
                  </Text>
                </TouchableOpacity>
              )}
              {filterDate !== '' && (
                <TouchableOpacity
                  onPress={() => setFilterDate('')}
                  style={styles.clearFilterBtn}>
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color="#E53E3E"
                    style={{ marginRight: 4 }}
                  />
                  <Text
                    style={{
                      color: '#E53E3E',
                      fontSize: 13,
                      fontWeight: 'bold',
                    }}>
                    ล้าง
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView showsVerticalScrollIndicator={true}>
              {displayTransactions.map((tx, index) => {
                const showDateHeader = tx.dateStr !== currentDateHeader;
                currentDateHeader = tx.dateStr;
                return (
                  <React.Fragment key={tx.id + index}>
                    {showDateHeader && (
                      <View style={styles.dateGroupHeader}>
                        <Ionicons
                          name="today"
                          size={16}
                          color={PRIMARY_COLOR}
                          style={{ marginRight: 8 }}
                        />
                        <Text style={styles.dateGroupText}>
                          ประจำวันที่ {tx.dateStr}
                        </Text>
                      </View>
                    )}
                    <View style={styles.txRow}>
                      <View style={styles.txAvatar}>
                        <Text
                          style={{
                            color: PRIMARY_COLOR,
                            fontWeight: 'bold',
                            fontSize: 16,
                          }}>
                          {tx.user.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.txUserText} numberOfLines={1}>
                          {tx.user}
                        </Text>
                        <Text style={styles.txDateText}>
                          {tx.type === 'income' ? 'รับเงินเข้า' : 'รายจ่าย'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text
                          style={[
                            styles.txAmountText,
                            {
                              color:
                                tx.type === 'income' ? GREEN_COLOR : '#E53E3E',
                            },
                          ]}>
                          {tx.type === 'income' ? '+' : '-'}
                          {tx.amount.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  </React.Fragment>
                );
              })}
              {displayTransactions.length === 0 && (
                <Text style={styles.emptyText}>
                  {filterDate
                    ? `ไม่พบข้อมูลของวันที่ ${formattedFilterDate}`
                    : 'ไม่มีข้อมูล'}
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isUserModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentLarge}>
            <View style={styles.modalHeader}>
              <Text
                style={{ fontSize: 20, fontWeight: 'bold', color: TEXT_DARK }}>
                จัดการสมาชิก
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity
                  onPress={() => setAddUserModalVisible(true)}
                  style={[
                    styles.usersBtn,
                    {
                      marginRight: 15,
                      backgroundColor: PRIMARY_COLOR,
                      borderColor: PRIMARY_COLOR,
                      paddingVertical: 6,
                    },
                  ]}>
                  <Ionicons name="person-add" size={16} color="#fff" />
                  <Text
                    style={{
                      color: '#fff',
                      fontWeight: 'bold',
                      marginLeft: 5,
                      fontSize: 13,
                    }}>
                    เพิ่มผู้ใช้ใหม่
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setUserModalVisible(false);
                    setSearchQuery('');
                  }}
                  style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={TEXT_DARK} />
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.roleTabGroup}>
              <TouchableOpacity
                style={[
                  styles.roleTabBtn,
                  selectedRoleTab === 'User' && styles.roleTabBtnActive,
                ]}
                onPress={() => {
                  setSelectedRoleTab('User');
                  setSearchQuery('');
                }}>
                <Text
                  style={[
                    styles.roleTabText,
                    selectedRoleTab === 'User' && styles.roleTabTextActive,
                  ]}>
                  สมาชิกทั่วไป (Users)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.roleTabBtn,
                  selectedRoleTab === 'Admin' && styles.roleTabBtnActive,
                ]}
                onPress={() => {
                  setSelectedRoleTab('Admin');
                  setSearchQuery('');
                }}>
                <Text
                  style={[
                    styles.roleTabText,
                    selectedRoleTab === 'Admin' && styles.roleTabTextActive,
                  ]}>
                  ผู้ดูแล (Admins)
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.searchContainer}>
              <Ionicons
                name="search"
                size={20}
                color="#A0AEC0"
                style={{ marginRight: 8 }}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="ค้นหาชื่อ หรืออีเมล..."
                placeholderTextColor="#A0AEC0"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery !== '' && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color="#A0AEC0" />
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.tableHeader}>
              <Text style={[styles.thText, { flex: 0.5 }]}>No.</Text>
              <Text style={[styles.thText, { flex: 1.5 }]}>ชื่อผู้ใช้</Text>
              <Text style={[styles.thText, { flex: 2.5 }]}>Email</Text>
              <Text style={[styles.thText, { flex: 1, textAlign: 'center' }]}>
                สถานะ
              </Text>
              {selectedRoleTab === 'User' && (
                <Text
                  style={[styles.thText, { flex: 1.5, textAlign: 'center' }]}>
                  จัดการ
                </Text>
              )}
            </View>
            <ScrollView showsVerticalScrollIndicator={true}>
              {displayedUsersList.map((user, idx) => {
                const safeEmail = user.email || '';
                const displayName =
                  user.username ||
                  (safeEmail ? safeEmail.split('@')[0] : 'No Name');
                const isOnline = user.isOnline === true;
                return (
                  <View key={user.id} style={styles.tableRow}>
                    <Text
                      style={[styles.tdText, { flex: 0.5 }]}
                      numberOfLines={1}>
                      {idx + 1}
                    </Text>
                    <Text
                      style={[styles.tdText, { flex: 1.5, fontWeight: 'bold' }]}
                      numberOfLines={1}>
                      {displayName}
                    </Text>
                    <Text
                      style={[styles.tdText, { flex: 2.5, color: '#718096' }]}
                      numberOfLines={1}>
                      {safeEmail || 'No Email'}
                    </Text>
                    <View
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        flexDirection: 'row',
                        justifyContent: 'center',
                      }}>
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: isOnline ? GREEN_COLOR : '#CBD5E1',
                          },
                        ]}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          color: isOnline ? GREEN_COLOR : '#94A3B8',
                          fontWeight: 'bold',
                        }}>
                        {isOnline ? 'Online' : 'Offline'}
                      </Text>
                    </View>
                    {selectedRoleTab === 'User' && (
                      <View
                        style={{
                          flex: 1.5,
                          alignItems: 'center',
                          flexDirection: 'row',
                          justifyContent: 'center',
                          gap: 8,
                        }}>
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#E6FFEA',
                            padding: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: GREEN_COLOR,
                          }}
                          onPress={() => openUserDetails(user)}>
                          <Ionicons name="eye" size={16} color={GREEN_COLOR} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#FDFBF4',
                            padding: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: '#E5C9A6',
                          }}
                          onPress={() => openEditModal(user)}>
                          <Ionicons
                            name="pencil"
                            size={16}
                            color={PRIMARY_COLOR}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#FDECEC',
                            padding: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: '#E53E3E',
                          }}
                          onPress={() =>
                            handleDeleteUser(user.id, displayName)
                          }>
                          <Ionicons name="trash" size={16} color="#E53E3E" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })}
              {displayedUsersList.length === 0 && (
                <Text style={styles.emptyText}>
                  {searchQuery
                    ? 'ไม่พบชื่อผู้ใช้ในการค้นหา'
                    : 'ไม่มีรายชื่อในหมวดหมู่นี้'}
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isUserDetailsModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentLarge}>
            <View style={styles.modalHeader}>
              <Text
                style={{ fontSize: 20, fontWeight: 'bold', color: TEXT_DARK }}>
                ข้อมูลเชิงลึก :{' '}
                <Text style={{ color: PRIMARY_COLOR }}>
                  {selectedUserForDetails?.username || 'User'}
                </Text>
              </Text>
              <TouchableOpacity
                onPress={() => setUserDetailsModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            {selectedUserForDetails && (
              <View style={{ marginBottom: 20 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 15,
                    padding: 15,
                    backgroundColor: '#FDFBF4',
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: '#E5C9A6',
                  }}>
                  <View>
                    <Text
                      style={{
                        fontWeight: 'bold',
                        color: TEXT_DARK,
                        marginBottom: 5,
                      }}>
                      สถานะการใช้งานบัญชี:
                    </Text>
                    <Text
                      style={{
                        color: selectedUserForDetails.isSuspended
                          ? '#E53E3E'
                          : GREEN_COLOR,
                        fontWeight: 'bold',
                      }}>
                      {selectedUserForDetails.isSuspended
                        ? 'ถูกระงับการใช้งาน (Suspended)'
                        : 'ใช้งานได้ปกติ (Active)'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={{
                      backgroundColor: selectedUserForDetails.isSuspended
                        ? GREEN_COLOR
                        : '#E53E3E',
                      paddingHorizontal: 15,
                      paddingVertical: 10,
                      borderRadius: 8,
                    }}
                    onPress={toggleSuspendUser}>
                    <Text
                      style={{
                        color: '#fff',
                        fontSize: 14,
                        fontWeight: 'bold',
                      }}>
                      {selectedUserForDetails.isSuspended
                        ? 'ปลดการระงับ'
                        : 'ระงับบัญชี'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={{
                    backgroundColor: PRIMARY_COLOR,
                    padding: 15,
                    borderRadius: 10,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                  }}
                  onPress={() => setMessageModalVisible(true)}>
                  <Ionicons
                    name="chatbubble-ellipses"
                    size={20}
                    color="#fff"
                    style={{ marginRight: 8 }}
                  />
                  <Text
                    style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>
                    ส่งข้อความแจ้งเตือนส่วนตัว
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            <View style={{ flexDirection: 'row', marginBottom: 20, gap: 15 }}>
              <View
                style={[
                  styles.summaryCard,
                  { flex: 1, marginBottom: 0, padding: 15 },
                ]}>
                <View>
                  <Text style={styles.cardLabel}>ยอดเงินในระบบ</Text>
                  <Text style={styles.cardValue}>
                    {selectedUserBalance.toLocaleString(undefined, {
                      maximumFractionDigits: 0,
                    })}{' '}
                    <Text style={{ fontSize: 14, color: '#A0AEC0' }}>THB</Text>
                  </Text>
                </View>
              </View>
              <View
                style={[
                  styles.summaryCard,
                  { flex: 1, marginBottom: 0, padding: 15 },
                ]}>
                <View>
                  <Text style={styles.cardLabel}>รายการทั้งหมด</Text>
                  <Text style={styles.cardValue}>
                    {selectedUserTx.length}{' '}
                    <Text style={{ fontSize: 14, color: '#A0AEC0' }}>
                      รายการ
                    </Text>
                  </Text>
                </View>
              </View>
            </View>
            <Text style={[styles.sectionTitle, { marginBottom: 10 }]}>
              ประวัติรายการของ User นี้
            </Text>
            <ScrollView
              showsVerticalScrollIndicator={true}
              style={{
                flex: 1,
                backgroundColor: '#FDFBF4',
                borderRadius: 12,
                padding: 10,
                borderWidth: 1,
                borderColor: '#F3F0E6',
              }}>
              {selectedUserTx.map((tx, index) => {
                const showDateHeader = tx.dateStr !== currentUserTxDateHeader;
                currentUserTxDateHeader = tx.dateStr;
                return (
                  <React.Fragment key={tx.id + index}>
                    {showDateHeader && (
                      <View
                        style={[
                          styles.dateGroupHeader,
                          {
                            marginTop: index === 0 ? 0 : 15,
                            paddingVertical: 6,
                            backgroundColor: '#F3F0E6',
                          },
                        ]}>
                        <Ionicons
                          name="calendar"
                          size={14}
                          color={PRIMARY_COLOR}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={[styles.dateGroupText, { fontSize: 12 }]}>
                          {tx.dateStr}
                        </Text>
                      </View>
                    )}
                    <View
                      style={[
                        styles.txRow,
                        { paddingVertical: 10, borderBottomWidth: 0 },
                      ]}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.txUserText, { fontSize: 13 }]}
                          numberOfLines={1}>
                          {tx.type === 'income' ? 'รับเงินเข้า' : 'รายจ่าย'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text
                          style={[
                            styles.txAmountText,
                            {
                              fontSize: 13,
                              color:
                                tx.type === 'income' ? GREEN_COLOR : '#E53E3E',
                            },
                          ]}>
                          {tx.type === 'income' ? '+' : '-'}
                          {tx.amount.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  </React.Fragment>
                );
              })}
              {selectedUserTx.length === 0 && (
                <Text style={styles.emptyText}>ไม่มีประวัติการใช้งาน</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isMessageModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              {
                height: 'auto',
                paddingBottom: 30,
                maxWidth: 500,
                alignSelf: 'center',
                width: '100%',
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="chatbubble-ellipses"
                  size={24}
                  color={PRIMARY_COLOR}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: 'bold',
                    color: TEXT_DARK,
                  }}>
                  ส่งข้อความส่วนตัว
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setMessageModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: '#718096', marginBottom: 15 }}>
              ส่งข้อความแจ้งเตือนไปที่บัญชี :{' '}
              <Text style={{ fontWeight: 'bold', color: TEXT_DARK }}>
                {selectedUserForDetails?.username}
              </Text>
            </Text>
            <View style={styles.formGroup}>
              <TextInput
                style={[
                  styles.formInput,
                  { height: 100, textAlignVertical: 'top', paddingTop: 15 },
                ]}
                value={directMessageText}
                onChangeText={setDirectMessageText}
                placeholder="พิมพ์ข้อความที่นี่..."
                placeholderTextColor="#A0AEC0"
                multiline={true}
                editable={!isSaving}
              />
            </View>
            <TouchableOpacity
              style={[
                styles.saveUserBtn,
                isSaving && { backgroundColor: '#A0AEC0' },
              ]}
              onPress={handleSendDirectMessage}
              disabled={isSaving}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                {isSaving ? 'กำลังส่ง...' : 'ส่งข้อความ'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isEditUserModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              {
                height: 'auto',
                paddingBottom: 30,
                maxWidth: 500,
                alignSelf: 'center',
                width: '100%',
              },
            ]}>
            <View style={styles.modalHeader}>
              <Text
                style={{ fontSize: 20, fontWeight: 'bold', color: TEXT_DARK }}>
                แก้ไขข้อมูลสมาชิก
              </Text>
              <TouchableOpacity
                onPress={() => setEditUserModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>ชื่อที่แสดง (Username)</Text>
              <TextInput
                style={styles.formInput}
                value={editTargetUsername}
                onChangeText={setEditTargetUsername}
                placeholder="กรอกชื่อใหม่"
                placeholderTextColor="#A0AEC0"
                editable={!isSaving}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>อีเมล (Email)</Text>
              <TextInput
                style={[
                  styles.formInput,
                  { backgroundColor: '#F3F4F6', color: '#A0AEC0' },
                ]}
                value={editTargetEmail}
                editable={false}
              />
            </View>
            <View
              style={[styles.formGroup, { marginTop: 10, marginBottom: 25 }]}>
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  padding: 12,
                  backgroundColor: '#E6FFEA',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: GREEN_COLOR,
                  justifyContent: 'center',
                }}
                onPress={handleSendResetPassword}>
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color={GREEN_COLOR}
                  style={{ marginRight: 8 }}
                />
                <Text style={{ color: GREEN_COLOR, fontWeight: 'bold' }}>
                  ส่งอีเมลรีเซ็ตรหัสผ่าน (Password Reset)
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[
                styles.saveUserBtn,
                isSaving && { backgroundColor: '#A0AEC0' },
              ]}
              onPress={handleSaveEditUser}
              disabled={isSaving}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isAddUserModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              {
                height: 'auto',
                paddingBottom: 30,
                maxWidth: 500,
                alignSelf: 'center',
                width: '100%',
              },
            ]}>
            <View style={styles.modalHeader}>
              <Text
                style={{ fontSize: 20, fontWeight: 'bold', color: TEXT_DARK }}>
                สร้างบัญชีผู้ใช้ใหม่
              </Text>
              <TouchableOpacity
                onPress={() => setAddUserModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>ชื่อผู้ใช้ (Username)</Text>
              <TextInput
                style={styles.formInput}
                value={newUsername}
                onChangeText={setNewUsername}
                placeholder="ชื่อเรียกในแอป"
                placeholderTextColor="#A0AEC0"
                editable={!isSaving}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>อีเมล (Email)</Text>
              <TextInput
                style={styles.formInput}
                value={newEmail}
                onChangeText={setNewEmail}
                placeholder="example@gmail.com"
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#A0AEC0"
                editable={!isSaving}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>รหัสผ่าน (Password)</Text>
              <TextInput
                style={styles.formInput}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="รหัสผ่านอย่างน้อย 6 ตัว"
                secureTextEntry={true}
                placeholderTextColor="#A0AEC0"
                editable={!isSaving}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>สิทธิ์การใช้งาน (Role)</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={[
                    styles.roleSelectBtn,
                    newRole === 'User' && styles.roleSelectBtnActive,
                  ]}
                  onPress={() => !isSaving && setNewRole('User')}>
                  <Text
                    style={[
                      styles.roleSelectText,
                      newRole === 'User' && styles.roleSelectTextActive,
                    ]}>
                    User
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.roleSelectBtn,
                    newRole === 'Admin' && {
                      backgroundColor: PRIMARY_COLOR,
                      borderColor: PRIMARY_COLOR,
                    },
                  ]}
                  onPress={() => !isSaving && setNewRole('Admin')}>
                  <Text
                    style={[
                      styles.roleSelectText,
                      newRole === 'Admin' && { color: '#fff' },
                    ]}>
                    Admin
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.saveUserBtn,
                isSaving && { backgroundColor: '#A0AEC0' },
              ]}
              onPress={handleAddUser}
              disabled={isSaving}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                {isSaving ? 'กำลังสร้าง...' : 'เพิ่มผู้ใช้'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isAnnounceModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContentLarge,
              {
                height: 'auto',
                paddingBottom: 30,
                maxWidth: 500,
                alignSelf: 'center',
                width: '100%',
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="megaphone"
                  size={24}
                  color={PRIMARY_COLOR}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: 'bold',
                    color: TEXT_DARK,
                  }}>
                  จัดการประกาศแอปพลิเคชัน
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setAnnounceModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>
                ข้อความประกาศ (จะแสดงที่หน้า Home ของทุกคน)
              </Text>
              <TextInput
                style={[
                  styles.formInput,
                  { height: 100, textAlignVertical: 'top', paddingTop: 15 },
                ]}
                value={announcementText}
                onChangeText={setAnnouncementText}
                placeholder="ระบบจะปิดปรับปรุงเวลา 00:00 น. ..."
                placeholderTextColor="#A0AEC0"
                multiline={true}
                editable={!isSaving}
              />
            </View>
            <View
              style={[
                styles.formGroup,
                {
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#FDFBF4',
                  padding: 15,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#E5C9A6',
                },
              ]}>
              <View>
                <Text
                  style={{
                    fontWeight: 'bold',
                    color: TEXT_DARK,
                    fontSize: 16,
                  }}>
                  เปิดใช้งานประกาศนี้
                </Text>
                <Text style={{ color: '#A0AEC0', fontSize: 12, marginTop: 2 }}>
                  หากปิด แถบประกาศจะหายไปจากหน้าจอผู้ใช้
                </Text>
              </View>
              <Switch
                trackColor={{ false: '#CBD5E1', true: '#E6FFEA' }}
                thumbColor={isAnnounceActive ? GREEN_COLOR : '#f4f3f4'}
                onValueChange={() => setIsAnnounceActive(!isAnnounceActive)}
                value={isAnnounceActive}
              />
            </View>
            <TouchableOpacity
              style={[
                styles.saveUserBtn,
                isSaving && { backgroundColor: '#A0AEC0' },
              ]}
              onPress={handleSaveAnnouncement}
              disabled={isSaving}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกประกาศ'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {showChartDatePicker && Platform.OS !== 'web' && (
        <DateTimePicker
          value={chartDate ? new Date(chartDate) : new Date()}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowChartDatePicker(false);
            if (selectedDate) {
              const yyyy = selectedDate.getFullYear();
              const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
              const dd = String(selectedDate.getDate()).padStart(2, '0');
              setChartDate(`${yyyy}-${mm}-${dd}`);
            }
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { paddingHorizontal: 15, paddingBottom: 50, flexGrow: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 20,
    marginBottom: 25,
  },
  appName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: PRIMARY_COLOR,
    marginLeft: 10,
  },
  usersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDFBF4',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5C9A6',
    marginRight: 10,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDECEC',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  alertBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#E53E3E',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
    zIndex: 10,
  },
  alertBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
  cardsRowDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  cardsRowMobile: { flexDirection: 'column', gap: 15, marginBottom: 20 },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  cardIconPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 13,
    color: '#A0AEC0',
    fontWeight: 'bold',
    marginBottom: 5,
  },
  cardValue: { fontSize: 24, fontWeight: 'bold', color: TEXT_DARK },
  middleRowDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'stretch',
    marginBottom: 20,
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 25,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: TEXT_DARK },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  periodTabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FDFBF4',
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E5C9A6',
    alignSelf: 'flex-start',
  },
  periodTab: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: 15 },
  periodTabText: { fontSize: 12, fontWeight: 'bold' },
  chartToggleBox: {
    flexDirection: 'row',
    backgroundColor: '#FDFBF4',
    borderRadius: 15,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E5C9A6',
  },
  chartToggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 15,
    borderRadius: 12,
  },
  roleTabGroup: {
    flexDirection: 'row',
    backgroundColor: '#F3F0E6',
    borderRadius: 10,
    padding: 4,
    marginBottom: 20,
  },
  roleTabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  roleTabBtnActive: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  roleTabText: { fontWeight: 'bold', color: '#A0AEC0' },
  roleTabTextActive: { color: PRIMARY_COLOR },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#E5C9A6',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginBottom: 20,
  },
  searchInput: { flex: 1, fontSize: 14, color: TEXT_DARK, outline: 'none' },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#E5C9A6',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  thText: { fontSize: 13, fontWeight: 'bold', color: TEXT_DARK },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 15,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
    alignItems: 'center',
  },
  tdText: { fontSize: 13, color: TEXT_DARK },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
  },
  txAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FDFBF4',
    borderWidth: 1,
    borderColor: '#E5C9A6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txUserText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 2,
  },
  txDateText: { fontSize: 11, color: '#A0AEC0' },
  txAmountText: { fontSize: 15, fontWeight: 'bold' },
  emptyText: {
    textAlign: 'center',
    marginTop: 20,
    color: '#A0AEC0',
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContentLarge: {
    backgroundColor: '#fff',
    borderRadius: 30,
    padding: 25,
    height: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
    paddingBottom: 15,
  },
  closeBtn: {
    backgroundColor: '#F3F0E6',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: '#FDFBF4',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5C9A6',
  },
  clearFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 15,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#FDECEC',
    borderRadius: 8,
  },
  dateGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDFBF4',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    marginTop: 20,
    marginBottom: 5,
    borderLeftWidth: 4,
    borderLeftColor: PRIMARY_COLOR,
  },
  dateGroupText: { fontWeight: 'bold', color: PRIMARY_COLOR, fontSize: 14 },
  formGroup: { marginBottom: 15 },
  formLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 8,
  },
  formInput: {
    height: 45,
    borderWidth: 1.5,
    borderColor: '#E5C9A6',
    borderRadius: 10,
    paddingHorizontal: 15,
    backgroundColor: '#fff',
    color: TEXT_DARK,
  },
  roleSelectBtn: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: '#E5C9A6',
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#FDFBF4',
  },
  roleSelectBtnActive: {
    backgroundColor: GREEN_COLOR,
    borderColor: GREEN_COLOR,
  },
  roleSelectText: { fontWeight: 'bold', color: '#A0AEC0' },
  roleSelectTextActive: { color: '#fff' },
  saveUserBtn: {
    backgroundColor: PRIMARY_COLOR,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  feedbackCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E5C9A6',
    padding: 20,
    marginBottom: 15,
  },
  deleteFeedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDECEC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 10,
  },
});
