/**
 * auth.js - 核心身分驗證與視圖導航控制器 (零密碼硬編碼與自主修改密碼版)
 */
window.currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
  checkExistingSession();
});

// SHA-256 計算公用函式
async function hashPassword(text) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').toLowerCase();
    }
  } catch (e) {}
  // 基礎字串雜湊降級
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

window.handleManualLogin = async function(event) {
  if (event) {
    if (typeof event.preventDefault === 'function') event.preventDefault();
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
  }

  const usernameInput = document.getElementById('loginUsername');
  const passwordInput = document.getElementById('loginPassword');
  if (!usernameInput || !passwordInput) return false;

  const inputId = usernameInput.value.trim().toLowerCase();
  const inputPwd = passwordInput.value.trim();

  if (!inputId || !inputPwd) {
    alert("請輸入登入帳號與密碼！");
    return false;
  }

  const roster = window.g_rosterList || [];

  // 1. 查找匹配用戶 (支援使用者名稱、電郵或管理員帳號代號)
  const matchedUser = roster.find(u => {
    const uEmail = (u.email || '').toLowerCase();
    const uName = (u.username || '').toLowerCase();
    if (inputId === 'cys' || inputId === 'cyc') {
      return uEmail === 'cyc@cys.edu.hk' || uName === 'cyc';
    }
    return (uEmail === inputId || uName === inputId);
  });

  if (matchedUser) {
    // 比對儲存於名冊中的密碼 (支援明文或雜湊)
    const storedPwd = matchedUser.rawPassword || '';
    const inputHash = await hashPassword(inputPwd);
    const storedHash = matchedUser.passwordHash || '';

    const isMatch = (storedPwd && inputPwd === storedPwd) || (storedHash && inputHash === storedHash);

    if (isMatch) {
      executeLoginSuccess(matchedUser);
      return false;
    } else {
      alert("❌ 登入密碼不正確，請重新輸入！");
      return false;
    }
  }

  // 2. 校本帳號通用後備驗證 (首次登入動態寫入名冊)
  if (inputId.endsWith('@cys.edu.hk')) {
    const newUser = {
      id: 'USR_' + Date.now(),
      name: inputId.split('@')[0],
      username: inputId.split('@')[0],
      email: inputId,
      role: 'student',
      roleLabel: '學生',
      rawPassword: inputPwd,
      passwordHash: await hashPassword(inputPwd)
    };
    roster.push(newUser);
    if (window.saveRosterToStorage) window.saveRosterToStorage();
    executeLoginSuccess(newUser);
    return false;
  }

  alert("❌ 帳號不存在或密碼錯誤！\n若忘記密碼請聯絡資訊科技組主管 (cyc@cys.edu.hk)。");
  return false;
};

function executeLoginSuccess(user) {
  window.currentUser = user;
  localStorage.setItem(CYS_CONFIG.STORAGE_KEYS.LOGGED_USER, JSON.stringify(user));

  const viewLogin = document.getElementById('viewLogin');
  if (viewLogin) {
    viewLogin.classList.add('hidden');
    viewLogin.style.setProperty('display', 'none', 'important');
  }

  const navUser = document.getElementById('navUserSection');
  if (navUser) {
    navUser.classList.remove('hidden');
    navUser.style.display = 'flex';
  }

  const badge = document.getElementById('userRoleBadge');
  const nameDisp = document.getElementById('userNameDisplay');
  if (badge) badge.innerText = user.roleLabel || user.role || '使用者';
  if (nameDisp) nameDisp.innerText = user.name || user.username || user.email;

  const roleNav = document.getElementById('roleSwitchNav');
  const btnTeacher = document.getElementById('btnNavTeacher');
  const btnAdmin = document.getElementById('btnNavAdmin');

  if (roleNav) {
    roleNav.classList.remove('hidden');
    const isTeacher = user.role === 'teacher' || user.role === 'teacher_admin';
    const isAdmin = user.role === 'admin' || user.role === 'teacher_admin';
    if (btnTeacher) btnTeacher.style.display = isTeacher ? 'inline-flex' : 'none';
    if (btnAdmin) btnAdmin.style.display = isAdmin ? 'inline-flex' : 'none';
  }

  switchView('student');
}

function checkExistingSession() {
  try {
    const saved = localStorage.getItem(CYS_CONFIG.STORAGE_KEYS.LOGGED_USER);
    if (saved) {
      const user = JSON.parse(saved);
      if (user && (user.email || user.username)) executeLoginSuccess(user);
    }
  } catch (e) {}
}

