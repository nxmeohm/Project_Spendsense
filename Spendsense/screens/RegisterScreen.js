import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../firebaseConfig';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { ThemeContext } from '../ThemeContext';
import { doc, setDoc } from 'firebase/firestore';

const PRIMARY_COLOR = '#C77931';
const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#4A3B32';

export default function RegisterScreen({ navigation }) {
  const { language } = useContext(ThemeContext);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') window.alert(`${title}\n${message}`);
    else Alert.alert(title, message);
  };

  const handleRegister = () => {
    if (!username || !email || !password || !confirmPassword) {
      showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th'
          ? 'กรุณากรอกข้อมูลให้ครบถ้วน'
          : 'Please fill in all fields'
      );
      return;
    }
    if (password !== confirmPassword) {
      showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning',
        language === 'th' ? 'รหัสผ่านไม่ตรงกัน' : 'Passwords do not match'
      );
      return;
    }

    createUserWithEmailAndPassword(auth, email.trim(), password)
      .then((userCredential) => {
        const uid = userCredential.user.uid;

        setDoc(doc(db, 'users', uid), {
          username: username.trim(),
          email: email.trim(),
          avatar: '😊',
          createdAt: new Date().toISOString(),
        })
          .then(() => {
            showPopup(
              language === 'th' ? 'สำเร็จ' : 'Success',
              language === 'th'
                ? 'สมัครสมาชิกเรียบร้อยแล้ว'
                : 'Account created successfully.'
            );
            navigation.replace('Home');
          })
          .catch((err) => showPopup('Error saving data', err.message));
      })
      .catch((error) => showPopup('Error', error.message));
  };

  return (
    <SafeAreaView style={styles.mainContainer}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {/* 🌟 โลโก้ด้านบน (พื้นหลังครีม) */}
          <View style={styles.logoSection}>
            <FontAwesome5 name="piggy-bank" size={50} color={PRIMARY_COLOR} />
            <Text style={styles.mainTitle}>SpendSense</Text>
            <Text style={styles.mainSubtitle}>
              Track your money. Spend smarter.
            </Text>
          </View>

          {/* 🌟 การ์ดสีขาวด้านล่าง (มุมโค้ง) */}
          <View style={styles.whiteCard}>
            <Text style={styles.cardTitle}>
              {language === 'th' ? 'สมัครสมาชิก' : 'Register'}
            </Text>

            {/* Username */}
            <Text style={styles.label}>
              {language === 'th' ? 'ชื่อผู้ใช้ (Username)' : 'Username'}
            </Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                placeholder={
                  language === 'th' ? 'ชื่อเรียกของคุณ' : 'Your Name'
                }
                placeholderTextColor="#A0AEC0"
                value={username}
                onChangeText={setUsername}
              />
            </View>

            {/* Email */}
            <Text style={styles.label}>
              {language === 'th' ? 'อีเมล (Email)' : 'Email'}
            </Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                placeholder={
                  language === 'th' ? 'ที่อยู่อีเมล' : 'Email Address'
                }
                placeholderTextColor="#A0AEC0"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            {/* Password */}
            <Text style={styles.label}>
              {language === 'th' ? 'รหัสผ่าน (Password)' : 'Password'}
            </Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                placeholder={language === 'th' ? 'รหัสผ่าน' : 'Password'}
                placeholderTextColor="#A0AEC0"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeIcon}>
                <Ionicons
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={PRIMARY_COLOR}
                />
              </TouchableOpacity>
            </View>

            {/* Confirm Password */}
            <Text style={styles.label}>
              {language === 'th'
                ? 'ยืนยันรหัสผ่าน (Confirm Password)'
                : 'Confirm Password'}
            </Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                placeholder={
                  language === 'th' ? 'ยืนยันรหัสผ่าน' : 'Confirm Password'
                }
                placeholderTextColor="#A0AEC0"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                style={styles.eyeIcon}>
                <Ionicons
                  name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={PRIMARY_COLOR}
                />
              </TouchableOpacity>
            </View>

            {/* Register Button */}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleRegister}>
              <Text style={styles.primaryBtnText}>
                {language === 'th' ? 'สมัครสมาชิก' : 'Sign Up'}
              </Text>
            </TouchableOpacity>

            {/* Footer */}
            <View style={styles.footerSection}>
              <TouchableOpacity onPress={() => navigation.goBack()}>
                <Text style={styles.footerText}>
                  {language === 'th'
                    ? 'มีบัญชีแล้วใช่ไหม? '
                    : 'Already have an account? '}
                  <Text style={styles.loginText}>
                    {language === 'th' ? 'เข้าสู่ระบบ' : 'Login'}
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  scrollContent: { flexGrow: 1, justifyContent: 'space-between' },

  // โลโก้ด้านบน
  logoSection: {
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 40 : 60,
    marginBottom: 30,
  },
  mainTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: PRIMARY_COLOR,
    marginTop: 15,
  },
  mainSubtitle: {
    fontSize: 12,
    color: PRIMARY_COLOR,
    marginTop: 5,
    fontWeight: '500',
  },

  // การ์ดสีขาว
  whiteCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 35,
    borderTopRightRadius: 35,
    paddingHorizontal: 30,
    paddingTop: 30,
    paddingBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 10,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: TEXT_DARK,
    textAlign: 'center',
    marginBottom: 25,
  },

  // ฟอร์มกรอกข้อมูล
  label: {
    fontSize: 12,
    fontWeight: 'bold',
    color: TEXT_DARK,
    marginBottom: 8,
    marginLeft: 5,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: '#DEB887',
    borderRadius: 25,
    paddingHorizontal: 15,
    marginBottom: 15,
    height: 50,
    backgroundColor: '#ffffff',
  },
  input: { flex: 1, fontSize: 14, color: '#333' },
  eyeIcon: { padding: 5 },

  // ปุ่ม
  primaryBtn: {
    backgroundColor: PRIMARY_COLOR,
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: PRIMARY_COLOR,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  primaryBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 },

  // ส่วนล่าง
  footerSection: { marginTop: 20, alignItems: 'center' },
  footerText: { fontSize: 12, color: '#4A5568', fontWeight: 'bold' },
  loginText: { color: PRIMARY_COLOR, fontWeight: 'bold' },
});
