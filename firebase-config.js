/**
 * SPEAKIE - FIREBASE INITIALIZATION & CONFIGURATION
 * Hỗ trợ nạp cấu hình từ window.__ENV__, localStorage hoặc đối tượng mặc định.
 */

// Cấu hình Firebase - Thay thế các thông số bên dưới bằng cấu hình từ Firebase Console của bạn
const defaultFirebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Cho phép ghi đè linh hoạt từ window.__ENV__ hoặc localStorage để tiện cấu hình bảo mật
const firebaseConfig = (typeof window !== 'undefined' && window.__ENV__ && window.__ENV__.FIREBASE_CONFIG) 
  ? window.__ENV__.FIREBASE_CONFIG 
  : (typeof localStorage !== 'undefined' && localStorage.getItem('speaKie_firebase_config')
      ? JSON.parse(localStorage.getItem('speaKie_firebase_config'))
      : defaultFirebaseConfig);

// Khởi tạo Firebase
let app, auth, db, googleProvider;

try {
  if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) {
      app = firebase.initializeApp(firebaseConfig);
    } else {
      app = firebase.app();
    }
    auth = firebase.auth();
    db = firebase.firestore();
    
    // Cấu hình Google Provider
    googleProvider = new firebase.auth.GoogleAuthProvider();
    googleProvider.setCustomParameters({
      prompt: 'select_account' // Luôn cho phép người dùng chọn tài khoản Google
    });

    // Bật lưu trữ trạng thái đăng nhập liên tục (Local Persistence)
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(err => {
      console.warn("Lưu persistence thất bại:", err);
    });
  } else {
    console.warn("Thư viện Firebase SDK chưa được tải qua thẻ <script>.");
  }
} catch (error) {
  console.error("Lỗi khởi tạo Firebase:", error);
}

// Hàm kiểm tra Firebase đã được cấu hình hợp lệ chưa
function isFirebaseConfigured() {
  return firebaseConfig && 
         firebaseConfig.apiKey && 
         firebaseConfig.apiKey !== "YOUR_API_KEY" &&
         firebaseConfig.projectId !== "YOUR_PROJECT_ID";
}
