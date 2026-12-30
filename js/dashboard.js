const Dashboard = {

  // ✅ دالة مساعدة للتحقق من الصلاحية
  _check(perm, msg){
    if(!Permissions.has(App.currentUser, perm)){
      showToast(`⛔ ${msg || ('لا تملك صلاحية: ' + (PERM_NAMES_AR[perm] || perm))}`, 'error');
      return false;
    }
    return true;
  },

  renderBranchPage(branchKey){
  const container = document.getElementById('page-branch');
  container.classList.remove('hidden');
  container.classList.add('active');
  document.getElementById('page-home').classList.add('hidden');
  document.getElementById('page-admin').classList.add('hidden');

  const b = BRANCHES[branchKey] || { name: branchKey, icon: 'fa-store' };
  const isTaiba = branchKey === 'taiba';
  const u = App.currentUser;
  const can = (perm)=> Permissions.has(u, perm);

  container.innerHTML = `
    <div class="branch-header">
      <h1><i class="fas ${b.icon}"></i> ${b.name}</h1>
      <p><i class="fas fa-circle-info"></i> لوحة إدارة ومتابعة العمليات للفرع</p>
    </div>
    <div class="sub-tabs" id="branchTabs">
      <button class="active" data-view="branch-home"><i class="fas fa-house"></i> الرئيسية</button>
      ${can('view_items_match') ? `<button data-view="items-match"><i class="fas fa-table-cells-large"></i> مطابقة الأصناف</button>` : ''}
      ${!isTaiba && can('view_whole_diff') ? `<button data-view="whole-diff"><i class="fas fa-people-arrows"></i> فرق الجملة</button>` : ''}
      ${!isTaiba && can('view_fax_diff') ? `<button data-view="fax-diff"><i class="fas fa-receipt"></i> فرق الفاكسات</button>` : ''}
      ${!isTaiba && can('view_fax_filter') ? `<button data-view="fax-filter"><i class="fas fa-filter"></i> مصفر الفاكسات</button>` : ''}
      ${!isTaiba && can('view_general_filter') ? `<button data-view="general-filter"><i class="fas fa-layer-group"></i> المصفر</button>` : ''}
      ${!isTaiba && can('view_over_stock') ? `<button data-view="over-stock"><i class="fas fa-boxes-packing"></i> أوفر استوك</button>` : ''}
      ${!isTaiba && can('view_taiba_match') ? `<button data-view="taiba-match"><i class="fas fa-link"></i> مطابق طيبة كير</button>` : ''}
    </div>
    <div id="branchView"></div>
  `;

  container.querySelectorAll('#branchTabs button').forEach(btn=>{
    btn.onclick = ()=>{
      container.querySelectorAll('#branchTabs button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      this.renderBranchView(branchKey, btn.dataset.view);
    };
  });
  this.renderBranchView(branchKey, 'branch-home');
},

  renderBranchView(branchKey, view){
    const el = document.getElementById('branchView');
    if(!el) return;
    const dataKey = branchKey;

    if(view === 'branch-home'){
      el.innerHTML = `
        <div class="features-grid">
          <div class="feature-card"><i class="fas fa-table-cells-large"></i><h3>مطابقة الأصناف</h3><p>رفع ملفين ومطابقة الأصناف والأسعار</p></div>
          ${branchKey === 'taiba' ? '' : `
          <div class="feature-card"><i class="fas fa-people-arrows"></i><h3>فرق الجملة</h3><p>ربط 3 ملفات وحساب فرق الجملة</p></div>
          <div class="feature-card"><i class="fas fa-receipt"></i><h3>فرق الفاكسات</h3><p>حساب الفروق بين ملفي الفاكسات</p></div>
          <div class="feature-card"><i class="fas fa-filter"></i><h3>مصفر الفاكسات</h3><p>حساب المطلوب والمصفر والفاكسات</p></div>
          <div class="feature-card"><i class="fas fa-layer-group"></i><h3>المصفر العام</h3><p>حساب المصفر العام للفرع</p></div>
          <div class="feature-card"><i class="fas fa-boxes-packing"></i><h3>أوفر استوك</h3><p>تحليل ذكي للأوفر استوك</p></div>
          <div class="feature-card"><i class="fas fa-link"></i><h3>مطابق طيبة كير</h3><p>مطابقة وسحب طيبة كير</p></div>`}
        </div>`;
      return;
    }
      /* ============================================================
   /* 1) مطابقة الأصناف — وضعان */
if(view === 'items-match'){
  el.innerHTML = `
    <div class="card">
      <h3><i class="fas fa-table-cells-large"></i> مطابقة الأصناف</h3>
      <div class="sub-tabs" id="matchModeTabs" style="margin-bottom:15px">
        <button class="active" data-mode="all-stores"><i class="fas fa-warehouse"></i> رفع جميع المخازن</button>
        <button data-mode="one-store"><i class="fas fa-link"></i> ربط المجمع</button>
        <button data-mode="discount-diff"><i class="fas fa-percent"></i> فرق الخصومات</button>
        <button data-mode="min-stock"><i class="fas fa-boxes-stacked"></i> الحد الأدنى</button>
        <button data-mode="top-discount"><i class="fas fa-trophy"></i> خصم أعلى</button>
        <button data-mode="orders-zero"><i class="fas fa-eraser"></i> مصفر الطلبات</button>
        <button data-mode="items-diff"><i class="fas fa-code-compare"></i> فرق الأصناف</button>
      </div>
      <div id="matchContent"></div>
    </div>`;

  const content = document.getElementById('matchContent');
  let currentMode = 'all-stores';
  let currentRows = [];
  let allStoresFiles = [];
  let modeListenersAttached = false;

  const attachModeListeners = ()=>{
    if(modeListenersAttached) return;
    modeListenersAttached = true;
    document.querySelectorAll('#matchModeTabs button').forEach(btn=>{
      btn.onclick = ()=>{
        document.querySelectorAll('#matchModeTabs button').forEach(x=>x.classList.remove('active'));
        btn.classList.add('active');
        currentMode = btn.dataset.mode;
        currentRows = [];
        renderMode();
      };
    });
  };
  attachModeListeners();

  const renderMode = ()=>{
    if(currentMode === 'all-stores') renderAllStoresMode();
    else if(currentMode === 'one-store') renderOneStoreMode();
    else if(currentMode === 'discount-diff') renderDiscountDiffMode();
    else if(currentMode === 'min-stock') renderMinStockMode();
    else if(currentMode === 'top-discount') renderTopDiscountMode();
    else if(currentMode === 'orders-zero') renderOrdersZeroMode();   // ← مصفر الطلبات
    else if(currentMode === 'items-diff') renderItemsDiffMode(); 
  };

  /* ============ وضع 1: رفع جميع المخازن ============ */
  const renderAllStoresMode = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-warehouse"></i> رفع جميع المخازن (50+ ملف)</h3>
        <p style="color:var(--muted);margin-bottom:15px">
          <i class="fas fa-info-circle"></i> ارفع كل ملفات المخازن دفعة واحدة (كل ملف = مخزن). كل ملف يجب أن يحتوي على 3 أعمدة: الصنف، السعر، الخصم
        </p>
        <div class="upload-zone" id="zoneAllStores" style="padding:40px">
          <i class="fas fa-cloud-arrow-up" style="font-size:60px;color:var(--primary)"></i>
          <p style="font-size:16px;font-weight:600;color:var(--primary);margin-top:10px">اضغط لاختيار ملفات المخازن</p>
          <p style="color:var(--muted)">يمكنك اختيار أكثر من 50 ملف دفعة واحدة</p>
          <input type="file" accept=".xlsx,.xls,.csv" multiple>
          <div class="file-name"></div>
          <div class="file-info"></div>
          <div class="file-error"></div>
        </div>
        <div class="action-row">
          <button class="btn-primary" id="btnRunAllStores"><i class="fas fa-play"></i> مطابقة جميع المخازن</button>
          <button class="btn-ghost" id="btnClearAllStores"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <input type="text" id="searchAllStores" placeholder="🔍 بحث بالصنف أو المخزن...">
          <select id="sortAllStores">
            <option value="desc"> أعلى خصم (تنازلي)</option>
            <option value="asc"> أعلى خصم (تصاعدي)</option>
            <option value="all">بدون ترتيب</option>
          </select>
          <select id="filterRepeat">
            <option value="all">كل التكرارات</option>
            <option value="1">مخزن واحد</option>
            <option value="2">مخزنين</option>
            <option value="3+">3 مخازن فأكثر</option>
          </select>
          <button class="btn-primary" id="btnExportAllStores" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div id="allStoresResults"></div>
      </div>`;

    // إعداد الرفع المتعدد
    const zone = document.getElementById('zoneAllStores');
    const input = zone.querySelector('input[type=file]');
    zone.onclick = (e)=>{ if(!e.target.closest('input')) input.click(); };
    input.onchange = ()=>{
      allStoresFiles = Array.from(input.files);
      const nameEl = zone.querySelector('.file-name');
      const infoEl = zone.querySelector('.file-info');
      if(nameEl) nameEl.innerHTML = `<i class="fas fa-check-circle"></i> تم اختيار ${allStoresFiles.length} ملف`;
      if(infoEl) infoEl.textContent = allStoresFiles.slice(0, 5).map(f=>f.name).join(' | ') + (allStoresFiles.length > 5 ? ' ...' : '');
      showToast(`تم اختيار ${allStoresFiles.length} ملف`,'success');
    };

    let allStoresData = [];
    const render = ()=>{
      const q = normalize(document.getElementById('searchAllStores').value);
      const sort = document.getElementById('sortAllStores').value;
      const repeatFilter = document.getElementById('filterRepeat').value;

      let rows = allStoresData.filter(r =>
        !q || normalize(r.name).includes(q) || normalize(r.stores).includes(q)
      );

      if(repeatFilter === '1') rows = rows.filter(r=>r.repeat === 1);
      else if(repeatFilter === '2') rows = rows.filter(r=>r.repeat === 2);
      else if(repeatFilter === '3+') rows = rows.filter(r=>r.repeat >= 3);

      if(sort === 'desc') rows = [...rows].sort((a,b)=>b.maxDiscount - a.maxDiscount);
      else if(sort === 'asc') rows = [...rows].sort((a,b)=>a.maxDiscount - b.maxDiscount);

      const total = allStoresData.length;
      const multiStore = allStoresData.filter(r=>r.repeat > 1).length;
      const maxDiscountOverall = allStoresData.length ? Math.max(...allStoresData.map(r=>r.maxDiscount)) : 0;

      if(!rows.length){
        document.getElementById('allStoresResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>${total ? 'لا توجد نتائج' : 'ارفع ملفات المخازن واضغط "مطابقة جميع المخازن"'}</p>
          </div>`;
        return;
      }

      let tableRows = '';
      rows.forEach((r,i)=>{
        tableRows += `<tr>
          <td>${i+1}</td>
          <td>${r.name}</td>
          <td>${r.price ?? '—'}</td>
          <td>${r.discount}</td>
          <td style="max-width:300px;white-space:normal;font-size:12px">${r.stores}</td>
          <td style="max-width:250px;white-space:normal;font-size:12px">${r.discounts}</td>
          <td><span class="badge-match" style="background:${r.repeat > 1 ? '#dbeafe' : '#f0fdfa'};color:${r.repeat > 1 ? '#1e40af' : '#0f766e'}">${r.repeat}</span></td>
          <td><b style="color:#166534">${r.maxDiscount}</b><br><small style="color:var(--muted)">${r.maxDiscountStore}</small></td>
        </tr>`;
      });

      document.getElementById('allStoresResults').innerHTML = `
        <div class="stats-grid" style="margin:15px 0">
          <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">أصناف فريدة</div></div>
          <div class="stat-card"><i class="fas fa-copy" style="color:var(--primary)"></i><div class="stat-num" style="color:var(--primary)">${multiStore}</div><div class="stat-label">في أكثر من مخزن</div></div>
          <div class="stat-card"><i class="fas fa-trophy" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${maxDiscountOverall}</div><div class="stat-label">أعلى خصم عام</div></div>
        </div>
        <div style="margin:10px 0;color:var(--muted);font-size:13px">
          <i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف
        </div>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table>
            <thead><tr>
              <th>#</th><th>الصنف</th><th>السعر</th><th>الخصم</th>
              <th>المخازن</th><th>الخصومات</th><th>التكرار</th><th>أعلى خصم (المخزن)</th>
            </tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>`;
    };

    document.getElementById('searchAllStores').oninput = render;
    document.getElementById('sortAllStores').onchange = render;
    document.getElementById('filterRepeat').onchange = render;

    document.getElementById('btnRunAllStores').onclick = async ()=>{
      const btn = document.getElementById('btnRunAllStores');
      if(!allStoresFiles.length){ showToast(' ارفع ملفات المخازن أولاً','error'); return; }
      setLoading(btn, true);
      try{
        const res = await Matching.runItemsMatchAllStores(allStoresFiles);
        allStoresData = res.rows;
        render();
        showToast(`تم مطابقة ${res.total} صنف من ${res.storesCount} مخزن`,'success');
      }catch(err){
        showToast(err.message || 'حدث خطأ','error');
      }
      setLoading(btn, false);
    };

    document.getElementById('btnClearAllStores').onclick = async ()=>{
      if(await confirmModal('حذف','حذف كل البيانات؟')){
        allStoresData = [];
        allStoresFiles = [];
        document.getElementById('allStoresResults').innerHTML = '';
        const zone = document.getElementById('zoneAllStores');
        const input = zone.querySelector('input[type=file]');
        if(input) input.value = '';
        const nameEl = zone.querySelector('.file-name');
        if(nameEl) nameEl.innerHTML = '';
        showToast('تم الحذف','success');
      }
    };

    document.getElementById('btnExportAllStores').onclick = ()=>{
      if(!allStoresData.length){ showToast('لا توجد بيانات','error'); return; }
      const out = allStoresData.map(r=>({
        'الصنف': r.name,
        'السعر': r.price,
        'الخصم': r.discount,
        'المخازن': r.stores,
        'الخصومات': r.discounts,
        'التكرار': r.repeat,
        'أعلى خصم': r.maxDiscount,
        'مخزن أعلى خصم': r.maxDiscountStore
      }));
      Excel.download(out, 'مطابقة_جميع_المخازن.xlsx', 'جميع المخازن');
    };

    render();
  };

/* ============ وضع 2: ربط المجمع ============ */
const renderOneStoreMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-link"></i> ربط المجمع</h3>
      <p style="color:var(--muted);margin-bottom:15px">
        <i class="fas fa-info-circle"></i> ارفع ملف المجمع + ملف الطلبات (اختياري) + 50+ ملف فاكسات
      </p>
      ${this.uploadZone('zoneCollector','الملف 1: المجمع (الكود، الصنف، السعر، ك مخزون، ك صافي بيع)', null, 'fa-layer-group')}
      ${this.uploadZone('zoneOrders','الملف 2: الطلبات (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-up-from-line')}
      
      <div class="upload-zone" id="zoneFaxFiles" style="padding:40px">
        <i class="fas fa-file-invoice" style="font-size:60px;color:var(--primary)"></i>
        <p style="font-size:16px;font-weight:600;color:var(--primary);margin-top:10px">الملفات 3+: الفاكسات (الصنف، السعر، الخصم) — 50+ ملف</p>
        <p style="color:var(--muted)">اضغط لاختيار كل ملفات الفاكسات دفعة واحدة (اسم الملف = اسم المخزن)</p>
        <input type="file" accept=".xlsx,.xls,.csv" multiple>
        <div class="file-name"></div>
        <div class="file-info"></div>
      </div>
      
      <div class="action-row">
        <button class="btn-primary" id="btnRunCombine"><i class="fas fa-link"></i> ربط الملفات</button>
        <button class="btn-ghost" id="btnClearCombine"><i class="fas fa-trash-can"></i> حذف البيانات</button>
      </div>
      <div class="toolbar">
        <input type="text" id="searchCombine" placeholder="🔍 بحث بالصنف أو الكود...">
        <select id="sortCombine">
          <option value="desc"> المطلوب (تنازلي)</option>
          <option value="asc"> المطلوب (تصاعدي)</option>
          <option value="all">بدون ترتيب</option>
        </select>
        <select id="filterRepeatCombine">
          <option value="all">كل التكرارات</option>
          <option value="0">غير موجود في الفاكسات</option>
          <option value="1">مخزن واحد</option>
          <option value="2">مخزنين</option>
          <option value="3+">3 مخازن فأكثر</option>
        </select>
        <button class="btn-primary" id="btnExportCombine" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>
      <div id="combineResults"></div>
    </div>`;

  this.wireUploadZones(['zoneCollector','zoneOrders']);
  let faxFiles = [];

  // إعداد رفع الفاكسات المتعدد
  const zoneFax = document.getElementById('zoneFaxFiles');
  const inputFax = zoneFax.querySelector('input[type=file]');
  zoneFax.onclick = (e)=>{ if(!e.target.closest('input')) inputFax.click(); };
  inputFax.onchange = ()=>{
    faxFiles = Array.from(inputFax.files);
    const nameEl = zoneFax.querySelector('.file-name');
    const infoEl = zoneFax.querySelector('.file-info');
    if(nameEl) nameEl.innerHTML = `<i class="fas fa-check-circle"></i> تم اختيار ${faxFiles.length} ملف فاكسات`;
    if(infoEl) infoEl.textContent = faxFiles.slice(0, 5).map(f=>f.name).join(' | ') + (faxFiles.length > 5 ? ' ...' : '');
    showToast(`تم اختيار ${faxFiles.length} ملف`,'success');
  };

  let combineData = [];
  let currentPage = 1;
  const rowsPerPage = 100;

  const render = ()=>{
    const q = normalize(document.getElementById('searchCombine').value);
    const sort = document.getElementById('sortCombine').value;
    const repeatFilter = document.getElementById('filterRepeatCombine').value;

    let rows = combineData.filter(r =>
      !q || normalize(r.name).includes(q) || normalize(r.code).includes(q)
    );

    if(repeatFilter === '0') rows = rows.filter(r=>r.repeat === 0);
    else if(repeatFilter === '1') rows = rows.filter(r=>r.repeat === 1);
    else if(repeatFilter === '2') rows = rows.filter(r=>r.repeat === 2);
    else if(repeatFilter === '3+') rows = rows.filter(r=>r.repeat >= 3);

    if(sort === 'desc') rows = [...rows].sort((a,b)=>b.required - a.required);
    else if(sort === 'asc') rows = [...rows].sort((a,b)=>a.required - b.required);

    const total = combineData.length;
    const matchedFax = combineData.filter(r=>r.faxMatchType !== 'none').length;
    const multiStore = combineData.filter(r=>r.repeat > 1).length;
    const positiveRequired = combineData.filter(r=>r.required > 0).length;

    if(!rows.length){
      document.getElementById('combineResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${total ? 'لا توجد نتائج' : 'ارفع ملف المجمع + الطلبات + الفاكسات واضغط "ربط الملفات"'}</p>
        </div>`;
      return;
    }

    const totalPages = Math.ceil(rows.length / rowsPerPage);
    if(currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * rowsPerPage;
    const pageRows = rows.slice(startIdx, startIdx + rowsPerPage);

    let tableRows = '';
    pageRows.forEach((r, i)=>{
      const realIdx = startIdx + i + 1;
      
      const requiredClass = r.required > 0 ? 'badge-miss' : (r.required < 0 ? 'badge-match' : '');
      const faxBadge = r.faxMatchType !== 'none' 
        ? `<span class="badge-match" style="font-size:11px"><i class="fas fa-check"></i></span>`
        : `<span class="badge-miss" style="font-size:11px"><i class="fas fa-times"></i></span>`;

      tableRows += `<tr>
        <td>${realIdx}</td>
        <td>${r.code || ''}</td>
        <td>${r.name || ''}</td>
        <td>${r.price ?? ''}</td>
        <td>${r.stock ?? 0}</td>
        <td>${r.netSale ?? 0}</td>
        <td>${r.orders ?? 0}</td>
        <td>${r.totalQty ?? 0}</td>
        <td><span class="${requiredClass}" style="min-width:60px;display:inline-flex;justify-content:center">${r.required}</span></td>
        <td>${faxBadge}</td>
        <td>${r.faxDiscount ?? '—'}</td>
        <td style="font-size:11px;color:var(--muted);max-width:120px;white-space:normal">${r.faxName || '—'}</td>
        <td>${r.faxPrice ?? '—'}</td>
        <td><b style="color:#166534">${r.maxDiscount}</b></td>
        <td style="max-width:250px;white-space:normal;font-size:11px">${r.stores}</td>
        <td style="max-width:200px;white-space:normal;font-size:11px">${r.discounts}</td>
        <td><span class="badge-match" style="background:${r.repeat>1?'#dbeafe':'#f0fdfa'};color:${r.repeat>1?'#1e40af':'#0f766e'}">${r.repeat}</span></td>
      </tr>`;
    });

    document.getElementById('combineResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي الأصناف</div></div>
        <div class="stat-card"><i class="fas fa-link" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${matchedFax}</div><div class="stat-label">مرتبط بالفاكسات</div></div>
        <div class="stat-card"><i class="fas fa-copy" style="color:var(--primary)"></i><div class="stat-num" style="color:var(--primary)">${multiStore}</div><div class="stat-label">في أكثر من مخزن</div></div>
        <div class="stat-card"><i class="fas fa-triangle-exclamation" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${positiveRequired}</div><div class="stat-label">المطلوب > 0</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px">
        <i class="fas fa-info-circle"></i> يُعرض ${pageRows.length} من ${rows.length} صف (صفحة ${currentPage} من ${totalPages})
      </div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead>
            <tr>
              <th>#</th><th>الكود</th><th>الصنف</th><th>السعر</th>
              <th>ك مخزون</th><th>ك صافي بيع</th><th>ك الطلبات</th><th>اجمالي الكمية</th>
              <th>المطلوب</th><th>✓</th><th>خصم الفاكسات</th><th>صنف الفاكسات</th><th>سعر الفاكسات</th>
              <th>أعلى خصم</th><th>المخازن</th><th>الخصومات</th><th>التكرار</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
      <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-top:15px;flex-wrap:wrap">
        <button class="btn-ghost" style="width:auto;padding:8px 16px;margin:0" id="btnPrevCombine" ${currentPage===1?'disabled':''}>
          <i class="fas fa-chevron-right"></i> السابق
        </button>
        <span style="padding:8px 16px;background:#f1f5f9;border-radius:8px;font-weight:600">
          صفحة ${currentPage} من ${totalPages}
        </span>
        <button class="btn-ghost" style="width:auto;padding:8px 16px;margin:0" id="btnNextCombine" ${currentPage===totalPages?'disabled':''}>
          التالي <i class="fas fa-chevron-left"></i>
        </button>
      </div>`;

    const prevBtn = document.getElementById('btnPrevCombine');
    const nextBtn = document.getElementById('btnNextCombine');
    if(prevBtn) prevBtn.onclick = ()=>{ if(currentPage>1){ currentPage--; render(); } };
    if(nextBtn) nextBtn.onclick = ()=>{ if(currentPage<totalPages){ currentPage++; render(); } };
  };

  document.getElementById('searchCombine').oninput = ()=>{ currentPage = 1; render(); };
  document.getElementById('sortCombine').onchange = ()=>{ currentPage = 1; render(); };
  document.getElementById('filterRepeatCombine').onchange = ()=>{ currentPage = 1; render(); };

  document.getElementById('btnRunCombine').onclick = async ()=>{
    const btn = document.getElementById('btnRunCombine');
    const zCol = document.getElementById('zoneCollector');
    const zOrd = document.getElementById('zoneOrders');
    
    if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!faxFiles.length){ showToast('❌ ارفع ملف فاكسات واحد على الأقل','error'); return; }
    
    setLoading(btn, true);
    try{
      const res = await Matching.runCombineMatch(zCol._file, zOrd._file, faxFiles);
      combineData = res.rows;
      currentPage = 1;
      render();
      showToast(`تم ربط ${res.total} صنف مع ${res.storesCount} مخزن`, 'success');
    }catch(err){
      console.error('❌ خطأ:', err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearCombine').onclick = async ()=>{
    if(await confirmModal('حذف','حذف كل البيانات؟')){
      combineData = [];
      faxFiles = [];
      currentPage = 1;
      document.getElementById('combineResults').innerHTML = '';
      Excel.resetAllZones();
      // إعادة تعيين صندوق الفاكسات
      const zone = document.getElementById('zoneFaxFiles');
      const input = zone.querySelector('input[type=file]');
      if(input) input.value = '';
      const nameEl = zone.querySelector('.file-name');
      const infoEl = zone.querySelector('.file-info');
      if(nameEl) nameEl.innerHTML = '';
      if(infoEl) infoEl.innerHTML = '';
      showToast('تم الحذف','success');
    }
  };

  document.getElementById('btnExportCombine').onclick = ()=>{
    if(!combineData.length){ showToast('لا توجد بيانات','error'); return; }
    const out = combineData.map(r=>({
      'الكود': r.code,
      'الصنف': r.name,
      'السعر': r.price,
      'ك مخزون': r.stock,
      'ك صافي بيع': r.netSale,
      'ك الطلبات': r.orders,
      'اجمالي الكمية': r.totalQty,
      'المطلوب': r.required,
      'خصم الفاكسات': r.faxDiscount ?? '—',
      'صنف الفاكسات': r.faxName || '—',
      'سعر الفاكسات': r.faxPrice ?? '—',
      'أعلى خصم': r.maxDiscount,
      'المخازن': r.stores,
      'الخصومات': r.discounts,
      'التكرار': r.repeat
    }));
    Excel.download(out, 'ربط_المجمع.xlsx', 'ربط المجمع');
  };

  render();
};

  renderMode();


  /* ============ وضع 3: فرق الخصومات ============ */
const renderDiscountDiffMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-percent"></i> فرق الخصومات</h3>
      <p style="color:var(--muted);margin-bottom:15px">
        <i class="fas fa-info-circle"></i> ارفع ملفين — كل ملف 4 أعمدة: [الصنف، المورد، الكاتب، الخصم]
      </p>

      ${this.uploadZone('zoneDDBranch','الملف 1: الفرع (الصنف، المورد، الكاتب، الخصم)', null, 'fa-store')}
      ${this.uploadZone('zoneDDRef',   'الملف 2: المرجع (الصنف، المورد، الكاتب، الخصم)', null, 'fa-database')}

      <div class="action-row">
        <button class="btn-primary" id="btnRunDD"><i class="fas fa-play"></i> فرق الخصومات</button>
        <button class="btn-ghost" id="btnClearDD"><i class="fas fa-trash-can"></i> حذف البيانات</button>
      </div>

      <div class="toolbar">
        <input type="text" id="searchDD" placeholder="🔍 بحث بالصنف أو المورد أو الكاتب...">
        <select id="filterDD">
          <option value="desc">⬇️ الفرق (الأكبر → الأصغر)</option>
          <option value="asc">⬆️ الفرق (الأصغر → الأكبر)</option>
          <option value="all">📋 الكل (بدون ترتيب)</option>
        </select>
        <button class="btn-primary" id="exportDD" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>

      <div id="ddResults"></div>
    </div>`;

  this.wireUploadZones(['zoneDDBranch','zoneDDRef']);
  let baseRows = [];

  const render = ()=>{
    const q = normalize(document.getElementById('searchDD').value);
    const sort = document.getElementById('filterDD').value;

    let rows = baseRows.filter(r =>
      !q || normalize(r.branchName).includes(q) ||
      normalize(r.branchSupplier).includes(q) ||
      normalize(r.branchWriter).includes(q) ||
      normalize(r.refName).includes(q) ||
      normalize(r.refSupplier).includes(q) ||
      normalize(r.refWriter).includes(q)
    );

    if(sort === 'desc')      rows = [...rows].sort((a,b)=> (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
    else if(sort === 'asc')  rows = [...rows].sort((a,b)=> (a.diff ?? Infinity) - (b.diff ?? Infinity));

    const total = baseRows.length;
    const matched = baseRows.filter(r=>r.matched).length;
    const unmatched = total - matched;
    const positive = baseRows.filter(r=>r.diff != null && r.diff > 0).length;
    const negative = baseRows.filter(r=>r.diff != null && r.diff < 0).length;

    if(!rows.length){
      document.getElementById('ddResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${baseRows.length ? 'لا توجد نتائج' : 'ارفع الملفين واضغط "فرق الخصومات"'}</p>
        </div>`;
      return;
    }

    let tableRows = '';
    rows.forEach((r,i)=>{
      let diffVal = '_____', diffClass = '', diffIcon = 'fa-minus';
      if(r.diff != null){
        diffVal = r.diff;
        if(r.diff > 0){ diffClass = 'badge-match'; diffIcon = 'fa-arrow-trend-up'; }
        else if(r.diff < 0){ diffClass = 'badge-miss'; diffIcon = 'fa-arrow-trend-down'; }
        else { diffIcon = 'fa-equals'; }
      }

      tableRows += `<tr>
        <td>${i+1}</td>
        <td>${r.branchName || ''}</td>
        <td>${r.branchSupplier || '—'}</td>
        <td>${r.branchWriter || '—'}</td>
        <td>${r.branchDiscount ?? 0}</td>
        <td>${r.refDiscount != null ? r.refDiscount : '_____'}</td>
        <td><span class="${diffClass}" style="min-width:80px;justify-content:center;display:inline-flex;align-items:center;gap:4px"><i class="fas ${diffIcon}"></i> ${diffVal}</span></td>
        <td>${r.refName || '_____'}</td>
        <td>${r.refSupplier || '_____'}</td>
        <td>${r.refWriter || '_____'}</td>
      </tr>`;
    });

    document.getElementById('ddResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
        <div class="stat-card"><i class="fas fa-circle-check" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${matched}</div><div class="stat-label">مطابق</div></div>
        <div class="stat-card"><i class="fas fa-circle-xmark" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${unmatched}</div><div class="stat-label">غير موجود</div></div>
        <div class="stat-card"><i class="fas fa-arrow-trend-up" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${positive}</div><div class="stat-label">فرق موجب</div></div>
        <div class="stat-card"><i class="fas fa-arrow-trend-down" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${negative}</div><div class="stat-label">فرق سالب</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead><tr>
            <th>#</th>
            <th>صنف الفرع</th>
            <th>مورد الفرع</th>
            <th>كاتب الفرع</th>
            <th>خصم الفرع</th>
            <th>الخصم</th>
            <th>الفرق</th>
            <th>الصنف</th>
            <th>المورد</th>
            <th>الكاتب</th>
          </tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>`;
  };

  document.getElementById('searchDD').oninput = render;
  document.getElementById('filterDD').onchange = render;

  document.getElementById('btnRunDD').onclick = async ()=>{
    if(!this._check('upload_files')) return;
    const btn = document.getElementById('btnRunDD');
    const z1 = document.getElementById('zoneDDBranch');
    const z2 = document.getElementById('zoneDDRef');

    if(!z1._file){ showToast('❌ ملف الفرع غير صالح','error'); z1.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!z2._file){ showToast('❌ الملف المرجعي غير صالح','error'); z2.scrollIntoView({behavior:'smooth',block:'center'}); return; }

    setLoading(btn, true);
    try{
      const res = await Matching.runDiscountDiff(z1._file, z2._file);
      baseRows = res.rows;
      Permissions.log('discount_diff', {system: 'items_match', total: res.total});
      render();
      showToast(`تم حساب فرق الخصومات: ${res.total} صنف (مطابق ${res.matched})`, 'success');
    }catch(err){
      console.error('❌ خطأ:', err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearDD').onclick = async ()=>{
    if(!this._check('clear_data')) return;
    if(await confirmModal('حذف','حذف بيانات فرق الخصومات؟')){
      baseRows = [];
      document.getElementById('ddResults').innerHTML = '';
      Excel.resetAllZones();
      showToast('تم الحذف','success');
    }
  };

  document.getElementById('exportDD').onclick = ()=>{
    if(!this._check('export_excel')) return;
    if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }

    const sort = document.getElementById('filterDD').value;
    let rows = [...baseRows];
    if(sort === 'desc')      rows.sort((a,b)=> (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
    else if(sort === 'asc')  rows.sort((a,b)=> (a.diff ?? Infinity) - (b.diff ?? Infinity));

    const out = rows.map(r=>({
      'صنف الفرع': r.branchName || '',
      'مورد الفرع': r.branchSupplier || '',
      'كاتب الفرع': r.branchWriter || '',
      'خصم الفرع': r.branchDiscount ?? '',
      'الخصم': r.refDiscount != null ? r.refDiscount : '_____',
      'الفرق': r.diff != null ? r.diff : '_____',
      'الصنف': r.refName || '_____',
      'المورد': r.refSupplier || '_____',
      'الكاتب': r.refWriter || '_____'
    }));

    Excel.download(out, 'فرق_الخصومات.xlsx', 'فرق الخصومات');
  };

  render();
};


/* ============ وضع 4: الحد الأدنى ============ */
const renderMinStockMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-boxes-stacked"></i> الحد الأدنى للمخزون</h3>
      <p style="color:var(--muted);margin-bottom:15px">
        <i class="fas fa-info-circle"></i> ارفع ملف Excel (4 أعمدة: الكود، الصنف، ك مخزون، ك بيع)
      </p>

      ${this.uploadZone('zoneMSFile','ملف الحد الأدنى (الكود، الصنف، ك مخزون، ك بيع)', null, 'fa-file-excel')}

      <!-- ✅ مربعان للمدد -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:15px;margin-top:15px">
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:6px;color:#0f766e">
            <i class="fas fa-calendar-days"></i> مدة البيع المرفوعة (أيام)
          </label>
          <input type="number" id="msSaleDays" placeholder="مثال: 30" min="1" step="1"
            style="width:100%;padding:10px;border:2px solid #e2e8f0;border-radius:10px" value="30">
          <small style="color:#64748b;font-size:11px">المدة التي تم فيها حساب ك بيع</small>
        </div>
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:6px;color:#f59e0b">
            <i class="fas fa-hourglass-half"></i> مدة الحد الأدنى المطلوبة (أيام)
          </label>
          <input type="number" id="msMinDays" placeholder="مثال: 7" min="1" step="1"
            style="width:100%;padding:10px;border:2px solid #e2e8f0;border-radius:10px" value="7">
          <small style="color:#64748b;font-size:11px">عدد أيام التغطية المطلوبة</small>
        </div>
      </div>

      <div class="action-row" style="margin-top:15px">
        <button class="btn-primary" id="btnRunMS"><i class="fas fa-calculator"></i> الحد الأدنى</button>
        <button class="btn-ghost" id="btnClearMS"><i class="fas fa-trash-can"></i> حذف البيانات</button>
      </div>

      <div class="toolbar">
        <input type="text" id="searchMS" placeholder="🔍 بحث بالصنف أو الكود...">
        <select id="filterMS">
          <option value="all">كل التحليلات</option>
          <option value="يحتاج طلب">يحتاج طلب</option>
          <option value="وصل للحد الأدنى">وصل للحد الأدنى</option>
          <option value="متوفر">متوفر</option>
        </select>
        <button class="btn-primary" id="exportMS" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>

      <div id="msResults"></div>
    </div>`;

  this.wireUploadZones(['zoneMSFile']);
  let baseRows = [];

  const render = ()=>{
    const q = normalize(document.getElementById('searchMS').value);
    const filter = document.getElementById('filterMS').value;

    let rows = baseRows.filter(r =>
      !q || normalize(r.code).includes(q) || normalize(r.name).includes(q)
    );

    if(filter !== 'all') rows = rows.filter(r => r.analysis === filter);

    const total = baseRows.length;
    const needOrder = baseRows.filter(r=>r.analysis === 'يحتاج طلب').length;
    const atLimit   = baseRows.filter(r=>r.analysis === 'وصل للحد الأدنى').length;
    const available = baseRows.filter(r=>r.analysis === 'متوفر').length;

    if(!rows.length){
      document.getElementById('msResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${baseRows.length ? 'لا توجد نتائج' : 'ارفع الملف وأدخل المدد واضغط "الحد الأدنى"'}</p>
        </div>`;
      return;
    }

    let tableRows = '';
    rows.forEach((r,i)=>{
      let analysisClass = '';
      if(r.analysis === 'يحتاج طلب') analysisClass = 'badge-miss';
      else if(r.analysis === 'وصل للحد الأدنى') analysisClass = 'badge-warn';
      else if(r.analysis === 'متوفر') analysisClass = 'badge-match';

      const reachVal = (r.reachQty !== undefined && r.reachQty !== null) ? r.reachQty : Math.max(0, (r.minStock || 0) - (r.stock || 0));
      const reachColor = reachVal > 0 ? '#dc2626' : '#16a34a';

      tableRows += `<tr>
        <td>${i+1}</td>
        <td>${r.code || ''}</td>
        <td>${r.name || ''}</td>
        <td>${r.stock ?? 0}</td>
        <td>${r.sale ?? 0}</td>
        <td>${r.dailyAvg ?? 0}</td>
        <td>${r.minStock ?? 0}</td>
        <td><b style="color:${reachColor}">${reachVal}</b></td>
        <td><span class="${analysisClass}" style="min-width:100px;justify-content:center;display:inline-flex;align-items:center;gap:4px">${r.analysis}</span></td>
      </tr>`;
    });

    document.getElementById('msResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
        <div class="stat-card"><i class="fas fa-circle-exclamation" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${needOrder}</div><div class="stat-label">يحتاج طلب</div></div>
        <div class="stat-card"><i class="fas fa-triangle-exclamation" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${atLimit}</div><div class="stat-label">وصل للحد الأدنى</div></div>
        <div class="stat-card"><i class="fas fa-circle-check" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${available}</div><div class="stat-label">متوفر</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead><tr>
            <th>#</th>
            <th>الكود</th>
            <th>الصنف</th>
            <th>ك مخزون</th>
            <th>ك بيع</th>
            <th>متوسط البيع اليومي</th>
            <th>الحد الأدنى</th>
            <th>الوصول للكمية</th>
            <th>التحليل</th>
          </tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>`;
  };

  document.getElementById('searchMS').oninput = render;
  document.getElementById('filterMS').onchange = render;

  document.getElementById('btnRunMS').onclick = async ()=>{
    if(!this._check('upload_files')) return;
    const btn = document.getElementById('btnRunMS');
    const z = document.getElementById('zoneMSFile');
    const saleDays = Number(document.getElementById('msSaleDays').value);
    const minDays  = Number(document.getElementById('msMinDays').value);

    if(!z._file){ showToast('❌ ارفع ملف الحد الأدنى','error'); z.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!saleDays || saleDays <= 0){ showToast('❌ أدخل مدة البيع','error'); return; }
    if(!minDays  || minDays  <= 0){ showToast('❌ أدخل مدة الحد الأدنى','error'); return; }

    setLoading(btn, true);
    try{
      const res = await Matching.runMinStock(z._file, saleDays, minDays);
      baseRows = res.rows;
      console.log('🔍 أول صف:', baseRows[0]);
      Permissions.log('min_stock', {system: 'items_match', total: res.total, saleDays, minDays});
      render();
      showToast(`تم الحساب: ${res.total} صنف (بيع ${saleDays} يوم / حد أدنى ${minDays} يوم)`, 'success');
    }catch(err){
      console.error('❌ خطأ:', err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearMS').onclick = async ()=>{
    if(!this._check('clear_data')) return;
    if(await confirmModal('حذف','حذف بيانات الحد الأدنى؟')){
      baseRows = [];
      document.getElementById('msResults').innerHTML = '';
      document.getElementById('msSaleDays').value = 30;
      document.getElementById('msMinDays').value = 7;
      Excel.resetAllZones();
      showToast('تم الحذف','success');
    }
  };

  document.getElementById('exportMS').onclick = ()=>{
    if(!this._check('export_excel')) return;
    if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }

    const q = normalize(document.getElementById('searchMS').value);
    const filter = document.getElementById('filterMS').value;
    let rows = baseRows.filter(r =>
      !q || normalize(r.code).includes(q) || normalize(r.name).includes(q)
    );
    if(filter !== 'all') rows = rows.filter(r => r.analysis === filter);

    const out = rows.map(r=>({
      'الكود': r.code || '',
      'الصنف': r.name || '',
      'ك مخزون': r.stock ?? 0,
      'ك بيع': r.sale ?? 0,
      'متوسط البيع اليومي': r.dailyAvg ?? 0,
      'الحد الأدنى': r.minStock ?? 0,
      'الوصول للكمية': r.reachQty ?? 0,
      'التحليل': r.analysis || ''
    }));

    Excel.download(out, 'الحد_الأدنى.xlsx', 'الحد الأدنى');
  };

  render();
};


/* ============ وضع 5: خصم أعلى ============ */
const renderTopDiscountMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-trophy"></i> خصم أعلى</h3>
      <p style="color:var(--muted);margin-bottom:15px">
        <i class="fas fa-info-circle"></i> ارفع ملف المجمع + 50+ ملف فاكسات (كل ملف = مخزن)
      </p>

      ${this.uploadZone('zoneTDCol','الملف 1: المجمع (الصنف، السعر، الخصم) — إلزامي', null, 'fa-layer-group')}

      <div class="upload-zone" id="zoneTDFax" style="padding:40px">
        <i class="fas fa-file-invoice" style="font-size:60px;color:var(--primary)"></i>
        <p style="font-size:16px;font-weight:600;color:var(--primary);margin-top:10px">
          الملفات 2+: الفاكسات (الصنف، السعر، الخصم) — 50+ ملف
        </p>
        <p style="color:var(--muted)">اضغط لاختيار كل ملفات الفاكسات دفعة واحدة (اسم الملف = اسم المخزن)</p>
        <input type="file" accept=".xlsx,.xls,.csv" multiple>
        <div class="file-name"></div>
        <div class="file-info"></div>
      </div>

      <div class="action-row">
        <button class="btn-primary" id="btnRunTD"><i class="fas fa-trophy"></i> خصم أعلى</button>
        <button class="btn-ghost" id="btnClearTD"><i class="fas fa-trash-can"></i> حذف البيانات</button>
      </div>

      <div class="toolbar">
        <input type="text" id="searchTD" placeholder="🔍 بحث بالصنف أو المخزن...">
        <select id="sortTD">
          <option value="desc">⬇️ الفرق (الأكبر → الأصغر)</option>
          <option value="asc">⬆️ الفرق (الأصغر → الأكبر)</option>
          <option value="all">📋 الكل (بدون ترتيب)</option>
        </select>
        <button class="btn-primary" id="exportTD" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>

      <div id="tdResults"></div>
    </div>`;

  this.wireUploadZones(['zoneTDCol']);

  // إعداد رفع الفاكسات المتعدد
  let faxFiles = [];
  const zoneFax = document.getElementById('zoneTDFax');
  const inputFax = zoneFax.querySelector('input[type=file]');
  zoneFax.onclick = (e)=>{ if(!e.target.closest('input')) inputFax.click(); };
  inputFax.onchange = ()=>{
    faxFiles = Array.from(inputFax.files);
    const nameEl = zoneFax.querySelector('.file-name');
    const infoEl = zoneFax.querySelector('.file-info');
    if(nameEl) nameEl.innerHTML = `<i class="fas fa-check-circle"></i> تم اختيار ${faxFiles.length} ملف فاكسات`;
    if(infoEl) infoEl.textContent = faxFiles.slice(0, 5).map(f=>f.name).join(' | ') + (faxFiles.length > 5 ? ' ...' : '');
    showToast(`تم اختيار ${faxFiles.length} ملف`,'success');
  };

  let baseRows = [];

  const render = ()=>{
    const q = normalize(document.getElementById('searchTD').value);
    const sort = document.getElementById('sortTD').value;

    let rows = baseRows.filter(r =>
      !q || normalize(r.colName).includes(q) ||
      normalize(r.faxName).includes(q) ||
      normalize(r.stores).includes(q)
    );

    if(sort === 'desc')      rows = [...rows].sort((a,b)=> (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
    else if(sort === 'asc')  rows = [...rows].sort((a,b)=> (a.diff ?? Infinity) - (b.diff ?? Infinity));

    const total = baseRows.length;
    const matched = baseRows.filter(r=>r.matched).length;
    const unmatched = total - matched;
    const positive = baseRows.filter(r=>r.diff > 0).length;
    const negative = baseRows.filter(r=>r.diff < 0).length;

    if(!rows.length){
      document.getElementById('tdResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${baseRows.length ? 'لا توجد نتائج' : 'ارفع الملفات واضغط "خصم أعلى"'}</p>
        </div>`;
      return;
    }

    let tableRows = '';
    rows.forEach((r,i)=>{
      let diffClass = '', diffIcon = 'fa-equals';
      if(r.diff > 0){ diffClass = 'badge-match'; diffIcon = 'fa-arrow-trend-up'; }
      else if(r.diff < 0){ diffClass = 'badge-miss'; diffIcon = 'fa-arrow-trend-down'; }

      tableRows += `<tr>
        <td>${i+1}</td>
        <td>${r.colName || ''}</td>
        <td>${r.colPrice ?? 0}</td>
        <td>${r.colDiscount ?? 0}</td>
        <td>${r.faxName || '_____'}</td>
        <td>${r.faxPrice ?? 0}</td>
        <td>${r.faxDiscount ?? 0}</td>
        <td><span class="${diffClass}" style="min-width:80px;justify-content:center;display:inline-flex;align-items:center;gap:4px"><i class="fas ${diffIcon}"></i> ${r.diff}</span></td>
        <td style="max-width:200px;white-space:normal;font-size:12px">
          ${r.stores === 'خصم الفرع'
            ? '<span class="badge-match">خصم الفرع</span>'
            : r.stores || '—'}
        </td>
      </tr>`;
    });

    document.getElementById('tdResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
        <div class="stat-card"><i class="fas fa-circle-check" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${matched}</div><div class="stat-label">مرتبط بفاكسات</div></div>
        <div class="stat-card"><i class="fas fa-circle-xmark" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${unmatched}</div><div class="stat-label">غير موجود</div></div>
        <div class="stat-card"><i class="fas fa-arrow-trend-up" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${positive}</div><div class="stat-label">فرق موجب</div></div>
        <div class="stat-card"><i class="fas fa-arrow-trend-down" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${negative}</div><div class="stat-label">فرق سالب</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead><tr>
            <th>#</th>
            <th>صنف المجمع</th>
            <th>سعر المجمع</th>
            <th>خصم المجمع</th>
            <th>صنف الفاكس</th>
            <th>سعر الفاكس</th>
            <th>خصم الفاكس</th>
            <th>الفرق</th>
            <th>المخازن</th>
          </tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>`;
  };

  document.getElementById('searchTD').oninput = render;
  document.getElementById('sortTD').onchange = render;

  document.getElementById('btnRunTD').onclick = async ()=>{
    if(!this._check('upload_files')) return;
    const btn = document.getElementById('btnRunTD');
    const zCol = document.getElementById('zoneTDCol');

    if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!faxFiles.length){ showToast('❌ ارفع ملف فاكسات واحد على الأقل','error'); return; }

    setLoading(btn, true);
    try{
      const res = await Matching.runTopDiscount(zCol._file, faxFiles);
      baseRows = res.rows;
      Permissions.log('top_discount', {system: 'items_match', total: res.total});
      render();
      showToast(`تم حساب خصم أعلى: ${res.total} صنف من ${res.storesCount} مخزن`, 'success');
    }catch(err){
      console.error('❌ خطأ:', err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearTD').onclick = async ()=>{
    if(!this._check('clear_data')) return;
    if(await confirmModal('حذف','حذف بيانات خصم أعلى؟')){
      baseRows = [];
      faxFiles = [];
      document.getElementById('tdResults').innerHTML = '';
      Excel.resetAllZones();
      const input = zoneFax.querySelector('input[type=file]');
      if(input) input.value = '';
      const nameEl = zoneFax.querySelector('.file-name');
      const infoEl = zoneFax.querySelector('.file-info');
      if(nameEl) nameEl.innerHTML = '';
      if(infoEl) infoEl.innerHTML = '';
      showToast('تم الحذف','success');
    }
  };

  document.getElementById('exportTD').onclick = ()=>{
    if(!this._check('export_excel')) return;
    if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }

    const sort = document.getElementById('sortTD').value;
    let rows = [...baseRows];
    if(sort === 'desc')      rows.sort((a,b)=> (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
    else if(sort === 'asc')  rows.sort((a,b)=> (a.diff ?? Infinity) - (b.diff ?? Infinity));

    const out = rows.map(r=>({
      'صنف المجمع': r.colName || '',
      'سعر المجمع': r.colPrice ?? 0,
      'خصم المجمع': r.colDiscount ?? 0,
      'صنف الفاكس': r.faxName || '_____',
      'سعر الفاكس': r.faxPrice ?? 0,
      'خصم الفاكس': r.faxDiscount ?? 0,
      'الفرق': r.diff ?? 0,
      'المخازن': r.stores || '—'
    }));

    Excel.download(out, 'خصم_أعلى.xlsx', 'خصم أعلى');
  };

  render();
};

/* ============ وضع 6: مصفر الطلبات ============ */
const renderOrdersZeroMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-eraser"></i> مصفر الطلبات</h3>

      ${this.uploadZone('zoneWaridOZ','1) ملف الوارد — اختياري (الكود، الكمية، الصنف)', null, 'fa-arrow-down-to-line')}
      ${this.uploadZone('zoneOrdersOZ','2) ملف الطلبات — اختياري (الكود، الكمية، الصنف)', null, 'fa-arrow-up-from-line')}
      ${this.uploadZone('zoneCollectorOZ','3) ملف المجمع — إجباري (الكود، الصنف، ك مخزون، ك صافي بيع)', null, 'fa-layer-group')}
      ${this.uploadZone('zoneMokarrarOZ','4) ملف المكرر — إجباري (الصنف، المورد، الكاتب، الكمية، الخصم)', null, 'fa-copy')}

      <div class="action-row">
        <button class="btn-primary" id="btnRunOrdersZero"><i class="fas fa-eraser"></i> مصفر الطلبات</button>
        <button class="btn-ghost" id="btnClearOrdersZero"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        <button class="btn-primary" id="btnExportOrdersZero" style="width:auto" disabled><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>

      <div class="toolbar">
        <input type="text" id="searchOrdersZero" placeholder="🔍 بحث بالكود أو الصنف أو المورد أو الكاتب...">
        <select id="sortOrdersZero">
          <option value="required-desc"> المطلوب (تنازلي)</option>
          <option value="required-asc"> المطلوب (تصاعدي)</option>
          <option value="code"> الكود</option>
          <option value="stock"> ك مخزون</option>
          <option value="totalQty"> إجمالي الكمية</option>
          <option value="all">بدون ترتيب</option>
        </select>
        <select id="filterOrdersZero">
          <option value="all">كل الأصناف</option>
          <option value="need">تحتاج طلب (المطلوب > 0)</option>
          <option value="ok">مصفّر (المطلوب = 0)</option>
          <option value="mok">لها مكرر فقط</option>
          <option value="noMok">بدون مكرر</option>
        </select>
      </div>

      <div id="ordersZeroResults"></div>
    </div>`;

  this.wireUploadZones(['zoneWaridOZ','zoneOrdersOZ','zoneCollectorOZ','zoneMokarrarOZ']);

  let ozData = [];
  let ozPage = 1;
  const OZ_PER_PAGE = 100;

  const pick = (zoneId)=> document.getElementById(zoneId)?.querySelector('input[type=file]')?.files?.[0] || null;
  const getFiles = ()=>({
    warid:     pick('zoneWaridOZ'),
    orders:    pick('zoneOrdersOZ'),
    collector: pick('zoneCollectorOZ'),
    mokarrar:  pick('zoneMokarrarOZ')
  });

  const render = ()=>{
    const q = normalize(document.getElementById('searchOrdersZero').value);
    const sort = document.getElementById('sortOrdersZero').value;
    const flt = document.getElementById('filterOrdersZero').value;

    let rows = ozData.filter(r=>{
      if(!q) return true;
      return normalize(r.code).includes(q) ||
             normalize(r.name).includes(q) ||
             normalize(r.supplier).includes(q) ||
             normalize(r.writer).includes(q) ||
             normalize(r.mokName).includes(q);
    });

    if(flt === 'need') rows = rows.filter(r=>r.required > 0);
    else if(flt === 'ok') rows = rows.filter(r=>r.required === 0);
    else if(flt === 'mok') rows = rows.filter(r=>r.matchedMok);
    else if(flt === 'noMok') rows = rows.filter(r=>!r.matchedMok);

    if(sort === 'required-desc') rows = [...rows].sort((a,b)=>b.required - a.required);
    else if(sort === 'required-asc') rows = [...rows].sort((a,b)=>a.required - b.required);
    else if(sort === 'code') rows = [...rows].sort((a,b)=>String(a.code).localeCompare(String(b.code), 'ar'));
    else if(sort === 'stock') rows = [...rows].sort((a,b)=>b.stock - a.stock);
    else if(sort === 'totalQty') rows = [...rows].sort((a,b)=>b.totalQty - a.totalQty);

    const total = ozData.length;
    const needCount = ozData.filter(r=>r.required > 0).length;
    const zeroCount = ozData.filter(r=>r.required === 0).length;
    const mokCount = ozData.filter(r=>r.matchedMok).length;
    const totalNeed = ozData.reduce((s,r)=>s + r.required, 0);

    if(!rows.length){
      document.getElementById('ordersZeroResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${total ? 'لا توجد نتائج' : 'ارفع الملفات واضغط "مصفر الطلبات"'}</p>
        </div>`;
      return;
    }

    const totalPages = Math.ceil(rows.length / OZ_PER_PAGE);
    if(ozPage > totalPages) ozPage = totalPages;
    const startIdx = (ozPage - 1) * OZ_PER_PAGE;
    const pageRows = rows.slice(startIdx, startIdx + OZ_PER_PAGE);

    let tableRows = '';
    pageRows.forEach((r, i)=>{
      const idx = startIdx + i + 1;
      const reqCls = r.required > 0 ? 'badge-miss' : 'badge-match';
      const mokBadge = r.matchedMok
        ? `<span class="badge-match" style="font-size:11px"><i class="fas fa-check"></i></span>`
        : `<span class="badge-miss" style="font-size:11px"><i class="fas fa-times"></i></span>`;

      tableRows += `<tr>
        <td>${idx}</td>
        <td>${r.code || ''}</td>
        <td>${r.name || ''}</td>
        <td>${r.stock ?? 0}</td>
        <td>${r.waridQty ?? 0}</td>
        <td>${r.ordersQty ?? 0}</td>
        <td>${r.totalQty ?? 0}</td>
        <td>${r.netSale ?? 0}</td>
        <td><span class="${reqCls}" style="min-width:60px;display:inline-flex;justify-content:center">${r.required ?? 0}</span></td>
        <td>${mokBadge}</td>
        <td>${r.mokName || '—'}</td>
        <td>${r.supplier || '—'}</td>
        <td>${r.writer || '—'}</td>
        <td>${r.mokQty ?? 0}</td>
        <td>${r.mokDiscount ?? 0}</td>
      </tr>`;
    });

    document.getElementById('ordersZeroResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي الأصناف</div></div>
        <div class="stat-card"><i class="fas fa-triangle-exclamation" style="color:#e67e22"></i><div class="stat-num" style="color:#e67e22">${needCount}</div><div class="stat-label">تحتاج طلب</div></div>
        <div class="stat-card"><i class="fas fa-circle-check" style="color:#27ae60"></i><div class="stat-num" style="color:#27ae60">${zeroCount}</div><div class="stat-label">مصفّر</div></div>
        <div class="stat-card"><i class="fas fa-copy" style="color:#3498db"></i><div class="stat-num" style="color:#3498db">${mokCount}</div><div class="stat-label">لها مكرر</div></div>
        <div class="stat-card"><i class="fas fa-calculator" style="color:#8e44ad"></i><div class="stat-num" style="color:#8e44ad">${totalNeed}</div><div class="stat-label">إجمالي المطلوب</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px">
        <i class="fas fa-info-circle"></i> يُعرض ${pageRows.length} من ${rows.length} صف
      </div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead><tr>
            <th>#</th>
            <th>الكود</th>
            <th>صنف المجمع</th>
            <th>ك مخزون</th>
            <th>ك الوارد</th>
            <th>ك الطلبات</th>
            <th>إجمالي الكمية</th>
            <th>ك صافي البيع</th>
            <th>المطلوب</th>
            <th>مكرر</th>
            <th>صنف المكرر</th>
            <th>المورد</th>
            <th>الكاتب</th>
            <th>كمية المكرر</th>
            <th>خصم المكرر</th>
          </tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
      ${totalPages > 1 ? `
        <div style="display:flex;justify-content:center;gap:8px;margin:15px 0;flex-wrap:wrap">
          <button class="btn-ghost" onclick="window.__ozGoto(1)" ${ozPage===1?'disabled':''}>⏮</button>
          <button class="btn-ghost" onclick="window.__ozGoto(${Math.max(1,ozPage-1)})" ${ozPage===1?'disabled':''}>◀</button>
          <span style="padding:8px 14px;background:#eaf4ff;border-radius:8px;font-weight:bold">صفحة ${ozPage} من ${totalPages}</span>
          <button class="btn-ghost" onclick="window.__ozGoto(${Math.min(totalPages,ozPage+1)})" ${ozPage===totalPages?'disabled':''}>▶</button>
          <button class="btn-ghost" onclick="window.__ozGoto(${totalPages})" ${ozPage===totalPages?'disabled':''}>⏭</button>
        </div>` : ''}`;
  };

  window.__ozGoto = (p)=>{ ozPage = p; render(); };

  document.getElementById('searchOrdersZero').oninput = ()=>{ ozPage = 1; render(); };
  document.getElementById('sortOrdersZero').onchange = ()=>{ ozPage = 1; render(); };
  document.getElementById('filterOrdersZero').onchange = ()=>{ ozPage = 1; render(); };

  document.getElementById('btnRunOrdersZero').onclick = async ()=>{
    const btn = document.getElementById('btnRunOrdersZero');
    const files = getFiles();
    if(!files.collector){ showToast('❌ يجب رفع ملف المجمع (إجباري)','error'); return; }
    if(!files.mokarrar){ showToast('❌ يجب رفع ملف المكرر (إجباري)','error'); return; }

    setLoading(btn, true);
    try{
      const res = await Matching.runOrdersZero(files.warid, files.orders, files.collector, files.mokarrar);
      ozData = res.rows;
      ozPage = 1;
      render();
      document.getElementById('btnExportOrdersZero').disabled = false;
      showToast(`✅ تم تصفير الطلبات: ${res.total} صنف — مكرر مطبّق: ${res.matchedMok}`,'success');
    }catch(err){
      console.error(err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearOrdersZero').onclick = async ()=>{
    if(await confirmModal('حذف','هل تريد حذف كل البيانات والملفات؟')){
      ozData = [];
      ozPage = 1;
      ['zoneWaridOZ','zoneOrdersOZ','zoneCollectorOZ','zoneMokarrarOZ'].forEach(z=>{
        const inp = document.getElementById(z)?.querySelector('input[type=file]');
        if(inp) inp.value = '';
        const nameEl = document.getElementById(z)?.querySelector('.file-name');
        if(nameEl) nameEl.innerHTML = '';
        const infoEl = document.getElementById(z)?.querySelector('.file-info');
        if(infoEl) infoEl.textContent = '';
      });
      document.getElementById('searchOrdersZero').value = '';
      document.getElementById('sortOrdersZero').value = 'required-desc';
      document.getElementById('filterOrdersZero').value = 'all';
      document.getElementById('btnExportOrdersZero').disabled = true;
      document.getElementById('ordersZeroResults').innerHTML = '';
      showToast('🗑️ تم حذف البيانات','success');
    }
  };

  document.getElementById('btnExportOrdersZero').onclick = ()=>{
    if(!ozData.length){ showToast('لا توجد بيانات للتصدير','error'); return; }

    const out = ozData.map(r=>({
      'الكود': r.code,
      'صنف المجمع': r.name,
      'ك مخزون': r.stock,
      'ك الوارد': r.waridQty,
      'ك الطلبات': r.ordersQty,
      'إجمالي الكمية': r.totalQty,
      'ك صافي البيع': r.netSale,
      'المطلوب': r.required,
      'صنف المكرر': r.mokName,
      'المورد': r.supplier,
      'الكاتب': r.writer,
      'كمية المكرر': r.mokQty,
      'خصم المكرر': r.mokDiscount
    }));

    Excel.download(out, `مصفر_الطلبات_${new Date().toISOString().slice(0,10)}.xlsx`, 'مصفر الطلبات');
    showToast('📥 تم تصدير الملف','success');
  };

  render();
};


/* ============ وضع 7: فرق الأصناف ============ */
const renderItemsDiffMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-code-compare"></i> فرق الأصناف</h3>
      <p style="color:var(--muted);margin-bottom:15px">
        <i class="fas fa-info-circle"></i>
        ارفع ملف الفرع وملف الفرع الآخر (كلاهما إجباري).
        <br>المطابقة تتم ذكياً عن طريق اسم الصنف. الأصناف غير الموجودة يُظهر مكانها "_____".
      </p>

      ${Dashboard.uploadZone('zoneBranchID','1) ملف الفرع — إجباري (الصنف، السعر)', null, 'fa-store')}
      ${Dashboard.uploadZone('zoneOtherID','2) ملف الفرع الآخر — إجباري (الصنف، السعر)', null, 'fa-store-alt')}

      <div class="action-row">
        <button class="btn-primary" id="btnRunItemsDiff"><i class="fas fa-code-compare"></i> فرق الأصناف</button>
        <button class="btn-ghost" id="btnClearItemsDiff"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        <button class="btn-primary" id="btnExportItemsDiff" style="width:auto" disabled><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>

      <div class="toolbar">
        <input type="text" id="searchItemsDiff" placeholder="🔍 بحث بالصنف...">
        <select id="sortItemsDiff">
          <option value="status"> الحالة (مطابق → غير مطابق)</option>
          <option value="name"> اسم الصنف</option>
          <option value="price-desc"> السعر (تنازلي)</option>
          <option value="price-asc"> السعر (تصاعدي)</option>
          <option value="all">بدون ترتيب</option>
        </select>
        <select id="filterItemsDiff">
          <option value="all">كل الأصناف</option>
          <option value="match">مطابق</option>
          <option value="onlyBranch">غير مطابق للفرع الآخر (في الفرع فقط)</option>
          <option value="onlyOther">غير مطابق للفرع (في الفرع الآخر فقط)</option>
          <option value="diff">لها فرق</option>
        </select>
      </div>

      <div id="itemsDiffResults"></div>
    </div>`;

  Dashboard.wireUploadZones(['zoneBranchID','zoneOtherID']);

  let idData = [];
  let idStats = null;
  let idPage = 1;
  const ID_PER_PAGE = 100;

  const pick = (zoneId)=> document.getElementById(zoneId)?.querySelector('input[type=file]')?.files?.[0] || null;
  const getFiles = ()=>({
    branch: pick('zoneBranchID'),
    other:  pick('zoneOtherID')
  });

  const render = ()=>{
    const q = normalize(document.getElementById('searchItemsDiff').value);
    const sort = document.getElementById('sortItemsDiff').value;
    const flt = document.getElementById('filterItemsDiff').value;

    let rows = idData.filter(r=>{
      if(!q) return true;
      return normalize(r.branchName).includes(q) ||
             normalize(r.otherName).includes(q) ||
             normalize(r.diff).includes(q) ||
             normalize(r.status).includes(q);
    });

    if(flt === 'match') rows = rows.filter(r=>r.status === 'مطابق');
    else if(flt === 'onlyBranch') rows = rows.filter(r=>r.status === 'غير مطابق للفرع الآخر');
    else if(flt === 'onlyOther') rows = rows.filter(r=>r.status === 'غير مطابق للفرع');
    else if(flt === 'diff') rows = rows.filter(r=>r.diff !== '');   // ✅ أي صف له فرق

    if(sort === 'status'){
      const order = { 'مطابق': 0, 'غير مطابق للفرع الآخر': 1, 'غير مطابق للفرع': 2 };
      rows = [...rows].sort((a,b)=>(order[a.status] ?? 3) - (order[b.status] ?? 3));
    }
    else if(sort === 'name') rows = [...rows].sort((a,b)=>String(a.branchName || a.otherName).localeCompare(String(b.branchName || b.otherName), 'ar'));
    else if(sort === 'price-desc') rows = [...rows].sort((a,b)=>toNum(b.branchPrice || b.otherPrice) - toNum(a.branchPrice || a.otherPrice));
    else if(sort === 'price-asc') rows = [...rows].sort((a,b)=>toNum(a.branchPrice || a.otherPrice) - toNum(b.branchPrice || b.otherPrice));

    const total      = idData.length;
    const matchCnt   = idStats ? idStats.matched    : idData.filter(r=>r.status === 'مطابق').length;
    const onlyBCnt   = idStats ? idStats.onlyBranch : idData.filter(r=>r.status === 'غير مطابق للفرع الآخر').length;
    const onlyOCnt   = idStats ? idStats.onlyOther  : idData.filter(r=>r.status === 'غير مطابق للفرع').length;

    if(!rows.length){
      document.getElementById('itemsDiffResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${total ? 'لا توجد نتائج' : 'ارفع الملفين واضغط "فرق الأصناف"'}</p>
        </div>`;
      return;
    }

    const totalPages = Math.ceil(rows.length / ID_PER_PAGE);
    if(idPage > totalPages) idPage = totalPages;
    const startIdx = (idPage - 1) * ID_PER_PAGE;
    const pageRows = rows.slice(startIdx, startIdx + ID_PER_PAGE);

    let tableRows = '';
    pageRows.forEach((r, i)=>{
      const idx = startIdx + i + 1;

      let statusCls = 'badge-match';
      if(r.status === 'غير مطابق للفرع الآخر') statusCls = 'badge-miss';
      else if(r.status === 'غير مطابق للفرع') statusCls = 'badge-miss';

      // ✅ عمود الفرق: يُظهر اسم الصنف الموجود في الفرع الآخر فقط
      const diffCell = r.diff
        ? `<span class="badge-miss" style="font-size:11px"><i class="fas fa-circle-exclamation"></i> ${r.diff}</span>`
        : '—';

      tableRows += `<tr>
        <td>${idx}</td>
        <td>${r.branchName || '_____'}</td>
        <td>${r.branchPrice === '_____' ? '_____' : (r.branchPrice ?? 0)}</td>
        <td>${r.otherName || '_____'}</td>
        <td>${r.otherPrice === '_____' ? '_____' : (r.otherPrice ?? 0)}</td>
        <td>${diffCell}</td>
        <td><span class="${statusCls}" style="font-size:11px">${r.status}</span></td>
      </tr>`;
    });

    document.getElementById('itemsDiffResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي الأصناف</div></div>
        <div class="stat-card"><i class="fas fa-circle-check" style="color:#27ae60"></i><div class="stat-num" style="color:#27ae60">${matchCnt}</div><div class="stat-label">مطابق</div></div>
        <div class="stat-card"><i class="fas fa-triangle-exclamation" style="color:#e67e22"></i><div class="stat-num" style="color:#e67e22">${onlyBCnt}</div><div class="stat-label">في الفرع فقط</div></div>
        <div class="stat-card"><i class="fas fa-circle-exclamation" style="color:#e74c3c"></i><div class="stat-num" style="color:#e74c3c">${onlyOCnt}</div><div class="stat-label">في الفرع الآخر فقط</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px">
        <i class="fas fa-info-circle"></i> يُعرض ${pageRows.length} من ${rows.length} صف
      </div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead><tr>
            <th>#</th>
            <th>صنف الفرع</th>
            <th>سعر الفرع</th>
            <th>الصنف الآخر</th>
            <th>السعر الآخر</th>
            <th>الفرق</th>
            <th>النتيجة</th>
          </tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
      ${totalPages > 1 ? `
        <div style="display:flex;justify-content:center;gap:8px;margin:15px 0;flex-wrap:wrap">
          <button class="btn-ghost" onclick="window.__idGoto(1)" ${idPage===1?'disabled':''}>⏮</button>
          <button class="btn-ghost" onclick="window.__idGoto(${Math.max(1,idPage-1)})" ${idPage===1?'disabled':''}>◀</button>
          <span style="padding:8px 14px;background:#eaf4ff;border-radius:8px;font-weight:bold">صفحة ${idPage} من ${totalPages}</span>
          <button class="btn-ghost" onclick="window.__idGoto(${Math.min(totalPages,idPage+1)})" ${idPage===totalPages?'disabled':''}>▶</button>
          <button class="btn-ghost" onclick="window.__idGoto(${totalPages})" ${idPage===totalPages?'disabled':''}>⏭</button>
        </div>` : ''}`;
  };

  window.__idGoto = (p)=>{ idPage = p; render(); };

  document.getElementById('searchItemsDiff').oninput = ()=>{ idPage = 1; render(); };
  document.getElementById('sortItemsDiff').onchange = ()=>{ idPage = 1; render(); };
  document.getElementById('filterItemsDiff').onchange = ()=>{ idPage = 1; render(); };

  document.getElementById('btnRunItemsDiff').onclick = async ()=>{
    const btn = document.getElementById('btnRunItemsDiff');
    const files = getFiles();
    if(!files.branch){ showToast('❌ يجب رفع ملف الفرع (إجباري)','error'); return; }
    if(!files.other){ showToast('❌ يجب رفع ملف الفرع الآخر (إجباري)','error'); return; }

    setLoading(btn, true);
    try{
      const res = await Matching.runItemsDiff(files.branch, files.other);
      idData = res.rows;
      idStats = {
        matched: res.matched,
        onlyBranch: res.onlyBranch,
        onlyOther: res.onlyOther
      };
      idPage = 1;
      render();
      document.getElementById('btnExportItemsDiff').disabled = false;
      showToast(`✅ فرق الأصناف: ${res.total} صنف — مطابق: ${res.matched} | في الفرع فقط: ${res.onlyBranch} | في الآخر فقط: ${res.onlyOther}`,'success');
    }catch(err){
      console.error(err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearItemsDiff').onclick = async ()=>{
    if(await confirmModal('حذف','هل تريد حذف كل البيانات والملفات؟')){
      idData = [];
      idStats = null;
      idPage = 1;
      ['zoneBranchID','zoneOtherID'].forEach(z=>{
        const inp = document.getElementById(z)?.querySelector('input[type=file]');
        if(inp) inp.value = '';
        const nameEl = document.getElementById(z)?.querySelector('.file-name');
        if(nameEl) nameEl.innerHTML = '';
        const infoEl = document.getElementById(z)?.querySelector('.file-info');
        if(infoEl) infoEl.textContent = '';
      });
      document.getElementById('searchItemsDiff').value = '';
      document.getElementById('sortItemsDiff').value = 'status';
      document.getElementById('filterItemsDiff').value = 'all';
      document.getElementById('btnExportItemsDiff').disabled = true;
      document.getElementById('itemsDiffResults').innerHTML = '';
      showToast('🗑️ تم حذف البيانات','success');
    }
  };

  document.getElementById('btnExportItemsDiff').onclick = ()=>{
    if(!idData.length){ showToast('لا توجد بيانات للتصدير','error'); return; }

    const out = idData.map(r=>({
      'صنف الفرع': r.branchName === '_____' ? '' : r.branchName,
      'سعر الفرع': r.branchPrice === '_____' ? '' : r.branchPrice,
      'الصنف الآخر': r.otherName === '_____' ? '' : r.otherName,
      'السعر الآخر': r.otherPrice === '_____' ? '' : r.otherPrice,
      'الفرق': r.diff || '',
      'النتيجة': r.status
    }));

    Excel.download(out, `فرق_الأصناف_${new Date().toISOString().slice(0,10)}.xlsx`, 'فرق الأصناف');
    showToast('📥 تم تصدير الملف','success');
  };

  render();
};




  return;
}

    /* 2) فرق الجملة */
if(view === 'whole-diff'){
  el.innerHTML = `
    <div class="card">
      <h3><i class="fas fa-people-arrows"></i> فرق الجملة</h3>
      ${this.uploadZone('zoneLink','الملف 1: الربط (كود طيبة، كود الفرع، الصنف، الخصم)', null, 'fa-link')}
      ${this.uploadZone('zoneWholeDiff','الملف 2: فرق الجملة (الكود، المورد، الصنف، الخصم)', null, 'fa-people-arrows')}
      ${this.uploadZone('zoneWhole','الملف 3: الجملة (الكود، الخصم، الصنف)', null, 'fa-boxes-stacked')}
      <div class="action-row">
        <button class="btn-primary" id="btnRunWhole"><i class="fas fa-calculator"></i> حساب الفرق</button>
        <button class="btn-ghost" id="btnClearWhole"><i class="fas fa-trash-can"></i> حذف البيانات</button>
      </div>
      <div class="toolbar">
        <input type="text" id="searchWhole" placeholder="🔍 بحث بالصنف أو الكود أو المورد...">
        <select id="sortWhole">
          <option value="desc">⬇️ من الأكبر إلى الأصغر (الفرق)</option>
          <option value="asc">⬆️ من الأصغر إلى الأكبر (الفرق)</option>
          <option value="all">📋 بدون ترتيب (الكل)</option>
        </select>
        <button class="btn-primary" id="exportWhole" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>
      <div id="wholeResults"></div>
    </div>`;

  this.wireUploadZones(['zoneLink','zoneWholeDiff','zoneWhole']);
  let currentRows = [];
  let baseRows = [];

  const render = ()=>{
    const q = normalize(document.getElementById('searchWhole').value);
    const sort = document.getElementById('sortWhole').value;

    let rows = baseRows.filter(r =>
      !q || normalize(r.name || '').includes(q) || normalize(r.taibaCode || '').includes(q) ||
      normalize(r.branchCode || '').includes(q) || normalize(r.supplier || '').includes(q) ||
      normalize(r.wholeName || '').includes(q)
    );

    if(sort === 'desc') rows = [...rows].sort((a,b) => b.diff - a.diff);
    else if(sort === 'asc') rows = [...rows].sort((a,b) => a.diff - b.diff);

    // ✅ تعريفات المتغيرات — كلها هنا
    const total = baseRows.length;
    const positive = baseRows.filter(r=>r.diff > 0).length;
    const negative = baseRows.filter(r=>r.diff < 0).length;
    const zero = baseRows.filter(r=>r.diff === 0).length;
    const matchedBoth = baseRows.filter(r=>r.matchedWholeDiff && r.matchedWhole).length;

    if(!rows.length){
      document.getElementById('wholeResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>${baseRows.length ? 'لا توجد نتائج مطابقة للبحث' : 'لا توجد بيانات — قم برفع الملفات الثلاثة واضغط "حساب الفرق"'}</p>
        </div>`;
      return;
    }

    let tableRows = '';
    rows.forEach((r, i)=>{
      const diffVal = (typeof r.diff === 'number') ? r.diff : 0;
      let diffClass = '', diffIcon = 'fa-equals';
      if(diffVal > 0){ diffClass = 'badge-match'; diffIcon = 'fa-arrow-trend-up'; }
      else if(diffVal < 0){ diffClass = 'badge-miss'; diffIcon = 'fa-arrow-trend-down'; }

      tableRows += `<tr>
        <td>${i+1}</td>
        <td>${r.taibaCode || ''}</td>
        <td>${r.branchCode || ''}</td>
        <td>${r.name || ''}</td>
        <td>${r.discount ?? ''}</td>
        <td>${r.supplier || '—'}</td>
        <td>${r.wholeDiscount ?? ''}</td>
        <td>${r.wholeName || '—'}</td>
        <td><span class="${diffClass}" style="min-width:80px;justify-content:center;display:inline-flex;align-items:center;gap:4px"><i class="fas ${diffIcon}"></i> ${diffVal}</span></td>
      </tr>`;
    });

    document.getElementById('wholeResults').innerHTML = `
      <div class="stats-grid" style="margin:15px 0;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
        <div class="stat-card"><i class="fas fa-arrow-trend-up" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${positive}</div><div class="stat-label">موجب</div></div>
        <div class="stat-card"><i class="fas fa-arrow-trend-down" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${negative}</div><div class="stat-label">سالب</div></div>
        <div class="stat-card"><i class="fas fa-equals" style="color:var(--muted)"></i><div class="stat-num" style="color:var(--muted)">${zero}</div><div class="stat-label">صفر</div></div>
        <div class="stat-card"><i class="fas fa-link" style="color:var(--primary)"></i><div class="stat-num" style="color:var(--primary)">${matchedBoth}</div><div class="stat-label">ربط كامل</div></div>
      </div>
      <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table>
          <thead><tr><th>#</th><th>كود طيبة</th><th>كود الفرع</th><th>الصنف</th><th>الخصم</th><th>المورد</th><th>خصم الجملة</th><th>صنف الجملة</th><th>الفرق</th></tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>`;
  };

  document.getElementById('searchWhole').oninput = render;
  document.getElementById('sortWhole').onchange = render;

  document.getElementById('btnRunWhole').onclick = async ()=>{
    if(!this._check('upload_files')) return;
    const btn = document.getElementById('btnRunWhole');
    const z1 = document.getElementById('zoneLink');
    const z2 = document.getElementById('zoneWholeDiff');
    const z3 = document.getElementById('zoneWhole');
    if(!z1._file){ showToast('❌ الملف 1 غير صالح','error'); z1.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!z2._file){ showToast('❌ الملف 2 غير صالح','error'); z2.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!z3._file){ showToast('❌ الملف 3 غير صالح','error'); z3.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    setLoading(btn, true);
    try{
      const rows = await Matching.runWholeDiff(z1._file, z2._file, z3._file);
      baseRows = [...rows];
      currentRows = [...rows].sort((a,b) => b.diff - a.diff);
      Permissions.log('whole_diff', {system: 'whole_diff', total: rows.length});
      render();
      showToast('تم حساب الفرق','success');
    }catch(err){ showToast(err.message || 'حدث خطأ','error'); }
    setLoading(btn, false);
  };

  document.getElementById('btnClearWhole').onclick = async ()=>{
    if(!this._check('clear_data')) return;
    if(await confirmModal('حذف','حذف البيانات؟')){
      currentRows = []; baseRows = [];
      document.getElementById('wholeResults').innerHTML = '';
      Excel.resetAllZones();
      showToast('تم الحذف','success');
    }
  };

  document.getElementById('exportWhole').onclick = ()=>{
    if(!this._check('export_excel')) return;
    if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }
    const sort = document.getElementById('sortWhole').value;
    let rows = [...baseRows];
    if(sort === 'desc') rows.sort((a,b) => b.diff - a.diff);
    else if(sort === 'asc') rows.sort((a,b) => a.diff - b.diff);
    const out = rows.map(r=>({
      'كود طيبة': r.taibaCode || '', 'كود الفرع': r.branchCode || '',
      'الصنف': r.name || '', 'الخصم': r.discount ?? '',
      'المورد': r.supplier || '', 'خصم الجملة': r.wholeDiscount ?? '',
      'صنف الجملة': r.wholeName || '', 'الفرق': r.diff ?? 0
    }));
    Excel.download(out, 'فرق_الجملة.xlsx', 'فرق الجملة');
  };

  render();
  return;
}

    /* 3) فرق الفاكسات */
    if(view === 'fax-diff'){
      el.innerHTML = `
        <div class="card">
          <h3><i class="fas fa-receipt"></i> فرق الفاكسات</h3>
          ${this.uploadZone('zoneFaxDiff','الملف 1: فرق الفاكسات (الصنف، الاسم، الكمية، الكاتب، الخصم)', null, 'fa-receipt')}
          ${this.uploadZone('zoneFax','الملف 2: الفاكسات (الصنف، خصم الفاكسات، المورد)', null, 'fa-file-invoice')}
          <div class="action-row">
            <button class="btn-primary" id="btnRunFax"><i class="fas fa-handshake"></i> فرق الفاكسات</button>
            <button class="btn-ghost" id="btnClearFax"><i class="fas fa-trash-can"></i> حذف البيانات</button>
          </div>
          <div class="toolbar">
            <input type="text" id="searchFax" placeholder="🔍 بحث...">
            <select id="sortFax">
              <option value="desc">⬇️ الأكبر إلى الأصغر (الفرق)</option>
              <option value="asc">⬆️ الأصغر إلى الأكبر (الفرق)</option>
              <option value="all">📋 بدون ترتيب</option>
            </select>
            <button class="btn-primary" id="exportFax" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
          </div>
          <div id="faxResults"></div>
        </div>`;

      this.wireUploadZones(['zoneFaxDiff','zoneFax']);
      let currentRows = [];
      let baseRows = [];

      const render = ()=>{
        const q = normalize(document.getElementById('searchFax').value);
        const sort = document.getElementById('sortFax').value;

        let rows = baseRows.filter(r =>
          !q || normalize(r.name || '').includes(q) || normalize(r.storeName || '').includes(q) ||
          normalize(r.supplier || '').includes(q) || normalize(r.writer || '').includes(q)
        );

        if(sort === 'desc') rows = [...rows].sort((a,b) => (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
        else if(sort === 'asc') rows = [...rows].sort((a,b) => (a.diff ?? Infinity) - (b.diff ?? Infinity));

        const total = baseRows.length;
        const matched = baseRows.filter(r=>r.matched).length;
        const unmatched = total - matched;
        const positive = baseRows.filter(r=>r.diff != null && r.diff > 0).length;
        const negative = baseRows.filter(r=>r.diff != null && r.diff < 0).length;
        const zero = baseRows.filter(r=>r.diff === 0).length;

        if(!rows.length){
          document.getElementById('faxResults').innerHTML = `
            <div style="text-align:center;padding:40px;color:var(--muted)">
              <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
              <p>${baseRows.length ? 'لا توجد نتائج' : 'لا توجد بيانات — ارفع الملفين واضغط "فرق الفاكسات"'}</p>
            </div>`;
          return;
        }

        let tableRows = '';
        rows.forEach((r, i)=>{
          let diffVal = '_____', diffClass = '', diffIcon = 'fa-minus';
          if(r.diff != null){
            diffVal = r.diff;
            if(r.diff > 0){ diffClass = 'badge-match'; diffIcon = 'fa-arrow-trend-up'; }
            else if(r.diff < 0){ diffClass = 'badge-miss'; diffIcon = 'fa-arrow-trend-down'; }
            else { diffIcon = 'fa-equals'; }
          }

          tableRows += `<tr>
            <td>${i+1}</td><td>${r.name || ''}</td>
            <td style="color:var(--muted)">${r.storeName || '—'}</td>
            <td>${r.qty !== '' && r.qty != null ? r.qty : '—'}</td>
            <td>${r.writer || '—'}</td>
            <td>${r.discount ?? '—'}</td>
            <td>${r.faxDiscount != null ? r.faxDiscount : '_____'}</td>
            <td>${r.supplier || '_____'}</td>
            <td><span class="${diffClass}" style="min-width:80px;justify-content:center;display:inline-flex;align-items:center;gap:4px"><i class="fas ${diffIcon}"></i> ${diffVal}</span></td>
          </tr>`;
        });

        document.getElementById('faxResults').innerHTML = `
          <div class="stats-grid" style="margin:15px 0">
            <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
            <div class="stat-card"><i class="fas fa-circle-check" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${matched}</div><div class="stat-label">مطابق</div></div>
            <div class="stat-card"><i class="fas fa-circle-xmark" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${unmatched}</div><div class="stat-label">غير موجود</div></div>
            <div class="stat-card"><i class="fas fa-arrow-trend-up" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${positive}</div><div class="stat-label">موجب</div></div>
            <div class="stat-card"><i class="fas fa-arrow-trend-down" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${negative}</div><div class="stat-label">سالب</div></div>
            <div class="stat-card"><i class="fas fa-equals" style="color:var(--muted)"></i><div class="stat-num" style="color:var(--muted)">${zero}</div><div class="stat-label">صفر</div></div>
          </div>
          <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
          <div class="table-wrap" style="max-height:70vh;overflow:auto">
            <table>
              <thead><tr><th>#</th><th>الصنف</th><th>الاسم</th><th>الكمية</th><th>الكاتب</th><th>الخصم</th><th>خصم الفاكسات</th><th>المورد</th><th>الفرق</th></tr></thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>`;
      };

      document.getElementById('searchFax').oninput = render;
      document.getElementById('sortFax').onchange = render;

      document.getElementById('btnRunFax').onclick = async ()=>{
        const btn = document.getElementById('btnRunFax');
        const z1 = document.getElementById('zoneFaxDiff');
        const z2 = document.getElementById('zoneFax');
        if(!z1._file){ showToast('❌ الملف 1 غير صالح','error'); z1.scrollIntoView({behavior:'smooth',block:'center'}); return; }
        if(!z2._file){ showToast('❌ الملف 2 غير صالح','error'); z2.scrollIntoView({behavior:'smooth',block:'center'}); return; }
        setLoading(btn, true);
        try{
          const rows = await Matching.runFaxDiff(z1._file, z2._file);
          baseRows = [...rows];
          currentRows = [...rows].sort((a,b) => (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
          App.branchesData[dataKey] = { ...(App.branchesData[dataKey]||{}), faxDiff: currentRows };
          App.saveData();
          render();
          showToast('تم حساب فرق الفاكسات','success');
        }catch(err){ showToast(err.message || 'حدث خطأ','error'); }
        setLoading(btn, false);
      };

      document.getElementById('btnClearFax').onclick = async ()=>{
        if(await confirmModal('حذف','حذف البيانات؟')){
          currentRows = []; baseRows = [];
          document.getElementById('faxResults').innerHTML = '';
          Excel.resetAllZones();
          if(App.branchesData[dataKey]) delete App.branchesData[dataKey].faxDiff;
          App.saveData();
          showToast('تم الحذف','success');
        }
      };

      document.getElementById('exportFax').onclick = ()=>{
        if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }
        const sort = document.getElementById('sortFax').value;
        let rows = [...baseRows];
        if(sort === 'desc') rows.sort((a,b) => (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
        else if(sort === 'asc') rows.sort((a,b) => (a.diff ?? Infinity) - (b.diff ?? Infinity));

        const out = rows.map(r=>({
          'الصنف': r.name || '', 'الاسم': r.storeName || '',
          'الكمية': r.qty !== '' && r.qty != null ? r.qty : '',
          'الكاتب': r.writer || '', 'الخصم': r.discount ?? '',
          'خصم الفاكسات': r.faxDiscount != null ? r.faxDiscount : '_____',
          'المورد': r.supplier || '_____',
          'الفرق': r.diff != null ? r.diff : '_____'
        }));
        Excel.download(out, 'فرق_الفاكسات.xlsx', 'فرق الفاكسات');
      };
      return;
    }

        /* ============================================================
      4) مصفر الفاكسات — مع التكرار والمخازن والخصومات
      ============================================================ */
    if(view === 'fax-filter'){
      el.innerHTML = `
        <div class="card">
          <h3><i class="fas fa-filter"></i> مصفر الفاكسات</h3>
          ${this.uploadZone('zoneRec','الملف 1: الوارد (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-down-to-line')}
          ${this.uploadZone('zoneOrd','الملف 2: الطلبات (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-up-from-line')}
          ${this.uploadZone('zoneCol','الملف 3: المجمع (الكود، الاسم، س البيع، المرجح، ك مخزون، ك صافي بيع) — إلزامي', null, 'fa-layer-group')}
          ${this.uploadZone('zoneFaxF','الملف 4: الفاكسات (الصنف، الخصم، المورد) — إلزامي', null, 'fa-file-invoice')}
          <div class="action-row">
            <button class="btn-primary" id="btnRunFaxFilter"><i class="fas fa-calculator"></i> تشغيل المصفر</button>
            <button class="btn-ghost" id="btnClearFaxFilter"><i class="fas fa-trash-can"></i> حذف البيانات</button>
          </div>
          <div class="toolbar">
            <button class="btn-primary" id="btnShowAll" style="width:auto;background:#64748b"><i class="fas fa-list"></i> كل البيانات</button>
            <button class="btn-primary" id="btnShowMasfar" style="width:auto;background:#ef4444"><i class="fas fa-filter"></i> مصفر</button>
            <button class="btn-primary" id="btnShowHaysfar" style="width:auto;background:#f59e0b"><i class="fas fa-filter"></i> هيصفر</button>
            <button class="btn-primary" id="exportFaxFilter" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
          </div>
          <div class="toolbar">
            <input type="text" id="searchFaxFilter" placeholder="🔍 بحث بالصنف أو الكود أو المورد...">
            <select id="filterRepeat">
              <option value="all">كل التكرارات</option>
              <option value="0">غير موجود في الفاكسات</option>
              <option value="1">مخزن واحد</option>
              <option value="2">مخزنين</option>
              <option value="3">3 مخازن</option>
              <option value="4+">4 مخازن فأكثر</option>
            </select>
          </div>
          <div id="faxFilterResults"></div>
        </div>`;

      this.wireUploadZones(['zoneRec','zoneOrd','zoneCol','zoneFaxF']);
      let data = { all: [], masfar: [], هيسفر: [] };
      let currentView = 'masfar';

      const cols = [
        { label:'الكود', key:'code' },
        { label:'الاسم', key:'name' },
        { label:'س البيع', key:'salePrice' },
        { label:'المرجح', key:'weighted' },
        { label:'ك مخزون', key:'stock' },
        { label:'ك الوارد', key:'recQty' },
        { label:'ك الطلبات', key:'ordQty' },
        { label:'إجمالي الكمية', key:'totalQty' },
        { label:'ك صافي بيع', key:'netSale' },
        { label:'المطلوب', key:'required' },
        { label:'المورد', key:'supplier' },
        { label:'خصم الفاكسات', key:'faxDiscount' },
        { label:'التكرار', key:'repeat' },
        { label:'المخازن', key:'stores' },
        { label:'الخصومات', key:'discounts' }
      ];

      const renderTable = (rows, title, color) => {
        if(!rows.length){
          return `
            <div style="text-align:center;padding:40px;color:var(--muted)">
              <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
              <p>${title} — لا توجد بيانات</p>
            </div>`;
        }

        let tableRows = '';
        rows.forEach((r, i)=>{
          tableRows += `<tr>
            <td>${i+1}</td>
            ${cols.map(c=>{
              let val = r[c.key];
              if(val === null || val === undefined) val = '_____';

              // عمود المطلوب - تلوين
              if(c.key === 'required' && val > 0){
                return `<td><span class="badge-miss"><i class="fas fa-arrow-trend-up"></i> ${val}</span></td>`;
              }
              if(c.key === 'required' && val === 0){
                return `<td><span class="badge-match"><i class="fas fa-equals"></i> 0</span></td>`;
              }

              // عمود التكرار - تلوين
              if(c.key === 'repeat'){
                let badge = '';
                if(val === 0) badge = '<span class="badge-miss"><i class="fas fa-circle-xmark"></i> 0</span>';
                else if(val === 1) badge = `<span class="badge-match">${val}</span>`;
                else badge = `<span class="badge-match" style="background:#dbeafe;color:#1e40af">${val}</span>`;
                return `<td>${badge}</td>`;
              }

              // عمود المخازن - يظهر بـ tooltip
              if(c.key === 'stores'){
                return `<td style="max-width:250px;white-space:normal;font-size:12px" title="${val}">${val}</td>`;
              }

              // عمود الخصومات
              if(c.key === 'discounts'){
                return `<td style="max-width:200px;white-space:normal;font-size:12px" title="${val}">${val}</td>`;
              }

              return `<td>${val}</td>`;
            }).join('')}
          </tr>`;
        });

        return `
          <h3 style="margin:15px 0;color:${color}"><i class="fas fa-table"></i> ${title} (${rows.length} صف)</h3>
          <div class="table-wrap" style="max-height:70vh;overflow:auto">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  ${cols.map(c=>`<th>${c.label}</th>`).join('')}
                </tr>
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>`;
      };

      const getFilteredRows = (rows) => {
        const q = normalize(document.getElementById('searchFaxFilter')?.value || '');
        const repeatFilter = document.getElementById('filterRepeat')?.value || 'all';

        let filtered = rows.filter(r => {
          // فلترة البحث
          if(q){
            const matchSearch =
              normalize(r.code || '').includes(q) ||
              normalize(r.name || '').includes(q) ||
              normalize(r.supplier || '').includes(q) ||
              normalize(r.stores || '').includes(q);
            if(!matchSearch) return false;
          }

          // فلترة التكرار
          if(repeatFilter !== 'all'){
            const repeat = r.repeat || 0;
            if(repeatFilter === '0' && repeat !== 0) return false;
            if(repeatFilter === '1' && repeat !== 1) return false;
            if(repeatFilter === '2' && repeat !== 2) return false;
            if(repeatFilter === '3' && repeat !== 3) return false;
            if(repeatFilter === '4+' && repeat < 4) return false;
          }

          return true;
        });

        return filtered;
      };

      const render = () => {
        if(!data.all.length && !data.masfar.length && !data.هيسفر.length){
          document.getElementById('faxFilterResults').innerHTML = `
            <div style="text-align:center;padding:40px;color:var(--muted)">
              <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
              <p>لا توجد بيانات — ارفع الملفات واضغط "تشغيل المصفر"</p>
            </div>`;
          return;
        }

        const total = data.all.length;
        const masfarCount = data.masfar.length;
        const haysfarCount = data.هيسفر.length;
        const withFax = data.all.filter(r=>r.matchedFax).length;
        const repeated = data.all.filter(r=>r.repeat > 1).length;

        let html = `
          <div class="stats-grid" style="margin:15px 0">
            <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي الأصناف</div></div>
            <div class="stat-card"><i class="fas fa-circle-check" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${withFax}</div><div class="stat-label">مرتبط بالفاكسات</div></div>
            <div class="stat-card"><i class="fas fa-copy" style="color:var(--primary)"></i><div class="stat-num" style="color:var(--primary)">${repeated}</div><div class="stat-label">في أكثر من مخزن</div></div>
            <div class="stat-card"><i class="fas fa-filter" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${masfarCount}</div><div class="stat-label">مصفر</div></div>
            <div class="stat-card"><i class="fas fa-filter" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${haysfarCount}</div><div class="stat-label">هيصفر</div></div>
          </div>`;

        // تطبيق الفلاتر
        if(currentView === 'all'){
          const filtered = getFilteredRows(data.all);
          html += renderTable(filtered, 'جميع البيانات', 'var(--primary)');
        } else if(currentView === 'masfar'){
          const filtered = getFilteredRows(data.masfar);
          html += renderTable(filtered, 'مصفر (المطلوب ≠ 0 + إجمالي ≤ 10)', 'var(--danger)');
        } else if(currentView === 'haysfar'){
          const filtered = getFilteredRows(data.هيسفر);
          html += renderTable(filtered, 'هيصفر (المطلوب > 5 + إجمالي 11–2000)', 'var(--accent)');
        }

        document.getElementById('faxFilterResults').innerHTML = html;

        // ربط أزرار التبديل
        ['btnShowAll','btnShowMasfar','btnShowHaysfar'].forEach(id=>{
          const btn = document.getElementById(id);
          if(btn){
            btn.onclick = () => {
              currentView = id === 'btnShowAll' ? 'all' : id === 'btnShowMasfar' ? 'masfar' : 'haysfar';
              render();
            };
          }
        });
      };

      render();

      // ربط البحث والفلتر
      document.getElementById('searchFaxFilter').oninput = render;
      document.getElementById('filterRepeat').onchange = render;

      document.getElementById('btnRunFaxFilter').onclick = async ()=>{
        const btn = document.getElementById('btnRunFaxFilter');
        const zRec = document.getElementById('zoneRec');
        const zOrd = document.getElementById('zoneOrd');
        const zCol = document.getElementById('zoneCol');
        const zFax = document.getElementById('zoneFaxF');

        if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
        if(!zFax._file){ showToast('❌ ملف الفاكسات إلزامي','error'); zFax.scrollIntoView({behavior:'smooth',block:'center'}); return; }

        setLoading(btn, true);
        try{
          data = await Matching.runFaxFilter(
            zRec._file, zOrd._file, zCol._file, zFax._file
          );
          App.branchesData[dataKey] = { ...(App.branchesData[dataKey]||{}), faxFilter: data };
          App.saveData();
          currentView = 'masfar';
          render();
          showToast('تم حساب المصفر بنجاح','success');
        }catch(err){
          console.error('❌ خطأ:', err);
          showToast(err.message || 'حدث خطأ','error');
        }
        setLoading(btn, false);
      };

      document.getElementById('btnClearFaxFilter').onclick = async ()=>{
        if(await confirmModal('حذف','حذف البيانات؟')){
          data = { all: [], masfar: [], هيسفر: [] };
          document.getElementById('faxFilterResults').innerHTML = '';
          Excel.resetAllZones();
          if(App.branchesData[dataKey]) delete App.branchesData[dataKey].faxFilter;
          App.saveData();
          showToast('تم الحذف','success');
          render();
        }
      };

      document.getElementById('exportFaxFilter').onclick = ()=>{
        let exportRows = [];
        let title = 'مصفر الفاكسات';

        if(currentView === 'all'){ exportRows = getFilteredRows(data.all); title = 'جميع البيانات'; }
        else if(currentView === 'masfar'){ exportRows = getFilteredRows(data.masfar); title = 'مصفر الفاكسات'; }
        else if(currentView === 'haysfar'){ exportRows = getFilteredRows(data.هيسفر); title = 'هيصفر الفاكسات'; }

        if(!exportRows.length){ showToast('لا توجد بيانات للتحميل','error'); return; }

        const out = exportRows.map(r=>{
          const o = {};
          cols.forEach(c => { o[c.label] = r[c.key] ?? ''; });
          return o;
        });

        Excel.download(out, `${title}.xlsx`, title);
      };
      return;
}

   /* ============ 5) المصفر ============ */
if(view === 'general-filter'){
  el.innerHTML = `
    <div class="card">
      <h3><i class="fas fa-layer-group"></i> المصفر</h3>
      <div class="sub-tabs" id="filterModeTabs" style="margin-bottom:15px">
        <button class="active" data-mode="general"><i class="fas fa-layer-group"></i> المصفر العام</button>
        <button data-mode="weighted"><i class="fas fa-weight-hanging"></i> المصفر بالمرجعه</button>
      </div>
      <div id="filterContent"></div>
    </div>`;

  const content = document.getElementById('filterContent');
  let currentMode = 'general';

  document.querySelectorAll('#filterModeTabs button').forEach(btn=>{
    btn.onclick = ()=>{
      document.querySelectorAll('#filterModeTabs button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      currentMode = btn.dataset.mode;
      renderMode();
    };
  });

  const renderMode = ()=>{
    if(currentMode === 'general') renderGeneralMode();
    else renderWeightedMode();
  };

  /* ============ الوضع 1: المصفر العام (الموجود) ============ */
  const renderGeneralMode = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-layer-group"></i> المصفر العام</h3>
        ${this.uploadZone('zoneRecG','الملف 1: الوارد (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-down-to-line')}
        ${this.uploadZone('zoneOrdG','الملف 2: الطلبات (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-up-from-line')}
        ${this.uploadZone('zoneColG','الملف 3: المجمع (الكود، الاسم، س البيع، المرجح، ك مخزون، ك صافي بيع) — إلزامي', null, 'fa-layer-group')}
        <div class="action-row">
          <button class="btn-primary" id="btnRunGen"><i class="fas fa-calculator"></i> ربط الملفات</button>
          <button class="btn-ghost" id="btnClearGen"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <button class="btn-primary" id="btnGenAll" style="width:auto;background:#64748b"><i class="fas fa-list"></i> كل البيانات</button>
          <button class="btn-primary" id="btnGenMasfar" style="width:auto;background:#ef4444"><i class="fas fa-filter"></i> المصفر</button>
          <button class="btn-primary" id="btnGenHaysfar" style="width:auto;background:#f59e0b"><i class="fas fa-filter"></i> هيصفر</button>
          <button class="btn-primary" id="exportGen" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div id="genResults"></div>
      </div>`;

    this.wireUploadZones(['zoneRecG','zoneOrdG','zoneColG']);
    let data = { all: [], masfar: [], هيسفر: [] };
    let currentView = 'all';

    const cols = [
      { label:'الكود', key:'code' }, { label:'الاسم', key:'name' },
      { label:'س البيع', key:'salePrice' }, { label:'المرجح', key:'weighted' },
      { label:'ك مخزون', key:'stock' }, { label:'ك الوارد', key:'recQty' },
      { label:'ك الطلبات', key:'ordQty' }, { label:'إجمالي الكمية', key:'totalQty' },
      { label:'ك صافي بيع', key:'netSale' }, { label:'المطلوب', key:'required' }
    ];

    const renderTable = (rows, title, color) => {
      if(!rows.length) return `<div style="text-align:center;padding:40px;color:var(--muted)"><i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i><p>${title} — لا توجد بيانات</p></div>`;

      let tableRows = '';
      rows.forEach((r, i)=>{
        tableRows += `<tr><td>${i+1}</td>${cols.map(c=>{
          let val = r[c.key];
          if(val === null || val === undefined) val = '';
          if(c.key === 'required' && val > 0) return `<td><span class="badge-miss"><i class="fas fa-arrow-trend-up"></i> ${val}</span></td>`;
          if(c.key === 'required' && val === 0) return `<td><span class="badge-match"><i class="fas fa-equals"></i> 0</span></td>`;
          return `<td>${val}</td>`;
        }).join('')}</tr>`;
      });

      return `<h3 style="margin:15px 0;color:${color}"><i class="fas fa-table"></i> ${title} (${rows.length} صف)</h3>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table><thead><tr><th>#</th>${cols.map(c=>`<th>${c.label}</th>`).join('')}</tr></thead>
          <tbody>${tableRows}</tbody></table>
        </div>`;
    };

    const render = () => {
      if(!data.all.length && !data.masfar.length && !data.هيسفر.length){
        document.getElementById('genResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>لا توجد بيانات — ارفع الملفات واضغط "ربط الملفات"</p>
          </div>`;
        return;
      }

      const total = data.all.length;
      const masfarCount = data.masfar.length;
      const haysfarCount = data.هيسفر.length;

      let html = `<div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
        <div class="stat-card"><i class="fas fa-filter" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${masfarCount}</div><div class="stat-label">المصفر</div></div>
        <div class="stat-card"><i class="fas fa-filter" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${haysfarCount}</div><div class="stat-label">هيصفر</div></div>
      </div>`;

      if(currentView === 'all') html += renderTable(data.all, 'جميع البيانات', 'var(--primary)');
      else if(currentView === 'masfar') html += renderTable(data.masfar, 'المصفر (المطلوب ≠ 0 + إجمالي ≤ 10)', 'var(--danger)');
      else if(currentView === 'haysfar') html += renderTable(data.هيسفر, 'هيصفر (المطلوب > 5 + إجمالي 11–2000)', 'var(--accent)');

      document.getElementById('genResults').innerHTML = html;

      ['btnGenAll','btnGenMasfar','btnGenHaysfar'].forEach(id=>{
        const btn = document.getElementById(id);
        if(btn) btn.onclick = () => {
          currentView = id === 'btnGenAll' ? 'all' : id === 'btnGenMasfar' ? 'masfar' : 'haysfar';
          render();
        };
      });
    };

    render();

    document.getElementById('btnRunGen').onclick = async ()=>{
      if(!this._check('upload_files')) return;
      const btn = document.getElementById('btnRunGen');
      const zRec = document.getElementById('zoneRecG');
      const zOrd = document.getElementById('zoneOrdG');
      const zCol = document.getElementById('zoneColG');

      if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }

      setLoading(btn, true);
      try{
        data = await Matching.runGeneralFilter(zCol._file, zRec._file, zOrd._file);
        Permissions.log('general_filter', {system: 'general_filter', total: data.all.length});
        currentView = 'all';
        render();
        showToast('تم ربط الملفات','success');
      }catch(err){ showToast(err.message || 'حدث خطأ','error'); }
      setLoading(btn, false);
    };

    document.getElementById('btnClearGen').onclick = async ()=>{
      if(!this._check('clear_data')) return;
      if(await confirmModal('حذف','حذف البيانات؟')){
        data = { all: [], masfar: [], هيسفر: [] };
        document.getElementById('genResults').innerHTML = '';
        Excel.resetAllZones();
        showToast('تم الحذف','success');
        render();
      }
    };

    document.getElementById('exportGen').onclick = ()=>{
      if(!this._check('export_excel')) return;
      let exportRows = [], title = 'المصفر';
      if(currentView === 'all'){ exportRows = data.all; title = 'جميع البيانات'; }
      else if(currentView === 'masfar'){ exportRows = data.masfar; title = 'المصفر'; }
      else if(currentView === 'haysfar'){ exportRows = data.هيسفر; title = 'هيصفر'; }

      if(!exportRows.length){ showToast('لا توجد بيانات','error'); return; }
      const out = exportRows.map(r=>{ const o = {}; cols.forEach(c => { o[c.label] = r[c.key] ?? ''; }); return o; });
      Excel.download(out, `${title}.xlsx`, title);
    };
  };

  /* ============ الوضع 2: المصفر بالمرجح (جديد) ============ */
  const renderWeightedMode = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-weight-hanging"></i> المصفر بالمرجعه</h3>
        <p style="color:var(--muted);margin-bottom:15px">
          <i class="fas fa-info-circle"></i> ارفع الملفات (الوارد والطلبات اختياريان)
        </p>
        ${this.uploadZone('zoneWRec','الملف 1: الوارد (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-down-to-line')}
        ${this.uploadZone('zoneWOrd','الملف 2: الطلبات (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-up-from-line')}
        ${this.uploadZone('zoneWBal','الملف 3: الأرصدة (الكود، الكمية، الصنف) — إلزامي', null, 'fa-coins')}
        ${this.uploadZone('zoneWCol','الملف 4: المجمع (الكود، الاسم، س بيع، المرجح، ك صافي بيع) — إلزامي', null, 'fa-layer-group')}
        <div class="action-row">
          <button class="btn-primary" id="btnRunW"><i class="fas fa-calculator"></i> مصفر بالمرجعه</button>
          <button class="btn-ghost" id="btnClearW"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <button class="btn-primary" id="btnWAll" style="width:auto;background:#64748b"><i class="fas fa-list"></i> كل البيانات</button>
          <button class="btn-primary" id="btnWMasfar" style="width:auto;background:#ef4444"><i class="fas fa-filter"></i> المصفر</button>
          <button class="btn-primary" id="btnWHaysfar" style="width:auto;background:#f59e0b"><i class="fas fa-filter"></i> هيصفر</button>
          <button class="btn-primary" id="exportW" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div class="toolbar">
          <input type="text" id="searchW" placeholder="🔍 بحث بالصنف أو الكود...">
        </div>
        <div id="wResults"></div>
      </div>`;

    this.wireUploadZones(['zoneWRec','zoneWOrd','zoneWBal','zoneWCol']);
    let data = { all: [], masfar: [], هيسفر: [] };
    let currentView = 'all';

    const cols = [
      { label:'الكود', key:'code' },
      { label:'الصنف', key:'name' },
      { label:'س بيع', key:'salePrice' },
      { label:'المرجح', key:'weighted' },
      { label:'ك المخزون', key:'stock' },
      { label:'ك الوارد', key:'recQty' },
      { label:'ك الطلبات', key:'ordQty' },
      { label:'إجمالي الكمية', key:'totalQty' },
      { label:'ك صافي بيع', key:'netSale' },
      { label:'المطلوب', key:'required' }
    ];

    const renderTable = (rows, title, color) => {
      if(!rows.length) return `<div style="text-align:center;padding:40px;color:var(--muted)"><i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i><p>${title} — لا توجد بيانات</p></div>`;

      let tableRows = '';
      rows.forEach((r, i)=>{
        tableRows += `<tr><td>${i+1}</td>${cols.map(c=>{
          let val = r[c.key];
          if(val === null || val === undefined) val = '';
          if(c.key === 'required' && val > 0) return `<td><span class="badge-miss"><i class="fas fa-arrow-trend-up"></i> ${val}</span></td>`;
          if(c.key === 'required' && val === 0) return `<td><span class="badge-match"><i class="fas fa-equals"></i> 0</span></td>`;
          return `<td>${val}</td>`;
        }).join('')}</tr>`;
      });

      return `<h3 style="margin:15px 0;color:${color}"><i class="fas fa-table"></i> ${title} (${rows.length} صف)</h3>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table><thead><tr><th>#</th>${cols.map(c=>`<th>${c.label}</th>`).join('')}</tr></thead>
          <tbody>${tableRows}</tbody></table>
        </div>`;
    };

    const getFilteredRows = (rows) => {
      const q = normalize(document.getElementById('searchW')?.value || '');
      if(!q) return rows;
      return rows.filter(r =>
        normalize(r.name || '').includes(q) ||
        normalize(r.code || '').includes(q)
      );
    };

    const render = () => {
      if(!data.all.length && !data.masfar.length && !data.هيسفر.length){
        document.getElementById('wResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>لا توجد بيانات — ارفع الملفات واضغط "مصفر بالمرجعه"</p>
          </div>`;
        return;
      }

      const total = data.all.length;
      const masfarCount = data.masfar.length;
      const haysfarCount = data.هيسفر.length;

      let html = `<div class="stats-grid" style="margin:15px 0">
        <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
        <div class="stat-card"><i class="fas fa-filter" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${masfarCount}</div><div class="stat-label">المصفر</div></div>
        <div class="stat-card"><i class="fas fa-filter" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${haysfarCount}</div><div class="stat-label">هيصفر</div></div>
      </div>`;

      if(currentView === 'all'){
        const filtered = getFilteredRows(data.all);
        html += renderTable(filtered, 'جميع البيانات', 'var(--primary)');
      } else if(currentView === 'masfar'){
        const filtered = getFilteredRows(data.masfar);
        html += renderTable(filtered, 'المصفر (المطلوب ≠ 0 + إجمالي ≤ 10)', 'var(--danger)');
      } else if(currentView === 'haysfar'){
        const filtered = getFilteredRows(data.هيسفر);
        html += renderTable(filtered, 'هيصفر (المطلوب > 5 + إجمالي 11–2000)', 'var(--accent)');
      }

      document.getElementById('wResults').innerHTML = html;

      ['btnWAll','btnWMasfar','btnWHaysfar'].forEach(id=>{
        const btn = document.getElementById(id);
        if(btn) btn.onclick = () => {
          currentView = id === 'btnWAll' ? 'all' : id === 'btnWMasfar' ? 'masfar' : 'haysfar';
          render();
        };
      });
    };

    render();

    document.getElementById('searchW').oninput = render;

    document.getElementById('btnRunW').onclick = async ()=>{
      if(!this._check('upload_files')) return;
      const btn = document.getElementById('btnRunW');
      const zRec = document.getElementById('zoneWRec');
      const zOrd = document.getElementById('zoneWOrd');
      const zBal = document.getElementById('zoneWBal');
      const zCol = document.getElementById('zoneWCol');

      if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!zBal._file){ showToast('❌ ملف الأرصدة إلزامي','error'); zBal.scrollIntoView({behavior:'smooth',block:'center'}); return; }

      setLoading(btn, true);
      try{
        data = await Matching.runWeightedFilter(zRec._file, zOrd._file, zBal._file, zCol._file);
        Permissions.log('weighted_filter', {system: 'general_filter', total: data.all.length});
        currentView = 'all';
        render();
        showToast(`تم الحساب: ${data.all.length} صنف (مصفر ${data.masfar.length} / هيصفر ${data.هيسفر.length})`, 'success');
      }catch(err){
        console.error('❌ خطأ:', err);
        showToast(err.message || 'حدث خطأ','error');
      }
      setLoading(btn, false);
    };

    document.getElementById('btnClearW').onclick = async ()=>{
      if(!this._check('clear_data')) return;
      if(await confirmModal('حذف','حذف بيانات المصفر بالمرجعه؟')){
        data = { all: [], masfar: [], هيسفر: [] };
        document.getElementById('wResults').innerHTML = '';
        Excel.resetAllZones();
        showToast('تم الحذف','success');
        render();
      }
    };

    document.getElementById('exportW').onclick = ()=>{
      if(!this._check('export_excel')) return;
      let exportRows = [], title = 'المصفر بالمرجعه';
      if(currentView === 'all'){ exportRows = getFilteredRows(data.all); title = 'جميع البيانات'; }
      else if(currentView === 'masfar'){ exportRows = getFilteredRows(data.masfar); title = 'المصفر'; }
      else if(currentView === 'haysfar'){ exportRows = getFilteredRows(data.هيسفر); title = 'هيصفر'; }

      if(!exportRows.length){ showToast('لا توجد بيانات','error'); return; }
      const out = exportRows.map(r=>{ const o = {}; cols.forEach(c => { o[c.label] = r[c.key] ?? ''; }); return o; });
      Excel.download(out, `${title}.xlsx`, title);
    };
  };

  renderMode();
  return;
}

    /* 6) أوفر استوك */
if(view === 'over-stock'){
  el.innerHTML = `
    <div class="card">
      <h3><i class="fas fa-boxes-packing"></i> أوفر استوك</h3>
      <div class="sub-tabs" id="osModeTabs" style="margin-bottom:15px">
        <button class="active" data-mode="normal"><i class="fas fa-boxes-packing"></i> أوفر استوك</button>
        <button data-mode="ref"><i class="fas fa-weight-hanging"></i> أوفر استوك بالمرجعة</button>
      </div>
      <div id="osContent"></div>
    </div>`;

  const content = document.getElementById('osContent');
  let currentMode = 'normal';

  document.querySelectorAll('#osModeTabs button').forEach(btn=>{
    btn.onclick = ()=>{
      document.querySelectorAll('#osModeTabs button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      currentMode = btn.dataset.mode;
      renderMode();
    };
  });

  const renderMode = ()=>{
    if(currentMode === 'normal') renderNormalOS();
    else renderRefOS();
  };

  /* ============ الوضع 1: أوفر استوك العادي (الموجود) ============ */
  const renderNormalOS = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-boxes-packing"></i> أوفر استوك</h3>
        ${this.uploadZone('zoneRecOS','الملف 1: الوارد (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-down-to-line')}
        ${this.uploadZone('zoneColOS','الملف 2: المجمع (الكود، الاسم، س البيع، المرجح، ك مخزون، ك صافي بيع) — إلزامي', null, 'fa-layer-group')}
        ${this.uploadZone('zoneBalOS','الملف 3: الأرصدة (الكود، المرجح، الصنف) — اختياري', null, 'fa-coins')}
        ${this.uploadZone('zoneOS','الملف 4: أوفر استوك (الكود، الاسم، الصنف، الكاتب، الطلبات، الخصم) — إلزامي', null, 'fa-boxes-packing')}
        <div class="action-row">
          <button class="btn-primary" id="btnRunOverStock"><i class="fas fa-calculator"></i> أوفر استوك</button>
          <button class="btn-ghost" id="btnClearOS"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <input type="text" id="searchOS" placeholder="🔍 بحث بالكود أو الاسم أو الصنف...">
          <select id="filterAnalysisOS">
            <option value="all">كل التحليلات</option>
            <option value="استوك عادي">استوك عادي</option>
            <option value="استوك للصنف">استوك للصنف</option>
            <option value="أوفر استوك">أوفر استوك</option>
            <option value="مراجعة">مراجعة</option>
          </select>
          <button class="btn-primary" id="exportOS" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div id="osResults"></div>
      </div>`;

    this.wireUploadZones(['zoneRecOS','zoneColOS','zoneBalOS','zoneOS']);
    let currentRows = [];

    const render = ()=>{
      const q = normalize(document.getElementById('searchOS').value);
      const f = document.getElementById('filterAnalysisOS').value;

      let rows = currentRows.filter(r =>
        !q || normalize(r.code || '').includes(q) || normalize(r.name || '').includes(q) ||
        normalize(r.name2 || '').includes(q) || normalize(r.writer || '').includes(q)
      );

      if(f !== 'all') rows = rows.filter(r => r.analysis === f);

      const total = currentRows.length;
      const normalCount = currentRows.filter(r=>r.analysis === 'استوك عادي').length;
      const forItemCount = currentRows.filter(r=>r.analysis === 'استوك للصنف').length;
      const overCount = currentRows.filter(r=>r.analysis === 'أوفر استوك').length;
      const reviewCount = currentRows.filter(r=>r.analysis === 'مراجعة').length;

      if(!rows.length){
        document.getElementById('osResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>${currentRows.length ? 'لا توجد نتائج مطابقة للبحث' : 'لا توجد بيانات — ارفع الملفات واضغط "أوفر استوك"'}</p>
          </div>`;
        return;
      }

      let tableRows = '';
      rows.forEach((r, i)=>{
        let diffClass = '';
        if(r.diff > 0) diffClass = 'badge-match';
        else if(r.diff < 0) diffClass = 'badge-miss';

        let analysisClass = '';
        if(r.analysis === 'أوفر استوك') analysisClass = 'badge-miss';
        else if(r.analysis === 'استوك للصنف') analysisClass = 'badge-match';

        tableRows += `<tr>
          <td>${i+1}</td><td>${r.code || ''}</td><td>${r.name || ''}</td>
          <td>${r.name2 || ''}</td><td>${r.writer || ''}</td>
          <td>${r.stock ?? 0}</td><td>${r.netSale ?? 0}</td>
          <td>${r.orders ?? 0}</td><td>${r.required ?? 0}</td>
          <td><b style="color:${r.overStock > 0 ? '#166534' : '#64748b'}">${r.overStock}</b></td>
          <td>${r.discount ?? 0}</td><td>${r.lastDiscount ?? 0}</td>
          <td>${r.weighted ?? 0}</td>
          <td><span class="${diffClass}">${r.diff}</span></td>
          <td><span class="${analysisClass}" style="font-size:11px">${r.analysis}</span></td>
        </tr>`;
      });

      document.getElementById('osResults').innerHTML = `
        <div class="stats-grid" style="margin:15px 0">
          <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
          <div class="stat-card"><i class="fas fa-box" style="color:var(--muted)"></i><div class="stat-num" style="color:var(--muted)">${normalCount}</div><div class="stat-label">استوك عادي</div></div>
          <div class="stat-card"><i class="fas fa-star" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${forItemCount}</div><div class="stat-label">استوك للصنف</div></div>
          <div class="stat-card"><i class="fas fa-boxes-packing" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${overCount}</div><div class="stat-label">أوفر استوك</div></div>
          <div class="stat-card"><i class="fas fa-triangle-exclamation" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${reviewCount}</div><div class="stat-label">مراجعة</div></div>
        </div>
        <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table>
            <thead>
              <tr>
                <th>#</th><th>الكود</th><th>الاسم</th><th>الصنف</th><th>الكاتب</th>
                <th>ك مخزون</th><th>ك البيع</th><th>الطلبات</th><th>المطلوب</th>
                <th>أوفر استوك</th><th>الخصم</th><th>آخر خصم</th><th>المرجح</th>
                <th>الفرق</th><th>التحليل</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>`;
    };

    document.getElementById('searchOS').oninput = render;
    document.getElementById('filterAnalysisOS').onchange = render;

    document.getElementById('btnRunOverStock').onclick = async ()=>{
      if(!this._check('upload_files')) return;
      const btn = document.getElementById('btnRunOverStock');
      const zRec = document.getElementById('zoneRecOS');
      const zCol = document.getElementById('zoneColOS');
      const zBal = document.getElementById('zoneBalOS');
      const zOS = document.getElementById('zoneOS');

      if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!zOS._file){ showToast('❌ ملف أوفر استوك إلزامي','error'); zOS.scrollIntoView({behavior:'smooth',block:'center'}); return; }

      setLoading(btn, true);
      try{
        currentRows = await Matching.runOverStock(zRec._file, zCol._file, zBal._file, zOS._file);
        Permissions.log('over_stock', {system: 'over_stock', total: currentRows.length});
        render();
        showToast('تم حساب أوفر استوك','success');
      }catch(err){ showToast(err.message || 'حدث خطأ','error'); }
      setLoading(btn, false);
    };

    document.getElementById('btnClearOS').onclick = async ()=>{
      if(!this._check('clear_data')) return;
      if(await confirmModal('حذف','حذف بيانات أوفر استوك؟')){
        currentRows = [];
        document.getElementById('osResults').innerHTML = '';
        Excel.resetAllZones();
        showToast('تم الحذف','success');
      }
    };

    document.getElementById('exportOS').onclick = ()=>{
      if(!this._check('export_excel')) return;
      if(!currentRows.length){ showToast('لا توجد بيانات','error'); return; }
      const out = currentRows.map(r=>({
        'الكود': r.code, 'الاسم': r.name, 'الصنف': r.name2, 'الكاتب': r.writer,
        'ك مخزون': r.stock, 'ك البيع': r.netSale, 'الطلبات': r.orders, 'المطلوب': r.required,
        'أوفر استوك': r.overStock, 'الخصم': r.discount, 'آخر خصم': r.lastDiscount,
        'المرجح': r.weighted, 'الفرق': r.diff, 'التحليل': r.analysis
      }));
      Excel.download(out, 'أوفر_استوك.xlsx', 'أوفر استوك');
    };
  };

  /* ============ الوضع 2: أوفر استوك بالمرجعة (جديد) ============ */
  const renderRefOS = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-weight-hanging"></i> أوفر استوك بالمرجعة</h3>
        <p style="color:var(--muted);margin-bottom:15px">
          <i class="fas fa-info-circle"></i> ارفع الملفات (الوارد اختياري)
        </p>
        ${this.uploadZone('zoneRRec','الملف 1: الوارد (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-down-to-line')}
        ${this.uploadZone('zoneRCol','الملف 2: المجمع (الكود، الاسم، س بيع، المرجح، ك صافي بيع) — إلزامي', null, 'fa-layer-group')}
        ${this.uploadZone('zoneRBal','الملف 3: الأرصدة (الكود، المرجح، الكمية، الصنف) — إلزامي', null, 'fa-coins')}
        ${this.uploadZone('zoneROS','الملف 4: أوفر استوك (الكود، الاسم، الصنف، الكاتب، الطلبات، الخصم) — إلزامي', null, 'fa-boxes-packing')}
        <div class="action-row">
          <button class="btn-primary" id="btnRunROS"><i class="fas fa-calculator"></i> أوفر استوك بالمرجعة</button>
          <button class="btn-ghost" id="btnClearROS"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <input type="text" id="searchROS" placeholder="🔍 بحث بالكود أو الاسم أو الصنف...">
          <select id="filterAnalysisROS">
            <option value="all">كل التحليلات</option>
            <option value="استوك عادي">استوك عادي</option>
            <option value="استوك للصنف">استوك للصنف</option>
            <option value="أوفر استوك">أوفر استوك</option>
            <option value="مراجعة">مراجعة</option>
          </select>
          <button class="btn-primary" id="exportROS" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div id="rosResults"></div>
      </div>`;

    this.wireUploadZones(['zoneRRec','zoneRCol','zoneRBal','zoneROS']);
    let currentRows = [];

    const render = ()=>{
      const q = normalize(document.getElementById('searchROS').value);
      const f = document.getElementById('filterAnalysisROS').value;

      let rows = currentRows.filter(r =>
        !q || normalize(r.code || '').includes(q) || normalize(r.name || '').includes(q) ||
        normalize(r.name2 || '').includes(q) || normalize(r.writer || '').includes(q)
      );

      if(f !== 'all') rows = rows.filter(r => r.analysis === f);

      const total = currentRows.length;
      const normalCount = currentRows.filter(r=>r.analysis === 'استوك عادي').length;
      const forItemCount = currentRows.filter(r=>r.analysis === 'استوك للصنف').length;
      const overCount = currentRows.filter(r=>r.analysis === 'أوفر استوك').length;
      const reviewCount = currentRows.filter(r=>r.analysis === 'مراجعة').length;

      if(!rows.length){
        document.getElementById('rosResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>${currentRows.length ? 'لا توجد نتائج مطابقة للبحث' : 'لا توجد بيانات — ارفع الملفات واضغط "أوفر استوك بالمرجعة"'}</p>
          </div>`;
        return;
      }

      let tableRows = '';
      rows.forEach((r, i)=>{
        let diffClass = '';
        if(r.diff > 0) diffClass = 'badge-match';
        else if(r.diff < 0) diffClass = 'badge-miss';

        let analysisClass = '';
        if(r.analysis === 'أوفر استوك') analysisClass = 'badge-miss';
        else if(r.analysis === 'استوك للصنف') analysisClass = 'badge-match';

        tableRows += `<tr>
          <td>${i+1}</td><td>${r.code || ''}</td><td>${r.name || ''}</td>
          <td>${r.name2 || ''}</td><td>${r.writer || ''}</td>
          <td>${r.stock ?? 0}</td><td>${r.netSale ?? 0}</td>
          <td>${r.orders ?? 0}</td><td>${r.required ?? 0}</td>
          <td><b style="color:${r.overStock > 0 ? '#166534' : '#64748b'}">${r.overStock}</b></td>
          <td>${r.discount ?? 0}</td><td>${r.lastDiscount ?? 0}</td>
          <td>${r.weighted ?? 0}</td>
          <td><span class="${diffClass}">${r.diff}</span></td>
          <td><span class="${analysisClass}" style="font-size:11px">${r.analysis}</span></td>
        </tr>`;
      });

      document.getElementById('rosResults').innerHTML = `
        <div class="stats-grid" style="margin:15px 0">
          <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
          <div class="stat-card"><i class="fas fa-box" style="color:var(--muted)"></i><div class="stat-num" style="color:var(--muted)">${normalCount}</div><div class="stat-label">استوك عادي</div></div>
          <div class="stat-card"><i class="fas fa-star" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${forItemCount}</div><div class="stat-label">استوك للصنف</div></div>
          <div class="stat-card"><i class="fas fa-boxes-packing" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${overCount}</div><div class="stat-label">أوفر استوك</div></div>
          <div class="stat-card"><i class="fas fa-triangle-exclamation" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${reviewCount}</div><div class="stat-label">مراجعة</div></div>
        </div>
        <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${total} صف</div>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table>
            <thead>
              <tr>
                <th>#</th><th>الكود</th><th>الاسم</th><th>الصنف</th><th>الكاتب</th>
                <th>ك المخزون</th><th>ك صافي بيع</th><th>الطلبات</th><th>المطلوب</th>
                <th>أوفر استوك</th><th>الخصم</th><th>آخر خصم</th><th>المرجح</th>
                <th>الفرق</th><th>التحليل</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>`;
    };

    document.getElementById('searchROS').oninput = render;
    document.getElementById('filterAnalysisROS').onchange = render;

    document.getElementById('btnRunROS').onclick = async ()=>{
      if(!this._check('upload_files')) return;
      const btn = document.getElementById('btnRunROS');
      const zRec = document.getElementById('zoneRRec');
      const zCol = document.getElementById('zoneRCol');
      const zBal = document.getElementById('zoneRBal');
      const zOS = document.getElementById('zoneROS');

      if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!zBal._file){ showToast('❌ ملف الأرصدة إلزامي','error'); zBal.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!zOS._file){ showToast('❌ ملف أوفر استوك إلزامي','error'); zOS.scrollIntoView({behavior:'smooth',block:'center'}); return; }

      setLoading(btn, true);
      try{
        currentRows = await Matching.runOverStockRef(zRec._file, zCol._file, zBal._file, zOS._file);
        Permissions.log('over_stock_ref', {system: 'over_stock', total: currentRows.length});
        render();
        showToast(`تم حساب أوفر استوك بالمرجعة: ${currentRows.length} صنف`, 'success');
      }catch(err){
        console.error('❌ خطأ:', err);
        showToast(err.message || 'حدث خطأ','error');
      }
      setLoading(btn, false);
    };

    document.getElementById('btnClearROS').onclick = async ()=>{
      if(!this._check('clear_data')) return;
      if(await confirmModal('حذف','حذف بيانات أوفر استوك بالمرجعة؟')){
        currentRows = [];
        document.getElementById('rosResults').innerHTML = '';
        Excel.resetAllZones();
        showToast('تم الحذف','success');
      }
    };

    document.getElementById('exportROS').onclick = ()=>{
      if(!this._check('export_excel')) return;
      if(!currentRows.length){ showToast('لا توجد بيانات','error'); return; }
      const out = currentRows.map(r=>({
        'الكود': r.code, 'الاسم': r.name, 'الصنف': r.name2, 'الكاتب': r.writer,
        'ك المخزون': r.stock, 'ك صافي بيع': r.netSale, 'الطلبات': r.orders, 'المطلوب': r.required,
        'أوفر استوك': r.overStock, 'الخصم': r.discount, 'آخر خصم': r.lastDiscount,
        'المرجح': r.weighted, 'الفرق': r.diff, 'التحليل': r.analysis
      }));
      Excel.download(out, 'أوفر_استوك_بالمرجعة.xlsx', 'أوفر استوك بالمرجعة');
    };
  };

  renderMode();
  return;
}

    /* ============================================================
   T) مطابق طيبة كير — تابين
   ============================================================ */
if(view === 'taiba-match'){
  el.innerHTML = `
    <div class="card">
      <h3><i class="fas fa-link"></i> مطابق طيبة كير</h3>
      <div class="sub-tabs" id="taibaModeTabs" style="margin-bottom:15px">
        <button class="active" data-mode="match"><i class="fas fa-code-compare"></i> مطابقة طيبة كير</button>
        <button data-mode="pull"><i class="fas fa-download"></i> سحب طيبة كير</button>
        <button data-mode="general"><i class="fas fa-layer-group"></i> مصفر الجملة</button>
      </div>
      <div id="taibaContent"></div>
    </div>`;

  const content = document.getElementById('taibaContent');
  let currentMode = 'match';

  document.querySelectorAll('#taibaModeTabs button').forEach(btn=>{
    btn.onclick = ()=>{
      document.querySelectorAll('#taibaModeTabs button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      currentMode = btn.dataset.mode;
      renderMode();
    };
  });

  const renderMode = ()=>{
    if(currentMode === 'match') renderMatchMode();
    else if(currentMode === 'pull') renderPullMode();
    else if(currentMode === 'general') renderGeneralMode();
  };

  /* ============ وضع 1: مطابقة طيبة كير ============ */
  const renderMatchMode = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-code-compare"></i> مطابقة طيبة كير — 3 ملفات</h3>
        <p style="color:var(--muted);margin-bottom:15px">
          <i class="fas fa-info-circle"></i> ارفع الملفات الثلاثة ثم اضغط "مطابقة"
        </p>
        ${this.uploadZone('zoneTMLink','الملف 1: الربط (كود طيبة، كود الفرع، الصنف، السعر، الخصم، الكمية)', null, 'fa-link')}
        ${this.uploadZone('zoneTMTiba','الملف 2: طيبة كير (الكود، الصنف، السعر، الخصم، الكمية)', null, 'fa-database')}
        ${this.uploadZone('zoneTMCol','الملف 3: المجمع (الكود، الصنف)', null, 'fa-layer-group')}
        <div class="action-row">
          <button class="btn-primary" id="btnRunTM"><i class="fas fa-play"></i> مطابقة</button>
          <button class="btn-ghost" id="btnClearTM"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <input type="text" id="searchTM" placeholder="🔍 بحث بالصنف أو الكود...">
          <button class="btn-primary" id="exportTM" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div id="tmResults"></div>
      </div>`;

    this.wireUploadZones(['zoneTMLink','zoneTMTiba','zoneTMCol']);
    let baseRows = [];

    const render = ()=>{
      const q = normalize(document.getElementById('searchTM').value);
      let rows = baseRows.filter(r =>
        !q || normalize(r.name).includes(q) ||
        normalize(r.tibaCode).includes(q) ||
        normalize(r.branchCode).includes(q)
      );

      if(!rows.length){
        document.getElementById('tmResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>${baseRows.length ? 'لا توجد نتائج' : 'ارفع الملفات الثلاثة واضغط "مطابقة"'}</p>
          </div>`;
        return;
      }

      let tableRows = '';
      rows.forEach((r,i)=>{
        tableRows += `<tr>
          <td>${i+1}</td>
          <td>${r.tibaCode || '—'}</td>
          <td>${r.branchCode || '—'}</td>
          <td>${r.name || ''}</td>
          <td>${r.price ?? ''}</td>
          <td>${r.discount ?? ''}</td>
          <td>${r.qty ?? ''}</td>
        </tr>`;
      });

      document.getElementById('tmResults').innerHTML = `
        <div class="stats-grid" style="margin:15px 0">
          <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${baseRows.length}</div><div class="stat-label">إجمالي الأصناف</div></div>
          <div class="stat-card"><i class="fas fa-circle-check" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${baseRows.filter(r=>r.tibaCode).length}</div><div class="stat-label">لها كود طيبة</div></div>
          <div class="stat-card"><i class="fas fa-link" style="color:var(--primary)"></i><div class="stat-num" style="color:var(--primary)">${baseRows.filter(r=>r.branchCode).length}</div><div class="stat-label">لها كود فرع</div></div>
        </div>
        <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${baseRows.length} صف</div>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table>
            <thead><tr>
              <th>#</th><th>كود طيبة كير</th><th>كود الفرع</th><th>الصنف</th>
              <th>السعر</th><th>الخصم</th><th>الكمية</th>
            </tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>`;
    };

    document.getElementById('searchTM').oninput = render;

    document.getElementById('btnRunTM').onclick = async ()=>{
      const btn = document.getElementById('btnRunTM');
      const z1 = document.getElementById('zoneTMLink');
      const z2 = document.getElementById('zoneTMTiba');
      const z3 = document.getElementById('zoneTMCol');
      if(!z1._file){ showToast('❌ الملف 1 غير صالح','error'); z1.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!z2._file){ showToast('❌ الملف 2 غير صالح','error'); z2.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!z3._file){ showToast('❌ الملف 3 غير صالح','error'); z3.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      setLoading(btn, true);
      try{
        const res = await Matching.runTaibaMatch(z1._file, z2._file, z3._file);
        baseRows = res.rows;
        render();
        showToast(`تمت المطابقة: ${res.total} صنف`,'success');
      }catch(err){ showToast(err.message || 'حدث خطأ','error'); }
      setLoading(btn, false);
    };

    document.getElementById('btnClearTM').onclick = async ()=>{
      if(await confirmModal('حذف','حذف البيانات؟')){
        baseRows = [];
        document.getElementById('tmResults').innerHTML = '';
        Excel.resetAllZones();
        showToast('تم الحذف','success');
      }
    };

    document.getElementById('exportTM').onclick = ()=>{
      if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }
      const out = baseRows.map(r=>({
        'كود طيبة كير': r.tibaCode || '',
        'كود الفرع': r.branchCode || '',
        'الصنف': r.name || '',
        'السعر': r.price ?? '',
        'الخصم': r.discount ?? '',
        'الكمية': r.qty ?? ''
      }));
      Excel.download(out, 'مطابقة_طيبة_كير.xlsx', 'مطابقة طيبة كير');
    };

    render();
  };

  /* ============ وضع 2: سحب طيبة كير ============ */
  const renderPullMode = ()=>{
    content.innerHTML = `
      <div class="card" style="background:#f8fafc">
        <h3><i class="fas fa-download"></i> سحب طيبة كير — 4 ملفات</h3>
        <p style="color:var(--muted);margin-bottom:15px">
          <i class="fas fa-info-circle"></i> الملف 4 (الطلبات) اختياري — إن لم يُرفع تكون ك الطلبات = 0
        </p>
        ${this.uploadZone('zoneTPLink','الملف 1: الربط (كود طيبة، كود الفرع، الصنف، السعر، الخصم، الكمية)', null, 'fa-link')}
        ${this.uploadZone('zoneTPTiba','الملف 2: طيبة كير (الكود، الصنف، الخصم، الكمية)', null, 'fa-database')}
        ${this.uploadZone('zoneTPCol','الملف 3: المجمع (الكود، الصنف، ك مخزون، ك صافي بيع)', null, 'fa-layer-group')}
        ${this.uploadZone('zoneTPOrd','الملف 4: الطلبات (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-up-from-line')}
        <div class="action-row">
          <button class="btn-primary" id="btnRunTP"><i class="fas fa-play"></i> الفرق</button>
          <button class="btn-ghost" id="btnClearTP"><i class="fas fa-trash-can"></i> حذف البيانات</button>
        </div>
        <div class="toolbar">
          <input type="text" id="searchTP" placeholder="🔍 بحث بالصنف أو الكود...">
          <select id="sortTP">
            <option value="desc">⬇️ المطلوب (الأكبر → الأصغر)</option>
            <option value="asc">⬆️ المطلوب (الأصغر → الأكبر)</option>
            <option value="all">📋 الكل (بدون ترتيب)</option>
          </select>
          <button class="btn-primary" id="exportTP" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
        </div>
        <div id="tpResults"></div>
      </div>`;

    this.wireUploadZones(['zoneTPLink','zoneTPTiba','zoneTPCol','zoneTPOrd']);
    let baseRows = [];

    const render = ()=>{
      const q = normalize(document.getElementById('searchTP').value);
      const sort = document.getElementById('sortTP').value;

      let rows = baseRows.filter(r =>
        !q || normalize(r.name).includes(q) ||
        normalize(r.tibaCode).includes(q) ||
        normalize(r.branchCode).includes(q)
      );

      if(sort === 'desc') rows = [...rows].sort((a,b)=>b.required - a.required);
      else if(sort === 'asc') rows = [...rows].sort((a,b)=>a.required - b.required);

      if(!rows.length){
        document.getElementById('tpResults').innerHTML = `
          <div style="text-align:center;padding:40px;color:var(--muted)">
            <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
            <p>${baseRows.length ? 'لا توجد نتائج' : 'ارفع الملفات واضغط "الفرق"'}</p>
          </div>`;
        return;
      }

      let tableRows = '';
      rows.forEach((r,i)=>{
        const reqClass = r.required > 0 ? 'badge-miss' : (r.required < 0 ? 'badge-match' : '');
        tableRows += `<tr>
          <td>${i+1}</td>
          <td>${r.tibaCode || ''}</td>
          <td>${r.branchCode || ''}</td>
          <td>${r.name || ''}</td>
          <td>${r.price ?? ''}</td>
          <td>${r.discount ?? ''}</td>
          <td>${r.qty ?? ''}</td>
          <td>${r.stock ?? 0}</td>
          <td>${r.netSale ?? 0}</td>
          <td>${r.orders ?? 0}</td>
          <td>${r.totalQty ?? 0}</td>
          <td><span class="${reqClass}" style="min-width:60px;display:inline-flex;justify-content:center">${r.required}</span></td>
        </tr>`;
      });

      const positive = baseRows.filter(r=>r.required > 0).length;
      const negative = baseRows.filter(r=>r.required < 0).length;

      document.getElementById('tpResults').innerHTML = `
        <div class="stats-grid" style="margin:15px 0">
          <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${baseRows.length}</div><div class="stat-label">إجمالي</div></div>
          <div class="stat-card"><i class="fas fa-arrow-trend-up" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${positive}</div><div class="stat-label">المطلوب > 0</div></div>
          <div class="stat-card"><i class="fas fa-arrow-trend-down" style="color:var(--success)"></i><div class="stat-num" style="color:var(--success)">${negative}</div><div class="stat-label">المطلوب < 0</div></div>
        </div>
        <div style="margin:10px 0;color:var(--muted);font-size:13px"><i class="fas fa-info-circle"></i> يُعرض ${rows.length} من ${baseRows.length} صف</div>
        <div class="table-wrap" style="max-height:70vh;overflow:auto">
          <table>
            <thead><tr>
              <th>#</th><th>كود طيبة كير</th><th>كود الفرع</th><th>الصنف</th>
              <th>السعر</th><th>الخصم</th><th>الكمية</th>
              <th>ك مخزون</th><th>ك صافي بيع</th><th>ك الطلبات</th>
              <th>إجمالي الكمية</th><th>المطلوب</th>
            </tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>`;
    };

    document.getElementById('searchTP').oninput = render;
    document.getElementById('sortTP').onchange = render;

    document.getElementById('btnRunTP').onclick = async ()=>{
      const btn = document.getElementById('btnRunTP');
      const z1 = document.getElementById('zoneTPLink');
      const z2 = document.getElementById('zoneTPTiba');
      const z3 = document.getElementById('zoneTPCol');
      const z4 = document.getElementById('zoneTPOrd');
      if(!z1._file){ showToast('❌ الملف 1 غير صالح','error'); z1.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!z2._file){ showToast('❌ الملف 2 غير صالح','error'); z2.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      if(!z3._file){ showToast('❌ الملف 3 غير صالح','error'); z3.scrollIntoView({behavior:'smooth',block:'center'}); return; }
      setLoading(btn, true);
      try{
        const res = await Matching.runTaibaPull(z1._file, z2._file, z3._file, z4._file || null);
        baseRows = res.rows;
        render();
        showToast(`تم الحساب: ${res.total} صنف`,'success');
      }catch(err){ showToast(err.message || 'حدث خطأ','error'); }
      setLoading(btn, false);
    };

    document.getElementById('btnClearTP').onclick = async ()=>{
      if(await confirmModal('حذف','حذف البيانات؟')){
        baseRows = [];
        document.getElementById('tpResults').innerHTML = '';
        Excel.resetAllZones();
        showToast('تم الحذف','success');
      }
    };

    document.getElementById('exportTP').onclick = ()=>{
      if(!baseRows.length){ showToast('لا توجد بيانات','error'); return; }
      const sort = document.getElementById('sortTP').value;
      let rows = [...baseRows];
      if(sort === 'desc') rows.sort((a,b)=>b.required - a.required);
      else if(sort === 'asc') rows.sort((a,b)=>a.required - b.required);

      const out = rows.map(r=>({
        'كود طيبة كير': r.tibaCode || '',
        'كود الفرع': r.branchCode || '',
        'الصنف': r.name || '',
        'السعر': r.price ?? '',
        'الخصم': r.discount ?? '',
        'الكمية': r.qty ?? '',
        'ك مخزون': r.stock ?? 0,
        'ك صافي بيع': r.netSale ?? 0,
        'ك الطلبات': r.orders ?? 0,
        'إجمالي الكمية': r.totalQty ?? 0,
        'المطلوب': r.required ?? 0
      }));
      Excel.download(out, 'سحب_طيبة_كير.xlsx', 'سحب طيبة كير');
    };

    render();
  };


/* ============ وضع 3: مصفر الجملة ============ */
const renderGeneralMode = ()=>{
  content.innerHTML = `
    <div class="card" style="background:#f8fafc">
      <h3><i class="fas fa-layer-group"></i> مصفر الجملة — 5 ملفات</h3>
      <p style="color:var(--muted);margin-bottom:15px">
        <i class="fas fa-info-circle"></i> الملف 1 (الوارد) و 2 (الطلبات) اختياريان — الملفات 3، 4، 5 إلزامية
      </p>

      ${this.uploadZone('zoneTGFRec','الملف 1: الوارد (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-down-to-line')}
      ${this.uploadZone('zoneTGFOrd','الملف 2: الطلبات (الكود، الكمية، الصنف) — اختياري', null, 'fa-arrow-up-from-line')}
      ${this.uploadZone('zoneTGFCol','الملف 3: المجمع (الكود، الصنف، ك مخزون، ك صافي بيع) — إلزامي', null, 'fa-layer-group')}
      ${this.uploadZone('zoneTGFWhole','الملف 4: الجملة (الكود، المرجح، الكمية، الصنف) — إلزامي', null, 'fa-boxes-stacked')}
      ${this.uploadZone('zoneTGFLink','الملف 5: الربط (كود طيبة، كود الفرع، الصنف، السعر) — إلزامي', null, 'fa-link')}

      <div class="action-row">
        <button class="btn-primary" id="btnRunTGF"><i class="fas fa-calculator"></i> مصفر الجملة</button>
        <button class="btn-ghost" id="btnClearTGF"><i class="fas fa-trash-can"></i> حذف البيانات</button>
      </div>

      <div class="toolbar">
        <button class="btn-primary" id="btnTGFAll" style="width:auto;background:#64748b"><i class="fas fa-list"></i> كل البيانات</button>
        <button class="btn-primary" id="btnTGFMasfar" style="width:auto;background:#ef4444"><i class="fas fa-filter"></i> مصفر الجملة</button>
        <button class="btn-primary" id="btnTGFHaysfar" style="width:auto;background:#f59e0b"><i class="fas fa-filter"></i> هيصفر الجملة</button>
        <button class="btn-primary" id="exportTGF" style="width:auto"><i class="fas fa-file-excel"></i> تحميل Excel</button>
      </div>

      <div class="toolbar">
        <input type="text" id="searchTGF" placeholder="🔍 بحث بالصنف أو الكود...">
      </div>

      <div id="tgfResults"></div>
    </div>`;

  this.wireUploadZones(['zoneTGFRec','zoneTGFOrd','zoneTGFCol','zoneTGFWhole','zoneTGFLink']);
  let data = { all: [], masfar: [], هيسفر: [] };
  let currentView = 'all';

  const cols = [
    { label:'كود طيبة', key:'taibaCode' },
    { label:'كود الفرع', key:'branchCode' },
    { label:'الصنف', key:'name' },
    { label:'السعر', key:'price' },
    { label:'ك مخزون', key:'stock' },
    { label:'ك الوارد', key:'recQty' },
    { label:'ك الطلبات', key:'ordQty' },
    { label:'إجمالي الكمية', key:'totalQty' },
    { label:'ك صافي بيع', key:'netSale' },
    { label:'المطلوب', key:'required' },
    { label:'صنف الجملة', key:'wholeName' },
    { label:'خصم الجملة', key:'wholeDiscount' },
    { label:'كمية الجملة', key:'wholeQty' }
  ];

  const renderTable = (rows, title, color) => {
    if(!rows.length) return `<div style="text-align:center;padding:40px;color:var(--muted)"><i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i><p>${title} — لا توجد بيانات</p></div>`;

    let tableRows = '';
    rows.forEach((r, i)=>{
      tableRows += `<tr><td>${i+1}</td>${cols.map(c=>{
        let val = r[c.key];
        if(val === null || val === undefined) val = '';
        if(c.key === 'required' && val > 0) return `<td><span class="badge-miss"><i class="fas fa-arrow-trend-up"></i> ${val}</span></td>`;
        if(c.key === 'required' && val === 0) return `<td><span class="badge-match"><i class="fas fa-equals"></i> 0</span></td>`;
        return `<td>${val}</td>`;
      }).join('')}</tr>`;
    });

    return `<h3 style="margin:15px 0;color:${color}"><i class="fas fa-table"></i> ${title} (${rows.length} صف)</h3>
      <div class="table-wrap" style="max-height:70vh;overflow:auto">
        <table><thead><tr><th>#</th>${cols.map(c=>`<th>${c.label}</th>`).join('')}</tr></thead>
        <tbody>${tableRows}</tbody></table>
      </div>`;
  };

  const getFilteredRows = (rows) => {
    const q = normalize(document.getElementById('searchTGF')?.value || '');
    if(!q) return rows;
    return rows.filter(r =>
      normalize(r.name || '').includes(q) ||
      normalize(r.taibaCode || '').includes(q) ||
      normalize(r.branchCode || '').includes(q) ||
      normalize(r.wholeName || '').includes(q)
    );
  };

  const render = () => {
    if(!data.all.length && !data.masfar.length && !data.هيسفر.length){
      document.getElementById('tgfResults').innerHTML = `
        <div style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fas fa-inbox" style="font-size:50px;margin-bottom:15px"></i>
          <p>لا توجد بيانات — ارفع الملفات واضغط "مصفر الجملة"</p>
        </div>`;
      return;
    }

    const total = data.all.length;
    const masfarCount = data.masfar.length;
    const haysfarCount = data.هيسفر.length;

    let html = `<div class="stats-grid" style="margin:15px 0">
      <div class="stat-card"><i class="fas fa-list-ol"></i><div class="stat-num">${total}</div><div class="stat-label">إجمالي</div></div>
      <div class="stat-card"><i class="fas fa-filter" style="color:var(--danger)"></i><div class="stat-num" style="color:var(--danger)">${masfarCount}</div><div class="stat-label">مصفر الجملة</div></div>
      <div class="stat-card"><i class="fas fa-filter" style="color:var(--accent)"></i><div class="stat-num" style="color:var(--accent)">${haysfarCount}</div><div class="stat-label">هيصفر الجملة</div></div>
    </div>`;

    if(currentView === 'all'){
      const filtered = getFilteredRows(data.all);
      html += renderTable(filtered, 'جميع البيانات', 'var(--primary)');
    } else if(currentView === 'masfar'){
      const filtered = getFilteredRows(data.masfar);
      html += renderTable(filtered, 'مصفر الجملة (المطلوب ≠ 0 + إجمالي ≤ 10)', 'var(--danger)');
    } else if(currentView === 'haysfar'){
      const filtered = getFilteredRows(data.هيسفر);
      html += renderTable(filtered, 'هيصفر الجملة (المطلوب > 5 + إجمالي 11–2000)', 'var(--accent)');
    }

    document.getElementById('tgfResults').innerHTML = html;

    ['btnTGFAll','btnTGFMasfar','btnTGFHaysfar'].forEach(id=>{
      const btn = document.getElementById(id);
      if(btn) btn.onclick = () => {
        currentView = id === 'btnTGFAll' ? 'all' : id === 'btnTGFMasfar' ? 'masfar' : 'haysfar';
        render();
      };
    });
  };

  render();

  document.getElementById('searchTGF').oninput = render;

  document.getElementById('btnRunTGF').onclick = async ()=>{
    if(!this._check('upload_files')) return;
    const btn = document.getElementById('btnRunTGF');
    const zRec   = document.getElementById('zoneTGFRec');
    const zOrd   = document.getElementById('zoneTGFOrd');
    const zCol   = document.getElementById('zoneTGFCol');
    const zWhole = document.getElementById('zoneTGFWhole');
    const zLink  = document.getElementById('zoneTGFLink');

    if(!zCol._file){ showToast('❌ ملف المجمع إلزامي','error'); zCol.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!zWhole._file){ showToast('❌ ملف الجملة إلزامي','error'); zWhole.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    if(!zLink._file){ showToast('❌ ملف الربط إلزامي','error'); zLink.scrollIntoView({behavior:'smooth',block:'center'}); return; }

    setLoading(btn, true);
    try{
      data = await Matching.runTaibaGeneralFilter(
        zRec._file, zOrd._file, zCol._file, zWhole._file, zLink._file
      );
      Permissions.log('taiba_general_filter', {system: 'taiba_match', total: data.all.length});
      currentView = 'all';
      render();
      showToast(`تم الحساب: ${data.all.length} صنف (مصفر ${data.masfar.length} / هيصفر ${data.هيسفر.length})`, 'success');
    }catch(err){
      console.error('❌ خطأ:', err);
      showToast(err.message || 'حدث خطأ','error');
    }
    setLoading(btn, false);
  };

  document.getElementById('btnClearTGF').onclick = async ()=>{
    if(!this._check('clear_data')) return;
    if(await confirmModal('حذف','حذف بيانات مصفر الجملة؟')){
      data = { all: [], masfar: [], هيسفر: [] };
      document.getElementById('tgfResults').innerHTML = '';
      Excel.resetAllZones();
      showToast('تم الحذف','success');
      render();
    }
  };

  document.getElementById('exportTGF').onclick = ()=>{
    if(!this._check('export_excel')) return;
    let exportRows = [], title = 'مصفر الجملة';
    if(currentView === 'all'){ exportRows = getFilteredRows(data.all); title = 'جميع البيانات'; }
    else if(currentView === 'masfar'){ exportRows = getFilteredRows(data.masfar); title = 'مصفر الجملة'; }
    else if(currentView === 'haysfar'){ exportRows = getFilteredRows(data.هيسفر); title = 'هيصفر الجملة'; }

    if(!exportRows.length){ showToast('لا توجد بيانات','error'); return; }
    const out = exportRows.map(r=>{ const o = {}; cols.forEach(c => { o[c.label] = r[c.key] ?? ''; }); return o; });
    Excel.download(out, `${title}.xlsx`, title);
  };
};



  renderMode();
  return;
}


  },

  uploadZone(id, label, requiredColumns = null, icon = 'fa-cloud-arrow-up'){
    const dataReq = requiredColumns ? `data-required="${requiredColumns.join(',')}"` : '';
    return `<div class="upload-zone" id="${id}" ${dataReq}>
      <i class="fas ${icon}"></i>
      <p>${label}</p>
      <div class="file-name"></div>
      <div class="file-info"></div>
      <div class="file-error"></div>
      <input type="file" accept=".xlsx,.xls,.csv">
    </div>`;
  },

  wireUploadZones(ids){
    ids.forEach(id => {
      const zone = document.getElementById(id);
      if(!zone){ console.error('❌ صندوق الرفع غير موجود:', id); return; }
      const req = zone.dataset.required ? zone.dataset.required.split(',') : null;
      Excel.setupUpload(id, req);
    });
  },

  buildTable(rows, cols, keys){
    if(!rows.length) return '';
    return `<div class="table-wrap"><table>
      <thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${keys.map(k=>`<td>${r[k] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  },

  tableSizeControls(tableWrapId){
    return `
      <div style="display:flex;gap:6px;justify-content:flex-end;margin-bottom:8px;flex-wrap:wrap">
        <button class="btn-ghost" style="width:auto;padding:6px 12px;margin:0" onclick="Dashboard.resizeTable('${tableWrapId}','small')" title="جدول صغير">
          <i class="fas fa-compress"></i> صغير
        </button>
        <button class="btn-ghost" style="width:auto;padding:6px 12px;margin:0" onclick="Dashboard.resizeTable('${tableWrapId}','medium')" title="جدول متوسط">
          <i class="fas fa-arrows-alt-h"></i> متوسط
        </button>
        <button class="btn-ghost" style="width:auto;padding:6px 12px;margin:0" onclick="Dashboard.resizeTable('${tableWrapId}','large')" title="جدول كبير">
          <i class="fas fa-expand"></i> كبير
        </button>
        <button class="btn-ghost" style="width:auto;padding:6px 12px;margin:0" onclick="Dashboard.resizeTable('${tableWrapId}','full')" title="ملء الشاشة">
          <i class="fas fa-expand-arrows-alt"></i> ملء الشاشة
        </button>
      </div>
    `;
  },

  resizeTable(tableWrapId, size){
    const wrap = document.getElementById(tableWrapId);
    if(!wrap) return;
    const sizes = {
      small:  { height: '300px', minWidth: '900px'  },
      medium: { height: '500px', minWidth: '1100px' },
      large:  { height: '70vh',  minWidth: '1400px' },
      full:   { height: '90vh',  minWidth: '100%'   }
    };
    const s = sizes[size] || sizes.medium;
    wrap.style.maxHeight = s.height;
    const table = wrap.querySelector('table');
    if(table) table.style.minWidth = s.minWidth;
    const labels = { small:'صغير', medium:'متوسط', large:'كبير', full:'ملء الشاشة' };
    showToast(`حجم الجدول: ${labels[size] || 'متوسط'}`, 'info');
  },

  renderAdmin(){
    const el = document.getElementById('page-admin');
    el.classList.remove('hidden');
    el.classList.add('active');
    document.getElementById('page-home').classList.add('hidden');
    document.getElementById('page-branch').classList.add('hidden');

    el.querySelectorAll('.tab-btn').forEach(btn=>{
      btn.onclick = ()=>{
        el.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active'));
        btn.classList.add('active');
        el.querySelectorAll('.tab-panel').forEach(p=>p.classList.add('hidden'));
        document.getElementById(btn.dataset.tab).classList.remove('hidden');
      };
    });
    this.renderAdminHome();
    this.renderAdminUsers();
    this.renderAdminPerms();
  },

  renderAdminHome(){
    const el = document.getElementById('admin-home');
    const branchesCount = Object.keys(BRANCHES).length;
    let totalItems = 0, totalWhole = 0, totalFax = 0, totalFilter = 0, totalOS = 0;
    Object.values(App.branchesData).forEach(b=>{
      totalItems += (b.itemsMatch||[]).length;
      totalWhole += (b.wholeDiff||[]).length;
      totalFax += (b.faxDiff||[]).length;
      totalFilter += ((b.faxFilter?.masfar||[]).length + (b.faxFilter?.هيسفر||[]).length);
      totalOS += (b.overStock||[]).length;
    });
    el.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><i class="fas fa-store"></i><div class="stat-num">${branchesCount}</div><div class="stat-label">عدد الفروع</div></div>
        <div class="stat-card"><i class="fas fa-table-cells-large"></i><div class="stat-num">${totalItems}</div><div class="stat-label">مطابقات الأصناف</div></div>
        <div class="stat-card"><i class="fas fa-people-arrows"></i><div class="stat-num">${totalWhole}</div><div class="stat-label">فرق الجملة</div></div>
        <div class="stat-card"><i class="fas fa-receipt"></i><div class="stat-num">${totalFax}</div><div class="stat-label">فرق الفاكسات</div></div>
        <div class="stat-card"><i class="fas fa-filter"></i><div class="stat-num">${totalFilter}</div><div class="stat-label">مصفر الفاكسات</div></div>
        <div class="stat-card"><i class="fas fa-boxes-packing"></i><div class="stat-num">${totalOS}</div><div class="stat-label">أوفر استوك</div></div>
      </div>
      <div class="card"><h3><i class="fas fa-chart-line"></i> تحليل بياني لكل الفروع</h3>
        <div class="table-wrap" style="margin-top:15px"><table>
          <thead><tr><th>الفرع</th><th>مطابقة</th><th>فرق الجملة</th><th>فرق الفاكسات</th><th>مصفر</th><th>أوفر استوك</th></tr></thead>
          <tbody>
          ${Object.entries(BRANCHES).map(([k,v])=>{
            const b = App.branchesData[k]||{};
            return `<tr><td><i class="fas ${v.icon}"></i> ${v.name}</td><td>${(b.itemsMatch||[]).length}</td><td>${(b.wholeDiff||[]).length}</td><td>${(b.faxDiff||[]).length}</td><td>${((b.faxFilter?.masfar||[]).length + (b.faxFilter?.هيسفر||[]).length)}</td><td>${(b.overStock||[]).length}</td></tr>`;
          }).join('')}
          </tbody>
        </table></div>
      </div>`;
  },

  renderAdminUsers(){
    const el = document.getElementById('admin-users');
    if(!App.users || typeof App.users !== 'object') App.users = {};
    const usersArr = Object.values(App.users).filter(u => u && u.user);
    el.innerHTML = `
      <div class="card"><h3><i class="fas fa-user-plus"></i> إنشاء مستخدم جديد</h3>
        <div class="input-group"><i class="fas fa-store"></i><input id="newUserBranch" placeholder="الفرع (smart / san / taiba / dawa / rawi / admin)"></div>
        <div class="input-group"><i class="fas fa-user"></i><input id="newUserName" placeholder="اسم المستخدم"></div>
        <div class="input-group"><i class="fas fa-key"></i><input id="newUserPass" placeholder="الرقم السري"></div>
        <button class="btn-primary" id="btnCreateUser"><i class="fas fa-plus"></i> إنشاء</button>
        <div style="margin-top:20px">
          <h3 style="margin-bottom:10px"><i class="fas fa-users"></i> المستخدمون (${usersArr.length})</h3>
          <div class="table-wrap"><table>
            <thead><tr><th>المستخدم</th><th>الفرع</th><th>الدور</th><th>الحالة</th><th>إجراءات</th></tr></thead>
            <tbody>
            ${usersArr.length ? usersArr.map(u=>`<tr>
              <td><i class="fas fa-user"></i> ${u.user}</td><td>${u.branch || '—'}</td>
              <td>${u.role === 'developer' ? 'مطور' : u.role === 'admin' ? 'أدمن' : 'فرع'}</td>
              <td>${u.disabled ? '<i class="fas fa-circle-pause"></i> موقوف' : '<i class="fas fa-circle-check"></i> نشط'}</td>
              <td>${u.role === 'developer' ? '—' : `<div class="row-actions">
                <button class="${u.disabled ? 'btn-ok' : 'btn-warn'}" onclick="Dashboard.toggleUser('${u.user}')"><i class="fas ${u.disabled?'fa-check':'fa-pause'}"></i>${u.disabled?'تفعيل':'إيقاف'}</button>
                <button class="btn-del" onclick="Dashboard.deleteUser('${u.user}')"><i class="fas fa-trash"></i> حذف</button>
              </div>`}</td>
            </tr>`).join('') : `<tr><td colspan="5" style="text-align:center">لا يوجد مستخدمون</td></tr>`}
            </tbody>
          </table></div>
        </div>
      </div>`;

    document.getElementById('btnCreateUser').onclick = ()=>{
      const branch = document.getElementById('newUserBranch').value.trim().toLowerCase();
      const name = document.getElementById('newUserName').value.trim();
      const pass = document.getElementById('newUserPass').value.trim();
      if(!branch || !name || !pass){ showToast('يرجى ملء كل الحقول','error'); return; }
      const validBranches = ['smart','san','taiba','dawa','rawi','admin'];
      if(!validBranches.includes(branch)){ showToast('اسم الفرع غير صحيح','error'); return; }
      if(Object.values(App.users).some(u => u && typeof u.user === 'string' && u.user.toLowerCase() === name.toLowerCase())){
        showToast('اسم المستخدم موجود بالفعل','error'); return;
      }
      const role = branch === 'admin' ? 'admin' : 'branch';
      App.users[name] = { user: name, pass, role, branch };
      App.saveUsers();
      showToast('تم إنشاء المستخدم بنجاح','success');
      document.getElementById('newUserBranch').value = '';
      document.getElementById('newUserName').value = '';
      document.getElementById('newUserPass').value = '';
      this.renderAdminUsers();
      this.renderAdminPerms();
    };
  },

  toggleUser(name){
    if(!App.users || typeof App.users !== 'object') App.users = {};
    const u = App.users[name];
    if(!u) return;
    if(u.role === 'developer'){ showToast('لا يمكن إيقاف حساب المطور','error'); return; }
    u.disabled = !u.disabled;
    App.saveUsers();
    this.renderAdminUsers();
    this.renderAdminPerms();
    showToast('تم تحديث حالة المستخدم','success');
  },

  async deleteUser(name){
    if(!App.users || typeof App.users !== 'object') App.users = {};
    const u = App.users[name];
    if(!u) return;
    if(u.role === 'developer'){ showToast('لا يمكن حذف المطور','error'); return; }
    if(App.currentUser && App.currentUser.user === name){ showToast('لا يمكنك حذف حسابك','error'); return; }
    const ok = await confirmModal('حذف المستخدم', `حذف "${name}" نهائياً؟`);
    if(!ok) return;
    delete App.users[name];
    App.saveUsers();
    this.renderAdminUsers();
    this.renderAdminPerms();
    showToast(`تم حذف "${name}"`,'success');
  },

  renderAdminPerms(){
    const el = document.getElementById('admin-perms');
    if(!App.users || typeof App.users !== 'object') App.users = {};
    const usersArr = Object.values(App.users).filter(u => u && u.user);
    el.innerHTML = `
      <div class="card"><h3><i class="fas fa-user-lock"></i> الصلاحيات</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>المستخدم</th><th>الفرع</th><th>الحالة</th><th>إجراءات</th></tr></thead>
          <tbody>
          ${usersArr.length ? usersArr.map(u=>`<tr>
            <td><i class="fas fa-user"></i> ${u.user}</td><td>${u.branch || '—'}</td>
            <td>${u.disabled ? '<i class="fas fa-circle-pause"></i> موقوف' : '<i class="fas fa-circle-check"></i> نشط'}</td>
            <td>${u.role === 'developer' ? '—' : `<div class="row-actions">
              <button class="${u.disabled ? 'btn-ok' : 'btn-warn'}" onclick="Dashboard.toggleUser('${u.user}')"><i class="fas ${u.disabled?'fa-check':'fa-pause'}"></i>${u.disabled?'تفعيل':'إيقاف'}</button>
              <button class="btn-del" onclick="Dashboard.deleteUser('${u.user}')"><i class="fas fa-trash"></i> حذف</button>
            </div>`}</td>
          </tr>`).join('') : `<tr><td colspan="4" style="text-align:center">لا يوجد مستخدمون</td></tr>`}
          </tbody>
        </table></div>
      </div>`;
  },

  renderDevHome(){
    const el = document.getElementById('page-branch');
    el.classList.remove('hidden');
    el.classList.add('active');
    document.getElementById('page-home').classList.add('hidden');
    document.getElementById('page-admin').classList.add('hidden');

    el.innerHTML = `
      <div class="branch-header">
        <h1><i class="fas fa-code"></i> لوحة المطور</h1>
        <p><i class="fas fa-user-tie"></i> Developer M.SH — متابعة كاملة لكل الفروع</p>
      </div>
      <div class="stats-grid">
        ${Object.entries(BRANCHES).map(([k,v])=>{
          const b = App.branchesData[k]||{};
          return `<div class="stat-card">
            <i class="fas ${v.icon}"></i>
            <div class="stat-num" style="font-size:16px">${v.name}</div>
            <div class="stat-label">
              <i class="fas fa-table-cells-large"></i> ${(b.itemsMatch||[]).length} |
              <i class="fas fa-people-arrows"></i> ${(b.wholeDiff||[]).length} |
              <i class="fas fa-receipt"></i> ${(b.faxDiff||[]).length} |
              <i class="fas fa-boxes-packing"></i> ${(b.overStock||[]).length}
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="card"><h3><i class="fas fa-database"></i> متابعة البيانات لكل فرع</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>الفرع</th><th>مطابقة</th><th>فرق الجملة</th><th>فرق الفاكسات</th><th>مصفر</th><th>أوفر استوك</th></tr></thead>
          <tbody>
          ${Object.entries(BRANCHES).map(([k,v])=>{
            const b = App.branchesData[k]||{};
            return `<tr><td><i class="fas ${v.icon}"></i> ${v.name}</td><td>${(b.itemsMatch||[]).length}</td><td>${(b.wholeDiff||[]).length}</td><td>${(b.faxDiff||[]).length}</td><td>${((b.faxFilter?.masfar||[]).length + (b.faxFilter?.هيسفر||[]).length)}</td><td>${(b.overStock||[]).length}</td></tr>`;
          }).join('')}
          </tbody>
        </table></div>
      </div>
      <div style="text-align:center;margin-top:30px;color:var(--muted);font-weight:600"><i class="fas fa-code"></i> Developer M.SH</div>`;
  }
};
