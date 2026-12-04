const BRANCHES = {
  smart:{name:'سمارت فارما', icon:'fa-microchip'},
  san:{name:'صن فارما', icon:'fa-capsules'},
  taiba:{name:'طيبة القصاصين', icon:'fa-hospital'},
  dawa:{name:'الدواء فارما', icon:'fa-pills'},
  rawi:{name:'الراوي فارما', icon:'fa-mortar-pestle'}
};

const SYSTEM_NAMES = {
  items_match: 'مطابقة الأصناف',
  whole_diff: 'فرق الجملة',
  fax_diff: 'فرق الفاكسات',
  fax_filter: 'مصفر الفاكسات',
  general_filter: 'المصفر العام',
  over_stock: 'أوفر استوك',
  taiba_match: 'مطابق طيبة كير'
};

const PERM_NAMES_AR = {
  'view_branches':      'فتح الفروع',
  'view_items_match':   'مطابقة الأصناف',
  'view_whole_diff':    'فرق الجملة',
  'view_fax_diff':      'فرق الفاكسات',
  'view_fax_filter':    'مصفر الفاكسات',
  'view_general_filter':'المصفر العام',
  'view_over_stock':    'أوفر استوك',
  'view_taiba_match':   'مطابق طيبة كير',
  'upload_files':       'رفع ملفات Excel',
  'export_excel':       'تحميل Excel',
  'clear_data':         'حذف البيانات',
  'admin_panel':        'لوحة الإدارة',
  'manage_users':       'إدارة المستخدمين',
  'send_messages':      'إرسال رسائل التنبيه',
  'view_logs':          'سجل الدخول',
  'view_charts':        'الرسوم البيانية'
};

const ACTION_NAMES_AR = {
  'login':              'تسجيل دخول',
  'logout':             'تسجيل خروج',
  'create_user':        'إنشاء مستخدم',
  'delete_user':        'حذف مستخدم',
  'toggle_user':        'تفعيل/إيقاف مستخدم',
  'update_permissions': 'تعديل الصلاحيات',
  'send_message':       'إرسال رسالة',
  'items_match':        'مطابقة أصناف',
  'whole_diff':         'فرق الجملة',
  'fax_diff':           'فرق الفاكسات',
  'fax_filter':         'مصفر الفاكسات',
  'general_filter':     'المصفر العام',
  'over_stock':         'أوفر استوك',
  'taiba_match':        'مطابق طيبة كير',
  'taiba_pull':         'سحب طيبة كير',
  'export':             'تحميل Excel',
  'clear':              'حذف البيانات'
};

const DATA_KEY_NAMES_AR = {
  'username':    'اسم المستخدم',
  'user':        'المستخدم',
  'branch':      'الفرع',
  'role':        'الدور',
  'system':      'النظام',
  'title':       'العنوان',
  'toUser':      'إلى مستخدم',
  'toBranch':    'إلى فرع',
  'count':       'العدد',
  'disabled':    'موقوف',
  'permissions': 'الصلاحيات',
  'total':       'الإجمالي',
  'file':        'الملف',
  'rows':        'عدد الصفوف'
};

function translateValue(key, value){
  if(value === null || value === undefined) return '—';
  if(key === 'branch' && BRANCHES[value]) return BRANCHES[value].name;
  if(key === 'role'){
    return value === 'developer' ? 'مبرمج'
      : value === 'admin' ? 'أدمن'
      : value === 'branch' ? 'فرع' : value;
  }
  if(key === 'system' && SYSTEM_NAMES[value]) return SYSTEM_NAMES[value];
  if(key === 'disabled') return value ? 'موقوف' : 'نشط';
  if(Array.isArray(value)){
    return value.map(v => PERM_NAMES_AR[v] || v).join(' | ');
  }
  return String(value);
}

function translateData(data){
  if(!data || typeof data !== 'object') return '—';
  const parts = [];
  Object.entries(data).forEach(([k, v])=>{
    const label = DATA_KEY_NAMES_AR[k] || k;
    const val = translateValue(k, v);
    if(val && val !== '—' && val !== '') parts.push(`${label}: ${val}`);
  });
  return parts.join(' • ') || '—';
}

/* ============================================================
   Permissions
   ============================================================ */
