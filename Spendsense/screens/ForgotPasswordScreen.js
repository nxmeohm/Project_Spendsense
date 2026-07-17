import React, { useState, useContext } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  Alert,
  Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../firebaseConfig';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ThemeContext } from '../ThemeContext';

export default function ForgotPasswordScreen({ navigation }) {
  const { language } = useContext(ThemeContext);
  const [email, setEmail] = useState('');

  const showPopup = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleResetPassword = () => {
    if (email === '') {
      showPopup(
        language === 'th' ? 'แจ้งเตือน' : 'Warning', 
        language === 'th' ? 'กรุณากรอกอีเมล' : 'Please enter your email'
      );
      return;
    }

    // 🌟 ส่งอีเมลรีเซ็ตรหัสผ่านด้วย Firebase จริงๆ
    sendPasswordResetEmail(auth, email.trim())
      .then(() => {
        showPopup(
          language === 'th' ? 'สำเร็จ' : 'Success',
          language === 'th' 
            ? 'ส่งลิงก์รีเซ็ตรหัสผ่านไปที่อีเมลของคุณแล้ว โปรดตรวจสอบที่กล่องจดหมาย' 
            : 'Password reset link sent! Please check your email.'
        );
        navigation.goBack(); // ส่งเสร็จแล้วกลับไปหน้า Login
      })
      .catch((error) => {
        showPopup('Error', error.message);
      });
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity 
        style={styles.backButton} 
        onPress={() => navigation.goBack()}
      >
        <Ionicons name="arrow-back" size={26} color="#C77931" />
      </TouchableOpacity>

      <View style={styles.content}>
        <Text style={styles.title}>
          {language === 'th' ? 'ลืมรหัสผ่าน?' : 'Forgot Password?'}
        </Text>
        <Text style={styles.subtitle}>
          {language === 'th' 
            ? 'ระบุอีเมลของคุณเพื่อรับลิงก์สำหรับตั้งรหัสผ่านใหม่' 
            : 'Enter your email to receive a password reset link.'}
        </Text>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>{language === 'th' ? 'อีเมล' : 'Email'}</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="example@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        <TouchableOpacity 
          style={styles.resetButton} 
          onPress={handleResetPassword}
        >
          <Text style={styles.resetButtonText}>
            {language === 'th' ? 'ส่งคำขอ' : 'Send Request'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FEFCF3' },
  backButton: { padding: 20, marginTop: 10 },
  content: { flex: 1, paddingHorizontal: 30 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#C77931', marginBottom: 10 },
  subtitle: { fontSize: 16, color: '#4A3B32', marginBottom: 30 },
  inputContainer: { marginBottom: 25 },
  label: { fontSize: 14, fontWeight: 'bold', color: '#4A3B32', marginBottom: 8 },
  inputWrapper: {
    borderWidth: 1.2,
    borderColor: '#DEB887',
    borderRadius: 25,
    paddingHorizontal: 20,
    height: 55,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center'
  },
  input: { fontSize: 16, color: '#333' },
  resetButton: {
    backgroundColor: '#C77931',
    borderRadius: 25,
    height: 55,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resetButtonText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
});