window.handleLogout = function() {
  if (confirm("您確定要登出系統嗎？")) {
    window.currentUser = null;
    localStorage.removeItem(CYS_CONFIG.STORAGE_KEYS.LOGGED_USER);
    window.location.reload();
  }
};

window.switchView = function(viewName) {
  ['viewStudent', 'viewTeacher', 'viewAdmin'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('hidden');
      el.style.display = 'none';
    }
  });

  const views = {
    student: document.getElementById('viewStudent'),
    teacher: document.getElementById('viewTeacher'),
    admin: document.getElementById('viewAdmin')
  };

  const navBtns = {
    student: document.getElementById('btnNavStudent'),
    teacher: document.getElementById('btnNavTeacher'),
    admin: document.getElementById('btnNavAdmin')
  };

  Object.values(navBtns).forEach(b => {
    if (b) b.className = "bg-red-800 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm";
  });

  if (views[viewName]) {
    views[viewName].classList.remove('hidden');
    views[viewName].style.display = 'block';
  }
  if (navBtns[viewName]) {
    navBtns[viewName].className = "bg-amber-500 hover:bg-amber-600 text-red-950 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm";
  }

  if (viewName === 'student' && window.initStudentRadarChart) {
    setTimeout(window.initStudentRadarChart, 150);
  }
  if (viewName === 'teacher' && window.renderSubjectStats) window.renderSubjectStats();
  if (viewName === 'admin' && window.renderRosterTable) window.renderRosterTable();
};

window.togglePasswordVisibility = function(id) {
  const el = document.getElementById(id);
  if (el) el.type = el.type === 'password' ? 'text' : 'password';
};

// ==========================================
// 登入用戶自主修改密碼模態框控制器
// ==========================================
window.openChangePasswordModal = function() {
  if (!window.currentUser) {
    alert("請先登入系統！");
    return;
  }
  const modal = document.getElementById('modalChangePassword');
  if (modal) {
    document.getElementById('inputOldPassword').value = '';
    document.getElementById('inputNewPassword').value = '';
    document.getElementById('inputConfirmNewPassword').value = '';
    modal.classList.remove('hidden');
  }
};

window.closeChangePasswordModal = function() {
  const modal = document.getElementById('modalChangePassword');
  if (modal) modal.classList.add('hidden');
};

window.handleUserSelfChangePassword = async function(event) {
  if (event) event.preventDefault();

  const oldPwd = document.getElementById('inputOldPassword')?.value.trim();
  const newPwd = document.getElementById('inputNewPassword')?.value.trim();
  const confirmPwd = document.getElementById('inputConfirmNewPassword')?.value.trim();

  if (!oldPwd || !newPwd || !confirmPwd) {
    alert("請完整填寫所有密碼欄位！");
    return;
  }

  if (newPwd !== confirmPwd) {
    alert("❌ 兩次輸入的新密碼不一致，請重新確認！");
    return;
  }

  if (newPwd.length < 6) {
    alert("❌ 新密碼長度至少需要 6 個字元！");
    return;
  }

  const curUser = window.currentUser;
  if (!curUser) return;

  const roster = window.g_rosterList || [];
  const targetIndex = roster.findIndex(u => u.id === curUser.id || (u.email && u.email === curUser.email));

  if (targetIndex === -1) {
    alert("❌ 找不到當前帳號名冊資料！");
    return;
  }

  const userRecord = roster[targetIndex];
  const oldHash = await hashPassword(oldPwd);

  // 驗證舊密碼
  const isValidOld = (userRecord.rawPassword && userRecord.rawPassword === oldPwd) ||
                     (userRecord.passwordHash && userRecord.passwordHash === oldHash);

  if (!isValidOld) {
    alert("❌ 原密碼驗證錯誤，無法修改密碼！");
    return;
  }

  // 更新密碼
  userRecord.rawPassword = newPwd;
  userRecord.passwordHash = await hashPassword(newPwd);
  userRecord.password = '••••••••';

  // 同步更新 session
  curUser.rawPassword = newPwd;
  curUser.passwordHash = userRecord.passwordHash;
  localStorage.setItem(CYS_CONFIG.STORAGE_KEYS.LOGGED_USER, JSON.stringify(curUser));

  // 持久化儲存名冊
  if (window.saveRosterToStorage) window.saveRosterToStorage();

  closeChangePasswordModal();
  alert("✅ 密碼修改成功！請牢記您的新密碼。");
};
