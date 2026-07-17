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
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import DateTimePicker from '@react-native-community/datetimepicker';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import BottomMenu from '../ButtomMenu';
import { Ionicons } from '@expo/vector-icons';

import {
  collection, 
  doc, 
  onSnapshot, 
  writeBatch,
  addDoc,
  deleteDoc,
} from 'firebase/firestore';

// 🌟 Import Component แผนที่ ที่เราแยกไฟล์ไว้ (Expo จะดึงไฟล์ .web.js ให้เองถ้ารันบนเว็บ)
import MapViewComponent from './MapViewComponent';

const PRIMARY_COLOR = '#D47A2B';
const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';

export default function AddExpenseScreen({ navigation }) {
  const { language } = useContext(ThemeContext) || {};

  const getLocalFormat = (d) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return { dateStr: `${yyyy}-${mm}-${dd}`, timeStr: `${hh}:${min}` };
  };

  const initialDateTime = getLocalFormat(new Date());

  const [amount, setAmount] = useState('');
  const [detail, setDetail] = useState('');
  const [customDetail, setCustomDetail] = useState('');
  const [locationName, setLocationName] = useState('');

  const [date, setDate] = useState(initialDateTime.dateStr);
  const [time, setTime] = useState(initialDateTime.timeStr);
  const [dateObj, setDateObj] = useState(new Date());

  const [showPicker, setShowPicker] = useState(false);
  const [pickerMode, setPickerMode] = useState('date');

  const [isCategoryModalVisible, setCategoryModalVisible] = useState(false);
  const [expenses, setExpenses] = useState([]);
  
  const [dbCategories, setDbCategories] = useState([]);

  const [isAllTxModalVisible, setAllTxModalVisible] = useState(false);
  const [filterDate, setFilterDate] = useState('');
  const [showFilterDatePicker, setShowFilterDatePicker] = useState(false);

  // 🌟 State สำหรับการกดดูรายละเอียดรายการ 🌟
  const [isTxDetailModalVisible, setTxDetailModalVisible] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);

  const [isLocationModalVisible, setLocationModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [selectedPlaceForMap, setSelectedPlaceForMap] = useState(null);
  const [mapRegion, setMapRegion] = useState({
    latitude: 14.9799,
    longitude: 102.0978,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

  useEffect(() => {
    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      
      const unsubscribeExp = onSnapshot(
        collection(db, 'users', uid, 'expenses'),
        (snapshot) => {
          let data = [];
          snapshot.forEach((docItem) => data.push({ id: docItem.id, ...docItem.data() }));
          data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          setExpenses(data);
        }
      );

      const unsubscribeCat = onSnapshot(
        collection(db, 'users', uid, 'categories'),
        (snapshot) => {
          let catList = [];
          snapshot.forEach((docItem) => catList.push({ id: docItem.id, ...docItem.data() }));
          setDbCategories(catList);
          
          if (catList.length > 0 && !detail) {
            setDetail(catList[0].name);
          }
        }
      );

      return () => {
        unsubscribeExp();
        unsubscribeCat();
      };
    }
  }, []);

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const openLocationModal = () => {
    setLocationModalVisible(true);
    setSearchQuery('');
    setShowSearchResults(false);
    if (!selectedPlaceForMap) getCurrentGPS();
  };

  const searchPlaces = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setShowSearchResults(true);
    Keyboard.dismiss();
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          searchQuery
        )}&countrycodes=th&format=json&addressdetails=1&limit=5`,
        {
          headers: {
            'User-Agent': 'SpendSenseApp/1.0',
            'Accept-Language': 'th-TH,th;q=0.9',
          },
        }
      );
      const data = await response.json();
      if (data.length > 0) setSearchResults(data);
      else {
        showPopup('ไม่พบข้อมูล', 'ไม่พบสถานที่ในประเทศไทย');
        setSearchResults([]);
      }
    } catch (error) {
      showPopup('Error', `Search failed: ${error.message}`);
    }
    setIsSearching(false);
  };

  const onSelectSearchResult = (item) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    const shortName = item.name || item.display_name.split(',')[0];
    setSelectedPlaceForMap({
      lat,
      lon,
      name: shortName,
      display_name: item.display_name,
    });
    setMapRegion({
      latitude: lat,
      longitude: lon,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    });
    setSearchQuery(shortName);
    setShowSearchResults(false);
  };

  const getCurrentGPS = async () => {
    setIsSearching(true);
    let { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      showPopup('แจ้งเตือน', 'กรุณาอนุญาตให้เข้าถึงตำแหน่งก่อนครับ');
      setIsSearching(false);
      return;
    }
    try {
      let location = await Location.getCurrentPositionAsync({});
      let geocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      const lat = location.coords.latitude;
      const lon = location.coords.longitude;
      let fullAddress = 'ไม่พบชื่อถนนระแวกนี้';
      if (geocode.length > 0) {
        const place = geocode[0];
        fullAddress = [place.name, place.street, place.subregion, place.region]
          .filter((part) => part && part !== 'undefined')
          .join(', ');
      }
      setSelectedPlaceForMap({
        lat,
        lon,
        name: language === 'th' ? 'ตำแหน่งปัจจุบัน (GPS)' : 'Current Location',
        display_name: fullAddress,
      });
      setMapRegion({
        latitude: lat,
        longitude: lon,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      });
      setSearchQuery('');
      setShowSearchResults(false);
    } catch (error) {
      showPopup('Error', 'Failed to fetch current location');
    }
    setIsSearching(false);
  };

  const handleMapPress = async (event) => {
    if (Platform.OS === 'web') return; // บนเว็บใช้ iframe ไม่สามารถกดปักหมุดได้ตรงๆ
    Keyboard.dismiss();
    setShowSearchResults(false);
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const poiName = event.nativeEvent.name;
    setSelectedPlaceForMap({
      lat: latitude,
      lon: longitude,
      name: poiName || 'Loading...',
      display_name: 'Fetching address...',
    });
    setMapRegion({
      latitude,
      longitude,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    });
    try {
      let geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
      let finalName = poiName;
      let fullAddress = '';
      if (geocode.length > 0) {
        const place = geocode[0];
        fullAddress = [place.street, place.subregion, place.region]
          .filter((part) => part && part !== 'undefined')
          .join(', ');
        if (!finalName) finalName = place.name || 'Pinned Location';
      } else {
        if (!finalName) finalName = 'Pinned Location';
        fullAddress = 'Address not found';
      }
      setSelectedPlaceForMap({
        lat: latitude,
        lon: longitude,
        name: finalName,
        display_name: fullAddress || 'Thailand',
      });
      setSearchQuery(finalName);
    } catch (error) {
      setSelectedPlaceForMap({
        lat: latitude,
        lon: longitude,
        name: poiName || 'Pinned Location',
        display_name: 'Failed to load address',
      });
    }
  };

  const confirmLocation = () => {
    if (!selectedPlaceForMap) return;
    setLocationName(
      selectedPlaceForMap.name !== 'ตำแหน่งปัจจุบัน (GPS)' &&
        selectedPlaceForMap.name !== 'Current Location'
        ? selectedPlaceForMap.name
        : selectedPlaceForMap.display_name
    );
    setLocationModalVisible(false);
  };

  const onChangeDateTime = (event, selectedDate) => {
    setShowPicker(false);
    if (selectedDate) {
      setDateObj(selectedDate);
      const formatted = getLocalFormat(selectedDate);
      setDate(formatted.dateStr);
      setTime(formatted.timeStr);
    }
  };

  const handleSave = async () => {
    if (!amount) {
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th'
          ? 'กรุณากรอกจำนวนเงินให้ครบถ้วน'
          : 'Please enter amount'
      );
    }
    const finalDetail = detail === 'อื่นๆ' ? customDetail.trim() : detail;
    if (detail === 'อื่นๆ' && !finalDetail) {
      return showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th'
          ? 'กรุณาระบุรายละเอียดด้วยครับ'
          : 'Please specify a custom detail'
      );
    }

    const spendAmount = parseFloat(amount);
    const selectedCat = dbCategories.find(c => c.name === finalDetail);

    if (!selectedCat) {
      return showPopup('Error', language === 'th' ? 'ไม่พบข้อมูลหมวดหมู่นี้' : 'Category not found');
    }

    try {
      const uid = auth.currentUser.uid;
      const batch = writeBatch(db);

      const expRef = doc(collection(db, 'users', uid, 'expenses'));
      batch.set(expRef, {
        type: 'expense',
        amount: spendAmount,
        detail: finalDetail,
        locationName,
        date,
        time,
        createdAt: new Date().toISOString(),
      });

      const catRef = doc(db, 'users', uid, 'categories', selectedCat.id);
      const currentAllocated = parseFloat(selectedCat.allocated || 0);
      batch.update(catRef, { allocated: currentAllocated - spendAmount });

      await batch.commit();

      setAmount('');
      setLocationName('');
      setCustomDetail('');
      setSelectedPlaceForMap(null);
      showPopup(
        language === 'th' ? 'สำเร็จ' : 'Success',
        language === 'th' ? 'บันทึกข้อมูลสำเร็จ!' : 'Transaction saved!'
      );
    } catch (error) {
      showPopup('Error', error.message);
    }
  };

  const handleDelete = (id) => {
    const deleteAction = () => {
      deleteDoc(doc(db, 'users', auth.currentUser.uid, 'expenses', id));
      setTxDetailModalVisible(false);
    };

    if (Platform.OS === 'web') {
      if (
        window.confirm(
          language === 'th'
            ? 'คุณต้องการลบรายการนี้?'
            : 'Delete this transaction?'
        )
      )
        deleteAction();
    } else {
      Alert.alert(
        language === 'th' ? 'ยืนยันการลบ' : 'Confirm Delete',
        language === 'th'
          ? 'คุณต้องการลบรายการนี้ใช่หรือไม่?'
          : 'Are you sure you want to delete this?',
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

  const expenseList = expenses.filter((e) => e.type !== 'income');
  const filteredTransactions = filterDate
    ? expenseList.filter((tx) => tx.date === filterDate)
    : expenseList;
  let lastHeaderDate = '';

  const renderTxItem = (item, index, isLast) => (
    <TouchableOpacity
      key={item.id}
      activeOpacity={0.6}
      style={[styles.transactionItem, isLast && { borderBottomWidth: 0 }]}
      onPress={() => {
        setSelectedTx(item);
        setTxDetailModalVisible(true);
      }}
    >
      <View style={styles.txLeft}>
        <View style={styles.iconOutlineBox}>
          <Ionicons name="receipt-outline" size={24} color={PRIMARY_COLOR} />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.txDetail} numberOfLines={1}>{item.detail || 'ไม่ระบุ'}</Text>
          <Text style={styles.txDate}>{item.date}</Text>
        </View>
      </View>
      <View style={styles.txRight}>
        <View style={{ alignItems: 'flex-end', marginRight: 15 }}>
          <Text style={styles.txAmount}>
            -{item.amount ? item.amount.toLocaleString('en-US') : '0'}
          </Text>
          <Text style={styles.txUnit}>{language === 'th' ? 'บาท' : 'THB'}</Text>
        </View>
        <TouchableOpacity
          onPress={(e) => {
            if (Platform.OS === 'web') e.stopPropagation();
            handleDelete(item.id);
          }}
          style={{ padding: 8, zIndex: 10 }}>
          <Ionicons name="trash-outline" size={22} color="#1e293b" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.mainContainer}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <SafeAreaView>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>
              {language === 'th' ? 'บันทึกรายจ่าย' : 'Add Expense'}
            </Text>
          </View>
        </SafeAreaView>

        <View style={styles.orangeCard}>
          <Text style={styles.cardLabel}>
            {language === 'th' ? 'จำนวนเงิน (Amount)' : 'Amount'}
          </Text>
          <View style={styles.inputBox}>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor="#A0AEC0"
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
            />
            <View style={styles.verticalDivider} />
            <Text style={styles.currencyText}>
              {language === 'th' ? 'บาท' : 'THB'}
            </Text>
          </View>

          <Text style={styles.cardLabel}>
            {language === 'th' ? 'หมวดหมู่ (Category)' : 'Category'}
          </Text>
          <TouchableOpacity
            style={styles.inputBox}
            onPress={() => setCategoryModalVisible(true)}>
            <Text
              style={[
                styles.flexInput,
                { color: detail ? TEXT_DARK : '#A0AEC0' },
              ]}>
              {detail || (language === 'th' ? 'เลือกหมวดหมู่' : 'Select Category')}
            </Text>
            <Ionicons name="chevron-down" size={20} color={PRIMARY_COLOR} />
          </TouchableOpacity>

          {detail === 'อื่นๆ' && (
            <TextInput
              style={[styles.inputBox, { marginTop: 10 }]}
              placeholder={
                language === 'th'
                  ? 'โปรดระบุหมวดหมู่...'
                  : 'Specify category...'
              }
              value={customDetail}
              onChangeText={setCustomDetail}
            />
          )}

          <Text style={styles.cardLabel}>
            {language === 'th' ? 'รายละเอียด (Detail)' : 'Detail'}
          </Text>
          <View style={styles.inputBox}>
            <Ionicons
              name="list-outline"
              size={20}
              color={PRIMARY_COLOR}
              style={{ marginRight: 10 }}
            />
            <TextInput
              style={styles.flexInput}
              placeholder={language === 'th' ? 'รายละเอียด' : 'Description'}
              placeholderTextColor="#A0AEC0"
              value={detail === 'อื่นๆ' ? '' : customDetail}
              onChangeText={setCustomDetail}
            />
          </View>

          <Text style={styles.cardLabel}>
            {language === 'th' ? 'สถานที่ (Location)' : 'Location'}
          </Text>
          <TouchableOpacity style={styles.inputBox} onPress={openLocationModal}>
            <Ionicons
              name="search"
              size={20}
              color={PRIMARY_COLOR}
              style={{ marginRight: 10 }}
            />
            <Text
              style={[
                styles.flexInput,
                {
                  color: locationName ? TEXT_DARK : '#A0AEC0',
                  alignSelf: 'center',
                },
              ]}
              numberOfLines={1}>
              {locationName
                ? locationName
                : language === 'th'
                ? 'กดเพื่อค้นหาสถานที่/ ระบุพิกัด'
                : 'Search Location'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.cardLabel}>
            {language === 'th' ? 'วันและเวลา (Date&Time)' : 'Date & Time'}
          </Text>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {Platform.OS === 'web' ? (
              <>
                <View
                  style={[
                    styles.inputBox,
                    {
                      flex: 1,
                      marginRight: 10,
                      paddingHorizontal: 0,
                      overflow: 'hidden',
                    },
                  ]}>
                  {React.createElement('input', {
                    type: 'date',
                    value: date,
                    onChange: (e) => setDate(e.target.value),
                    style: {
                      width: '100%',
                      height: '100%',
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      color: TEXT_DARK,
                      fontSize: '14px',
                      fontFamily: 'inherit',
                      padding: '0 15px',
                      cursor: 'pointer',
                    },
                  })}
                </View>
                <View
                  style={[
                    styles.inputBox,
                    { width: 120, paddingHorizontal: 0, overflow: 'hidden' },
                  ]}>
                  {React.createElement('input', {
                    type: 'time',
                    value: time,
                    onChange: (e) => setTime(e.target.value),
                    style: {
                      width: '100%',
                      height: '100%',
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      color: TEXT_DARK,
                      fontSize: '14px',
                      fontFamily: 'inherit',
                      padding: '0 10px',
                      cursor: 'pointer',
                    },
                  })}
                </View>
              </>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.inputBox, { flex: 1, marginRight: 10 }]}
                  onPress={() => {
                    setPickerMode('date');
                    setShowPicker(true);
                  }}>
                  <Ionicons
                    name="calendar"
                    size={20}
                    color={PRIMARY_COLOR}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.dateTimeText}>{date}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.inputBox, { flex: 0.8 }]}
                  onPress={() => {
                    setPickerMode('time');
                    setShowPicker(true);
                  }}>
                  <Ionicons
                    name="time-outline"
                    size={20}
                    color={PRIMARY_COLOR}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.dateTimeText}>{time}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <TouchableOpacity style={styles.saveBtnInside} onPress={handleSave}>
            <Text style={styles.saveBtnInsideText}>
              {language === 'th' ? 'บันทึก (Save)' : 'Save Expense'}
            </Text>
          </TouchableOpacity>
        </View>

        {showPicker && Platform.OS !== 'web' && (
          <DateTimePicker
            value={dateObj}
            mode={pickerMode}
            is24Hour={true}
            display="default"
            onChange={onChangeDateTime}
          />
        )}

        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.listTitle}>
              {language === 'th' ? 'รายการล่าสุด' : 'Recent Transactions'}
            </Text>
            <TouchableOpacity onPress={() => setAllTxModalVisible(true)}>
              <Text style={styles.seeAllText}>
                {language === 'th' ? 'ดูทั้งหมด >' : 'See All >'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.recentCard}>
            {expenseList
              .slice(0, 3)
              .map((item, index, arr) =>
                renderTxItem(item, index, index === arr.length - 1)
              )}
            {expenseList.length === 0 && (
              <Text style={styles.emptyText}>
                {language === 'th'
                  ? 'ยังไม่มีรายการใช้จ่าย'
                  : 'No records found'}
              </Text>
            )}
          </View>
        </View>
      </ScrollView>

      <BottomMenu />

      <Modal
        visible={isAllTxModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlayTx}>
          <View style={styles.modalContentFixedTx}>
            <View style={styles.modalHeaderTx}>
              <Text style={styles.modalTitleTx}>
                {language === 'th' ? 'รายการทั้งหมด' : 'All Transactions'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setAllTxModalVisible(false);
                  setFilterDate('');
                }}
                style={styles.closeModalBtnTx}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>

            <View style={styles.filterContainerTx}>
              <Text style={styles.filterLabelTx}>
                {language === 'th' ? 'กรองตามวันที่:' : 'Filter by Date:'}
              </Text>
              <View style={styles.datePickerRowTx}>
                {Platform.OS === 'web' ? (
                  <TouchableOpacity
                    style={[
                      styles.mobileDateBtnTx,
                      { borderColor: PRIMARY_COLOR, position: 'relative' },
                    ]}
                    onPress={() =>
                      document
                        .getElementById('webFilterDatePicker2')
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
                      {filterDate ||
                        (language === 'th' ? 'เลือกวันที่' : 'Select Date')}
                    </Text>
                    <input
                      id="webFilterDatePicker2"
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
                      {filterDate ||
                        (language === 'th' ? 'เลือกวันที่' : 'Select Date')}
                    </Text>
                  </TouchableOpacity>
                )}
                {filterDate !== '' && (
                  <TouchableOpacity
                    onPress={() => setFilterDate('')}
                    style={styles.clearBtnTx}>
                    <Text style={styles.clearBtnTextTx}>
                      {language === 'th' ? 'ล้าง' : 'Clear'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={true} style={{ flex: 1 }}>
              <View
                style={[
                  styles.recentCard,
                  { borderWidth: 0, padding: 0, elevation: 0 },
                ]}>
                {filteredTransactions.map((item, index) => {
                  const showHeader = item.date !== lastHeaderDate;
                  lastHeaderDate = item.date;
                  return (
                    <View key={item.id}>
                      {showHeader && (
                        <View
                          style={[
                            styles.dateHeaderTx,
                            { borderLeftColor: PRIMARY_COLOR },
                          ]}>
                          <Text style={styles.dateHeaderTextTx}>
                            {item.date}
                          </Text>
                        </View>
                      )}
                      {renderTxItem(
                        item,
                        index,
                        index === filteredTransactions.length - 1
                      )}
                    </View>
                  );
                })}
                {filteredTransactions.length === 0 && (
                  <Text style={styles.emptyText}>
                    {language === 'th'
                      ? 'ไม่พบข้อมูลในวันที่เลือก'
                      : 'No data found'}
                  </Text>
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

      <Modal visible={isTxDetailModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlayTx}>
          <View style={[styles.modalContentFixedTx, { height: 'auto', padding: 30, borderRadius: 28 }]}>
            <View style={styles.modalHeaderTx}>
              <Text style={styles.modalTitleTx}>
                {language === 'th' ? 'รายละเอียดรายการ' : 'Transaction Details'}
              </Text>
              <TouchableOpacity onPress={() => setTxDetailModalVisible(false)} style={styles.closeModalBtnTx}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>

            {selectedTx && (
              <View style={{ paddingVertical: 10 }}>
                <View style={{ alignItems: 'center', marginBottom: 25 }}>
                  <View style={[styles.iconOutlineBox, { width: 70, height: 70, borderRadius: 35, marginBottom: 15, borderWidth: 2, borderColor: PRIMARY_COLOR, backgroundColor: '#FDFBF4' }]}>
                    <Ionicons name={selectedTx.type === 'income' ? 'wallet' : 'receipt'} size={34} color={PRIMARY_COLOR} />
                  </View>
                  <Text style={{ fontSize: 32, fontWeight: 'bold', color: selectedTx.type === 'income' ? '#34A853' : '#E53E3E' }}>
                    {selectedTx.type === 'income' ? '+' : '-'}{selectedTx.amount?.toLocaleString('en-US')} <Text style={{fontSize: 20}}>{language === 'th' ? 'บาท' : 'THB'}</Text>
                  </Text>
                </View>

                <View style={{ backgroundColor: '#FDFBF4', borderRadius: 16, padding: 20, borderWidth: 1.5, borderColor: '#E5C9A6' }}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{language === 'th' ? 'หมวดหมู่ / รายละเอียด' : 'Detail / Category'}:</Text>
                    <Text style={styles.detailValue} numberOfLines={2}>{selectedTx.detail || selectedTx.categoryName || '-'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{language === 'th' ? 'วันที่ทำรายการ' : 'Date'}:</Text>
                    <Text style={styles.detailValue}>{selectedTx.date || '-'}</Text>
                  </View>
                  {selectedTx.time && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{language === 'th' ? 'เวลา' : 'Time'}:</Text>
                      <Text style={styles.detailValue}>{selectedTx.time}</Text>
                    </View>
                  )}
                  <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                    <Text style={styles.detailLabel}>{language === 'th' ? 'สถานที่' : 'Location'}:</Text>
                    <Text style={styles.detailValue} numberOfLines={2}>{selectedTx.locationName || '-'}</Text>
                  </View>
                </View>
                
                <TouchableOpacity 
                  onPress={() => handleDelete(selectedTx.id)}
                  style={{ marginTop: 20, backgroundColor: '#FDECEC', padding: 15, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E53E3E' }}>
                  <Text style={{ color: '#E53E3E', fontWeight: 'bold', fontSize: 16 }}>
                    <Ionicons name="trash" size={16} /> {language === 'th' ? 'ลบรายการนี้' : 'Delete'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={isCategoryModalVisible}
        transparent={true}
        animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setCategoryModalVisible(false)}>
          <View style={styles.categoryModalContainer}>
            <Text style={styles.modalTitle}>
              {language === 'th' ? 'เลือกหมวดหมู่' : 'Select Category'}
            </Text>
            
            <ScrollView style={{ maxHeight: 400 }}>
              {dbCategories.map((cat, index) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryOptionBtn,
                    index === dbCategories.length - 1 && {
                      borderBottomWidth: 0,
                    },
                  ]}
                  onPress={() => {
                    setDetail(cat.name);
                    setCategoryModalVisible(false);
                  }}>
                  <View style={styles.categoryIconBg}>
                    <Ionicons name="wallet-outline" size={20} color={PRIMARY_COLOR} />
                  </View>
                  
                  <View style={{ flex: 1 }}>
                    <Text style={styles.categoryOptionText}>{cat.name}</Text>
                    <Text style={{ fontSize: 12, color: '#34A853', fontWeight: 'bold' }}>
                      {language === 'th' ? 'คงเหลือ: ' : 'Remaining: '}
                      {parseFloat(cat.allocated || 0).toLocaleString()} {language === 'th' ? 'บาท' : 'THB'}
                    </Text>
                  </View>

                  {detail === cat.name && (
                    <Ionicons
                      name="checkmark"
                      size={24}
                      color={PRIMARY_COLOR}
                      style={{ marginLeft: 'auto' }}
                    />
                  )}
                </TouchableOpacity>
              ))}

              {dbCategories.length === 0 && (
                <Text style={{ textAlign: 'center', padding: 20, color: '#A0AEC0' }}>
                  {language === 'th' ? 'ไม่พบหมวดหมู่ กรุณาสร้างที่หน้าจัดการกระเป๋าเงิน' : 'No categories found'}
                </Text>
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={isLocationModalVisible}
        animationType="slide"
        transparent={false}>
        <View style={styles.mapFullscreenContainer}>
          {/* 🌟 เรียกใช้ Component ที่แยกไฟล์ไว้ Expo จะสลับไฟล์ .web.js หรือ .js ให้เองตาม Platform */}
          <MapViewComponent
            mapRegion={mapRegion}
            handleMapPress={handleMapPress}
            selectedPlaceForMap={selectedPlaceForMap}
          />
          <SafeAreaView style={styles.floatingSearchContainer}>
            <View style={styles.searchBox}>
              <TouchableOpacity
                onPress={() => setLocationModalVisible(false)}
                style={styles.searchBackBtn}>
                <Ionicons name="chevron-back" size={24} color={PRIMARY_COLOR} />
              </TouchableOpacity>
              <TextInput
                style={styles.searchInputInMap}
                placeholder={
                  language === 'th'
                    ? 'พิมพ์ค้นหา หรือปักหมุดบนแผนที่'
                    : 'Search or pin on map'
                }
                value={searchQuery}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  if (text.length === 0) setShowSearchResults(false);
                }}
                onSubmitEditing={searchPlaces}
              />
              <View style={styles.verticalDividerMap} />
              {isSearching ? (
                <ActivityIndicator
                  size="small"
                  color={PRIMARY_COLOR}
                  style={{ marginHorizontal: 10 }}
                />
              ) : (
                <TouchableOpacity
                  onPress={searchPlaces}
                  style={{ padding: 10 }}>
                  <Ionicons
                    name="search-outline"
                    size={24}
                    color={PRIMARY_COLOR}
                  />
                </TouchableOpacity>
              )}
            </View>
            {showSearchResults && searchResults.length > 0 && (
              <View style={styles.floatingResultList}>
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 250 }}>
                  <TouchableOpacity
                    style={styles.mapResultItem}
                    onPress={getCurrentGPS}>
                    <Ionicons
                      name="navigate-circle"
                      size={24}
                      color={PRIMARY_COLOR}
                      style={{ marginRight: 10 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.resultName, { color: PRIMARY_COLOR }]}>
                        {language === 'th'
                          ? 'ดึงพิกัดปัจจุบัน (GPS)'
                          : 'Use Current GPS'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  {searchResults.map((item, index) => {
                    const shortName =
                      item.name || item.display_name.split(',')[0];
                    return (
                      <TouchableOpacity
                        key={index}
                        style={styles.mapResultItem}
                        onPress={() => onSelectSearchResult(item)}>
                        <Ionicons
                          name="location"
                          size={24}
                          color="#94A3B8"
                          style={{ marginRight: 10 }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.resultName}>{shortName}</Text>
                          <Text style={styles.resultAddress} numberOfLines={1}>
                            {item.display_name}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </SafeAreaView>
          {selectedPlaceForMap && !showSearchResults && (
            <View style={styles.mapBottomCard}>
              <Text style={styles.mapCardTitle} numberOfLines={1}>
                {selectedPlaceForMap.name}
              </Text>
              <Text style={styles.mapCardDesc} numberOfLines={2}>
                {selectedPlaceForMap.display_name}
              </Text>
              <View style={{ flexDirection: 'row', marginTop: 20 }}>
                <TouchableOpacity
                  style={styles.btnCancel}
                  onPress={() => setLocationModalVisible(false)}>
                  <Text style={styles.btnCancelText}>
                    {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.btnConfirm}
                  onPress={confirmLocation}>
                  <Text style={styles.btnConfirmText}>
                    {language === 'th' ? 'ยืนยัน' : 'Confirm'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { paddingBottom: 110 },
  headerRow: {
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 10 : 40,
    marginBottom: 10,
  },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: TEXT_DARK },
  orangeCard: {
    backgroundColor: PRIMARY_COLOR,
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 20,
    shadowColor: PRIMARY_COLOR,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  cardLabel: {
    fontSize: 13,
    color: '#FEFCF3',
    marginBottom: 8,
    fontWeight: 'bold',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 25,
    height: 50,
    paddingHorizontal: 15,
    marginBottom: 15,
  },
  amountInput: { flex: 1, fontSize: 16, color: TEXT_DARK },
  verticalDivider: {
    width: 1.5,
    height: 25,
    backgroundColor: PRIMARY_COLOR,
    marginHorizontal: 10,
  },
  currencyText: { fontSize: 15, color: PRIMARY_COLOR, fontWeight: 'bold' },
  flexInput: { flex: 1, fontSize: 14, color: TEXT_DARK },
  dateTimeText: { fontSize: 14, color: TEXT_DARK },
  saveBtnInside: {
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    borderRadius: 25,
    alignItems: 'center',
    marginTop: 10,
  },
  saveBtnInsideText: { color: PRIMARY_COLOR, fontWeight: 'bold', fontSize: 16 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  categoryModalContainer: {
    backgroundColor: '#ffffff',
    width: '100%',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 15,
    textAlign: 'center',
  },
  categoryOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E6',
  },
  categoryIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FDFBF4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
    borderWidth: 1,
    borderColor: '#E5C9A6',
  },
  categoryOptionText: { fontSize: 16, color: TEXT_DARK, fontWeight: '500' },

  recentSection: { paddingHorizontal: 20, marginTop: 25 },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  listTitle: { fontSize: 16, fontWeight: 'bold', color: TEXT_DARK },
  seeAllText: { fontSize: 14, fontWeight: 'bold', color: '#718096' },
  recentCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    borderRadius: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1.5,
    borderBottomColor: '#F3F0E6',
  },
  txLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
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
    marginBottom: 3,
  },
  txDate: { fontSize: 12, color: '#A0AEC0' },
  txRight: { flexDirection: 'row', alignItems: 'center' },
  txAmount: { fontSize: 18, fontWeight: 'bold', color: '#E53E3E' },
  txUnit: { fontSize: 11, color: '#A0AEC0', textAlign: 'center', marginTop: 2 },
  emptyText: {
    textAlign: 'center',
    color: '#A0AEC0',
    fontStyle: 'italic',
    paddingVertical: 20,
  },

  mapFullscreenContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  floatingSearchContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 10 : 30,
    left: 15,
    right: 15,
    zIndex: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    borderRadius: 25,
    paddingHorizontal: 10,
    height: 55,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  searchBackBtn: { padding: 5, marginRight: 5 },
  verticalDividerMap: {
    width: 1.5,
    height: 25,
    backgroundColor: '#E5C9A6',
    marginHorizontal: 5,
  },
  searchInputInMap: {
    flex: 1,
    fontSize: 14,
    color: TEXT_DARK,
    paddingHorizontal: 5,
  },
  floatingResultList: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
  },
  mapResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  resultName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 3,
  },
  resultAddress: { fontSize: 12, color: '#94A3B8' },
  mapBottomCard: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 20,
  },
  mapCardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 5,
  },
  mapCardDesc: { fontSize: 14, color: '#A0AEC0', marginBottom: 10 },
  btnCancel: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginRight: 10,
  },
  btnCancelText: { color: PRIMARY_COLOR, fontWeight: 'bold', fontSize: 16 },
  btnConfirm: {
    flex: 1,
    backgroundColor: PRIMARY_COLOR,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  btnConfirmText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 },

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
  
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5C9A6',
  },
  detailLabel: { fontSize: 15, color: '#718096', fontWeight: 'bold' },
  detailValue: { fontSize: 15, color: TEXT_DARK, fontWeight: 'bold', flex: 1, textAlign: 'right', marginLeft: 10 },
});