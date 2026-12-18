import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDVcjBntPMMoqiiLWp4BGorb1DHUfTBAZU",
  authDomain: "chris-and-group-data--portal.firebaseapp.com",
  projectId: "chris-and-group-data--portal",
  storageBucket: "chris-and-group-data--portal.firebasestorage.app",
  messagingSenderId: "536369505104",
  appId: "1:536369505104:web:770be2423158fe937f4255",
  measurementId: "G-5NT05K3GZD"
};

// Initialize Firebase, Auth, and Firestore
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// DOM Elements
const authSection = document.getElementById("authSection");
const userDashboard = document.getElementById("userDashboard");
const adminDashboard = document.getElementById("adminDashboard");
const logoutBtn = document.getElementById("logoutBtn");

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const dataForm = document.getElementById("dataForm");

let currentUserProfile = null;
let currentAuthUser = null;

// Allows users to enter either an email or a phone number
function toAuthEmail(rawInput) {
  const cleaned = rawInput.trim().toLowerCase();
  if (cleaned.includes("@")) {
    return cleaned;
  }
  const digitsOnly = cleaned.replace(/\D/g, "");
  return `${digitsOnly}@portal.local`;
}

// Tab Switching
loginTab.addEventListener("click", () => {
  loginTab.classList.add("active");
  registerTab.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
});

registerTab.addEventListener("click", () => {
  registerTab.classList.add("active");
  loginTab.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
});

function showMessage(elementId, text, type) {
  const el = document.getElementById(elementId);
  el.textContent = text;
  el.className = `message ${type}`;
}

// Register User
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawIdentifier = document.getElementById("regIdentifier").value.trim();
  const password = document.getElementById("regPassword").value;
  const confirm = document.getElementById("regConfirmPassword").value;

  if (password !== confirm) {
    return showMessage("regMsg", "Passwords do not match.", "error");
  }

  const authEmail = toAuthEmail(rawIdentifier);
  if (authEmail.startsWith("@portal.local")) {
    return showMessage("regMsg", "Please enter a valid email or phone number.", "error");
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
    await setDoc(doc(db, "users", cred.user.uid), {
      loginIdentifier: rawIdentifier,
      authEmail: authEmail,
      role: "user",
      createdAt: new Date().toISOString()
    });

    showMessage("regMsg", "Registration successful! Logging you in...", "success");
    registerForm.reset();
  } catch (err) {
    showMessage("regMsg", err.message, "error");
  }
});

// Login User or Admin
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawIdentifier = document.getElementById("loginIdentifier").value.trim();
  const password = document.getElementById("loginPassword").value;
  const authEmail = toAuthEmail(rawIdentifier);

  try {
    await signInWithEmailAndPassword(auth, authEmail, password);
    loginForm.reset();
    showMessage("loginMsg", "", "");
  } catch (err) {
    showMessage("loginMsg", "Invalid login details or password Please .Register an account first or retry entering the login details correctly .", "error");
  }
});

// Logout
logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
});

// Save User Data
dataForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentAuthUser) return;

  const record = {
    uid: currentAuthUser.uid,
    account: currentUserProfile?.loginIdentifier || currentAuthUser.email,
    fullName: document.getElementById("fullName").value.trim(),
    dob: document.getElementById("dob").value,
    course: document.getElementById("course").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    additionalInfo: document.getElementById("additionalInfo").value.trim(),
    updatedAt: new Date().toLocaleString()
  };

  try {
    await setDoc(doc(db, "submissions", currentAuthUser.uid), record);
    showMessage("dataMsg", "Your details have been saved to the database.", "success");
  } catch (err) {
    showMessage("dataMsg", "Error saving data: " + err.message, "error");
  }
});

//  Admin Table for the view of submision
let allSubmissionsCache = [];