const Permissions = {
  ALL: [
    'view_branches','view_items_match','view_whole_diff','view_fax_diff',
    'view_fax_filter','view_general_filter','view_over_stock','view_taiba_match',
    'upload_files','export_excel','clear_data',
    'admin_panel','manage_users','send_messages','view_logs','view_charts'
  ],

  ROLE_DEFAULTS: {
    developer: ['*'],
    admin: ['admin_panel','manage_users','view_logs','view_charts','view_branches'],
    branch: [
      'view_branches','view_items_match','view_whole_diff','view_fax_diff',
      'view_fax_filter','view_general_filter','view_over_stock','view_taiba_match',
      'upload_files','export_excel'
    ]
  },

  has(user, perm){
    if(!user) return false;
    if(user.role === 'developer') return true;
    const list = user.permissions || [];
    if(list.includes('*')) return true;
    return list.includes(perm);
  },

  require(user, perm){
    if(!this.has(user, perm)) throw new Error(`⛔ لا تملك صلاحية: ${PERM_NAMES_AR[perm] || perm}`);
  },

  createUser({ username, password, role='branch', branch=null, permissions=null }){
    if(!username || !password) throw new Error('❌ اسم المستخدم وكلمة المرور مطلوبان');
    if(App.users[username]) throw new Error('❌ اسم المستخدم موجود بالفعل');
    if(role === 'developer' && App.currentUser?.role !== 'developer'){
      throw new Error('⛔ فقط المبرمج يمكنه إنشاء مبرمج');
    }
    if(App.currentUser?.role === 'branch'){
      throw new Error('⛔ غير مصرح');
    }
    const perms = permissions || this.ROLE_DEFAULTS[role] || [];
    App.users[username] = {
      user: username, pass: password, role, branch,
      permissions: [...perms],
      createdAt: new Date().toISOString(),
      disabled: false
    };
    App.saveUsers();
    this.log('create_user', {username, role, branch});
    return App.users[username];
  },

  setPermissions(username, permissions){
    if(App.currentUser?.role !== 'developer') throw new Error('⛔ فقط المبرمج يعدل الصلاحيات');
    if(!App.users[username]) throw new Error('❌ المستخدم غير موجود');
    if(App.users[username].role === 'developer') throw new Error('⛔ لا يمكن تعديل المبرمج');
    App.users[username].permissions = [...permissions];
    App.saveUsers();
    this.log('update_permissions', {username, count: permissions.length});
  },

  toggleUser(username, disabled){
    if(!App.users[username]) throw new Error('❌ المستخدم غير موجود');
    if(App.users[username].role === 'developer') throw new Error('⛔ لا يمكن تعطيل المبرمج');
    if(App.currentUser?.role === 'branch') throw new Error('⛔ غير مصرح');
    App.users[username].disabled = !!disabled;
    App.saveUsers();
    this.log('toggle_user', {username, disabled});
  },

  deleteUser(username){
    const u = App.users[username];
    if(!u) throw new Error('❌ المستخدم غير موجود');
    if(u.role === 'developer') throw new Error('⛔ لا يمكن حذف المبرمج');
    if(u.role === 'admin' && App.currentUser?.role !== 'developer'){
      throw new Error('⛔ فقط المبرمج يحذف الأدمن');
    }
    if(App.currentUser?.role === 'branch') throw new Error('⛔ غير مصرح');
    delete App.users[username];
    App.saveUsers();
    this.log('delete_user', {username});
  },

  login(username, password){
    const u = Object.values(App.users).find(x =>
      x.user.toLowerCase() === username.toLowerCase() && x.pass === password
    );
    if(!u) throw new Error('❌ بيانات الدخول غير صحيحة');
    if(u.disabled) throw new Error('⛔ الحساب موقوف');
    App.currentUser = u;
    this.log('login', {username: u.user, branch: u.branch});
    return u;
  },

  log(action, data={}){
    App.logs.push({
      id: Date.now() + Math.random(),
      action,
      user: App.currentUser?.user || data.username || 'system',
      branch: App.currentUser?.branch || data.branch || null,
      data,
      timestamp: new Date().toISOString()
    });
    App.saveLogs();
  },

  getLogs({user=null, branch=null, from=null, to=null, limit=500} = {}){
    let logs = [...App.logs];
    if(user) logs = logs.filter(l => l.user === user);
    if(branch) logs = logs.filter(l => l.branch === branch);
    if(from) logs = logs.filter(l => new Date(l.timestamp) >= new Date(from));
    if(to) logs = logs.filter(l => new Date(l.timestamp) <= new Date(to));
    return logs.slice(-limit).reverse();
  },

  sendMessage({toUser=null, toBranch=null, title, body, type='info'}){
    if(App.currentUser?.role !== 'developer') throw new Error('⛔ فقط المبرمج يرسل رسائل التنبيه');
    if(!title || !body) throw new Error('❌ العنوان والنص مطلوبان');
    App.messages.push({
      id: Date.now() + Math.random(),
      toUser, toBranch, title, body, type,
      from: App.currentUser?.user || 'system',
      createdAt: new Date().toISOString(),
      readBy: []
    });
    App.saveMessages();
    this.log('send_message', {toUser, toBranch, title});
  },

  getMessagesForCurrentUser(){
    const u = App.currentUser;
    if(!u) return [];
    return App.messages.filter(m=>{
      if(m.toUser === u.user) return true;
      if(m.toBranch && m.toBranch === u.branch) return true;
      if(!m.toUser && !m.toBranch) return true;
      return false;
    }).sort((a,b)=> new Date(b.createdAt) - new Date(a.createdAt));
  },

  markRead(id){
    const msg = App.messages.find(m => m.id === id);
    if(!msg) return;
    const u = App.currentUser?.user;
    if(u && !msg.readBy.includes(u)){ msg.readBy.push(u); App.saveMessages(); }
  },

  getStats(){
    const users = Object.values(App.users);
    const branches = Object.keys(BRANCHES);
    const logs = App.logs;

    const activityByBranch = {};
    branches.forEach(b => activityByBranch[b] = 0);
    logs.forEach(l => { if(l.branch) activityByBranch[l.branch] = (activityByBranch[l.branch]||0) + 1; });

    const systemUsageByBranch = {};
    branches.forEach(b => {
      systemUsageByBranch[b] = {};
      Object.keys(SYSTEM_NAMES).forEach(sys => systemUsageByBranch[b][sys] = 0);
    });
    logs.forEach(l => {
      if(!l.branch || !l.data?.system) return;
      if(systemUsageByBranch[l.branch]?.[l.data.system] !== undefined){
        systemUsageByBranch[l.branch][l.data.system]++;
      }
    });

    const systemTotal = {};
    Object.keys(SYSTEM_NAMES).forEach(sys => {
      systemTotal[sys] = Object.values(systemUsageByBranch).reduce((s,b)=> s + (b[sys]||0), 0);
    });

    const activityByUser = {};
    users.forEach(u => activityByUser[u.user] = 0);
    logs.forEach(l => { if(l.user) activityByUser[l.user] = (activityByUser[l.user]||0) + 1; });

    const branchRanking = Object.entries(activityByBranch)
      .sort((a,b)=> b[1] - a[1])
      .map(([k,v])=> ({branch: k, name: BRANCHES[k]?.name || k, count: v}));

    const userRanking = Object.entries(activityByUser)
      .sort((a,b)=> b[1] - a[1])
      .map(([k,v])=> ({user: k, count: v}));

    const last7 = {};
    for(let i=6;i>=0;i--){
      const d = new Date(); d.setDate(d.getDate()-i);
      last7[d.toISOString().slice(0,10)] = 0;
    }
    logs.forEach(l => {
      const d = l.timestamp?.slice(0,10);
      if(d && last7[d] !== undefined) last7[d]++;
    });

    return {
      totalUsers: users.length,
      totalBranches: branches.length,
      totalLogins: logs.filter(l=>l.action==='login').length,
      totalMessages: App.messages.length,
      activityByBranch, systemUsageByBranch, systemTotal,
      userRanking, branchRanking, last7
    };
  }
};

