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
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { ThemeContext } from '../ThemeContext';
import { 
  signOut,
  updateEmail,
  updatePassword,
} from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  collection,
  addDoc,
  onSnapshot,
} from 'firebase/firestore';

const EMOJI_AVATARS = [
  '😊',
  '😎',
  '🤓',
  '🤖',
  '👻',
  '👽',
  '👾',
  '🐱',
  '🐶',
  '🦊',
  '🐼',
  '🐨',
  '🐯',
  '🦁',
  '🐮',
  '🐷',
  '🐸',
  '🐵',
  '🦄',
  '🐙',
];

const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#2D3748';

export default function SettingsScreen({ navigation }) {
  const { themeColor, language, setLanguage } = useContext(ThemeContext) || {};
  const CURRENT_PRIMARY_COLOR = themeColor || '#D47A2B';

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState('😊');
  const [showPassword, setShowPassword] = useState(false);
  const [isEnabledNotif, setIsEnabledNotif] = useState(true);
  const [isAvatarModalVisible, setAvatarModalVisible] = useState(false);
  const [tempAvatar, setTempAvatar] = useState('');

  // 🌟 States สำหรับระบบส่งข้อเสนอแนะ 🌟
  const [isFeedbackModalVisible, setFeedbackModalVisible] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const t = {
    th: {
      title: 'ตั้งค่า',
      changeAvatar: 'เปลี่ยนรูปโปรไฟล์',
      username: 'ชื่อผู้ใช้งาน',
      email: 'อีเมล',
      newPass: 'เปลี่ยนรหัสผ่านใหม่',
      save: 'บันทึกข้อมูล',
      appSettings: 'การตั้งค่าแอปพลิเคชัน',
      notif: 'การแจ้งเตือน',
      lang: 'ภาษา (Language)',
      logout: 'ออกจากระบบ',
      confirmLangTitle: 'ยืนยัน',
      confirmLangMsg: 'คุณต้องการเปลี่ยนภาษาเป็นภาษาอังกฤษใช่หรือไม่?',
      success: 'สำเร็จ',
      updateSuccess: 'อัปเดตข้อมูลส่วนตัวเรียบร้อยแล้ว',
      cancel: 'ยกเลิก',
      ok: 'ตกลง',
      // คำแปลส่วน Feedback
      support: 'ความช่วยเหลือ & ข้อเสนอแนะ',
      sendFeedback: 'ส่งข้อเสนอแนะ / แจ้งปัญหา',
      feedbackPlaceholder: 'พิมพ์ข้อความของคุณที่นี่...',
      send: 'ส่งข้อความ',
      feedbackSuccessMsg: 'ส่งข้อความถึงแอดมินเรียบร้อยแล้ว ขอบคุณครับ!',
      feedbackEmptyMsg: 'กรุณาพิมพ์ข้อความก่อนส่ง',
    },
    en: {
      title: 'Settings',
      changeAvatar: 'Change Avatar',
      username: 'Username',
      email: 'Email Address',
      newPass: 'New Password',
      save: 'Save Changes',
      appSettings: 'App Settings',
      notif: 'Notifications',
      lang: 'Display Language',
      logout: 'Logout',
      confirmLangTitle: 'Confirm',
      confirmLangMsg: 'Do you want to change the language to English?',
      success: 'Success',
      updateSuccess: 'Profile updated successfully',
      cancel: 'Cancel',
      ok: 'Confirm',
      // Feedback Translations
      support: 'Help & Feedback',
      sendFeedback: 'Send Feedback / Report Issue',
      feedbackPlaceholder: 'Type your message here...',
      send: 'Send Message',
      feedbackSuccessMsg: 'Message sent to admin successfully. Thank you!',
      feedbackEmptyMsg: 'Please enter a message before sending',
    },
  }[language || 'th']; // อิงภาษาไทยเป็นค่าเริ่มต้นตาม UI ปกติ

  useEffect(() => {
    if (auth.currentUser) {
      setEmail(auth.currentUser.email);
      const uid = auth.currentUser.uid;

      const unsubscribe = onSnapshot(doc(db, 'users', uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.username) setUsername(data.username);
            if (data.avatar) setAvatar(data.avatar);
            if (data.notifications !== undefined)
              setIsEnabledNotif(data.notifications);
          }
        });

      return () => unsubscribe();
    }
  }, []);

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') window.alert(`${title}\n${message}`);
    else Alert.alert(title, message);
  };

  const handleSaveProfile = async () => {
    try {
      const uid = auth.currentUser.uid;
      await setDoc(
        doc(db, 'users', uid),
        {
          username: username.trim(),
          notifications: isEnabledNotif,
        },
        { merge: true }
      );

      if (password.trim() !== '') {
        await updatePassword(auth.currentUser, password);
        setPassword('');
      }

      showPopup(t.success, t.updateSuccess);
    } catch (error) {
      showPopup('Error', error.message);
    }
  };

  const requestChangeLanguage = (newLang) => {
    if (language === newLang) return;
    const msg =
      newLang === 'th'
        ? t.confirmLangMsg
        : 'Do you want to change the language to English?';
    const title = t.confirmLangTitle;

    if (Platform.OS === 'web') {
      if (window.confirm(`${title}: ${msg}`)) applyLanguage(newLang);
    } else {
      Alert.alert(title, msg, [
        { text: t.cancel, style: 'cancel' },
        { text: t.ok, onPress: () => applyLanguage(newLang) },
      ]);
    }
  };

  const applyLanguage = async (newLang) => {
    if (setLanguage) setLanguage(newLang);
    if (auth.currentUser) {
      await setDoc(
        doc(db, 'users', auth.currentUser.uid),
        { language: newLang },
        { merge: true }
      );
    }
  };

  const handleLogout = () => {
    if (auth.currentUser) {
      setDoc(
        doc(db, 'users', auth.currentUser.uid),
        { isOnline: false },
        { merge: true }
      )
        .then(() => signOut(auth).then(() => navigation.replace('Login')));
    }
  };

  // 🌟 ฟังก์ชันส่ง Feedback ไปที่ส่วนกลาง 🌟
  const handleSendFeedback = async () => {
    if (!feedbackText.trim()) {
      showPopup(t.support, t.feedbackEmptyMsg);
      return;
    }

    setIsSubmittingFeedback(true);
    try {
      await addDoc(collection(db, 'feedbacks'), {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email || 'ไม่ระบุอีเมล',
        message: feedbackText.trim(),
        createdAt: new Date().toISOString(),
      });

      setFeedbackText('');
      setFeedbackModalVisible(false);
      showPopup(t.success, t.feedbackSuccessMsg);
    } catch (error) {
      showPopup('Error', error.message);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  return (
    <View style={styles.mainContainer}>
      <View
        style={[
          styles.headerDynamicBg,
          { backgroundColor: CURRENT_PRIMARY_COLOR },
        ]}>
        <SafeAreaView>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.profileSection}>
            <View style={styles.mainAvatarCircle}>
              <Text style={styles.mainAvatarText}>{avatar}</Text>
            </View>
            <TouchableOpacity
              style={styles.editProfileBtn}
              onPress={() => {
                setTempAvatar(avatar);
                setAvatarModalVisible(true);
              }}>
              <Ionicons
                name="pencil"
                size={14}
                color="#ffffff"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.editProfileText}>{t.changeAvatar}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Account Info Card */}
        <View style={[styles.card, { borderColor: CURRENT_PRIMARY_COLOR }]}>
          <Text style={styles.label}>{t.username}</Text>
          <TextInput
            style={styles.inputBox}
            value={username}
            onChangeText={setUsername}
            placeholder={t.username}
          />

          <Text style={styles.label}>{t.email}</Text>
          <TextInput
            style={[
              styles.inputBox,
              { backgroundColor: '#F3F4F6', color: '#A0AEC0' },
            ]}
            value={email}
            editable={false}
          />

          <Text style={styles.label}>{t.newPass}</Text>
          <View
            style={[
              styles.passwordContainer,
              { borderColor: CURRENT_PRIMARY_COLOR },
            ]}>
            <TextInput
              style={styles.passwordInput}
              placeholder="........"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeIcon}>
              <Ionicons
                name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={CURRENT_PRIMARY_COLOR}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: CURRENT_PRIMARY_COLOR }]}
            onPress={handleSaveProfile}>
            <Text style={styles.saveBtnText}>{t.save}</Text>
          </TouchableOpacity>
        </View>

        {/* App Settings Card */}
        <View style={[styles.card, { borderColor: CURRENT_PRIMARY_COLOR }]}>
          <Text style={styles.cardHeader}>{t.appSettings}</Text>

          <View style={styles.settingRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons
                name="notifications"
                size={20}
                color={CURRENT_PRIMARY_COLOR}
                style={{ marginRight: 10 }}
              />
              <Text style={styles.settingText}>{t.notif}</Text>
            </View>
            <Switch
              trackColor={{
                false: '#CBD5E1',
                true: CURRENT_PRIMARY_COLOR + '50',
              }}
              thumbColor={isEnabledNotif ? CURRENT_PRIMARY_COLOR : '#f4f3f4'}
              onValueChange={() => setIsEnabledNotif(!isEnabledNotif)}
              value={isEnabledNotif}
            />
          </View>

          <View style={styles.divider} />

          <Text style={[styles.label, { marginTop: 10 }]}>{t.lang}</Text>
          <View style={styles.langContainer}>
            <TouchableOpacity
              style={[
                styles.langBtn,
                language === 'en' && { backgroundColor: CURRENT_PRIMARY_COLOR },
              ]}
              onPress={() => requestChangeLanguage('en')}>
              <Text
                style={[
                  styles.langBtnText,
                  language === 'en' && { color: '#fff' },
                ]}>
                English
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.langBtn,
                language === 'th' && { backgroundColor: CURRENT_PRIMARY_COLOR },
              ]}
              onPress={() => requestChangeLanguage('th')}>
              <Text
                style={[
                  styles.langBtnText,
                  language === 'th' && { color: '#fff' },
                ]}>
                ภาษาไทย
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 🌟 Support Card 🌟 */}
        <View style={[styles.card, { borderColor: CURRENT_PRIMARY_COLOR }]}>
          <Text style={styles.cardHeader}>{t.support}</Text>
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => setFeedbackModalVisible(true)}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons
                name="chatbox-ellipses"
                size={20}
                color={CURRENT_PRIMARY_COLOR}
                style={{ marginRight: 10 }}
              />
              <Text style={styles.settingText}>{t.sendFeedback}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#A0AEC0" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons
            name="log-out-outline"
            size={22}
            color="#E53E3E"
            style={{ marginRight: 10 }}
          />
          <Text style={styles.logoutBtnText}>{t.logout}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 🌟 MODAL: ส่งข้อเสนอแนะและปัญหา 🌟 */}
      <Modal
        visible={isFeedbackModalVisible}
        animationType="slide"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { padding: 25, height: 'auto' }]}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
                marginBottom: 20,
              }}>
              <Text style={styles.modalTitle}>{t.sendFeedback}</Text>
              <TouchableOpacity
                onPress={() => setFeedbackModalVisible(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={TEXT_DARK} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.feedbackInput}
              placeholder={t.feedbackPlaceholder}
              placeholderTextColor="#A0AEC0"
              value={feedbackText}
              onChangeText={setFeedbackText}
              multiline={true}
              textAlignVertical="top"
              editable={!isSubmittingFeedback}
            />

            <TouchableOpacity
              style={[
                styles.saveBtn,
                {
                  backgroundColor: CURRENT_PRIMARY_COLOR,
                  width: '100%',
                  marginTop: 20,
                },
              ]}
              onPress={handleSendFeedback}
              disabled={isSubmittingFeedback}>
              <Text style={styles.saveBtnText}>
                {isSubmittingFeedback ? '...' : t.send}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Avatar Selection Modal */}
      <Modal
        visible={isAvatarModalVisible}
        animationType="fade"
        transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t.changeAvatar}</Text>
            <View style={styles.emojiGrid}>
              {EMOJI_AVATARS.map((emoji, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.emojiGridItem,
                    tempAvatar === emoji && {
                      backgroundColor: CURRENT_PRIMARY_COLOR,
                    },
                  ]}
                  onPress={() => setTempAvatar(emoji)}>
                  <Text style={{ fontSize: 30 }}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setAvatarModalVisible(false)}>
                <Text style={styles.modalCancelText}>{t.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalConfirmBtn,
                  { backgroundColor: CURRENT_PRIMARY_COLOR },
                ]}
                onPress={async () => {
                  setAvatar(tempAvatar);
                  setAvatarModalVisible(false);
                  await setDoc(
                    doc(db, 'users', auth.currentUser.uid),
                    { avatar: tempAvatar },
                    { merge: true }
                  );
                }}>
                <Text style={styles.modalConfirmText}>{t.ok}</Text>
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
  headerDynamicBg: {
    paddingBottom: 30,
    borderBottomLeftRadius: 35,
    borderBottomRightRadius: 35,
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 10 : 40,
  },
  profileSection: { alignItems: 'center' },
  mainAvatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  mainAvatarText: { fontSize: 45 },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  editProfileText: { fontSize: 13, fontWeight: 'bold', color: '#ffffff' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 60 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    borderWidth: 1.2,
    padding: 20,
    marginBottom: 15,
  },
  cardHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 15,
  },
  label: {
    fontSize: 13,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 8,
    marginLeft: 5,
  },
  inputBox: {
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 48,
    fontSize: 14,
    marginBottom: 15,
    backgroundColor: '#ffffff',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    paddingHorizontal: 15,
    height: 48,
    marginBottom: 20,
  },
  passwordInput: { flex: 1, fontSize: 14, color: TEXT_DARK },
  eyeIcon: { padding: 5 },
  saveBtn: {
    borderRadius: 25,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 15 },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  settingText: { fontSize: 14, color: TEXT_DARK, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 10 },
  langContainer: { flexDirection: 'row', gap: 10 },
  langBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnText: { fontSize: 13, fontWeight: 'bold', color: TEXT_DARK },
  logoutBtn: {
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1.2,
    borderRadius: 20,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  logoutBtnText: { color: '#E53E3E', fontWeight: 'bold', fontSize: 15 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 25,
    alignItems: 'center',
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: TEXT_DARK },
  closeBtn: {
    backgroundColor: '#F3F0E6',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedbackInput: {
    width: '100%',
    height: 150,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 15,
    fontSize: 14,
    color: TEXT_DARK,
    backgroundColor: '#FDFBF4',
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 25,
    marginTop: 20,
  },
  emojiGridItem: {
    width: 55,
    height: 55,
    borderRadius: 15,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: {
    flex: 1,
    height: 45,
    backgroundColor: '#F3F4F6',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { color: '#64748b', fontWeight: 'bold' },
  modalConfirmBtn: {
    flex: 1,
    height: 45,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { color: '#fff', fontWeight: 'bold' },
});