async function loadAndRenderAdminTable(filterText = "") {
  const tbody = document.getElementById("recordsTableBody");
  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;">Loading records...</td></tr>`;

  try {
    const snap = await getDocs(collection(db, "submissions"));
    allSubmissionsCache = snap.docs.map(d => d.data());
    renderFilteredRows(filterText);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#dc2626;">Error loading records: ${err.message}</td></tr>`;
  }
}

function renderFilteredRows(filterText = "") {
  const tbody = document.getElementById("recordsTableBody");
  const query = filterText.toLowerCase();

  const filtered = allSubmissionsCache.filter(r =>
    (r.fullName || "").toLowerCase().includes(query) ||
    (r.course || "").toLowerCase().includes(query) ||
    (r.account || "").toLowerCase().includes(query) ||
    (r.phone || "").toLowerCase().includes(query)
  );

  document.getElementById("totalCount").textContent = allSubmissionsCache.length;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#6b7280;">No records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(r => `
    <tr>
      <td>${r.account || "-"}</td>
      <td>${r.fullName || "-"}</td>
      <td>${r.dob || "-"}</td>
      <td>${r.course || "-"}</td>
      <td>${r.phone || "-"}</td>
      <td>${r.additionalInfo || "-"}</td>
      <td>${r.updatedAt || "-"}</td>
    </tr>
  `).join("");
}

document.getElementById("searchInput").addEventListener("input", (e) => {
  renderFilteredRows(e.target.value);
});

// Export CSV for Admin
document.getElementById("exportCsvBtn").addEventListener("click", () => {
  if (allSubmissionsCache.length === 0) {
    alert("No data available to export.");
    return;
  }

  const headers = ["Account", "Full Name", "Date of Birth", "Course", "Phone", "Notes", "Last Updated"];
  const rows = allSubmissionsCache.map(r => [
    r.account || "",
    r.fullName || "",
    r.dob || "",
    r.course || "",
    r.phone || "",
    r.additionalInfo || "",
    r.updatedAt || ""
  ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(","));

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "collected_data.csv";
  link.click();
});

// Auth State Listener
onAuthStateChanged(auth, async (user) => {
  authSection.classList.add("hidden");
  userDashboard.classList.add("hidden");
  adminDashboard.classList.add("hidden");
  logoutBtn.classList.add("hidden");

  if (!user) {
    currentAuthUser = null;
    currentUserProfile = null;
    authSection.classList.remove("hidden");
    return;
  }

  currentAuthUser = user;
  logoutBtn.classList.remove("hidden");

  const userDocSnap = await getDoc(doc(db, "users", user.uid));
  currentUserProfile = userDocSnap.exists() ? userDocSnap.data() : { role: "user", loginIdentifier: user.email };

  if (currentUserProfile.role === "admin") {
    adminDashboard.classList.remove("hidden");
    await loadAndRenderAdminTable(document.getElementById("searchInput").value);
  } else {
    userDashboard.classList.remove("hidden");
    document.getElementById("currentUserDisplay").textContent = currentUserProfile.loginIdentifier || user.email;

    const subSnap = await getDoc(doc(db, "submissions", user.uid));
    if (subSnap.exists()) {
      const existing = subSnap.data();
      document.getElementById("fullName").value = existing.fullName || "";
      document.getElementById("dob").value = existing.dob || "";
      document.getElementById("course").value = existing.course || "";
      document.getElementById("phone").value = existing.phone || "";
      document.getElementById("additionalInfo").value = existing.additionalInfo || "";
    } else {
      dataForm.reset();
    }
    showMessage("dataMsg", "", "");
  }
});
document.querySelectorAll(".toggle-visibility-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;

    
    if (input.id === "loginIdentifier" || input.id === "regIdentifier") {
      const isHidden = input.dataset.masked === "true";
      input.dataset.masked = isHidden ? "false" : "true";
      input.style.webkitTextSecurity = isHidden ? "none" : "disc";
      btn.textContent = isHidden ? "Hide" : "Show";
    } else {
      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      btn.textContent = isPassword ? "Hide" : "Show";
    }
  });
});
