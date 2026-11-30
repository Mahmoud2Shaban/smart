/* ============================================================
   App — الحالة العامة
   ============================================================ */
const App = {
  currentBranch: null,
  currentUser: null,
  users: {},
  branchesData: {},
  logs: [],
  messages: [],

  init(){
    try{
      const raw = localStorage.getItem("users");
      const parsed = raw ? JSON.parse(raw) : {};
      this.users = (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
    }catch(e){ this.users = {}; }

    try{
      const raw = localStorage.getItem("branchesData");
      const parsed = raw ? JSON.parse(raw) : {};
      this.branchesData = (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
    }catch(e){ this.branchesData = {}; }

    try{ this.logs = JSON.parse(localStorage.getItem("logs") || "[]"); }
    catch(e){ this.logs = []; }
    try{ this.messages = JSON.parse(localStorage.getItem("messages") || "[]"); }
    catch(e){ this.messages = []; }

    Object.keys(this.users).forEach((k)=>{
      const u = this.users[k];
      if(!u || typeof u !== "object" || typeof u.user !== "string" || typeof u.pass !== "string"){
        delete this.users[k];
      }
    });
  },

  saveUsers(){ localStorage.setItem("users", JSON.stringify(this.users)); },
  saveData(){ localStorage.setItem("branchesData", JSON.stringify(this.branchesData)); },
  saveLogs(){ localStorage.setItem("logs", JSON.stringify(this.logs.slice(-3000))); },
  saveMessages(){ localStorage.setItem("messages", JSON.stringify(this.messages)); },

  refreshCurrentUser(){
    try{
      const raw = localStorage.getItem("users");
      const parsed = raw ? JSON.parse(raw) : {};
      this.users = (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
      if(this.currentUser && this.users[this.currentUser.user]){
        this.currentUser = this.users[this.currentUser.user];
      }
    }catch(e){ /* ignore */ }
  }
};
App.init();

/* ============================================================
   Helpers
   ============================================================ */
function showToast(message, type = "info"){
  const container = document.getElementById("toastContainer");
  if(!container) return;
  const icons = {
    success:"fa-circle-check",
    error:"fa-circle-exclamation",
    warning:"fa-triangle-exclamation",
    danger:"fa-circle-xmark",
    info:"fa-circle-info"
  };
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(()=>{
    toast.classList.add("out");
    setTimeout(()=>toast.remove(), 400);
  }, 4000);
}

function confirmModal(title, msg){
  return new Promise((resolve)=>{
    const modal = document.getElementById("confirmModal");
    if(!modal){ resolve(false); return; }
    document.getElementById("confirmTitle").innerHTML = `<i class="fas fa-triangle-exclamation"></i> ${title}`;
    document.getElementById("confirmMsg").textContent = msg;
    modal.classList.remove("hidden");
    const yes = document.getElementById("confirmYes");
    const no = document.getElementById("confirmNo");
    const done = (v)=>{ modal.classList.add("hidden"); yes.onclick=null; no.onclick=null; resolve(v); };
    yes.onclick = ()=> done(true);
    no.onclick = ()=> done(false);
  });
}

function setLoading(btn, isLoading){
  if(!btn) return;
  if(isLoading){
    btn.dataset.orig = btn.innerHTML;
    btn.classList.add("btn-loading");
    btn.disabled = true;
  } else {
    btn.innerHTML = btn.dataset.orig || btn.innerHTML;
    btn.classList.remove("btn-loading");
    btn.disabled = false;
  }
}

function normalize(str){
  if(str == null) return "";
  if(typeof str === "number") str = String(str);
  return String(str)
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[#*\-_.()\[\]{}<>«»"'،,؟?؟:;؛!\/\\|]/g, "")
    .replace(/[^\w\u0600-\u06FF ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toNum(v){
  const n = parseFloat(String(v).replace(/[^\d.-]/g, ""));
  return isNaN(n) ? 0 : n;
}

/* ============================================================
   شريط الرسائل
   ============================================================ */
function renderAlertsBanner(){
  const container = document.getElementById('alertsBanner');
  if(!container) return;
  if(!App.currentUser){ container.innerHTML = ''; container.classList.add('hidden'); return; }

  const msgs = Permissions.getMessagesForCurrentUser()
    .filter(m => !(m.readBy || []).includes(App.currentUser.user));

  if(!msgs.length){ container.innerHTML = ''; container.classList.add('hidden'); return; }

  const colors = {
    info:   { bg:'#dbeafe', border:'#3b82f6', text:'#1e40af' },
    warning:{ bg:'#fef3c7', border:'#f59e0b', text:'#92400e' },
    danger: { bg:'#fee2e2', border:'#ef4444', text:'#991b1b' },
    success:{ bg:'#dcfce7', border:'#22c55e', text:'#166534' }
  };

  container.classList.remove('hidden');
  container.innerHTML = msgs.map(m=>{
    const c = colors[m.type] || colors.info;
    return `
      <div style="background:${c.bg};border-right:4px solid ${c.border};color:${c.text};padding:10px 15px;border-radius:8px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <b>🔔 ${m.title}</b><br>
          <span style="font-size:13px">${m.body}</span>
        </div>
        <button onclick="(function(){Permissions.markRead(${m.id}); renderAlertsBanner();})()"
          style="background:${c.border};color:#fff;border:none;padding:5px 12px;border-radius:6px;cursor:pointer;font-size:12px">
          ✓ قرأتها
        </button>
      </div>`;
  }).join('');
}

/* ============================================================
   Navigation
   ============================================================ */
function bindSidebarNav(){
  document.querySelectorAll("#sidebarNav a").forEach((a)=>{
    a.onclick = (e)=>{
      e.preventDefault();
      const page = a.dataset.page;
      const u = App.currentUser;

      if(page === "home"){ goToPage("home"); return; }
      if(!u){ Auth.requestLogin(page); return; }

      // المبرمج: كل شيء
      if(u.role === "developer"){ goToPage(page); return; }

      // الأدمن
      if(u.role === "admin"){
        if(page === "admin"){
          if(!Permissions.has(u, 'admin_panel')){
            showToast('⛔ لا تملك صلاحية الإدارة','error'); return;
          }
          goToPage(page); return;
        }
        if(BRANCHES[page]){
          if(!Permissions.has(u, 'view_branches')){
            showToast('⛔ المبرمج لم يفتح لك صلاحية فتح الفروع','error'); return;
          }
          goToPage(page); return;
        }
        if(page === "developer"){ showToast('⛔ هذه الصفحة للمبرمج فقط','error'); return; }
        goToPage(page); return;
      }

      // الفرع
      if(u.role === "branch"){
        if(BRANCHES[page] && page !== u.branch){
          showToast('⛔ غير مصرح لك بالدخول لهذا الفرع','error'); return;
        }
        if(page === "admin" || page === "developer"){
          showToast('⛔ غير مصرح','error'); return;
        }
        if(BRANCHES[page] && !Permissions.has(u, 'view_branches')){
          showToast('⛔ المبرمج لم يفتح لك صلاحية فتح الفروع','error'); return;
        }
        goToPage(page); return;
      }
    };
  });
}

function goToPage(page){
  App.refreshCurrentUser();

  document.querySelectorAll("#sidebarNav a").forEach((a)=>{
    a.classList.toggle("active", a.dataset.page === page);
  });
  document.querySelectorAll(".page").forEach((p)=>{
    p.classList.add("hidden");
    p.classList.remove("active");
  });
  document.querySelector(".sidebar")?.classList.remove("open");

  const titles = {
    home: "الصفحة الرئيسية",
    smart: "سمارت فارما",
    san: "صن فارما",
    taiba: "طيبة القصاصين",
    dawa: "الدواء فارما",
    rawi: "الراوي فارما",
    admin: "الإدارة",
    developer: "لوحة المطور"
  };
  const titleEl = document.getElementById("pageTitle");
  if(titleEl) titleEl.textContent = titles[page] || "لوحة التحكم";

  const userLabel = document.getElementById("currentUserLabel");
  const logoutBtn = document.getElementById("logoutBtn");
  if(App.currentUser && userLabel && logoutBtn){
    const roleLabel = App.currentUser.role === "developer" ? "مبرمج"
      : App.currentUser.role === "admin" ? "أدمن" : "فرع";
    const roleIcon = App.currentUser.role === "developer" ? "fa-code"
      : App.currentUser.role === "admin" ? "fa-user-shield" : "fa-user";
    userLabel.innerHTML = `<i class="fas ${roleIcon}"></i> ${App.currentUser.user} (${roleLabel})`;
    userLabel.classList.remove("hidden");
    logoutBtn.classList.remove("hidden");
  } else if(userLabel && logoutBtn){
    userLabel.classList.add("hidden");
    logoutBtn.classList.add("hidden");
  }

  if(page === "home"){
    const el = document.getElementById("page-home");
    el.classList.remove("hidden");
    el.classList.add("active");
  }
  else if(page === "admin"){
    const el = document.getElementById("page-admin");
    el.classList.remove("hidden");
    el.classList.add("active");
    if(typeof AdminPanel !== 'undefined') AdminPanel.render();
  }
  else if(page === "developer"){
    if(typeof DeveloperPanel !== 'undefined') DeveloperPanel.render();
  }
  else {
    if(typeof Dashboard !== 'undefined') Dashboard.renderBranchPage(page);
  }

  renderAlertsBanner();
}

/* ============================================================
   Load + Logout
   ============================================================ */
window.addEventListener("load", ()=>{
  setTimeout(()=>{
    document.getElementById("splashScreen")?.classList.add("hidden");
    document.getElementById("dashboardScreen")?.classList.remove("hidden");
    const mt = document.getElementById("menuToggle");
    if(mt) mt.onclick = ()=> document.querySelector(".sidebar").classList.toggle("open");
    bindSidebarNav();
    goToPage("home");
  }, 3000);
});

document.getElementById("logoutBtn")?.addEventListener("click", async ()=>{
  if(await confirmModal("تسجيل الخروج", "هل تريد تسجيل الخروج؟")){
    if(App.currentUser) Permissions.log('logout', {username: App.currentUser.user});
    App.currentUser = null;
    App.currentBranch = null;
    sessionStorage.removeItem("currentSession");
    goToPage("home");
    showToast("تم تسجيل الخروج", "success");
  }
});
