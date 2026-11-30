/* ============================================================
   AdminPanel — صفحة الإدارة
   - كارت إحصائيات كل الفروع
   - جدول كل الفروع × الأنظمة
   - إنشاء حساب (فرع + اسم + رقم سري)
   ❌ بدون رسوم بيانية
   ❌ بدون سجل
   ❌ بدون اسم المبرمج
   ============================================================ */
const AdminPanel = {

  render(){
    const el = document.getElementById('page-admin');
    el.innerHTML = `
      <div class="branch-header" style="background:linear-gradient(135deg,#0f172a,#0f766e)">
        <h1><i class="fas fa-user-shield"></i> الإدارة</h1>
        <p><i class="fas fa-circle-info"></i> إحصائيات كل الفروع + إنشاء حسابات</p>
      </div>
      <div class="admin-tabs" id="adminTabs">
        <button class="tab-btn active" data-tab="admin-home"><i class="fas fa-house"></i> الرئيسية</button>
        <button class="tab-btn" data-tab="admin-users"><i class="fas fa-users"></i> المستخدمون</button>
      </div>
      <div id="admin-home" class="tab-panel active"></div>
      <div id="admin-users" class="tab-panel hidden"></div>
    `;
    document.querySelectorAll('#adminTabs .tab-btn').forEach(btn=>{
      btn.onclick = ()=>{
        document.querySelectorAll('#adminTabs .tab-btn').forEach(x=>x.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('#page-admin .tab-panel').forEach(p=>p.classList.add('hidden'));
        document.getElementById(btn.dataset.tab).classList.remove('hidden');
        this.renderTab(btn.dataset.tab);
      };
    });
    this.renderTab('admin-home');
  },

  renderTab(tab){
    if(tab === 'admin-home')  return this.viewHome();
    if(tab === 'admin-users') return this.viewUsers();
  },

  /* ============ الرئيسية: كارت + جدول (بدون رسوم) ============ */
  viewHome(){
    const s = Permissions.getStats();
    const el = document.getElementById('admin-home');

    let tableRows = '';
    Object.entries(BRANCHES).forEach(([bk,b])=>{
      const usage = s.systemUsageByBranch[bk] || {};
      const total = Object.values(usage).reduce((a,b)=>a+b, 0);
      tableRows += `<tr>
        <td><i class="fas ${b.icon}"></i> <b>${b.name}</b></td>
        ${Object.keys(SYSTEM_NAMES).map(sys => `<td style="text-align:center">${usage[sys] || 0}</td>`).join('')}
        <td style="text-align:center"><b style="color:#0f766e">${total}</b></td>
      </tr>`;
    });
    tableRows += `<tr style="background:#f0fdfa;font-weight:700">
      <td>الإجمالي</td>
      ${Object.keys(SYSTEM_NAMES).map(sys => `<td style="text-align:center">${s.systemTotal[sys] || 0}</td>`).join('')}
      <td style="text-align:center">${Object.values(s.systemTotal).reduce((a,b)=>a+b,0)}</td>
    </tr>`;

    el.innerHTML = `
      <div class="stats-grid" style="margin-bottom:20px">
        <div class="stat-card"><i class="fas fa-store"></i><div class="stat-num">${s.totalBranches}</div><div class="stat-label">عدد الفروع</div></div>
        <div class="stat-card"><i class="fas fa-users" style="color:#0f766e"></i><div class="stat-num" style="color:#0f766e">${s.totalUsers}</div><div class="stat-label">المستخدمون</div></div>
        <div class="stat-card"><i class="fas fa-right-to-bracket" style="color:#f59e0b"></i><div class="stat-num" style="color:#f59e0b">${s.totalLogins}</div><div class="stat-label">مرات الدخول</div></div>
        <div class="stat-card"><i class="fas fa-chart-line" style="color:#8b5cf6"></i><div class="stat-num" style="color:#8b5cf6">${Object.values(s.systemTotal).reduce((a,b)=>a+b,0)}</div><div class="stat-label">استخدامات الأنظمة</div></div>
      </div>

      <div class="card">
        <h3><i class="fas fa-table"></i> استخدامات كل الفروع للأنظمة</h3>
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
    `;
  },

  /* ============ المستخدمون: بدون المبرمج ============ */
  viewUsers(){
    const users = Object.values(App.users).filter(u => u.role !== 'developer');
    const el = document.getElementById('admin-users');

    el.innerHTML = `
      <div class="card">
        <h3><i class="fas fa-user-plus"></i> إنشاء حساب جديد</h3>
        <p style="color:#64748b;margin-bottom:15px;font-size:13px">
          <i class="fas fa-info-circle"></i> حدد الفرع + اسم المستخدم + الرقم السري
        </p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">
          <div>
            <label style="display:block;font-weight:600;margin-bottom:6px;font-size:13px">الفرع</label>
            <select id="ad-new-branch" style="width:100%;padding:10px;border:2px solid #e2e8f0;border-radius:10px">
              <option value="">— اختر الفرع —</option>
              ${Object.entries(BRANCHES).map(([k,b])=>`<option value="${k}">${b.name}</option>`).join('')}
              <option value="admin">— أدمن (بدون فرع) —</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:6px;font-size:13px">اسم المستخدم</label>
            <input id="ad-new-user" placeholder="مثال: smart_user" style="width:100%;padding:10px;border:2px solid #e2e8f0;border-radius:10px">
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:6px;font-size:13px">الرقم السري</label>
            <input id="ad-new-pass" type="password" placeholder="••••••" style="width:100%;padding:10px;border:2px solid #e2e8f0;border-radius:10px">
          </div>
        </div>
        <div class="action-row" style="margin-top:15px">
          <button class="btn-primary" id="ad-create-user"><i class="fas fa-plus"></i> إنشاء الحساب</button>
        </div>
      </div>

      <div class="card">
        <h3><i class="fas fa-users"></i> المستخدمون (${users.length})</h3>
        <div class="table-wrap" style="max-height:60vh;overflow:auto">
          <table>
            <thead><tr>
              <th>#</th><th>المستخدم</th><th>الدور</th><th>الفرع</th>
              <th>الحالة</th><th>إجراءات</th>
            </tr></thead>
            <tbody>
              ${users.length ? users.map((u,i)=>`
                <tr>
                  <td>${i+1}</td>
                  <td><b>${u.user}</b></td>
                  <td>${u.role==='admin'?'👑 أدمن':'👤 فرع'}</td>
                  <td>${BRANCHES[u.branch]?.name || u.branch || '—'}</td>
                  <td>${u.disabled?'<span class="badge-miss">موقوف</span>':'<span class="badge-match">نشط</span>'}</td>
                  <td>
                    ${u.role === 'branch' ? `
                      <button class="btn-del" onclick="AdminPanel._delete('${u.user}')" title="حذف">
                        <i class="fas fa-trash"></i>
                      </button>
                    ` : '<span style="color:#94a3b8">—</span>'}
                  </td>
                </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">لا يوجد مستخدمون</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('ad-create-user').onclick = ()=>{
      const branchVal = document.getElementById('ad-new-branch').value;
      const username = document.getElementById('ad-new-user').value.trim();
      const password = document.getElementById('ad-new-pass').value.trim();

      if(!branchVal){ showToast('❌ اختر الفرع أولاً','error'); return; }
      if(!username){ showToast('❌ أدخل اسم المستخدم','error'); return; }
      if(!password){ showToast('❌ أدخل الرقم السري','error'); return; }

      try{
        const isAdmin = branchVal === 'admin';
        Permissions.createUser({
          username,
          password,
          role: isAdmin ? 'admin' : 'branch',
          branch: isAdmin ? null : branchVal
        });
        showToast(`✅ تم إنشاء حساب "${username}" بنجاح`,'success');
        document.getElementById('ad-new-branch').value = '';
        document.getElementById('ad-new-user').value = '';
        document.getElementById('ad-new-pass').value = '';
        this.viewUsers();
      }catch(err){ showToast(err.message,'error'); }
    };
  },

  async _delete(username){
    if(await confirmModal('حذف مستخدم', `حذف "${username}" نهائياً؟`)){
      try{ Permissions.deleteUser(username); showToast('✅ تم الحذف','success'); this.viewUsers(); }
      catch(err){ showToast(err.message,'error'); }
    }
  }
};
