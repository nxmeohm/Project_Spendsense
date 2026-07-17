import React, { useState, useEffect, useContext, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  Platform,
  Alert,
  Modal,
  Animated,
  PanResponder,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import BottomMenu from '../ButtomMenu';
import {
  collection,
  onSnapshot,
  doc,
  getDoc,
  writeBatch,
  addDoc,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';

const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';
const COLOR_GREEN = '#34A853';

const MAX_CONTENT_WIDTH = 480;

// ฟังก์ชันสุ่มสีพาสเทลและไอคอนตามชื่อหมวดหมู่
const getCategoryStyles = (name, index) => {
  const pastelColors = ['#A7E8D0', '#A0D8F1', '#F1B2CC', '#FFD1A9', '#FFF2B2'];
  const bgColor = pastelColors[index % pastelColors.length];

  let icon = 'wallet';
  if (name.includes('เน็ต') || name.includes('โทรศัพท์')) icon = 'wifi';
  else if (
    name.includes('รถ') ||
    name.includes('เดินทาง') ||
    name.includes('น้ำมัน')
  )
    icon = 'car-sport';
  else if (
    name.includes('หอ') ||
    name.includes('บ้าน') ||
    name.includes('เช่า')
  )
    icon = 'home';
  else if (name.includes('เที่ยว')) icon = 'airplane';
  else if (name.includes('อาหาร') || name.includes('กิน')) icon = 'restaurant';
  else if (
    name.includes('ช้อป') ||
    name.includes('ซื้อ') ||
    name.includes('ของ')
  )
    icon = 'cart';
  else if (name.includes('ยา') || name.includes('พยาบาล')) icon = 'medkit';

  return { bgColor, icon };
};

// 🌟 Component สำหรับการ์ดที่ลากได้
const DraggableCategoryGridItem = ({
  item,
  index,
  onLayout,
  onDragStart,
  onDragEnd,
  onDrop,
  onPress,
  onDelete,
  language,
  cardWidth,
}) => {
  const pan = useRef(new Animated.ValueXY()).current;
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const { bgColor, icon } = getCategoryStyles(item.name, index);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) =>
        Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5,
      onPanResponderGrant: () => {
        isDraggingRef.current = false;
        setIsDragging(true);
        onDragStart();
      },
      onPanResponderMove: (e, gestureState) => {
        if (Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5) {
          isDraggingRef.current = true;
        }
        Animated.event([null, { dx: pan.x, dy: pan.y }], {
          useNativeDriver: false,
        })(e, gestureState);
      },
      onPanResponderRelease: (e, gesture) => {
        setIsDragging(false);
        onDragEnd();

        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
          friction: 5,
        }).start();

        if (
          isDraggingRef.current &&
          (Math.abs(gesture.dx) > 15 || Math.abs(gesture.dy) > 15)
        ) {
          onDrop(gesture, item.id);
        }

        setTimeout(() => {
          isDraggingRef.current = false;
        }, 100);
      },
      onPanResponderTerminate: () => {
        setIsDragging(false);
        onDragEnd();
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
          friction: 5,
        }).start();
      },
    })
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      onLayout={(e) => onLayout(item.id, e.nativeEvent.layout)}
      style={[
        styles.gridItem,
        isDragging && styles.draggingGridItem,
        { transform: [{ translateX: pan.x }, { translateY: pan.y }] },
      ]}>
      <TouchableOpacity
        activeOpacity={isDragging ? 1 : 0.7}
        onPress={() => {
          if (!isDraggingRef.current) onPress(item.id);
        }}
        style={{ flex: 1 }}>
        <View style={[styles.gridTop, { backgroundColor: bgColor }]}>
          <Ionicons name={icon} size={48} color="rgba(255,255,255,0.95)" />
          <TouchableOpacity
            onPress={() => onDelete(item.id)}
            style={styles.gridTrash}>
            <Ionicons name="trash" size={16} color="#FFF" />
          </TouchableOpacity>
        </View>
        <View style={styles.gridBottom}>
          <Text style={styles.gridName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.gridAmount}>
            {(parseFloat(item.allocated) || 0).toLocaleString('en-US', {
              minimumFractionDigits: 2,
            })}{' '}
            {language === 'th' ? 'บาท' : 'THB'}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function CategoryScreen({ navigation }) {
  const { language, themeColor } = useContext(ThemeContext) || {};
  const CURRENT_PRIMARY_COLOR = themeColor || '#D47A2B';
  const { width: windowWidth } = useWindowDimensions();
  const contentWidth = Math.min(windowWidth, MAX_CONTENT_WIDTH);
  const CARD_WIDTH = (contentWidth - 40 - 15) / 2;

  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');

  // 🌟 States เป้าหมายการออมเงิน
  const [savingsGoals, setSavingsGoals] = useState([]);
  const [totalGoalsAllocated, setTotalGoalsAllocated] = useState(0);
  const [isAddGoalModalVisible, setAddGoalModalVisible] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [isFundGoalModalVisible, setFundGoalModalVisible] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [goalFundAmount, setGoalFundAmount] = useState('');

  const [totalBudget, setTotalBudget] = useState(0);
  const [totalAllocated, setTotalAllocated] = useState(0);

  // States สำหรับโอนเงิน
  const [isTransferModalVisible, setTransferModalVisible] = useState(false);
  const [transferSourceId, setTransferSourceId] = useState(null);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');

  const scrollY = useRef(0);
  const gridY = useRef(0);
  const itemLayouts = useRef({});
  const [isScrollEnabled, setIsScrollEnabled] = useState(true);

  // 🌟 ระบบลาก "งบส่วนกลาง" (กระเป๋าด้านบน)
  const panGlobal = useRef(new Animated.ValueXY()).current;
  const panResponderGlobal = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) =>
        Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5,
      onPanResponderGrant: () => setIsScrollEnabled(false),
      onPanResponderMove: Animated.event(
        [null, { dx: panGlobal.x, dy: panGlobal.y }],
        { useNativeDriver: false }
      ),
      onPanResponderRelease: (e, gesture) => {
        setIsScrollEnabled(true);
        Animated.spring(panGlobal, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
          friction: 5,
        }).start();

        const dropX = gesture.moveX;
        const dropY = gesture.moveY + scrollY.current;
        let closestId = null;
        let minDistance = Infinity;

        for (const [id, layout] of Object.entries(itemLayouts.current)) {
          const cx = layout.x + layout.width / 2;
          const cy = gridY.current + layout.y + layout.height / 2;
          const distance = Math.hypot(dropX - cx, dropY - cy);

          if (distance < minDistance) {
            minDistance = distance;
            closestId = id;
          }
        }

        if (closestId && minDistance < 120) {
          setTransferSourceId(null);
          setTransferTargetId(closestId);
          setTransferAmount('');
          setTransferModalVisible(true);
        }
      },
    })
  ).current;

  // 🌟 ฟังก์ชันคำนวณจุดตก (สำหรับ หมวดหมู่ -> หมวดหมู่)
  const handleCardDrop = (gesture, sourceId) => {
    let closestId = null;
    let minDistance = Infinity;
    const sourceLayout = itemLayouts.current[sourceId];

    if (!sourceLayout) return;

    const targetX = sourceLayout.x + sourceLayout.width / 2 + gesture.dx;
    const targetY = sourceLayout.y + sourceLayout.height / 2 + gesture.dy;

    for (const [id, layout] of Object.entries(itemLayouts.current)) {
      if (id === sourceId) continue;
      const cx = layout.x + layout.width / 2;
      const cy = layout.y + layout.height / 2;
      const distance = Math.hypot(targetX - cx, targetY - cy);

      if (distance < minDistance) {
        minDistance = distance;
        closestId = id;
      }
    }

    if (closestId && minDistance < 120) {
      setTransferSourceId(sourceId);
      setTransferTargetId(closestId);
      setTransferAmount('');
      setTransferModalVisible(true);
    }
  };

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    const unsubBudgets = onSnapshot(
      collection(db, 'users', uid, 'budgets'),
      (snapshot) => {
        let budgetSum = 0;
        snapshot.forEach((docItem) => (budgetSum += docItem.data().amount || 0));
        setTotalBudget(budgetSum);
      }
    );

    const unsubCategories = onSnapshot(
      collection(db, 'users', uid, 'categories'),
      (snapshot) => {
        let catList = [];
        let allocatedSum = 0;
        snapshot.forEach((docItem) => {
          const data = docItem.data();
          catList.push({ id: docItem.id, ...data });
          allocatedSum += parseFloat(data.allocated) || 0;
        });
        catList.sort((a, b) => a.name.localeCompare(b.name));
        setCategories(catList);
        setTotalAllocated(allocatedSum);
      }
    );

    const unsubGoals = onSnapshot(
      collection(db, 'users', uid, 'savingsGoals'),
      (snapshot) => {
        let goalsList = [];
        let goalsSum = 0;
        snapshot.forEach((docItem) => {
          const data = docItem.data();
          goalsList.push({ id: docItem.id, ...data });
          goalsSum += parseFloat(data.savedAmount) || 0;
        });
        setSavingsGoals(goalsList);
        setTotalGoalsAllocated(goalsSum);
      }
    );

    return () => {
      unsubBudgets();
      unsubCategories();
      unsubGoals();
    };
  }, []);

  const availableBudget = totalBudget - totalAllocated - totalGoalsAllocated;

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') window.alert(`${title}\n${message}`);
    else Alert.alert(title, message);
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim())
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th'
          ? 'กรุณากรอกชื่อหมวดหมู่'
          : 'Please enter a category name'
      );
    addDoc(collection(db, 'users', auth.currentUser.uid, 'categories'), {
      name: newCategoryName.trim(),
      allocated: 0,
      createdAt: new Date().toISOString(),
    })
      .then(() => setNewCategoryName(''))
      .catch((err) => showPopup('Error', err.message));
  };

  const handleDeleteCategory = (id) => {
    const deleteAction = () =>
      deleteDoc(
        doc(db, 'users', auth.currentUser.uid, 'categories', id)
      );
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          language === 'th'
            ? 'เงินที่จัดสรรไว้จะถูกคืนสู่งบกลาง ลบหรือไม่?'
            : 'Funds will return to main budget. Delete?'
        )
      )
        deleteAction();
    } else {
      Alert.alert(
        language === 'th' ? 'ยืนยันการลบ' : 'Confirm Delete',
        language === 'th'
          ? 'เงินที่จัดสรรไว้จะถูกคืนสู่งบกลาง ต้องการลบหรือไม่?'
          : 'Funds will return to the main budget. Delete?',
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

  const handleTransferFunds = async () => {
    const amountNum = parseFloat(transferAmount);
    if (!amountNum || amountNum <= 0)
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th' ? 'ระบุจำนวนเงินให้ถูกต้อง' : 'Valid amount required'
      );

    try {
      const targetRef = doc(db, 'users', auth.currentUser.uid, 'categories', transferTargetId);

      // โอนจาก งบกลาง -> หมวดหมู่
      if (transferSourceId === null) {
        if (amountNum > availableBudget)
          return showPopup(
            language === 'th' ? 'แจ้งเตือน' : 'Warning',
            language === 'th'
              ? 'ยอดเงินคงเหลือไม่เพียงพอ!'
              : 'Insufficient budget!'
          );
        const tDoc = await getDoc(targetRef);
        if (tDoc.exists())
          await updateDoc(targetRef, {
            allocated: (parseFloat(tDoc.data().allocated) || 0) + amountNum,
          });
      }
      // โอนจาก หมวดหมู่ -> หมวดหมู่
      else {
        const sourceRef = doc(db, 'users', auth.currentUser.uid, 'categories', transferSourceId);
        const sDoc = await getDoc(sourceRef);

        if (sDoc.exists()) {
          const sAllocated = parseFloat(sDoc.data().allocated) || 0;
          if (amountNum > sAllocated)
            return showPopup(
              language === 'th' ? 'แจ้งเตือน' : 'Warning',
              language === 'th'
                ? 'เงินในหมวดหมู่ต้นทางไม่พอ!'
                : 'Insufficient funds in source category!'
            );

          const tDoc = await getDoc(targetRef);
          if (tDoc.exists()) {
            const batch = writeBatch(db);
            batch.update(sourceRef, { allocated: sAllocated - amountNum });
            batch.update(targetRef, {
              allocated: (parseFloat(tDoc.data().allocated) || 0) + amountNum,
            });
            await batch.commit();
          }
        }
      }

      setTransferAmount('');
      setTransferModalVisible(false);
      setTransferSourceId(null);
      setTransferTargetId('');
    } catch (error) {
      showPopup('Error', error.message);
    }
  };

  // 🌟 ฟังก์ชันเป้าหมายการออมเงิน 🌟
  const handleCreateGoal = () => {
    const targetNum = parseFloat(newGoalTarget);
    if (!newGoalName.trim() || !targetNum || targetNum <= 0) {
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th'
          ? 'กรุณากรอกข้อมูลให้ครบถ้วนและถูกต้อง'
          : 'Please fill all fields correctly'
      );
    }

    addDoc(collection(db, 'users', auth.currentUser.uid, 'savingsGoals'), {
      name: newGoalName.trim(),
      targetAmount: targetNum,
      savedAmount: 0,
      createdAt: new Date().toISOString(),
    })
      .then(() => {
        setNewGoalName('');
        setNewGoalTarget('');
        setAddGoalModalVisible(false);
      })
      .catch((err) => showPopup('Error', err.message));
  };

  const handleDeleteGoal = (id) => {
    const deleteAction = () =>
      deleteDoc(
        doc(db, 'users', auth.currentUser.uid, 'savingsGoals', id)
      );

    if (Platform.OS === 'web') {
      if (
        window.confirm(
          language === 'th'
            ? 'ลบเป้าหมายการออมนี้หรือไม่? (เงินจะคืนสู่งบกลาง)'
            : 'Delete this goal? (Funds will return to budget)'
        )
      )
        deleteAction();
    } else {
      Alert.alert(
        language === 'th' ? 'ยืนยันการลบ' : 'Confirm Delete',
        language === 'th'
          ? 'ต้องการลบเป้าหมายการออมนี้หรือไม่? เงินที่ออมไว้จะถูกคืนสู่งบกลาง'
          : 'Delete this savings goal? Funds will return to main budget.',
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

  const handleFundGoal = async () => {
    const amountNum = parseFloat(goalFundAmount);
    if (!amountNum || amountNum <= 0)
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th' ? 'ระบุจำนวนเงินให้ถูกต้อง' : 'Valid amount required'
      );
    if (amountNum > availableBudget)
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th' ? 'ยอดเงินคงเหลือไม่เพียงพอ!' : 'Insufficient budget!'
      );

    try {
      const goalRef = doc(
        db,
        'users',
        auth.currentUser.uid,
        'savingsGoals',
        selectedGoal.id
      );
      const docSnap = await getDoc(goalRef);
      if (docSnap.exists()) {
        await updateDoc(goalRef, {
          savedAmount: (parseFloat(docSnap.data().savedAmount) || 0) + amountNum,
        });
        setGoalFundAmount('');
        setFundGoalModalVisible(false);
        showPopup(
          language === 'th' ? 'สำเร็จ' : 'Success',
          language === 'th'
            ? 'เพิ่มเงินออมสำเร็จ สู้ๆนะ!'
            : 'Savings added successfully!'
        );
      }
    } catch (error) {
      showPopup('Error', error.message);
    }
  };

  const getCategoryName = (id) =>
    categories.find((c) => c.id === id)?.name || 'Unknown';
  const sourceName =
    transferSourceId === null
      ? language === 'th'
        ? 'งบส่วนกลาง'
        : 'Main Budget'
      : categories.find((c) => c.id === transferSourceId)?.name || 'Unknown';
  const targetName =
    categories.find((c) => c.id === transferTargetId)?.name || 'Unknown';

  return (
    <View style={styles.mainContainer}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        scrollEnabled={isScrollEnabled}>
        <SafeAreaView>
          <View style={styles.headerContainer}>
            <Text style={styles.headerTitle}>
              {language === 'th' ? 'จัดการกระเป๋าเงิน' : 'Manage Wallets'}
            </Text>
          </View>
        </SafeAreaView>

        {/* ส่วนที่ 1: งบกลาง & สร้างหมวดหมู่ */}
        <View style={[styles.topSection, { zIndex: 10 }]}>
          <View
            style={[
              styles.card,
              styles.halfCard,
              { borderColor: CURRENT_PRIMARY_COLOR, zIndex: 1000 },
            ]}>
            <Text style={styles.cardHeader}>
              {language === 'th' ? 'สรุปงบประมาณ' : 'Summary'}
            </Text>

            <Animated.View
              {...panResponderGlobal.panHandlers}
              style={[panGlobal.getLayout(), styles.draggableItem]}>
              <View
                style={[
                  styles.premiumBagIconBg,
                  { backgroundColor: '#FDF2E9' },
                ]}>
                <Ionicons
                  name="wallet"
                  size={32}
                  color={CURRENT_PRIMARY_COLOR}
                />
              </View>
              <Text
                style={styles.availableAmount}
                adjustsFontSizeToFit={true}
                numberOfLines={1}>
                {availableBudget.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                ฿
              </Text>
            </Animated.View>
          </View>

          <View
            style={[
              styles.card,
              styles.halfCard,
              { borderColor: CURRENT_PRIMARY_COLOR },
            ]}>
            <Text style={styles.cardHeader}>
              {language === 'th' ? 'สร้างหมวดหมู่ใหม่' : 'New Category'}
            </Text>
            <TextInput
              style={[styles.inputBox, { borderColor: CURRENT_PRIMARY_COLOR }]}
              placeholder={
                language === 'th' ? 'เช่น ค่าอาหาร, ค่ารถ' : 'e.g., Food'
              }
              placeholderTextColor="#A0AEC0"
              value={newCategoryName}
              onChangeText={setNewCategoryName}
            />
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: COLOR_GREEN }]}
              onPress={handleAddCategory}>
              <Text style={styles.addBtnText}>
                {language === 'th' ? '+ เพิ่มหมวดหมู่' : '+ Add'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 🌟 ส่วนที่ 2: เป้าหมายการออมเงิน (Savings Goals) นำกลับมาใส่ไว้ที่เดิม 🌟 */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.listTitle}>
            {language === 'th' ? 'เป้าหมายการออม' : 'Savings Goals'}
          </Text>
          <TouchableOpacity
            onPress={() => setAddGoalModalVisible(true)}
            style={styles.addSmallBtn}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={styles.addSmallBtnText}>
              {language === 'th' ? 'เป้าหมายใหม่' : 'New Goal'}
            </Text>
          </TouchableOpacity>
        </View>

        {savingsGoals.length > 0 ? (
          <FlatList
            data={savingsGoals}
            horizontal={true}
            keyExtractor={(goal) => goal.id}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled={true}
            directionalLockEnabled={true}
            onScrollBeginDrag={() => setIsScrollEnabled(false)}
            onScrollEndDrag={() => setIsScrollEnabled(true)}
            onMomentumScrollEnd={() => setIsScrollEnabled(true)}
            contentContainerStyle={styles.horizontalScrollContent}
            style={{ marginBottom: 10 }}
            renderItem={({ item: goal }) => {
              const progress = Math.min(
                (goal.savedAmount / goal.targetAmount) * 100,
                100
              );
              const displayGoalName =
                goal.name && goal.name.trim() !== ''
                  ? goal.name
                  : language === 'th'
                  ? 'เป้าหมายใหม่'
                  : 'New Goal';
              return (
                <View style={[styles.goalCard, { borderColor: CURRENT_PRIMARY_COLOR }]}>
                  <View style={styles.goalTopRow}>
                    <View style={[styles.goalIcon, { backgroundColor: CURRENT_PRIMARY_COLOR + '20' }]}>
                      <Ionicons name="trophy" size={24} color={CURRENT_PRIMARY_COLOR} />
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteGoal(goal.id)}>
                      <Ionicons name="trash" size={18} color="#A0AEC0" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.goalName} numberOfLines={1}>
                    {displayGoalName}
                  </Text>
                  <Text style={styles.goalAmount}>
                    ฿{goal.savedAmount.toLocaleString()} / ฿{goal.targetAmount.toLocaleString()}
                  </Text>
                  <View style={styles.progressBg}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progress}%`, backgroundColor: CURRENT_PRIMARY_COLOR },
                      ]}
                    />
                  </View>
                  <TouchableOpacity
                    style={[styles.fundGoalBtn, { backgroundColor: CURRENT_PRIMARY_COLOR }]}
                    onPress={() => {
                      setSelectedGoal(goal);
                      setFundGoalModalVisible(true);
                    }}>
                    <Text style={styles.fundGoalBtnText}>
                      {language === 'th' ? 'เติมเงินออม' : 'Add Fund'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            }}
          />
        ) : (
          <Text style={styles.emptyText}>
            {language === 'th'
              ? 'ยังไม่มีเป้าหมายการออม กดปุ่มสร้างเลย!'
              : 'No savings goals yet.'}
          </Text>
        )}

        {/* ส่วนที่ 3: Grid หมวดหมู่ (พาสเทล) */}
        <Text style={[styles.listTitle, { marginTop: 10 }]}>
          {language === 'th' ? 'กระเป๋าเงินแต่ละหมวดหมู่' : 'Category Wallets'}
        </Text>

        <View
          style={styles.gridContainer}
          onLayout={(e) => (gridY.current = e.nativeEvent.layout.y)}>
          {categories.map((item, index) => (
            <DraggableCategoryGridItem
              key={item.id}
              item={item}
              index={index}
              onLayout={(id, layout) => {
                itemLayouts.current[id] = layout;
              }}
              onDragStart={() => setIsScrollEnabled(false)}
              onDragEnd={() => setIsScrollEnabled(true)}
              onDrop={handleCardDrop}
              onPress={(id) => {
                setTransferSourceId(null);
                setTransferTargetId(id);
                setTransferModalVisible(true);
              }}
              onDelete={handleDeleteCategory}
              language={language}
              cardWidth={CARD_WIDTH}
            />
          ))}
          {categories.length === 0 && (
            <Text style={styles.emptyText}>
              {language === 'th' ? 'ยังไม่มีกระเป๋าเงิน' : 'No categories yet.'}
            </Text>
          )}
        </View>
      </ScrollView>

      <BottomMenu />

      {/* 🌟 MODAL: โอนเงิน 🌟 */}
      <Modal
        visible={isTransferModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View
              style={[
                styles.modalHeaderIcon,
                { borderColor: CURRENT_PRIMARY_COLOR },
              ]}>
              <Ionicons
                name="swap-horizontal"
                size={32}
                color={CURRENT_PRIMARY_COLOR}
              />
            </View>
            <Text style={styles.modalTitle}>
              {language === 'th' ? 'โอนเงินระหว่างกระเป๋า' : 'Transfer Funds'}
            </Text>

            <View style={styles.transferRow}>
              <View style={[styles.selectedCatBox, { borderColor: '#A0AEC0' }]}>
                <Text
                  style={[styles.selectedCatText, { color: '#4A5568' }]}
                  numberOfLines={1}>
                  {sourceName}
                </Text>
              </View>
              <Ionicons
                name="arrow-forward"
                size={20}
                color={CURRENT_PRIMARY_COLOR}
                style={{ marginHorizontal: 10 }}
              />
              <View
                style={[
                  styles.selectedCatBox,
                  { borderColor: CURRENT_PRIMARY_COLOR },
                ]}>
                <Text
                  style={[
                    styles.selectedCatText,
                    { color: CURRENT_PRIMARY_COLOR },
                  ]}
                  numberOfLines={1}>
                  {targetName}
                </Text>
              </View>
            </View>

            <Text style={styles.label}>
              {language === 'th' ? 'ระบุจำนวนเงิน' : 'Enter Amount'}
            </Text>
            <View
              style={[
                styles.amountInputContainer,
                { borderColor: CURRENT_PRIMARY_COLOR },
              ]}>
              <Text
                style={[
                  styles.currencyPrefix,
                  { color: CURRENT_PRIMARY_COLOR },
                ]}>
                ฿
              </Text>
              <TextInput
                style={styles.amountInput}
                value={transferAmount}
                onChangeText={setTransferAmount}
                keyboardType="numeric"
                autoFocus={true}
              />
            </View>

            <View
              style={{ flexDirection: 'row', marginTop: 25, width: '100%' }}>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: '#F3F4F6', marginRight: 12 },
                ]}
                onPress={() => setTransferModalVisible(false)}>
                <Text
                  style={{
                    color: '#64748b',
                    fontWeight: 'bold',
                    fontSize: 16,
                  }}>
                  {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: CURRENT_PRIMARY_COLOR },
                ]}
                onPress={handleTransferFunds}>
                <Text
                  style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                  {language === 'th' ? 'ยืนยัน' : 'Confirm'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 🌟 MODAL: สร้างเป้าหมายการออม 🌟 */}
      <Modal
        visible={isAddGoalModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View
              style={[
                styles.modalHeaderIcon,
                { borderColor: CURRENT_PRIMARY_COLOR },
              ]}>
              <Ionicons name="trophy" size={32} color={CURRENT_PRIMARY_COLOR} />
            </View>
            <Text style={styles.modalTitle}>
              {language === 'th' ? 'ตั้งเป้าหมายการออม' : 'Create Savings Goal'}
            </Text>

            <Text style={styles.label}>
              {language === 'th'
                ? 'ชื่อเป้าหมาย (เช่น ซื้อโทรศัพท์)'
                : 'Goal Name'}
            </Text>
            <TextInput
              style={[
                styles.inputBox,
                {
                  borderColor: CURRENT_PRIMARY_COLOR,
                  height: 55,
                  marginBottom: 15,
                  fontSize: 16,
                },
              ]}
              placeholder={
                language === 'th' ? 'พิมพ์ชื่อเป้าหมาย' : 'e.g., New Phone'
              }
              placeholderTextColor="#A0AEC0"
              value={newGoalName}
              onChangeText={setNewGoalName}
            />

            <Text style={styles.label}>
              {language === 'th'
                ? 'จำนวนเงินที่ต้องการ (บาท)'
                : 'Target Amount'}
            </Text>
            <View
              style={[
                styles.amountInputContainer,
                { borderColor: CURRENT_PRIMARY_COLOR, height: 55 },
              ]}>
              <Text
                style={[
                  styles.currencyPrefix,
                  { color: CURRENT_PRIMARY_COLOR, fontSize: 18 },
                ]}>
                ฿
              </Text>
              <TextInput
                style={[styles.amountInput, { fontSize: 18 }]}
                value={newGoalTarget}
                onChangeText={setNewGoalTarget}
                keyboardType="numeric"
              />
            </View>

            <View
              style={{ flexDirection: 'row', marginTop: 25, width: '100%' }}>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: '#F3F4F6', marginRight: 12 },
                ]}
                onPress={() => setAddGoalModalVisible(false)}>
                <Text
                  style={{
                    color: '#64748b',
                    fontWeight: 'bold',
                    fontSize: 16,
                  }}>
                  {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: CURRENT_PRIMARY_COLOR },
                ]}
                onPress={handleCreateGoal}>
                <Text
                  style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                  {language === 'th' ? 'สร้างเป้าหมาย' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 🌟 MODAL: เติมเงินเข้าเป้าหมายการออม 🌟 */}
      <Modal
        visible={isFundGoalModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View
              style={[
                styles.modalHeaderIcon,
                { borderColor: CURRENT_PRIMARY_COLOR },
              ]}>
              <Ionicons name="server" size={32} color={CURRENT_PRIMARY_COLOR} />
            </View>
            <Text style={styles.modalTitle}>
              {language === 'th' ? 'เก็บเงินเข้าเป้าหมาย' : 'Add to Savings'}
            </Text>

            <View
              style={[
                styles.selectedCatBox,
                { borderColor: CURRENT_PRIMARY_COLOR },
              ]}>
              <Text
                style={[
                  styles.selectedCatText,
                  { color: CURRENT_PRIMARY_COLOR },
                ]}
                numberOfLines={1}>
                {selectedGoal?.name
                  ? selectedGoal.name
                  : language === 'th'
                  ? 'เป้าหมาย'
                  : 'Goal'}
              </Text>
            </View>

            <Text style={[styles.label, { marginTop: 15 }]}>
              {language === 'th'
                ? 'ระบุจำนวนเงินที่ต้องการเก็บ'
                : 'Amount to Save'}
            </Text>
            <View
              style={[
                styles.amountInputContainer,
                { borderColor: CURRENT_PRIMARY_COLOR },
              ]}>
              <Text
                style={[
                  styles.currencyPrefix,
                  { color: CURRENT_PRIMARY_COLOR },
                ]}>
                ฿
              </Text>
              <TextInput
                style={styles.amountInput}
                value={goalFundAmount}
                onChangeText={setGoalFundAmount}
                keyboardType="numeric"
                autoFocus={true}
              />
            </View>

            <View
              style={{ flexDirection: 'row', marginTop: 25, width: '100%' }}>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: '#F3F4F6', marginRight: 12 },
                ]}
                onPress={() => setFundGoalModalVisible(false)}>
                <Text
                  style={{
                    color: '#64748b',
                    fontWeight: 'bold',
                    fontSize: 16,
                  }}>
                  {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: CURRENT_PRIMARY_COLOR },
                ]}
                onPress={handleFundGoal}>
                <Text
                  style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                  {language === 'th' ? 'ยืนยัน' : 'Confirm'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 110, maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', width: '100%' },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 10 : 40,
    marginBottom: 25,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: TEXT_DARK },

  topSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 15,
    elevation: 2,
  },
  halfCard: { flex: 0.48, alignItems: 'center', paddingVertical: 20 },
  cardHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 15,
  },

  draggableItem: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  premiumBagIconBg: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  availableAmount: { fontSize: 18, fontWeight: '900', color: TEXT_DARK },

  inputBox: {
    width: '100%',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 45,
    fontSize: 13,
    marginBottom: 15,
    backgroundColor: '#ffffff',
  },
  addBtn: {
    width: '100%',
    borderRadius: 12,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },

  // 🌟 Savings Goal Styles
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 5,
  },
  listTitle: { fontSize: 16, fontWeight: 'bold', color: TEXT_DARK },
  addSmallBtn: {
    flexDirection: 'row',
    backgroundColor: COLOR_GREEN,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    alignItems: 'center',
  },
  addSmallBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
    marginLeft: 4,
  },


  horizontalScrollContent: {
    paddingLeft: 5,
    paddingRight: 15,
    paddingBottom: 10,
  },
  goalCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 15,
    width: 200,
    flexShrink: 0,
    marginRight: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 3,
  },
  goalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  goalIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goalName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 4,
  },
  goalAmount: {
    fontSize: 13,
    color: '#718096',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  progressBg: {
    width: '100%',
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 10,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4 },
  fundGoalBtn: {
    width: '100%',
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  fundGoalBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

  // 🌟 Grid System
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 20,
    zIndex: 1,
    width: '100%',
  },
  gridItem: {
    width: '48%',
    height: 175,
    marginBottom: 15,
    borderRadius: 18,
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 1,
    overflow: 'hidden',
  },
  draggingGridItem: {
    zIndex: 9999,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },

  gridTop: {
    flex: 1.6,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  gridTrash: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.15)',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridBottom: {
    flex: 1,
    backgroundColor: '#FFF',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  gridName: {
    fontWeight: 'bold',
    color: '#475569',
    fontSize: 14,
    marginBottom: 3,
  },
  gridAmount: { fontWeight: 'bold', color: COLOR_GREEN, fontSize: 14 },

  emptyText: {
    textAlign: 'center',
    color: '#A0AEC0',
    fontStyle: 'italic',
    paddingVertical: 30,
    width: '100%',
  },

  // 🌟 Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 420,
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
    fontSize: 18,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 20,
  },

  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginBottom: 20,
  },
  selectedCatBox: {
    flex: 1,
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCatText: { fontSize: 13, fontWeight: 'bold' },

  label: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 8,
    fontWeight: 'bold',
    alignSelf: 'flex-start',
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 20,
    height: 60,
    width: '100%',
  },
  currencyPrefix: { fontSize: 22, fontWeight: 'bold', marginRight: 10 },
  amountInput: { flex: 1, fontSize: 20, color: TEXT_DARK, fontWeight: 'bold' },
  modalBtn: {
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
});