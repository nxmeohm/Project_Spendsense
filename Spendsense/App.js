import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

// 🌟 Import หน้าจอต่างๆ
import AdminDashboardScreen from './screens/AdminDashboardScreen'; 
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen'; 
import HomeScreen from './screens/HomeScreen';
import DashboardScreen from './screens/DashboardScreen';
import AddExpenseScreen from './screens/AddExpenseScreen';
import SettingsScreen from './screens/SettingsScreen';
import BudgetScreen from './screens/BudgetScreen';
import CategoryScreen from './screens/CategoryScreen';
import BudgetHistoryScreen from './screens/BudgetHistoryScreen';
import MapScreen from './screens/MapScreen';

import { ThemeProvider } from './ThemeContext';

const Stack = createStackNavigator();

export default function App() {
  // 🌟 State สำหรับเก็บชื่อหน้าที่กำลังเปิดอยู่ (เริ่มต้นที่หน้า Login)
  const [currentRoute, setCurrentRoute] = useState('Login');

  return (
    <ThemeProvider>
      <View style={styles.rootContainer}>
        {/* 🌟 จุดสำคัญ: ปรับขนาดกล่องแอปตามหน้าที่กำลังเปิด */}
        <View style={[
          styles.appContainer,
          Platform.OS === 'web' && currentRoute !== 'AdminDashboard' 
            ? { maxWidth: 380 }  // ถ้าไม่ใช่ Admin ล็อกไว้ที่ 380px (แบบมือถือ)
            : { maxWidth: '100%' } // ถ้าเป็น Admin ขยายเต็มจอ
        ]}>
          
          <NavigationContainer
            // 🌟 ฟังก์ชันนี้จะทำงานทุกครั้งที่มีการเปลี่ยนหน้า
            onStateChange={(state) => {
              if (state) {
                const currentRouteName = state.routes[state.index].name;
                setCurrentRoute(currentRouteName);
              }
            }}
          >
            <Stack.Navigator
              initialRouteName="Login"
              screenOptions={{ headerShown: false }}>
              
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
              <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
              
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="Dashboard" component={DashboardScreen} />
              <Stack.Screen name="AddExpense" component={AddExpenseScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="Budget" component={BudgetScreen} />
              <Stack.Screen name="Category" component={CategoryScreen} />
              <Stack.Screen name="BudgetHistory" component={BudgetHistoryScreen} />
              <Stack.Screen name="Map" component={MapScreen} />
              
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FEFCF3',
    overflow: 'hidden',
    ...(Platform.OS === 'web' && {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.1,
      shadowRadius: 20,
    }),
  },
});