# 💰 SpendSense

An intuitive application for managing money, tracking income and expenses, and building savings habits.

## 🚀 Features
* **Income & Expense Tracking:** Easily log your daily financial transactions.
* **Dashboard & Analytics:** Visual insights into your spending habits.
* **Budget Management:** Set limits and monitor your budget history.
* **Map Integration:** View transaction locations via interactive maps.
* **Secure Authentication:** User login and registration system.

## 🛠️ Tech Stack
* **Frontend:** React Native (Expo)
* **Backend:** Node.js (`spendsense-api`)
* **Database & Services:** Firebase, Google Cloud

## ⚙️ Installation & Setup

### Prerequisites
* Node.js installed
* Expo CLI installed (`npm install -g expo-cli`)

### 1. Clone the repository
```bash
git clone https://github.com/nxmeohm/Project_Spendsense.git
cd Project_Spendsense
```

### 2. Install Frontend Dependencies
```bash
npm install
```

### 3. Setup Backend API
```bash
cd spendsense-api
npm install
# Note: You must place your own `serviceAccountKey.json` inside the spendsense-api folder to connect to Firebase/Google Cloud.
```

### 4. Run the Application
```bash
# Start the Backend Server
cd spendsense-api
node server.js

# Open a new terminal and start the Expo App
npx expo start
