/* ============================================================
   DeveloperPanel — لوحة المطور
   - كل شيء
   - صلاحيات بالعربي
   - سجل بالعربي
   - بدون رسم دائري
   ============================================================ */
const DeveloperPanel = {

  render(){
    const el = document.getElementById('page-branch');
    el.classList.remove('hidden');
    el.classList.add('active');
    document.getElementById('page-home').classList.add('hidden');
    document.getElementById('page-admin').classList.add('hidden');

    el.innerHTML = `
      <div class="branch-header" style="background:linear-gradient(135deg,#0f172a,#14b8a6)">
        <h1><i class="fas fa-code"></i> لوحة المطور</h1>
        <p><i class="fas fa-user-tie"></i> Developer M.SH — كل الصلاحيات</p>
      </div>
      <div class="sub-tabs" id="devTabs">
        <button class="active" data-tab="dev-home"><i class="fas fa-house"></i> الرئيسية</button>
        <button data-tab="dev-users"><i class="fas fa-users"></i> المستخدمون</button>
        <button data-tab="dev-perms"><i class="fas fa-key"></i> الصلاحيات</button>
        <button data-tab="dev-messages"><i class="fas fa-bell"></i> رسائل التنبيه</button>
        <button data-tab="dev-logs"><i class="fas fa-clipboard-list"></i> سجل الدخول</button>
      </div>
      <div id="devView"></div>
    `;

    document.querySelectorAll('#devTabs button').forEach(btn=>{
      btn.onclick = ()=>{
        document.querySelectorAll('#devTabs button').forEach(x=>x.classList.remove('active'));
        btn.classList.add('active');
        this.renderTab(btn.dataset.tab);
      };
    });
    this.renderTab('dev-home');
  },

  renderTab(tab){
    if(tab === 'dev-home')     return this.viewHome();
    if(tab === 'dev-users')    return this.viewUsers();
    if(tab === 'dev-perms')    return this.viewPerms();
    if(tab === 'dev-messages') return this.viewMessages();
    if(tab === 'dev-logs')     return this.viewLogs();
  },

  /* ============ الرئيسية ============ */
  viewHome(){
    const s = Permissions.getStats();
    const el = document.getElementById('devView');

    let tableRows = '';
    Object.entries(BRANCHES).forEach(([bk,b])=>{
      const usage = s.systemUsageByBranch[bk] || {};
      const total = Object.values(usage).reduce((a,b)=>a+b, 0);
      tableRows += `<tr>
        <td><i class="fas ${b.icon}"></i> <b>${b.name}</b></td>
        ${Object.keys(SYSTEM_NAMES).map(sys => `<td style="text-align:center">${usage[sys] || 0}</td>`).join('')}
        <td style="text-align:center"><b style="color:#14b8a6">${total}</b></td>
      </tr>`;
    });
    tableRows += `<tr style="background:#f0fdfa;font-weight:700">
      <td>الإجمالي</td>
      ${Object.keys(SYSTEM_NAMES).map(sys => `<td style="text-align:center">${s.systemTotal[sys] || 0}</td>`).join('')}
      <td style="text-align:center">${Object.values(s.systemTotal).reduce((a,b)=>a+b,0)}</td>
    </tr>`;

    el.innerHTML = `
      <div class="stats-grid" style="margin-bottom:20px">
        <div class="stat-card"><i class="fas fa-store"></i><div class="stat-num">${s.totalBranches}</div><div class="stat-label">الفروع</div></div>
        <div class="stat-card"><i class="fas fa-users" style="color:#0f766e"></i><div class="stat-num" style="color:#0f766e">${s.totalUsers}</div><div class="stat-label">المستخدمون</div></div>
        <div class="stat-card"><i class="fas fa-right-to-bracket" style="color:#f59e0b"></i><div class="stat-num" style="color:#f59e0b">${s.totalLogins}</div><div class="stat-label">الدخول</div></div>
        <div class="stat-card"><i class="fas fa-bell" style="color:#ef4444"></i><div class="stat-num" style="color:#ef4444">${s.totalMessages}</div><div class="stat-label">الرسائل</div></div>
      </div>

      <div class="card">
        <h3><i class="fas fa-table"></i> استخدامات الفروع للأنظمة</h3>
        <div class="table-wrap" style="max-height:60vh;overflow:auto">
          <table>
            <thead>
              <tr>
                <th>الفرع</th>
                ${Object.values(SYSTEM_NAMES).map(n => `<th style="font-size:11px;text-align:center">${n}</th>`).join('')}
                <th>الإجمالي</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3><i class="fas fa-trophy"></i> أكثر الفروع استخداماً</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>الفرع</th><th>عدد العمليات</th></tr></thead>
            <tbody>
              ${s.branchRanking.map((r,i)=>`<tr>
                <td>${i+1}</td><td><b>${r.name}</b></td>
                <td><span class="badge-match">${r.count}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3><i class="fas fa-user-trophy"></i> أكثر المستخدمين نشاطاً</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>المستخدم</th><th>عدد العمليات</th></tr></thead>
            <tbody>
              ${s.userRanking.slice(0,10).map((r,i)=>`<tr>
                <td>${i+1}</td><td><b>${r.user}</b></td>
                <td><span class="badge-match">${r.count}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3><i class="fas fa-chart-bar"></i> تحليل الأنظمة</h3>
        <canvas id="dev-chart-systems" height="100"></canvas>
      </div>
      <div class="card">
        <h3><i class="fas fa-chart-line"></i> آخر 7 أيام</h3>
        <canvas id="dev-chart-trend" height="100"></canvas>
      </div>
    `;

    setTimeout(()=>{
      if(typeof Chart === 'undefined'){
        console.warn('⚠️ Chart.js غير محمّلة');
        return;
      }
      new Chart(document.getElementById('dev-chart-systems'), {
        type: 'bar',
        data: {
          labels: Object.values(SYSTEM_NAMES),
          datasets: [{ label:'الاستخدامات', data: Object.values(s.systemTotal), backgroundColor:'#14b8a6' }]
        },
        options: { responsive:true, plugins:{legend:{display:false}} }
      });
      new Chart(document.getElementById('dev-chart-trend'), {
        type: 'line',
        data: {
          labels: Object.keys(s.last7),
          datasets: [{ label:'العمليات', data: Object.values(s.last7), borderColor:'#10b981', fill:false, tension:0.3 }]
        },
        options: { responsive:true }
      });
    }, 100);
  },

  /* ============ المستخدمون ============ */
  viewUsers(){
    const users = Object.values(App.users);
    const el = document.getElementById('devView');
    el.innerHTML = `
      <div class="card">
        <h3><i class="fas fa-user-plus"></i> إنشاء حساب جديد</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">
          <input id="dev-new-user" placeholder="اسم المستخدم" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
          <input id="dev-new-pass" type="password" placeholder="كلمة المرور" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
          <select id="dev-new-role" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
            <option value="branch">فرع</option>
            <option value="admin">أدمن</option>
            <option value="developer">مبرمج</option>
          </select>
          <select id="dev-new-branch" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
            <option value="">— بدون فرع —</option>
            ${Object.entries(BRANCHES).map(([k,b])=>`<option value="${k}">${b.name}</option>`).join('')}
          </select>
        </div>
        <div class="action-row" style="margin-top:12px">
          <button class="btn-primary" id="dev-create-user"><i class="fas fa-plus"></i> إنشاء</button>
        </div>
      </div>

      <div class="card">
        <h3><i class="fas fa-users"></i> كل المستخدمين (${users.length})</h3>
        <div class="table-wrap" style="max-height:60vh;overflow:auto">
          <table>
            <thead><tr>
              <th>#</th><th>المستخدم</th><th>الدور</th><th>الفرع</th>
              <th>الحالة</th><th>إجراءات</th>
            </tr></thead>
            <tbody>
              ${users.map((u,i)=>`
                <tr>
                  <td>${i+1}</td>
                  <td><b>${u.user}</b></td>
                  <td>${u.role==='developer'?'👨‍💻 مبرمج':u.role==='admin'?'👑 أدمن':'👤 فرع'}</td>
                  <td>${BRANCHES[u.branch]?.name || u.branch || '—'}</td>
                  <td>${u.disabled?'<span class="badge-miss">موقوف</span>':'<span class="badge-match">نشط</span>'}</td>
                  <td>
                    ${u.role !== 'developer' ? `
                      <button class="btn-warn" onclick="DeveloperPanel._toggle('${u.user}', ${!u.disabled})">
                        <i class="fas fa-${u.disabled?'play':'pause'}"></i>
                      </button>
                      <button class="btn-del" onclick="DeveloperPanel._delete('${u.user}')">
                        <i class="fas fa-trash"></i>
                      </button>
                    ` : '<span style="color:#94a3b8">—</span>'}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('dev-create-user').onclick = ()=>{
      try{
        Permissions.createUser({
          username: document.getElementById('dev-new-user').value.trim(),
          password: document.getElementById('dev-new-pass').value,
          role: document.getElementById('dev-new-role').value,
          branch: document.getElementById('dev-new-branch').value || null
        });
        showToast('✅ تم الإنشاء','success');
        this.viewUsers();
      }catch(err){ showToast(err.message,'error'); }
    };
  },

  _toggle(username, disabled){
    try{ Permissions.toggleUser(username, disabled); showToast('✅ تم','success'); this.viewUsers(); }
    catch(err){ showToast(err.message,'error'); }
  },

  async _delete(username){
    if(await confirmModal('حذف مستخدم', `حذف "${username}"؟`)){
      try{ Permissions.deleteUser(username); showToast('✅ تم الحذف','success'); this.viewUsers(); }
      catch(err){ showToast(err.message,'error'); }
    }
  },

  /* ============ الصلاحيات بالعربي ============ */
  viewPerms(){
    const users = Object.values(App.users).filter(u => u.role !== 'developer');
    const el = document.getElementById('devView');

    el.innerHTML = `
      <div class="card">
        <h3><i class="fas fa-key"></i> التحكم في الصلاحيات</h3>
        <p style="color:#64748b;margin-bottom:15px">اختر مستخدم ثم حدد الصلاحيات التي تفتحها له</p>
        <select id="dev-perm-user" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px;width:100%;margin-bottom:15px">
          <option value="">— اختر مستخدم —</option>
          ${users.map(u=>`<option value="${u.user}">${u.user} (${u.role === 'admin' ? 'أدمن' : 'فرع'})</option>`).join('')}
        </select>
        <div id="dev-perm-list"></div>
      </div>
    `;

    document.getElementById('dev-perm-user').onchange = (e)=>{
      const username = e.target.value;
      const list = document.getElementById('dev-perm-list');
      if(!username){ list.innerHTML = ''; return; }
      const u = App.users[username];
      list.innerHTML = `
        <div style="max-height:60vh;overflow:auto;padding:10px;border:1px solid #e2e8f0;border-radius:10px">
          ${Permissions.ALL.map(p=>`
            <label style="display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid #eee;cursor:pointer">
              <input type="checkbox" value="${p}" ${(u.permissions||[]).includes(p)?'checked':''}>
              <span style="font-weight:600">${PERM_NAMES_AR[p] || p}</span>
            </label>`).join('')}
        </div>
        <div class="action-row" style="margin-top:12px">
          <button class="btn-primary" id="dev-save-perms"><i class="fas fa-save"></i> حفظ</button>
        </div>
      `;
      document.getElementById('dev-save-perms').onclick = ()=>{
        const perms = [...list.querySelectorAll('input:checked')].map(x=>x.value);
        try{ Permissions.setPermissions(username, perms); showToast('✅ تم التحديث','success'); }
        catch(err){ showToast(err.message,'error'); }
      };
    };
  },

  /* ============ الرسائل ============ */
  viewMessages(){
    const users = Object.values(App.users).map(u=>u.user);
    const branches = Object.keys(BRANCHES);
    const msgs = [...App.messages].reverse();
    const el = document.getElementById('devView');

    el.innerHTML = `
      <div class="card">
        <h3><i class="fas fa-bell"></i> إرسال رسالة تنبيه</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
          <select id="dm-target-type" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
            <option value="all">كل المستخدمين</option>
            <option value="branch">فرع محدد</option>
            <option value="user">مستخدم محدد</option>
          </select>
          <select id="dm-target-branch" style="display:none;padding:10px;border:2px solid #e2e8f0;border-radius:10px">
            ${branches.map(b=>`<option value="${b}">${BRANCHES[b].name}</option>`).join('')}
          </select>
          <select id="dm-target-user" style="display:none;padding:10px;border:2px solid #e2e8f0;border-radius:10px">
            ${users.map(u=>`<option value="${u}">${u}</option>`).join('')}
          </select>
          <select id="dm-type" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
            <option value="info">ℹ️ معلومة</option>
            <option value="warning">⚠️ تحذير</option>
            <option value="danger">🚫 هام</option>
            <option value="success">✅ نجاح</option>
          </select>
          <input id="dm-title" placeholder="العنوان" style="padding:10px;border:2px solid #e2e8f0;border-radius:10px">
        </div>
        <textarea id="dm-body" placeholder="نص الرسالة" rows="3" style="width:100%;margin-top:10px;padding:10px;border:2px solid #e2e8f0;border-radius:10px;font-family:inherit"></textarea>
        <div class="action-row" style="margin-top:10px">
          <button class="btn-primary" id="dm-send"><i class="fas fa-paper-plane"></i> إرسال</button>
        </div>
      </div>

      <div class="card">
        <h3><i class="fas fa-inbox"></i> الرسائل المرسلة (${msgs.length})</h3>
        <div class="table-wrap" style="max-height:50vh;overflow:auto">
          <table>
            <thead><tr><th>#</th><th>العنوان</th><th>النوع</th><th>إلى</th><th>التاريخ</th><th>قرأها</th></tr></thead>
            <tbody>
              ${msgs.map((m,i)=>`
                <tr>
                  <td>${i+1}</td>
                  <td><b>${m.title}</b><br><small>${m.body}</small></td>
                  <td>${m.type}</td>
                  <td>${m.toUser || (m.toBranch ? BRANCHES[m.toBranch]?.name : 'الكل')}</td>
                  <td style="font-size:12px">${new Date(m.createdAt).toLocaleString('ar-EG')}</td>
                  <td>${(m.readBy||[]).length}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('dm-target-type').onchange = (e)=>{
      const v = e.target.value;
      document.getElementById('dm-target-branch').style.display = v==='branch' ? '' : 'none';
      document.getElementById('dm-target-user').style.display = v==='user' ? '' : 'none';
    };

    document.getElementById('dm-send').onclick = ()=>{
      try{
        const t = document.getElementById('dm-target-type').value;
        Permissions.sendMessage({
          toBranch: t==='branch' ? document.getElementById('dm-target-branch').value : null,
          toUser: t==='user' ? document.getElementById('dm-target-user').value : null,
          title: document.getElementById('dm-title').value.trim(),
          body: document.getElementById('dm-body').value.trim(),
          type: document.getElementById('dm-type').value
        });
        showToast('✅ تم الإرسال','success');
        this.viewMessages();
      }catch(err){ showToast(err.message,'error'); }
    };
  },

  /* ============ السجل بالعربي ============ */
  viewLogs(){
    const logs = Permissions.getLogs({limit:500});
    const el = document.getElementById('devView');

    el.innerHTML = `
      <div class="card">
        <h3><i class="fas fa-clipboard-list"></i> سجل الدخول والنشاط (${logs.length})</h3>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table>
            <thead><tr>
              <th>#</th>
              <th>الوقت</th>
              <th>المستخدم</th>
              <th>الفرع</th>
              <th>الإجراء</th>
              <th>التفاصيل</th>
            </tr></thead>
            <tbody>
              ${logs.length ? logs.map((l,i)=>`
                <tr>
                  <td>${i+1}</td>
                  <td style="font-size:12px">${new Date(l.timestamp).toLocaleString('ar-EG')}</td>
                  <td><b>${l.user}</b></td>
                  <td>${BRANCHES[l.branch]?.name || (l.branch === 'dev' ? 'المبرمج' : (l.branch || '—'))}</td>
                  <td>
                    <span class="badge-match" style="background:#dbeafe;color:#1e40af">
                      ${ACTION_NAMES_AR[l.action] || l.action}
                    </span>
                  </td>
                  <td style="font-size:12px;max-width:350px;white-space:normal;color:#475569">
                    ${translateData(l.data)}
                  </td>
                </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">لا يوجد نشاط</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }
};