/* ============================================================
   Auth
   ============================================================ */
const Auth = {
  pendingBranch: null,

  init(){
    if(!App.users['developer']){
      App.users['developer'] = {
        user:'developer', pass:'msh2000', role:'developer', branch:'dev',
        permissions:['*'], createdAt: new Date().toISOString(), disabled:false
      };
      App.saveUsers();
    }
    if(!Object.values(App.users).some(u => u.role === 'admin')){
      App.users['admin'] = {
        user:'admin', pass:'admin123', role:'admin', branch:null,
        permissions: [...Permissions.ROLE_DEFAULTS.admin],
        createdAt: new Date().toISOString(), disabled:false
      };
      App.saveUsers();
    }
    document.getElementById('loginBtn').onclick = ()=> this.login();
    document.getElementById('loginBack').onclick = ()=> this.cancelLogin();
    document.getElementById('loginUser').addEventListener('keypress', (e)=>{ if(e.key==='Enter') document.getElementById('loginPass').focus(); });
    document.getElementById('loginPass').addEventListener('keypress', (e)=>{ if(e.key==='Enter') this.login(); });
  },

  requestLogin(branchKey){
    this.pendingBranch = branchKey;
    const name = BRANCHES[branchKey] ? BRANCHES[branchKey].name
      : (branchKey === 'admin' ? 'الإدارة' : branchKey === 'developer' ? 'لوحة المطور' : 'تسجيل الدخول');
    document.getElementById('loginBranchName').textContent = name;
    document.getElementById('loginUser').value = '';
    document.getElementById('loginPass').value = '';
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('loginUser').focus();
  },

  cancelLogin(){
    this.pendingBranch = null;
    document.getElementById('loginScreen').classList.add('hidden');
  },

  login(){
    const u = document.getElementById('loginUser').value.trim();
    const p = document.getElementById('loginPass').value.trim();
    if(!u || !p){ showToast('يرجى إدخال البيانات','error'); return; }
    try{
      const found = Permissions.login(u, p);
      App.currentBranch = this.pendingBranch || found.branch || 'home';
      document.getElementById('loginScreen').classList.add('hidden');
      bindSidebarNav();
      const target = found.role === 'admin' && !this.pendingBranch ? 'admin' : App.currentBranch;
      goToPage(BRANCHES[target] ? target : (target === 'admin' ? 'admin' : 'home'));
      showToast('تم تسجيل الدخول','success');
    }catch(err){ showToast(err.message,'error'); }
  }
};

Auth.init();
