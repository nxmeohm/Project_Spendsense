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
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, db } from '../firebaseConfig';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { ThemeContext } from '../ThemeContext';
import { collection, doc, getDoc, setDoc } from 'firebase/firestore';

const PRIMARY_COLOR = '#C77931';
const APP_BG_COLOR = '#FEFCF3';
const TEXT_DARK = '#4A3B32';

export default function LoginScreen({ navigation }) {
  const { language } = useContext(ThemeContext);

  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') window.alert(`${title}\n${message}`);
    else Alert.alert(title, message);
  };

  const handleLogin = () => {
    if (!email || !password) {
      showPopup('แจ้งเตือน', 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน');
      return;
    }

    const safeEmail = email.trim().toLowerCase();
    const safePassword = password.trim();

    if (safeEmail === 'admin@gmail.com' && safePassword === '123456') {
      navigation.replace('AdminDashboard');
      return;
    }

    signInWithEmailAndPassword(auth, safeEmail, safePassword)
      .then((userCredential) => {
        const uid = userCredential.user.uid;

        getDoc(doc(db, 'users', uid))
          .then((docSnap) => {
            if (!docSnap.exists()) {
              userCredential.user
                .delete()
                .then(() => {
                  showPopup(
                    'บัญชีถูกลบ',
                    'บัญชีนี้ถูกลบออกจากระบบแล้ว กรุณาสมัครสมาชิกใหม่'
                  );
                })
                .catch(() => {
                  signOut(auth);
                  showPopup(
                    'บัญชีถูกลบ',
                    'บัญชีนี้ถูกลบออกจากระบบแล้ว กรุณาสมัครสมาชิกใหม่'
                  );
                });
              return;
            }

            let role = docSnap.data().role || 'User';

            setDoc(doc(db, 'users', uid), { isOnline: true }, { merge: true });

            if (role === 'Admin') navigation.replace('AdminDashboard');
            else navigation.replace('Home');
          })
          .catch((error) => {
            showPopup('Error', 'ไม่สามารถดึงข้อมูลผู้ใช้ได้: ' + error.message);
          });
      })
      .catch((error) => {
        if (error.code === 'auth/user-not-found') {
          showPopup(
            'เข้าสู่ระบบไม่สำเร็จ',
            'ไม่พบบัญชีผู้ใช้นี้ กรุณาสมัครสมาชิก'
          );
        } else if (error.code === 'auth/wrong-password') {
          showPopup('เข้าสู่ระบบไม่สำเร็จ', 'รหัสผ่านไม่ถูกต้อง');
        } else {
          showPopup('เข้าสู่ระบบไม่สำเร็จ', error.message);
        }
      });
  };

  return (
    <SafeAreaView style={styles.mainContainer}>
      {!showForm ? (
        <View style={styles.welcomeContainer}>
          <View style={styles.logoSectionWelcome}>
            <FontAwesome5 name="piggy-bank" size={60} color={PRIMARY_COLOR} />
            <Text style={styles.mainTitle}>SpendSense</Text>
            <Text style={styles.mainSubtitle}>
              Track your money. Spend smarter.
            </Text>
          </View>

          <View style={styles.actionSection}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => setShowForm(true)}>
              <Text style={styles.primaryBtnText}>
                {language === 'th' ? 'เข้าสู่ระบบ' : 'Login'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => navigation.navigate('Register')}>
              <Text style={styles.outlineBtnText}>
                {language === 'th' ? 'สมัครสมาชิก' : 'Register'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setShowForm(false)}>
              <Ionicons name="arrow-back" size={26} color={PRIMARY_COLOR} />
            </TouchableOpacity>

            <View style={styles.logoSectionForm}>
              <FontAwesome5 name="piggy-bank" size={50} color={PRIMARY_COLOR} />
              <Text style={styles.mainTitle}>SpendSense</Text>
              <Text style={styles.mainSubtitle}>
                Track your money. Spend smarter.
              </Text>
            </View>

            <View style={styles.whiteCard}>
              <Text style={styles.cardTitle}>
                {language === 'th' ? 'เข้าสู่ระบบ' : 'Login'}
              </Text>

              <Text style={styles.label}>
                {language === 'th' ? 'อีเมล (Email)' : 'Email'}
              </Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  placeholder={
                    language === 'th' ? 'กรอกที่อยู่อีเมล' : 'Enter email'
                  }
                  placeholderTextColor="#A0AEC0"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <Text style={styles.label}>
                {language === 'th' ? 'รหัสผ่าน (Password)' : 'Password'}
              </Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  placeholder={
                    language === 'th' ? 'กรอกรหัสผ่าน' : 'Enter password'
                  }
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
                    color="#3b3b3b"
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.forgotPasswordBtn}
                onPress={() => navigation.navigate('ForgotPassword')}>
                <Text style={styles.forgotPasswordText}>
                  {language === 'th' ? 'ลืมรหัสผ่าน?' : 'Forgot Password?'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
                <Text style={styles.primaryBtnText}>
                  {language === 'th' ? 'เข้าสู่ระบบ' : 'Login'}
                </Text>
              </TouchableOpacity>

              <View style={styles.footerSection}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Register')}>
                  <Text style={styles.footerText}>
                    {language === 'th'
                      ? 'ยังไม่มีบัญชีใช่ไหม? '
                      : "Don't have an account? "}
                    <Text style={styles.registerText}>
                      {language === 'th' ? 'สมัครสมาชิก' : 'Register'}
                    </Text>
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: APP_BG_COLOR },
  welcomeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  logoSectionWelcome: { alignItems: 'center', marginBottom: 80 },
  actionSection: { width: '100%', marginBottom: 60 },
  scrollContent: { flexGrow: 1, justifyContent: 'space-between' },
  backBtn: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 10 : 20,
    left: 15,
    zIndex: 10,
    padding: 10,
  },
  logoSectionForm: {
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 40 : 60,
    marginBottom: 30,
  },
  whiteCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 35,
    borderTopRightRadius: 35,
    paddingHorizontal: 30,
    paddingTop: 35,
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
  primaryBtn: {
    backgroundColor: PRIMARY_COLOR,
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: 'center',
    marginBottom: 15,
    width: '100%',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 },
  outlineBtn: {
    backgroundColor: 'transparent',
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    width: '100%',
  },
  outlineBtnText: { color: PRIMARY_COLOR, fontWeight: 'bold', fontSize: 16 },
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
    marginBottom: 10,
    height: 50,
    backgroundColor: '#ffffff',
  },
  input: { flex: 1, fontSize: 14, color: '#333' },
  eyeIcon: { padding: 5 },
  forgotPasswordBtn: {
    alignSelf: 'flex-end',
    marginBottom: 20,
    marginRight: 5,
  },
  forgotPasswordText: {
    fontSize: 13,
    color: PRIMARY_COLOR,
    fontWeight: 'bold',
    textDecorationLine: 'underline',
  },
  footerSection: { marginTop: 25, alignItems: 'center' },
  footerText: { fontSize: 12, color: '#718096', fontWeight: 'bold' },
  registerText: { color: PRIMARY_COLOR, fontWeight: 'bold' },
});