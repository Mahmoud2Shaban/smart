const Matching = {

/* ============================================================
   1-A) مطابقة الأصناف — وضع "رفع جميع المخازن"
   ============================================================ */
async runItemsMatchAllStores(files){
  const startTime = performance.now();
  console.log('═══════════════════════════════════════');
  console.log('📊 عدد الملفات (المخازن):', files.length);

  if(!files.length) throw new Error('❌ يرجى رفع ملف واحد على الأقل');

  // ===== 1) قراءة كل الملفات =====
  const storesData = [];
  for(let i = 0; i < files.length; i++){
    const f = files[i];
    const storeName = f.name.replace(/\.(xlsx|xls|csv)$/i, '').trim();
    try{
      const d = await Excel.readFileAsArray(f);
      const rows = d.rows;
      const headers = d.headers;

      if(headers.length < 3){
        console.warn(`⚠️ ${storeName}: الملف لا يحتوي على 3 أعمدة — تخطي`);
        continue;
      }

      const cName  = headers[0];
      const cPrice = headers[1];
      const cDisc  = headers[2];

      const items = rows.map(r=>({
        name:  String(r[cName]  ?? '').trim(),
        price: toNum(r[cPrice]),
        disc:  toNum(r[cDisc])
      })).filter(x => x.name);

      storesData.push({ name: storeName, items });
      console.log(`✅ ${storeName}: ${items.length} صنف`);
    }catch(err){
      console.error(`❌ ${storeName}: ${err.message}`);
    }
  }

  if(!storesData.length) throw new Error('❌ لم يتم قراءة أي ملف بنجاح');

  // ===== 2) تنظيف وتطبيع =====
  const cleanPrice = (str)=>{
    if(str == null) return '';
    let s = String(str).trim();
    s = s.replace(/\/\s*\d+(\.\d+)?\s*(جنيه|جنية|ج|جم|جنيهًا)\s*$/gi, '');
    s = s.replace(/ق\s*\/\s*\d+(\.\d+)?\s*(جنيه|جنية|ج|جم|جنيهًا)?\s*$/gi, '');
    s = s.replace(/\/\s*\d+(\.\d+)?\s*(جنيه|جنية|ج|جم|جنيهًا)?/gi, '');
    s = s.replace(/\b\d+(\.\d+)?\s*(جنيه|جنية|جنيهًا)\b/gi, '');
    return s.trim();
  };

  const removeExtras = (str)=>{
    if(!str) return '';
    let s = str;
    const extras = ['س ج','سج','س ق','سق','جديد','جديده','جديدة','قديم','قديمه','قديمة',
      'اقراص','قرص','كبسول','كبسوله','امبول','امبولات','امبوله','عرض','عروض','سعر','جنيه','جنية'];
    extras.forEach(w => {
      s = s.replace(new RegExp(`(^|\\s)${w}(\\s|$)`, 'gi'), ' ');
    });
    return s.replace(/\s+/g, ' ').trim();
  };

  const normalizeText = (str)=>{
    if(str == null) return '';
    let s = String(str).trim().toLowerCase();
    s = s.replace(/[أإآٱ]/g,'ا').replace(/[ىئ]/g,'ي').replace(/ؤ/g,'و').replace(/ة/g,'ه');
    s = s.replace(/[\u064B-\u0652\u0640]/g,'');
    s = s.replace(/[^\w\u0600-\u06FF\s]/g,' ');
    return s.replace(/\s+/g,' ').trim();
  };

  const extractConc = (str)=>{
    const s = String(str).toLowerCase();
    const conc = [];
    [/(\d+(?:\.\d+)?)\s*(?:مجم|مج|مليجرام|mg)/gi,
     /(\d+(?:\.\d+)?)\s*(?:مل|مللي|مليلتر|ml)/gi,
     /(\d+(?:\.\d+)?)\s*(?:جم|جرام|g)/gi].forEach(regex => {
      let m; while((m = regex.exec(s)) !== null) conc.push(parseFloat(m[1]));
    });
    return conc.sort((a,b)=>a-b);
  };

  const concMatch = (a, b)=>{
    if(!a.length || !b.length) return true;
    if(a.length !== b.length) return false;
    for(let i = 0; i < a.length; i++) if(Math.abs(a[i]-b[i]) > 0.01) return false;
    return true;
  };

  const stripNumbers = (s)=> s.replace(/\d+(?:\.\d+)?/g, ' ').replace(/\s+/g, ' ').trim();

  const fullClean = (str)=>{
    return removeExtras(normalizeText(cleanPrice(str)));
  };

  // ===== 3) تجميع الأصناف من كل المخازن =====
  console.log('🔧 تجميع الأصناف من جميع المخازن...');
  const itemsMap = {}; // cleanName → { rawName, price, stores: Set, discounts: [], conc }

  storesData.forEach(store=>{
    store.items.forEach(it=>{
      const clean = fullClean(it.name);
      if(!clean) return;
      const noNum = stripNumbers(clean);
      if(!noNum) return;

      // مفتاح: النص بدون أرقام (للتجميع الذكي)
      const key = noNum;

      if(!itemsMap[key]){
        itemsMap[key] = {
          rawName: it.name,
          cleanName: clean,
          price: it.price,
          conc: extractConc(it.name),
          stores: new Set(),
          discounts: [],
          storeData: {}
        };
      }

      itemsMap[key].stores.add(store.name);
      itemsMap[key].discounts.push(it.disc);
      itemsMap[key].storeData[store.name] = it.disc;
    });
  });

  console.log(`✅ تم تجميع ${Object.keys(itemsMap).length} صنف فريد`);

  // ===== 4) بناء النتيجة =====
  const result = Object.values(itemsMap).map(item=>{
    const storesArr = Array.from(item.stores);
    const repeat = storesArr.length;

    // أعلى خصم
    let maxDisc = -Infinity;
    let maxDiscStore = '—';
    storesArr.forEach(s=>{
      const d = item.storeData[s];
      if(d > maxDisc){ maxDisc = d; maxDiscStore = s; }
    });
    if(maxDisc === -Infinity) maxDisc = 0;

    return {
      name: item.rawName,
      cleanName: item.cleanName,
      price: item.price,
      discount: item.discounts[0] || 0,
      stores: storesArr.join(' | '),
      storesArr: storesArr,
      discounts: item.discounts.join(' | '),
      repeat,
      maxDiscount: maxDisc,
      maxDiscountStore: maxDiscStore
    };
  });

  result.sort((a, b) => b.maxDiscount - a.maxDiscount);

  const endTime = performance.now();
  const duration = ((endTime - startTime) / 1000).toFixed(2);
  console.log(`✅ النتيجة: ${result.length} صنف فريد | ⏱️ ${duration} ثانية`);

  return { rows: result, total: result.length, storesCount: storesData.length };
},

/* ============================================================
   1-C) ربط المجمع — ربط ملف المجمع + الطلبات + 50+ ملف فاكسات
   
   الملف 1 (المجمع):  [الكود] [الصنف] [السعر] [ك مخزون] [ك صافي بيع]
   الملف 2 (الطلبات): [الكود] [الكمية] [الصنف] — اختياري
   الملفات 3+ (الفاكسات): [الصنف] [السعر] [الخصم] — 50+ ملف (اسم الملف = اسم المخزن)
   
   الناتج:
   - الكود + الصنف + السعر + ك مخزون + ك صافي بيع ← من المجمع
   - ك الطلبات ← من الطلبات (بربط الكود) أو 0
   - إجمالي الكمية = ك مخزون + ك الطلبات
   - المطلوب = ك صافي بيع − إجمالي الكمية
   - خصم/صنف/سعر الفاكسات ← من أول ملف فاكسات يطابق الصنف
   - أعلى خصم + المخازن + الخصومات + التكرار ← من كل ملفات الفاكسات
   ============================================================ */
async runCombineMatch(fileCollector, fileOrders, faxFiles){
  const startTime = performance.now();
  
  console.log('═══════════════════════════════════════');
  console.log('📊 ملفات الفاكسات:', faxFiles.length);

  // ===== 1) قراءة المجمع =====
  const dCol = await Excel.readFileAsArray(fileCollector);
  const collector = dCol.rows, colHeaders = dCol.headers;
  
  if(colHeaders.length < 5){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 5 أعمدة: [الكود، الصنف، السعر، ك مخزون، ك صافي بيع]. الموجود: ${colHeaders.length}`);
  }
  
  const cCol = {
    code: colHeaders[0],
    name: colHeaders[1],
    price: colHeaders[2],
    stock: colHeaders[3],
    netSale: colHeaders[4]
  };

  // ===== 2) قراءة الطلبات (اختياري) =====
  let orders = [], cOrd = null;
  if(fileOrders){
    const dOrd = await Excel.readFileAsArray(fileOrders);
    orders = dOrd.rows;
    const ordHeaders = dOrd.headers;
    if(ordHeaders.length >= 3){
      cOrd = { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] };
    }
  }

  // ===== 3) قراءة كل ملفات الفاكسات =====
  const faxStores = [];
  for(let i = 0; i < faxFiles.length; i++){
    const f = faxFiles[i];
    const storeName = f.name.replace(/\.(xlsx|xls|csv)$/i, '').trim();
    try{
      const d = await Excel.readFileAsArray(f);
      if(d.headers.length < 3){
        console.warn(`⚠️ ${storeName}: لا يحتوي على 3 أعمدة — تخطي`);
        continue;
      }
      const cFax = { name: d.headers[0], price: d.headers[1], discount: d.headers[2] };
      const items = d.rows.map(r=>({
        name: String(r[cFax.name] ?? '').trim(),
        price: toNum(r[cFax.price]),
        discount: toNum(r[cFax.discount])
      })).filter(x => x.name);
      
      faxStores.push({ name: storeName, items });
      console.log(`✅ ${storeName}: ${items.length} صنف`);
    }catch(err){
      console.error(`❌ ${storeName}: ${err.message}`);
    }
  }

  console.log(`✅ تم قراءة ${faxStores.length} ملف فاكسات`);

  // ===== 4) تطبيع =====
  const cleanPrice = (str)=>{
    if(str == null) return '';
    let s = String(str).trim();
    s = s.replace(/\s*ق?\s*\/\s*\d+(\.\d+)?\s*(جنيه|جنية|ج|جم|جنيهًا)?\s*$/gi, '');
    s = s.replace(/\s*\/\s*\d+(\.\d+)?\s*(جنيه|جنية|ج|جم|جنيهًا)?\s*$/gi, '');
    s = s.replace(/\s*\b\d+(\.\d+)?\s*(جنيه|جنية|جنيهًا)\b\s*$/gi, '');
    s = s.replace(/\s*\b\d+(\.\d+)?\s*ج\s*$/gi, '');
    return s.trim();
  };

  const removeExtras = (str)=>{
    if(!str) return '';
    let s = ' ' + str + ' ';
    const extras = ['س ج','سج','س ق','سق','س.ج','س.ق',' س ',' ج ',' ق ',
      'جديد','جديده','جديدة','جدد','قديم','قديمه','قديمة',
      'اقراص','اقرص','قرص','أقراص','كبسول','كبسوله','كبسولة','كبسولات',
      'امبول','امبوله','امبولة','امبولات','عرض','عروض','سعر','جنيه','جنية','جنيهًا'];
    extras.forEach(w => {
      s = s.replace(new RegExp(`\\s${w.trim()}\\s`, 'gi'), ' ');
    });
    return s.replace(/\s+/g, ' ').trim();
  };

  const normalizeText = (str)=>{
    if(str == null) return '';
    let s = String(str).trim().toLowerCase();
    s = s.replace(/[أإآٱ]/g,'ا').replace(/[ىئ]/g,'ي').replace(/ؤ/g,'و').replace(/ة/g,'ه');
    s = s.replace(/[\u064B-\u0652\u0640]/g,'');
    s = s.replace(/[^\w\u0600-\u06FF\s]/g,' ');
    return s.replace(/\s+/g,' ').trim();
  };

  const extractConc = (str)=>{
    const s = String(str).toLowerCase();
    const conc = [];
    [/(\d+(?:\.\d+)?)\s*(?:مجم|مج|مليجرام|mg)/gi,
     /(\d+(?:\.\d+)?)\s*(?:مل|مللي|مليلتر|ml)/gi,
     /(\d+(?:\.\d+)?)\s*(?:جم|جرام|g)/gi].forEach(regex => {
      let m; while((m = regex.exec(s)) !== null) conc.push(parseFloat(m[1]));
    });
    return conc.sort((a,b)=>a-b);
  };

  const concMatch = (a, b)=>{
    if(!a.length && !b.length) return true;
    if(!a.length || !b.length) return true;
    if(a.length !== b.length) return false;
    for(let i = 0; i < a.length; i++) if(Math.abs(a[i]-b[i]) > 0.01) return false;
    return true;
  };

  const stripNumbers = (s)=> s.replace(/\d+(?:\.\d+)?/g, ' ').replace(/\s+/g, ' ').trim();
  const fullClean = (str)=> removeExtras(normalizeText(cleanPrice(str)));

  // ===== 5) فهرس الطلبات (الكود → مجموع الكميات) =====
  const ordMap = {};
  if(cOrd){
    orders.forEach(r=>{
      const k = normalize(r[cOrd.code]);
      if(k) ordMap[k] = (ordMap[k] || 0) + toNum(r[cOrd.qty]);
    });
  }

  // ===== 6) فهرس الفاكسات (الصنف → مجموعة من المخازن) =====
  console.log('🔧 بناء فهرس الفاكسات...');
  
  const faxIndex = {}; // cleanName → { stores: Set, discounts: [], firstPrice, firstDiscount, firstRawName }
  const faxItems = []; // للبحث الضبابي

  faxStores.forEach(store=>{
    store.items.forEach(it=>{
      const clean = fullClean(it.name);
      if(!clean) return;
      const noNum = stripNumbers(clean);

      if(!faxIndex[clean]){
        faxIndex[clean] = {
          stores: new Set(),
          discounts: [],
          storeDiscounts: {},
          firstPrice: it.price,
          firstDiscount: it.discount,
          firstRawName: it.name,
          conc: extractConc(it.name)
        };
      }

      faxIndex[clean].stores.add(store.name);
      faxIndex[clean].discounts.push(it.discount);
      faxIndex[clean].storeDiscounts[store.name] = it.discount;

      faxItems.push({
        clean, noNum,
        words: clean.split(' ').filter(w=>w.length>=2),
        conc: extractConc(it.name),
        storeName: store.name,
        item: it,
        data: faxIndex[clean]
      });
    });
  });

  console.log(`✅ فهرس الفاكسات: ${Object.keys(faxIndex).length} صنف فريد`);

  // ===== 7) ربط المجمع مع الطلبات والفاكسات =====
  console.log('🔧 بدء الربط...');

  const result = collector.map(r=>{
    const code = String(r[cCol.code] ?? '').trim();
    const name = String(r[cCol.name] ?? '').trim();
    const price = toNum(r[cCol.price]);
    const stock = toNum(r[cCol.stock]);
    const netSale = toNum(r[cCol.netSale]);
    const clean = fullClean(name);
    const noNum = stripNumbers(clean);
    const conc = extractConc(name);
    const words = clean.split(' ').filter(w=>w.length>=2);

    // ك الطلبات
    const ordQty = ordMap[normalize(code)] || 0;

    // اجمالي الكمية + المطلوب
    const totalQty = stock + ordQty;
    const required = netSale - totalQty;

    // مطابقة الفاكسات
    let faxData = null;
    let faxMatchType = 'none';

    // 1) مطابقة تامة
    if(faxIndex[clean]){
      faxData = faxIndex[clean];
      faxMatchType = 'exact';
    }
    // 2) بدون أرقام
    else if(noNum){
      const candidates = faxItems.filter(x => x.noNum === noNum);
      for(const c of candidates){
        if(concMatch(conc, c.conc)){
          faxData = c.data;
          faxMatchType = 'noNumbers';
          break;
        }
      }
    }
    // 3) ضبابي (كلمات مشتركة)
    if(!faxData && words.length >= 2){
      const firstWord = words[0];
      let best = null, bestScore = 0;
      for(const x of faxItems){
        if(!concMatch(conc, x.conc)) continue;
        if(x.words[0] !== firstWord && !x.words.some(w => w === firstWord)) continue;

        const setX = new Set(x.words);
        let common = 0;
        for(const w of words){ if(setX.has(w)) common++; }
        const wordRatio = common / Math.max(words.length, x.words.length);

        if(wordRatio > bestScore && wordRatio >= 0.75){
          bestScore = wordRatio;
          best = x.data;
        }
      }
      if(best){
        faxData = best;
        faxMatchType = 'fuzzy';
      }
    }

    // استخراج بيانات الفاكسات
    let faxName = '', faxPrice = null, faxDiscount = null;
    let maxDiscount = null, maxDiscountStore = '';
    let storesList = '', discountsList = '', repeat = 0;

    if(faxData){
      faxName = faxData.firstRawName;
      faxPrice = faxData.firstPrice;
      faxDiscount = faxData.firstDiscount;
      repeat = faxData.stores.size;
      storesList = Array.from(faxData.stores).join(' | ');
      discountsList = faxData.discounts.join(' | ');

      // أعلى خصم
      const storesArr = Array.from(faxData.stores);
      storesArr.forEach(s=>{
        const d = faxData.storeDiscounts[s];
        if(maxDiscount === null || d > maxDiscount){
          maxDiscount = d;
          maxDiscountStore = s;
        }
      });
    }

    return {
      code, name, price, stock, netSale,
      orders: ordQty, totalQty, required,
      faxName, faxPrice, faxDiscount,
      maxDiscount: maxDiscount !== null ? maxDiscount : '—',
      maxDiscountStore,
      stores: storesList || '—',
      discounts: discountsList || '—',
      repeat,
      faxMatchType
    };
  });

  // ترتيب حسب المطلوب (الأكبر للأصغر)
  result.sort((a, b) => b.required - a.required);

  const matchedFax = result.filter(r => r.faxMatchType !== 'none').length;
  const endTime = performance.now();
  
  console.log(`✅ ربط الفاكسات: ${matchedFax}/${result.length}`);
  console.log(`⏱️ ${((endTime-startTime)/1000).toFixed(2)} ثانية`);

  return {
    rows: result,
    total: result.length,
    matchedFax,
    storesCount: faxStores.length
  };
},
  /* ============================================================
     2) فرق الجملة
     ============================================================ */
  async runWholeDiff(fileLink, fileWholeDiff, fileWhole){
    const d1 = await Excel.readFileAsArray(fileLink);
    const d2 = await Excel.readFileAsArray(fileWholeDiff);
    const d3 = await Excel.readFileAsArray(fileWhole);

    const link = d1.rows, linkHeaders = d1.headers;
    const wholeDiff = d2.rows, wholeDiffHeaders = d2.headers;
    const whole = d3.rows, wholeHeaders = d3.headers;

    console.log('═══════════════════════════════════════');
    console.log('📊 صفوف الربط:', link.length);
    console.log('📊 صفوف فرق الجملة:', wholeDiff.length);
    console.log('📊 صفوف الجملة:', whole.length);
    console.log('═══════════════════════════════════════');

    if(linkHeaders.length < 4){
      throw new Error(`❌ ملف الربط يجب أن يحتوي على 4 أعمدة على الأقل: [كود طيبة، كود الفرع، الصنف، الخصم]. الموجود: ${linkHeaders.length}`);
    }
    if(wholeDiffHeaders.length < 4){
      throw new Error(`❌ ملف فرق الجملة يجب أن يحتوي على 4 أعمدة: [الكود، المورد، الصنف، الخصم]. الموجود: ${wholeDiffHeaders.length}`);
    }
    if(wholeHeaders.length < 3){
      throw new Error(`❌ ملف الجملة يجب أن يحتوي على 3 أعمدة: [الكود، الخصم، الصنف]. الموجود: ${wholeHeaders.length}`);
    }

    const cLink = { taibaCode: linkHeaders[0], branchCode: linkHeaders[1], name: linkHeaders[2], discount: linkHeaders[3] };
    const cWholeDiff = { code: wholeDiffHeaders[0], supplier: wholeDiffHeaders[1], name: wholeDiffHeaders[2], discount: wholeDiffHeaders[3] };
    const cWhole = { code: wholeHeaders[0], discount: wholeHeaders[1], name: wholeHeaders[2] };

    const wholeDiffMap = {};
    wholeDiff.forEach(r=>{ const k = normalize(r[cWholeDiff.code]); if(k && !wholeDiffMap[k]) wholeDiffMap[k] = r; });

    const wholeMap = {};
    whole.forEach(r=>{ const k = normalize(r[cWhole.code]); if(k && !wholeMap[k]) wholeMap[k] = r; });

    const result = link.map(r=>{
      const taibaCode = String(r[cLink.taibaCode] ?? '').trim();
      const branchCode = String(r[cLink.branchCode] ?? '').trim();
      const linkName = String(r[cLink.name] ?? '').trim();
      const linkDiscount = toNum(r[cLink.discount]);

      const wdRow = wholeDiffMap[normalize(branchCode)];
      const name = wdRow ? String(wdRow[cWholeDiff.name] ?? linkName) : linkName;
      const supplier = wdRow ? String(wdRow[cWholeDiff.supplier] ?? '') : '';
      const discount = wdRow ? toNum(wdRow[cWholeDiff.discount]) : linkDiscount;

      const wRow = wholeMap[normalize(taibaCode)];
      const wholeName = wRow ? String(wRow[cWhole.name] ?? '') : '';
      const wholeDiscount = wRow ? toNum(wRow[cWhole.discount]) : 0;

      const diff = wholeDiscount - discount;

      return { taibaCode, branchCode, name, discount, supplier, wholeDiscount, wholeName, diff,
        matchedWholeDiff: !!wdRow, matchedWhole: !!wRow };
    });

    result.sort((a, b) => b.diff - a.diff);
    return result;
  },

  /* ============================================================
     3) فرق الفاكسات — مطابقة تامة فقط + التكرار والمخازن والخصومات
     ============================================================ */
  async runFaxDiff(fileFaxDiff, fileFax){
    const d1 = await Excel.readFileAsArray(fileFaxDiff);
    const d2 = await Excel.readFileAsArray(fileFax);

    const diffRows = d1.rows, diffHeaders = d1.headers;
    const faxRows = d2.rows, faxHeaders = d2.headers;

    if(diffHeaders.length < 5){
      throw new Error(`❌ ملف فرق الفاكسات يجب أن يحتوي على 5 أعمدة: [الصنف، الاسم، الكمية، الكاتب، الخصم]. الموجود: ${diffHeaders.length}`);
    }
    if(faxHeaders.length < 3){
      throw new Error(`❌ ملف الفاكسات يجب أن يحتوي على 3 أعمدة: [الصنف، خصم الفاكسات، المورد]. الموجود: ${faxHeaders.length}`);
    }

    const cDiff = { name: diffHeaders[0], store: diffHeaders[1], qty: diffHeaders[2], writer: diffHeaders[3], discount: diffHeaders[4] };
    const cFax = { name: faxHeaders[0], discount: faxHeaders[1], supplier: faxHeaders[2] };

    // فهرس الفاكسات (تجميع التكرار والمخازن والخصومات)
    const faxGroups = {};

    faxRows.forEach(r=>{
      const rawName = String(r[cFax.name] ?? '').trim();
      if(!rawName) return;
      const normName = normalize(rawName);
      if(!normName) return;

      const discount = toNum(r[cFax.discount]);
      const supplier = String(r[cFax.supplier] ?? '').trim() || '—';

      if(!faxGroups[normName]){
        faxGroups[normName] = {
          rawName: rawName,
          stores: new Set(),
          storeDiscounts: {}
        };
      }

      faxGroups[normName].stores.add(supplier);

      if(!faxGroups[normName].storeDiscounts[supplier]){
        faxGroups[normName].storeDiscounts[supplier] = [];
      }
      faxGroups[normName].storeDiscounts[supplier].push(discount);
    });

    console.log(`🔎 فهرس الفاكسات: ${Object.keys(faxGroups).length} صنف فريد`);

    // بناء النتيجة مع بيانات التكرار
    const result = diffRows.map(r=>{
      const name = String(r[cDiff.name] ?? '').trim();
      const storeName = String(r[cDiff.store] ?? '').trim();
      const qty = toNum(r[cDiff.qty]);
      const writer = String(r[cDiff.writer] ?? '').trim();
      const discount = toNum(r[cDiff.discount]);

      const faxGroup = faxGroups[normalize(name)] || null;
      const matched = !!faxGroup;

      let faxDiscount = null;
      let supplier = '_____';
      let repeat = 0;
      let storesText = '—';
      let discountsText = '—';

      if(faxGroup){
        const storesArr = Array.from(faxGroup.stores);
        repeat = storesArr.length;
        supplier = storesArr.join(' | ') || '_____';
        storesText = storesArr.join(' | ') || '—';

        const allDiscounts = [];
        storesArr.forEach(store => {
          const discounts = faxGroup.storeDiscounts[store] || [];
          discounts.forEach(d => allDiscounts.push(d));
        });
        discountsText = allDiscounts.join(' | ') || '—';

        faxDiscount = allDiscounts.length ? allDiscounts[0] : null;
      }

      const diff = (faxDiscount != null) ? (faxDiscount - discount) : null;

      return {
        name, storeName, qty, writer, discount, faxDiscount, supplier, diff, matched,
        repeat, stores: storesText, discounts: discountsText
      };
    });

    result.sort((a, b) => (b.diff ?? -Infinity) - (a.diff ?? -Infinity));
    return result;
  },

  /* ============================================================
     4) مصفر الفاكسات — 4 ملفات + التكرار والمخازن والخصومات
     ============================================================ */
  async runFaxFilter(fileReceived, fileOrders, fileCollector, fileFax){
    const dCol = await Excel.readFileAsArray(fileCollector);
    const dFax = await Excel.readFileAsArray(fileFax);

    const collector = dCol.rows, colHeaders = dCol.headers;
    const faxRows = dFax.rows, faxHeaders = dFax.headers;

    const dRec = fileReceived ? await Excel.readFileAsArray(fileReceived) : { headers: [], rows: [] };
    const dOrd = fileOrders ? await Excel.readFileAsArray(fileOrders) : { headers: [], rows: [] };
    const received = dRec.rows, recHeaders = dRec.headers;
    const orders = dOrd.rows, ordHeaders = dOrd.headers;

    console.log('═══════════════════════════════════════');
    console.log('📊 صفوف المجمع:', collector.length);
    console.log('📊 صفوف الفاكسات:', faxRows.length);
    console.log('📊 صفوف الوارد:', received.length);
    console.log('📊 صفوف الطلبات:', orders.length);
    console.log('═══════════════════════════════════════');

    if(colHeaders.length < 6){
      throw new Error(`❌ ملف المجمع يجب أن يحتوي على 6 أعمدة: [الكود، الاسم، س البيع، المرجح، ك مخزون، ك صافي بيع]. الموجود: ${colHeaders.length}`);
    }
    if(faxHeaders.length < 3){
      throw new Error(`❌ ملف الفاكسات يجب أن يحتوي على 3 أعمدة: [الصنف، الخصم، المورد]. الموجود: ${faxHeaders.length}`);
    }
    if(received.length && recHeaders.length < 3){
      throw new Error(`❌ ملف الوارد يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
    }
    if(orders.length && ordHeaders.length < 3){
      throw new Error(`❌ ملف الطلبات يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
    }

    const cCol = { code: colHeaders[0], name: colHeaders[1], salePrice: colHeaders[2], weighted: colHeaders[3], stock: colHeaders[4], netSale: colHeaders[5] };
    const cFax = { name: faxHeaders[0], discount: faxHeaders[1], supplier: faxHeaders[2] };
    const cRec = received.length ? { code: recHeaders[0], qty: recHeaders[1], name: recHeaders[2] } : null;
    const cOrd = orders.length ? { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] } : null;

    // فهرس الوارد والطلبات
    const recMap = {};
    if(cRec){
      received.forEach(r=>{
        const k = normalize(r[cRec.code]);
        if(k) recMap[k] = (recMap[k] || 0) + toNum(r[cRec.qty]);
      });
    }

    const ordMap = {};
    if(cOrd){
      orders.forEach(r=>{
        const k = normalize(r[cOrd.code]);
        if(k) ordMap[k] = (ordMap[k] || 0) + toNum(r[cOrd.qty]);
      });
    }

    // فهرس الفاكسات (تجميع التكرار والمخازن والخصومات)
    const faxGroups = {};

    faxRows.forEach(r=>{
      const rawName = String(r[cFax.name] ?? '').trim();
      if(!rawName) return;
      const normName = normalize(rawName);
      if(!normName) return;

      const discount = toNum(r[cFax.discount]);
      const supplier = String(r[cFax.supplier] ?? '').trim() || '—';

      if(!faxGroups[normName]){
        faxGroups[normName] = {
          rawName: rawName,
          stores: new Set(),
          storeDiscounts: {}
        };
      }

      faxGroups[normName].stores.add(supplier);

      if(!faxGroups[normName].storeDiscounts[supplier]){
        faxGroups[normName].storeDiscounts[supplier] = [];
      }
      faxGroups[normName].storeDiscounts[supplier].push(discount);
    });

    console.log(`🔎 فهرس الفاكسات: ${Object.keys(faxGroups).length} صنف فريد`);

    // بناء النتيجة
    const result = collector.map(r=>{
      const code = String(r[cCol.code] ?? '').trim();
      const name = String(r[cCol.name] ?? '').trim();
      const salePrice = toNum(r[cCol.salePrice]);
      const weighted = toNum(r[cCol.weighted]);
      const stock = toNum(r[cCol.stock]);
      const netSale = toNum(r[cCol.netSale]);

      const recQty = recMap[normalize(code)] || 0;
      const ordQty = ordMap[normalize(code)] || 0;

      const faxGroup = faxGroups[normalize(name)] || null;
      const matchedFax = !!faxGroup;

      let faxDiscount = null;
      let supplier = '_____';
      let repeat = 0;
      let storesText = '—';
      let discountsText = '—';

      if(faxGroup){
        const storesArr = Array.from(faxGroup.stores);
        repeat = storesArr.length;
        supplier = storesArr.join(' | ') || '_____';
        storesText = storesArr.join(' | ') || '—';

        const allDiscounts = [];
        storesArr.forEach(store => {
          const discounts = faxGroup.storeDiscounts[store] || [];
          discounts.forEach(d => allDiscounts.push(d));
        });
        discountsText = allDiscounts.join(' | ') || '—';

        faxDiscount = allDiscounts.length ? allDiscounts[0] : null;
      }

      const totalQty = stock + recQty + ordQty;
      const required = netSale > totalQty ? (netSale - totalQty) : 0;

      return {
        code, name, salePrice, weighted, stock, recQty, ordQty, totalQty, netSale, required,
        supplier: supplier || '_____',
        faxDiscount: faxDiscount != null ? faxDiscount : '_____',
        matchedFax,
        repeat,
        stores: storesText,
        discounts: discountsText
      };
    });

    const total = result.length;
    const withFax = result.filter(r=>r.matchedFax).length;
    console.log(`✅ ربط الفاكسات: ${withFax}/${total}`);

    const masfar = result.filter(r => r.required !== 0 && r.totalQty <= 10);
    const هيسفر = result.filter(r => r.required > 5 && r.totalQty >= 11 && r.totalQty <= 2000);

    console.log(`📊 مصفر: ${masfar.length} صف`);
    console.log(`📊 هيصفر: ${هيسفر.length} صف`);

    return { all: result, masfar, هيسفر };
  },

  /* ============================================================
     5) المصفر العام — 3 ملفات
     ============================================================ */
  async runGeneralFilter(fileCollector, fileReceived, fileOrders){
    const dCol = await Excel.readFileAsArray(fileCollector);
    const collector = dCol.rows, colHeaders = dCol.headers;

    const dRec = fileReceived ? await Excel.readFileAsArray(fileReceived) : { headers: [], rows: [] };
    const dOrd = fileOrders ? await Excel.readFileAsArray(fileOrders) : { headers: [], rows: [] };
    const received = dRec.rows, recHeaders = dRec.headers;
    const orders = dOrd.rows, ordHeaders = dOrd.headers;

    if(colHeaders.length < 6){
      throw new Error(`❌ ملف المجمع يجب أن يحتوي على 6 أعمدة. الموجود: ${colHeaders.length}`);
    }

    const cCol = { code: colHeaders[0], name: colHeaders[1], salePrice: colHeaders[2], weighted: colHeaders[3], stock: colHeaders[4], netSale: colHeaders[5] };
    const cRec = received.length ? { code: recHeaders[0], qty: recHeaders[1], name: recHeaders[2] } : null;
    const cOrd = orders.length ? { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] } : null;

    const recMap = {};
    if(cRec) received.forEach(r=>{ const k = normalize(r[cRec.code]); if(k) recMap[k] = (recMap[k] || 0) + toNum(r[cRec.qty]); });
    const ordMap = {};
    if(cOrd) orders.forEach(r=>{ const k = normalize(r[cOrd.code]); if(k) ordMap[k] = (ordMap[k] || 0) + toNum(r[cOrd.qty]); });

    const result = collector.map(r=>{
      const code = String(r[cCol.code] ?? '').trim();
      const name = String(r[cCol.name] ?? '').trim();
      const salePrice = toNum(r[cCol.salePrice]);
      const weighted = toNum(r[cCol.weighted]);
      const stock = toNum(r[cCol.stock]);
      const netSale = toNum(r[cCol.netSale]);

      const recQty = recMap[normalize(code)] || 0;
      const ordQty = ordMap[normalize(code)] || 0;

      const totalQty = stock + recQty + ordQty;
      const required = netSale > totalQty ? (netSale - totalQty) : 0;

      return { code, name, salePrice, weighted, stock, recQty, ordQty, totalQty, netSale, required };
    });

    const masfar = result.filter(r => r.required !== 0 && r.totalQty <= 10);
    const هيسفر = result.filter(r => r.required > 5 && r.totalQty >= 11 && r.totalQty <= 2000);

    return { all: result, masfar, هيسفر };
  },

  /* ============================================================
   runWeightedFilter — المصفر بالمرجح
   ============================================================ */
async runWeightedFilter(fileReceived, fileOrders, fileBalances, fileCollector){
  const startTime = performance.now();

  const dCol = await Excel.readFileAsArray(fileCollector);
  const collector = dCol.rows, colHeaders = dCol.headers;

  const dBal = await Excel.readFileAsArray(fileBalances);
  const balances = dBal.rows, balHeaders = dBal.headers;

  const dRec = fileReceived ? await Excel.readFileAsArray(fileReceived) : { headers: [], rows: [] };
  const received = dRec.rows, recHeaders = dRec.headers;

  const dOrd = fileOrders ? await Excel.readFileAsArray(fileOrders) : { headers: [], rows: [] };
  const orders = dOrd.rows, ordHeaders = dOrd.headers;

  console.log('═══════════════════════════════════════');
  console.log('📊 صفوف المجمع:', collector.length);
  console.log('📊 صفوف الأرصدة:', balances.length);
  console.log('📊 صفوف الوارد:', received.length);
  console.log('📊 صفوف الطلبات:', orders.length);
  console.log('═══════════════════════════════════════');

  if(colHeaders.length < 5){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 5 أعمدة: [الكود، الاسم، س بيع، المرجح، ك صافي بيع]. الموجود: ${colHeaders.length}`);
  }
  if(balHeaders.length < 3){
    throw new Error(`❌ ملف الأرصدة يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]. الموجود: ${balHeaders.length}`);
  }
  if(received.length && recHeaders.length < 3){
    throw new Error(`❌ ملف الوارد يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
  }
  if(orders.length && ordHeaders.length < 3){
    throw new Error(`❌ ملف الطلبات يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
  }

  const cCol = { code: colHeaders[0], name: colHeaders[1], salePrice: colHeaders[2], weighted: colHeaders[3], netSale: colHeaders[4] };
  const cBal = { code: balHeaders[0], qty: balHeaders[1], name: balHeaders[2] };
  const cRec = received.length ? { code: recHeaders[0], qty: recHeaders[1], name: recHeaders[2] } : null;
  const cOrd = orders.length ? { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] } : null;

  // فهرس الأرصدة: الكود → مجموع الكميات
  const balMap = {};
  balances.forEach(r=>{
    const k = normalize(r[cBal.code]);
    if(k) balMap[k] = (balMap[k] || 0) + toNum(r[cBal.qty]);
  });

  // فهرس الوارد: الكود → مجموع الكميات
  const recMap = {};
  if(cRec){
    received.forEach(r=>{
      const k = normalize(r[cRec.code]);
      if(k) recMap[k] = (recMap[k] || 0) + toNum(r[cRec.qty]);
    });
  }

  // فهرس الطلبات: الكود → مجموع الكميات
  const ordMap = {};
  if(cOrd){
    orders.forEach(r=>{
      const k = normalize(r[cOrd.code]);
      if(k) ordMap[k] = (ordMap[k] || 0) + toNum(r[cOrd.qty]);
    });
  }

  console.log(`🔎 أرصدة: ${Object.keys(balMap).length} | وارد: ${Object.keys(recMap).length} | طلبات: ${Object.keys(ordMap).length}`);

  // بناء النتيجة من المجمع
  const result = collector.map(r=>{
    const code      = String(r[cCol.code] ?? '').trim();
    const name      = String(r[cCol.name] ?? '').trim();
    const salePrice = toNum(r[cCol.salePrice]);
    const weighted  = toNum(r[cCol.weighted]);
    const netSale   = toNum(r[cCol.netSale]);

    const k = normalize(code);
    const stock = balMap[k] || 0;
    const recQty = recMap[k] || 0;
    const ordQty = ordMap[k] || 0;

    const totalQty = stock + recQty + ordQty;
    const required = netSale > totalQty ? (netSale - totalQty) : 0;

    return {
      code, name, salePrice, weighted,
      stock, recQty, ordQty, totalQty, netSale, required
    };
  });

  // تصنيفات
  const masfar = result.filter(r => r.required !== 0 && r.totalQty <= 10);
  const هيسفر = result.filter(r => r.required > 5 && r.totalQty >= 11 && r.totalQty <= 2000);

  console.log(`✅ إجمالي: ${result.length} | مصفر: ${masfar.length} | هيصفر: ${هيسفر.length}`);

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`⏱️ ${duration}s`);

  return { all: result, masfar, هيسفر };
},

  /* ============================================================
     6) أوفر استوك — 4 ملفات
     ============================================================ */
  async runOverStock(fileReceived, fileCollector, fileBalances, fileOverStock){
    const dCol = await Excel.readFileAsArray(fileCollector);
    const collector = dCol.rows, colHeaders = dCol.headers;

    const dOS = await Excel.readFileAsArray(fileOverStock);
    const osRows = dOS.rows, osHeaders = dOS.headers;

    const dRec = fileReceived ? await Excel.readFileAsArray(fileReceived) : { headers: [], rows: [] };
    const received = dRec.rows, recHeaders = dRec.headers;

    const dBal = fileBalances ? await Excel.readFileAsArray(fileBalances) : { headers: [], rows: [] };
    const balances = dBal.rows, balHeaders = dBal.headers;

    console.log('═══════════════════════════════════════');
    console.log('📊 صفوف المجمع:', collector.length);
    console.log('📊 صفوف أوفر استوك:', osRows.length);
    console.log('📊 صفوف الوارد:', received.length);
    console.log('📊 صفوف الأرصدة:', balances.length);
    console.log('═══════════════════════════════════════');

    if(colHeaders.length < 6){
      throw new Error(`❌ ملف المجمع يجب أن يحتوي على 6 أعمدة. الموجود: ${colHeaders.length}`);
    }
    if(osHeaders.length < 6){
      throw new Error(`❌ ملف أوفر استوك يجب أن يحتوي على 6 أعمدة. الموجود: ${osHeaders.length}`);
    }

    const cCol = { code: colHeaders[0], name: colHeaders[1], salePrice: colHeaders[2], weighted: colHeaders[3], stock: colHeaders[4], netSale: colHeaders[5] };
    const cOS = { code: osHeaders[0], name: osHeaders[1], name2: osHeaders[2], writer: osHeaders[3], orders: osHeaders[4], discount: osHeaders[5] };
    const cRec = received.length ? { code: recHeaders[0], qty: recHeaders[1], name: recHeaders[2] } : null;
    const cBal = balances.length ? { code: balHeaders[0], weighted: balHeaders[1], name: balHeaders[2] } : null;

    const recMap = {};
    if(cRec) received.forEach(r=>{ const k = normalize(r[cRec.code]); if(k) recMap[k] = (recMap[k] || 0) + toNum(r[cRec.qty]); });

    const colMap = {};
    collector.forEach(r=>{
      const code = String(r[cCol.code] ?? '').trim();
      const k = normalize(code);
      if(!k) return;

      const name = String(r[cCol.name] ?? '').trim();
      const salePrice = toNum(r[cCol.salePrice]);
      const weighted = toNum(r[cCol.weighted]);
      const stock = toNum(r[cCol.stock]);
      const netSale = toNum(r[cCol.netSale]);

      const recQty = recMap[k] || 0;
      const totalQty = stock + recQty;
      const required = netSale > totalQty ? (netSale - totalQty) : 0;

      colMap[k] = { code, name, salePrice, weighted, stock, recQty, totalQty, netSale, required };
    });

    const balMap = {};
    if(cBal) balances.forEach(r=>{ const k = normalize(r[cBal.code]); if(k) balMap[k] = toNum(r[cBal.weighted]); });

    const result = osRows.map(r=>{
      const code = String(r[cOS.code] ?? '').trim();
      const name = String(r[cOS.name] ?? '').trim();
      const name2 = String(r[cOS.name2] ?? '').trim();
      const writer = String(r[cOS.writer] ?? '').trim();
      const orders = toNum(r[cOS.orders]);
      const discount = toNum(r[cOS.discount]);

      const k = normalize(code);
      const colData = colMap[k] || null;

      const stock = colData ? colData.totalQty : 0;
      const netSale = colData ? colData.netSale : 0;
      const required = colData ? colData.required : 0;
      const weighted = colData ? colData.weighted : 0;

      const overStock = orders > required ? (orders - required) : 0;
      const lastDiscount = balMap[k] || 0;
      const diff = weighted - discount;

      let analysis = '';
      if(required === 0 && stock === 0) analysis = 'استوك عادي';
      else if(required === 0 && stock > netSale) analysis = 'استوك للصنف';
      else if(Math.abs(stock - netSale) <= Math.max(5, netSale * 0.1) && weighted > discount) analysis = 'استوك للصنف';
      else if(overStock > 0) analysis = 'أوفر استوك';
      else analysis = 'مراجعة';

      return { code, name, name2, writer, orders, discount, stock, netSale, required, overStock, lastDiscount, weighted, diff, analysis, matchedCol: !!colData };
    });

    const filtered = result.filter(r => r.diff > -2);
    return filtered;
  },

  /* ============================================================
   runOverStockRef — أوفر استوك بالمرجعة
   ============================================================ */
async runOverStockRef(fileReceived, fileCollector, fileBalances, fileOverStock){
  const startTime = performance.now();

  const dCol = await Excel.readFileAsArray(fileCollector);
  const collector = dCol.rows, colHeaders = dCol.headers;

  const dBal = await Excel.readFileAsArray(fileBalances);
  const balances = dBal.rows, balHeaders = dBal.headers;

  const dOS = await Excel.readFileAsArray(fileOverStock);
  const osRows = dOS.rows, osHeaders = dOS.headers;

  const dRec = fileReceived ? await Excel.readFileAsArray(fileReceived) : { headers: [], rows: [] };
  const received = dRec.rows, recHeaders = dRec.headers;

  console.log('═══════════════════════════════════════');
  console.log('📊 صفوف المجمع:', collector.length);
  console.log('📊 صفوف الأرصدة:', balances.length);
  console.log('📊 صفوف أوفر استوك:', osRows.length);
  console.log('📊 صفوف الوارد:', received.length);
  console.log('═══════════════════════════════════════');

  if(colHeaders.length < 5){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 5 أعمدة: [الكود، الاسم، س بيع، المرجح، ك صافي بيع]. الموجود: ${colHeaders.length}`);
  }
  if(balHeaders.length < 4){
    throw new Error(`❌ ملف الأرصدة يجب أن يحتوي على 4 أعمدة: [الكود، المرجح، الكمية، الصنف]. الموجود: ${balHeaders.length}`);
  }
  if(osHeaders.length < 6){
    throw new Error(`❌ ملف أوفر استوك يجب أن يحتوي على 6 أعمدة: [الكود، الاسم، الصنف، الكاتب، الطلبات، الخصم]. الموجود: ${osHeaders.length}`);
  }
  if(received.length && recHeaders.length < 3){
    throw new Error(`❌ ملف الوارد يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
  }

  const cCol = { code: colHeaders[0], name: colHeaders[1], salePrice: colHeaders[2], weighted: colHeaders[3], netSale: colHeaders[4] };
  const cBal = { code: balHeaders[0], weighted: balHeaders[1], qty: balHeaders[2], name: balHeaders[3] };
  const cOS  = { code: osHeaders[0], name: osHeaders[1], name2: osHeaders[2], writer: osHeaders[3], orders: osHeaders[4], discount: osHeaders[5] };
  const cRec = received.length ? { code: recHeaders[0], qty: recHeaders[1], name: recHeaders[2] } : null;

  // فهرس الوارد: الكود → مجموع الكميات
  const recMap = {};
  if(cRec){
    received.forEach(r=>{
      const k = normalize(r[cRec.code]);
      if(k) recMap[k] = (recMap[k] || 0) + toNum(r[cRec.qty]);
    });
  }

  // فهرس الأرصدة: الكود → { qty, weighted }
  const balMap = {};
  balances.forEach(r=>{
    const k = normalize(r[cBal.code]);
    if(!k) return;
    if(!balMap[k]) balMap[k] = { qty: 0, weighted: 0 };
    balMap[k].qty += toNum(r[cBal.qty]);
    // آخر مرجح (أو أول — حسب الملف)
    const w = toNum(r[cBal.weighted]);
    if(w) balMap[k].weighted = w;
  });

  // فهرس المجمع: الكود → { name, netSale, weighted }
  const colMap = {};
  collector.forEach(r=>{
    const k = normalize(r[cCol.code]);
    if(!k) return;
    if(!colMap[k]){
      colMap[k] = {
        code: String(r[cCol.code] ?? '').trim(),
        name: String(r[cCol.name] ?? '').trim(),
        salePrice: toNum(r[cCol.salePrice]),
        weighted: toNum(r[cCol.weighted]),
        netSale: toNum(r[cCol.netSale])
      };
    }
  });

  console.log(`🔎 مجمع: ${Object.keys(colMap).length} | أرصدة: ${Object.keys(balMap).length} | وارد: ${Object.keys(recMap).length}`);

  // بناء النتيجة من ملف أوفر استوك
  const result = osRows.map(r=>{
    const code     = String(r[cOS.code] ?? '').trim();
    const name     = String(r[cOS.name] ?? '').trim();
    const name2    = String(r[cOS.name2] ?? '').trim();
    const writer   = String(r[cOS.writer] ?? '').trim();
    const orders   = toNum(r[cOS.orders]);
    const discount = toNum(r[cOS.discount]);

    const k = normalize(code);

    const col = colMap[k] || null;
    const bal = balMap[k] || null;
    const recQty = recMap[k] || 0;

    // ك المخزون = الكمية من الأرصدة
    const stock = bal ? bal.qty : 0;

    // ك صافي بيع و المرجح من المجمع
    const netSale  = col ? col.netSale : 0;
    const weighted = col ? col.weighted : 0;

    // إجمالي الكمية
    const totalQty = stock + recQty;

    // المطلوب
    const required = netSale > totalQty ? (netSale - totalQty) : 0;

    // أوفر استوك
    const overStock = orders > required ? (orders - required) : 0;

    // آخر خصم = المرجح من الأرصدة
    const lastDiscount = bal ? bal.weighted : 0;

    // الفرق = المرجح (من المجمع) - الخصم
    const diff = weighted - discount;

    // التحليل (نفس منطق الأوفر استوك العادي)
    let analysis = '';
    if(required === 0 && stock === 0) analysis = 'استوك عادي';
    else if(required === 0 && stock > netSale) analysis = 'استوك للصنف';
    else if(Math.abs(stock - netSale) <= Math.max(5, netSale * 0.1) && weighted > discount) analysis = 'استوك للصنف';
    else if(overStock > 0) analysis = 'أوفر استوك';
    else analysis = 'مراجعة';

    return {
      code, name, name2, writer, orders, discount,
      stock, recQty, totalQty, netSale, required,
      overStock, lastDiscount, weighted, diff, analysis,
      matchedCol: !!col
    };
  });

  // فلترة نفس الأوفر استوك العادي (diff > -2)
  const filtered = result.filter(r => r.diff > -2);

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ أوفر استوك بالمرجعة: ${filtered.length} صف | ⏱️ ${duration}s`);

  return filtered;
},

  /* ============================================================
   T-1) مطابقة طيبة كير — 3 ملفات
   ============================================================ */
async runTaibaMatch(fileLink, fileTaiba, fileCollector){
  const startTime = performance.now();

  const dL = await Excel.readFileAsArray(fileLink);
  const dT = await Excel.readFileAsArray(fileTaiba);
  const dG = await Excel.readFileAsArray(fileCollector);

  const linkRows = dL.rows, linkHeaders = dL.headers;
  const tibaRows = dT.rows, tibaHeaders = dT.headers;
  const colRows  = dG.rows, colHeaders  = dG.headers;

  if(linkHeaders.length < 6){
    throw new Error(`❌ ملف الربط يجب أن يحتوي على 6 أعمدة: [كود طيبة، كود الفرع، الصنف، السعر، الخصم، الكمية]. الموجود: ${linkHeaders.length}`);
  }
  if(tibaHeaders.length < 5){
    throw new Error(`❌ ملف طيبة كير يجب أن يحتوي على 5 أعمدة: [الكود، الصنف، السعر، الخصم، الكمية]. الموجود: ${tibaHeaders.length}`);
  }
  if(colHeaders.length < 2){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على عمودين: [الكود، الصنف]. الموجود: ${colHeaders.length}`);
  }

  const cL = { tibaCode: linkHeaders[0], branchCode: linkHeaders[1], name: linkHeaders[2], price: linkHeaders[3], discount: linkHeaders[4], qty: linkHeaders[5] };
  const cT = { code: tibaHeaders[0], name: tibaHeaders[1], price: tibaHeaders[2], discount: tibaHeaders[3], qty: tibaHeaders[4] };
  const cG = { code: colHeaders[0], name: colHeaders[1] };

  /* ============================================================
     دوال تطبيع مساعدة (محلية) — نسخة متسامحة
     ============================================================ */
  const removeExtras = (s)=>{
    if(!s) return '';
    let t = ' ' + s + ' ';
    const extras = ['س ج','سج','س ق','سق','س.ج','س.ق','جديد','جديده','جديدة',
      'قديم','قديمه','قديمة','اقراص','اقرص','قرص','أقراص',
      'كبسول','كبسوله','كبسولة','كبسولات','امبول','امبوله','امبولة','امبولات',
      'عرض','عروض','سعر','جنيه','جنية','جنيهًا'];
    extras.forEach(w => {
      t = t.replace(new RegExp(`\\s${w.trim()}\\s`, 'gi'), ' ');
    });
    return t.replace(/\s+/g,' ').trim();
  };
  const stripNumbers = (s)=> s.replace(/\d+(?:\.\d+)?/g,' ').replace(/\s+/g,' ').trim();
  const fullClean = (str)=> removeExtras(normalize(String(str ?? '')));
  const noNumKey   = (str)=> stripNumbers(fullClean(str));

  /* ============================================================
     1) فهرس طيبة كير: الصنف → بيانات (مع مستويي مطابقة)
     ============================================================ */
  const tibaByName = {};    // مفتاح تام
  const tibaByNoNum = {};   // مفتاح بدون أرقام وكلمات زائدة (احتياطي)

  tibaRows.forEach(r=>{
    const name = String(r[cT.name] ?? '').trim();
    if(!name) return;
    const fullKey = fullClean(name);
    const nnKey   = noNumKey(name);
    if(!fullKey) return;

    const data = {
      code: String(r[cT.code] ?? '').trim(),
      name,
      price: toNum(r[cT.price]),
      discount: toNum(r[cT.discount]),
      qty: toNum(r[cT.qty])
    };

    if(!tibaByName[fullKey]) tibaByName[fullKey] = data;
    if(nnKey && !tibaByNoNum[nnKey]) tibaByNoNum[nnKey] = data;
  });

  /* ============================================================
     2) فهرس المجمع: الصنف → كود الفرع (مع مستويي مطابقة)
     ============================================================ */
  const branchByName  = {};   // مفتاح تام
  const branchByNoNum = {};   // مفتاح بدون أرقام

  colRows.forEach(r=>{
    const name = String(r[cG.name] ?? '').trim();
    if(!name) return;
    const code = String(r[cG.code] ?? '').trim();
    if(!code) return;

    const fullKey = fullClean(name);
    const nnKey   = noNumKey(name);
    if(!fullKey) return;

    if(!branchByName[fullKey]) branchByName[fullKey] = code;
    if(nnKey && !branchByNoNum[nnKey]) branchByNoNum[nnKey] = code;
  });

  console.log(`🔎 فهرس طيبة كير: ${Object.keys(tibaByName).length} (بدون أرقام: ${Object.keys(tibaByNoNum).length})`);
  console.log(`🔎 فهرس المجمع: ${Object.keys(branchByName).length} (بدون أرقام: ${Object.keys(branchByNoNum).length})`);

  /* ============================================================
     3) البحث المتسامح: يجرّب التام ثم بدون أرقام
     ============================================================ */
  const findIn = (mapFull, mapNoNum, name)=>{
    const fullKey = fullClean(name);
    if(fullKey && mapFull[fullKey]) return mapFull[fullKey];
    const nnKey = noNumKey(name);
    if(nnKey && mapNoNum[nnKey]) return mapNoNum[nnKey];
    return null;
  };

  /* ============================================================
     4) بناء النتيجة
     ============================================================ */
  const usedTibaItems = new Set();
  const result = [];

  let filledBranch = 0;    // عدد الأصناف التي كانت فارغة وتم ملؤها
  let stillEmpty  = 0;     // عدد الأصناف التي بقيت فارغة
  let alreadyHad  = 0;     // عدد الأصناف التي كان لها كود أصلاً

  // تشخيص
  const linkWithoutBranch = linkRows.filter(r => !String(r[cL.branchCode] ?? '').trim());
  console.log(`📊 الملف الأول: ${linkRows.length} صف | بدون كود فرع: ${linkWithoutBranch.length}`);

  linkRows.forEach(r=>{
    let tibaCode = String(r[cL.tibaCode] ?? '').trim();
    const branch0 = String(r[cL.branchCode] ?? '').trim();
    const name    = String(r[cL.name] ?? '').trim();
    let price     = toNum(r[cL.price]);
    let discount  = toNum(r[cL.discount]);
    let qty       = toNum(r[cL.qty]);

    // ===== المرحلة 1: تحديث كود طيبة كير من ملف طيبة كير =====
    const t = findIn(tibaByName, tibaByNoNum, name);
    if(t){
      const tKey = fullClean(name);
      if(tKey) usedTibaItems.add(tKey);
      const tNoNum = noNumKey(name);
      if(tNoNum) usedTibaItems.add(tNoNum);

      if(!tibaCode && t.code) tibaCode = t.code;
      if(!price)    price    = t.price;
      if(!discount) discount = t.discount;
      if(!qty)      qty      = t.qty;
    }

    // ===== المرحلة 2: كود الفرع — فقط إذا كان فارغاً =====
    let branch = branch0;
    if(!branch){                          // ← الشرط المطلوب: فقط عند الفراغ
      const b = findIn(branchByName, branchByNoNum, name);
      if(b){
        branch = b;
        filledBranch++;
      } else {
        stillEmpty++;
      }
    } else {
      alreadyHad++;
    }

    result.push({ tibaCode, branchCode: branch, name, price, discount, qty });
  });

  // ===== إضافة أصناف موجودة في ملف طيبة كير وغير موجودة في الأول =====
  tibaRows.forEach(r=>{
    const name = String(r[cT.name] ?? '').trim();
    if(!name) return;
    const fullKey = fullClean(name);
    const nnKey   = noNumKey(name);
    if((!fullKey || usedTibaItems.has(fullKey)) || (nnKey && usedTibaItems.has(nnKey))) return;
    if(fullKey) usedTibaItems.add(fullKey);
    if(nnKey)   usedTibaItems.add(nnKey);

    // جلب كود الفرع لهذا الصنف أيضاً إن وُجد
    const b = findIn(branchByName, branchByNoNum, name);

    result.push({
      tibaCode: String(r[cT.code] ?? '').trim(),
      branchCode: b || '',
      name,
      price: toNum(r[cT.price]),
      discount: toNum(r[cT.discount]),
      qty: toNum(r[cT.qty])
    });
  });

  console.log(`✅ كود فرع تم جلبه من المجمع: ${filledBranch}`);
  console.log(`✅ كان له كود فرع أصلاً: ${alreadyHad}`);
  console.log(`⚠️ بقي فارغاً (غير موجود في المجمع): ${stillEmpty}`);

  const duration = ((performance.now()-startTime)/1000).toFixed(2);
  console.log(`✅ مطابقة طيبة كير: ${result.length} صف | ⏱️ ${duration}s`);

  return {
    rows: result,
    total: result.length,
    stats: { filledBranch, alreadyHad, stillEmpty }
  };
},

/* ============================================================
   T-2) سحب طيبة كير — 4 ملفات (الطلبات اختياري)
   ============================================================ */
async runTaibaPull(fileLink, fileTaiba, fileCollector, fileOrders){
  const startTime = performance.now();

  const dL = await Excel.readFileAsArray(fileLink);
  const dT = await Excel.readFileAsArray(fileTaiba);
  const dG = await Excel.readFileAsArray(fileCollector);

  const linkRows = dL.rows, linkHeaders = dL.headers;
  const tibaRows = dT.rows, tibaHeaders = dT.headers;
  const colRows  = dG.rows, colHeaders  = dG.headers;

  if(linkHeaders.length < 6){
    throw new Error(`❌ ملف الربط يجب أن يحتوي على 6 أعمدة: [كود طيبة، كود الفرع، الصنف، السعر، الخصم، الكمية]. الموجود: ${linkHeaders.length}`);
  }
  if(tibaHeaders.length < 4){
    throw new Error(`❌ ملف طيبة كير يجب أن يحتوي على 4 أعمدة: [الكود، الصنف، الخصم، الكمية]. الموجود: ${tibaHeaders.length}`);
  }
  if(colHeaders.length < 4){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 4 أعمدة: [الكود، الصنف، ك مخزون، ك صافي بيع]. الموجود: ${colHeaders.length}`);
  }

  const cL = { tibaCode: linkHeaders[0], branchCode: linkHeaders[1], name: linkHeaders[2], price: linkHeaders[3], discount: linkHeaders[4], qty: linkHeaders[5] };
  const cT = { code: tibaHeaders[0], name: tibaHeaders[1], discount: tibaHeaders[2], qty: tibaHeaders[3] };
  const cG = { code: colHeaders[0], name: colHeaders[1], stock: colHeaders[2], netSale: colHeaders[3] };

  // فهرس طيبة كير: الكود → {الصنف، الخصم، الكمية}
  const tibaByCode = {};
  tibaRows.forEach(r=>{
    const code = String(r[cT.code] ?? '').trim();
    if(!code) return;
    const key = normalize(code);
    if(!key || tibaByCode[key]) return;
    tibaByCode[key] = {
      name: String(r[cT.name] ?? '').trim(),
      discount: toNum(r[cT.discount]),
      qty: toNum(r[cT.qty])
    };
  });

  // فهرس المجمع: الكود (= كود الفرع) → {الصنف، ك مخزون، ك صافي بيع}
  const colByCode = {};
  colRows.forEach(r=>{
    const code = String(r[cG.code] ?? '').trim();
    if(!code) return;
    const key = normalize(code);
    if(!key || colByCode[key]) return;
    colByCode[key] = {
      name: String(r[cG.name] ?? '').trim(),
      stock: toNum(r[cG.stock]),
      netSale: toNum(r[cG.netSale])
    };
  });

  // فهرس الطلبات: الكود (= كود الفرع) → مجموع الكميات
  const ordersByCode = {};
  if(fileOrders){
    const dO = await Excel.readFileAsArray(fileOrders);
    const ordRows = dO.rows, ordHeaders = dO.headers;
    if(ordHeaders.length >= 3){
      const cO = { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] };
      ordRows.forEach(r=>{
        const code = String(r[cO.code] ?? '').trim();
        if(!code) return;
        const key = normalize(code);
        if(!key) return;
        ordersByCode[key] = (ordersByCode[key] || 0) + toNum(r[cO.qty]);
      });
    }
  }

  console.log(`🔎 طيبة: ${Object.keys(tibaByCode).length} | المجمع: ${Object.keys(colByCode).length} | الطلبات: ${Object.keys(ordersByCode).length}`);

  const result = linkRows.map(r=>{
    const tibaCode = String(r[cL.tibaCode] ?? '').trim();
    const branch   = String(r[cL.branchCode] ?? '').trim();
    const price    = toNum(r[cL.price]);

    const tKey = normalize(tibaCode);
    const bKey = normalize(branch);

    const t = tibaByCode[tKey] || null;
    const g = colByCode[bKey] || null;
    const ordQty = ordersByCode[bKey] || 0;

    const stock   = g ? g.stock   : 0;
    const netSale = g ? g.netSale : 0;
    const totalQty = stock + ordQty;
    const required = netSale - totalQty;

    return {
      tibaCode,
      branchCode: branch,
      name: t ? t.name : String(r[cL.name] ?? '').trim(),
      price,
      discount: t ? t.discount : toNum(r[cL.discount]),
      qty: t ? t.qty : toNum(r[cL.qty]),
      stock,
      netSale,
      orders: ordQty,
      totalQty,
      required
    };
  });

  result.sort((a,b) => b.required - a.required);

  const duration = ((performance.now()-startTime)/1000).toFixed(2);
  console.log(`✅ سحب طيبة كير: ${result.length} صف | ⏱️ ${duration}s`);

  return { rows: result, total: result.length };
},



/* ============================================================
   runTaibaGeneralFilter — مصفر الجملة (طيبة كير)

   ============================================================ */
async runTaibaGeneralFilter(fileReceived, fileOrders, fileCollector, fileWhole, fileLink){
  const startTime = performance.now();

  const dCol = await Excel.readFileAsArray(fileCollector);
  const collector = dCol.rows, colHeaders = dCol.headers;

  const dWhole = await Excel.readFileAsArray(fileWhole);
  const wholeRows = dWhole.rows, wholeHeaders = dWhole.headers;

  const dLink = await Excel.readFileAsArray(fileLink);
  const linkRows = dLink.rows, linkHeaders = dLink.headers;

  const dRec = fileReceived ? await Excel.readFileAsArray(fileReceived) : { headers: [], rows: [] };
  const received = dRec.rows, recHeaders = dRec.headers;

  const dOrd = fileOrders ? await Excel.readFileAsArray(fileOrders) : { headers: [], rows: [] };
  const orders = dOrd.rows, ordHeaders = dOrd.headers;

  console.log('═══════════════════════════════════════');
  console.log('📊 صفوف الربط:', linkRows.length);
  console.log('📊 صفوف المجمع:', collector.length);
  console.log('📊 صفوف الجملة:', wholeRows.length);
  console.log('📊 صفوف الوارد:', received.length);
  console.log('📊 صفوف الطلبات:', orders.length);
  console.log('═══════════════════════════════════════');

  if(colHeaders.length < 4){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 4 أعمدة: [الكود، الصنف، ك مخزون، ك صافي بيع]. الموجود: ${colHeaders.length}`);
  }
  if(wholeHeaders.length < 4){
    throw new Error(`❌ ملف الجملة يجب أن يحتوي على 4 أعمدة: [الكود، المرجح، الكمية، الصنف]. الموجود: ${wholeHeaders.length}`);
  }
  if(linkHeaders.length < 4){
    throw new Error(`❌ ملف الربط يجب أن يحتوي على 4 أعمدة: [كود طيبة، كود الفرع، الصنف، السعر]. الموجود: ${linkHeaders.length}`);
  }
  if(received.length && recHeaders.length < 3){
    throw new Error(`❌ ملف الوارد يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
  }
  if(orders.length && ordHeaders.length < 3){
    throw new Error(`❌ ملف الطلبات يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]`);
  }

  const cCol   = { code: colHeaders[0], name: colHeaders[1], stock: colHeaders[2], netSale: colHeaders[3] };
  const cWhole = { code: wholeHeaders[0], weighted: wholeHeaders[1], qty: wholeHeaders[2], name: wholeHeaders[3] };
  const cLink  = { taibaCode: linkHeaders[0], branchCode: linkHeaders[1], name: linkHeaders[2], price: linkHeaders[3] };
  const cRec   = received.length ? { code: recHeaders[0], qty: recHeaders[1], name: recHeaders[2] } : null;
  const cOrd   = orders.length ? { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] } : null;

  // فهرس المجمع: الكود → { name, stock, netSale }
  const colMap = {};
  collector.forEach(r=>{
    const k = normalize(r[cCol.code]);
    if(!k || colMap[k]) return;
    colMap[k] = {
      name: String(r[cCol.name] ?? '').trim(),
      stock: toNum(r[cCol.stock]),
      netSale: toNum(r[cCol.netSale])
    };
  });

  // فهرس الوارد: الكود → مجموع الكميات
  const recMap = {};
  if(cRec){
    received.forEach(r=>{
      const k = normalize(r[cRec.code]);
      if(k) recMap[k] = (recMap[k] || 0) + toNum(r[cRec.qty]);
    });
  }

  // فهرس الطلبات: الكود → مجموع الكميات
  const ordMap = {};
  if(cOrd){
    orders.forEach(r=>{
      const k = normalize(r[cOrd.code]);
      if(k) ordMap[k] = (ordMap[k] || 0) + toNum(r[cOrd.qty]);
    });
  }

  // فهرس الجملة: الكود → { name, weighted, qty }
  const wholeMap = {};
  wholeRows.forEach(r=>{
    const k = normalize(r[cWhole.code]);
    if(!k || wholeMap[k]) return;
    wholeMap[k] = {
      name: String(r[cWhole.name] ?? '').trim(),
      weighted: toNum(r[cWhole.weighted]),
      qty: toNum(r[cWhole.qty])
    };
  });

  console.log(`🔎 مجمع: ${Object.keys(colMap).length} | وارد: ${Object.keys(recMap).length} | طلبات: ${Object.keys(ordMap).length} | جملة: ${Object.keys(wholeMap).length}`);

  // بناء النتيجة من ملف الربط
  const result = linkRows.map(r=>{
    const taibaCode  = String(r[cLink.taibaCode] ?? '').trim();
    const branchCode = String(r[cLink.branchCode] ?? '').trim();
    const linkName   = String(r[cLink.name] ?? '').trim();
    const price      = toNum(r[cLink.price]);

    const taibaKey  = normalize(taibaCode);
    const branchKey = normalize(branchCode);

    // المجمع: كود المجمع = كود الفرع
    const col = colMap[branchKey] || null;
    const name = col ? col.name : linkName;
    const stock = col ? col.stock : 0;
    const netSale = col ? col.netSale : 0;

    // الوارد: كود الوارد = كود الفرع
    const recQty = recMap[branchKey] || 0;

    // الطلبات: كود الطلبات = كود الفرع
    const ordQty = ordMap[branchKey] || 0;

    // الجملة: كود الجملة = كود طيبة
    const w = wholeMap[taibaKey] || null;
    const wholeName = w ? w.name : '';
    const wholeDiscount = w ? w.weighted : 0;
    const wholeQty = w ? w.qty : 0;

    // إجمالي الكمية
    const totalQty = stock + recQty + ordQty;

    // المطلوب
    const required = netSale > totalQty ? (netSale - totalQty) : 0;

    return {
      taibaCode, branchCode, name, price,
      stock, recQty, ordQty, totalQty, netSale, required,
      wholeName, wholeDiscount, wholeQty
    };
  });

  // ترتيب افتراضي: المطلوب تنازلياً
  result.sort((a,b) => b.required - a.required);

  // تصنيفات
  // مصفر الجملة: المطلوب ≠ 0 + إجمالي الكمية ≤ 10
  const masfar = result.filter(r => r.required !== 0 && r.totalQty <= 10);
  // ترتيب: المطلوب تنازلياً، ثم إجمالي الكمية تصاعدياً
  masfar.sort((a,b)=>{
    if(b.required !== a.required) return b.required - a.required;
    return a.totalQty - b.totalQty;
  });

  // هيصفر الجملة: المطلوب > 5 + إجمالي الكمية 11–2000
  const هيسفر = result.filter(r => r.required > 5 && r.totalQty >= 11 && r.totalQty <= 2000);

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ إجمالي: ${result.length} | مصفر الجملة: ${masfar.length} | هيصفر الجملة: ${هيسفر.length} | ⏱️ ${duration}s`);

  return { all: result, masfar, هيسفر };
},

  /* ============================================================
   runDiscountDiff — فرق الخصومات بين ملفين
   ============================================================ */
async runDiscountDiff(fileBranch, fileRef){
  const startTime = performance.now();

  const d1 = await Excel.readFileAsArray(fileBranch);
  const d2 = await Excel.readFileAsArray(fileRef);

  const branchRows = d1.rows, branchHeaders = d1.headers;
  const refRows    = d2.rows, refHeaders    = d2.headers;

  if(branchHeaders.length < 4){
    throw new Error(`❌ ملف الفرع يجب أن يحتوي على 4 أعمدة: [الصنف، المورد، الكاتب، الخصم]. الموجود: ${branchHeaders.length}`);
  }
  if(refHeaders.length < 4){
    throw new Error(`❌ الملف المرجعي يجب أن يحتوي على 4 أعمدة: [الصنف، المورد، الكاتب، الخصم]. الموجود: ${refHeaders.length}`);
  }

  const cB = { name: branchHeaders[0], supplier: branchHeaders[1], writer: branchHeaders[2], discount: branchHeaders[3] };
  const cR = { name: refHeaders[0],    supplier: refHeaders[1],    writer: refHeaders[2],    discount: refHeaders[3] };

  // فهرس الملف المرجعي: الصنف → بيانات
  const refByName = {};
  refRows.forEach(r=>{
    const name = String(r[cR.name] ?? '').trim();
    if(!name) return;
    const key = normalize(name);
    if(!key || refByName[key]) return;
    refByName[key] = {
      name,
      supplier: String(r[cR.supplier] ?? '').trim(),
      writer:   String(r[cR.writer] ?? '').trim(),
      discount: toNum(r[cR.discount])
    };
  });

  console.log(`🔎 فهرس الملف المرجعي: ${Object.keys(refByName).length} صنف فريد`);
  console.log(`📊 صفوف ملف الفرع: ${branchRows.length}`);

  let matched = 0;
  const result = branchRows.map(r=>{
    const name     = String(r[cB.name] ?? '').trim();
    const supplier = String(r[cB.supplier] ?? '').trim();
    const writer   = String(r[cB.writer] ?? '').trim();
    const discount = toNum(r[cB.discount]);

    const ref = refByName[normalize(name)] || null;
    if(ref) matched++;

    const diff = ref ? (ref.discount - discount) : null;

    return {
      branchName: name,
      branchSupplier: supplier,
      branchWriter: writer,
      branchDiscount: discount,
      refDiscount: ref ? ref.discount : null,
      diff,
      refName: ref ? ref.name : '',
      refSupplier: ref ? ref.supplier : '',
      refWriter: ref ? ref.writer : '',
      matched: !!ref
    };
  });

  // ترتيب تنازلي حسب الفرق (الأكبر أولاً) — غير المطابق في الآخر
  result.sort((a, b) => {
    if(a.diff === null && b.diff === null) return 0;
    if(a.diff === null) return 1;
    if(b.diff === null) return -1;
    return b.diff - a.diff;
  });

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ فرق الخصومات: ${result.length} صف | مطابق: ${matched} | ⏱️ ${duration}s`);

  return { rows: result, total: result.length, matched };
},


 /* ============================================================
   runMinStock — الحد الأدنى للمخزون
   ============================================================ */
async runMinStock(file, saleDays, minDays){
  const startTime = performance.now();

  saleDays = Number(saleDays);
  minDays  = Number(minDays);

  if(!saleDays || saleDays <= 0) throw new Error('❌ أدخل مدة البيع (أكبر من صفر)');
  if(!minDays  || minDays  <= 0) throw new Error('❌ أدخل مدة الحد الأدنى (أكبر من صفر)');

  const d = await Excel.readFileAsArray(file);
  const rows = d.rows, headers = d.headers;

  if(headers.length < 4){
    throw new Error(`❌ الملف يجب أن يحتوي على 4 أعمدة: [الكود، الصنف، ك مخزون، ك بيع]. الموجود: ${headers.length}`);
  }

  const c = { code: headers[0], name: headers[1], stock: headers[2], sale: headers[3] };

  console.log(`📊 صفوف: ${rows.length} | مدة البيع: ${saleDays} يوم | مدة الحد الأدنى: ${minDays} يوم`);

  const result = rows.map(r=>{
    const code  = String(r[c.code] ?? '').trim();
    const name  = String(r[c.name] ?? '').trim();
    let stock   = toNum(r[c.stock]);
    const sale  = toNum(r[c.sale]);

    // تجاهل المخزون السالب
    if(stock < 0) stock = 0;

    // ✅ متوسط البيع اليومي = ك بيع ÷ مدة البيع
    const dailyAvg = saleDays > 0 ? (sale / saleDays) : 0;

    // ✅ الحد الأدنى = متوسط البيع اليومي × مدة الحد الأدنى
    const minStock = dailyAvg * minDays;

    // ✅ الوصول للكمية = الناقص للوصول للحد الأدنى
    const reachQty = Math.max(0, minStock - stock);

    // التحليل
    let analysis = '';
    if(stock > minStock)        analysis = 'متوفر';
    else if(stock === minStock) analysis = 'وصل للحد الأدنى';
    else                        analysis = 'يحتاج طلب';

    return {
      code, name, stock, sale,
      dailyAvg:  Number(dailyAvg.toFixed(4)),
      minStock:  Number(minStock.toFixed(2)),
      reachQty:  Number(reachQty.toFixed(2)),
      analysis
    };
  });

  // ترتيب: يحتاج طلب أولاً، ثم وصل، ثم متوفر
  const order = { 'يحتاج طلب': 0, 'وصل للحد الأدنى': 1, 'متوفر': 2 };
  result.sort((a,b)=>{
    const oa = order[a.analysis] ?? 3;
    const ob = order[b.analysis] ?? 3;
    if(oa !== ob) return oa - ob;
    return a.stock - b.stock;
  });

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ الحد الأدنى: ${result.length} صنف | ⏱️ ${duration}s`);

  return { rows: result, total: result.length, saleDays, minDays };
},


/* ============================================================
   runTopDiscount — خصم أعلى
   ============================================================ */
async runTopDiscount(fileCollector, faxFiles){
  const startTime = performance.now();

  if(!faxFiles || !faxFiles.length){
    throw new Error('❌ ارفع ملف فاكسات واحد على الأقل');
  }

  // ===== 1) قراءة المجمع =====
  const dCol = await Excel.readFileAsArray(fileCollector);
  const colRows = dCol.rows, colHeaders = dCol.headers;

  if(colHeaders.length < 3){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 3 أعمدة: [الصنف، السعر، الخصم]. الموجود: ${colHeaders.length}`);
  }
  const cCol = { name: colHeaders[0], price: colHeaders[1], discount: colHeaders[2] };

  // ===== 2) قراءة كل ملفات الفاكسات =====
  const faxStores = [];
  for(let i = 0; i < faxFiles.length; i++){
    const f = faxFiles[i];
    const storeName = f.name.replace(/\.(xlsx|xls|csv)$/i, '').trim();
    try{
      const d = await Excel.readFileAsArray(f);
      if(d.headers.length < 3){
        console.warn(`⚠️ ${storeName}: لا يحتوي على 3 أعمدة — تخطي`);
        continue;
      }
      const c = { name: d.headers[0], price: d.headers[1], discount: d.headers[2] };
      const items = d.rows.map(r=>({
        name: String(r[c.name] ?? '').trim(),
        price: toNum(r[c.price]),
        discount: toNum(r[c.discount])
      })).filter(x => x.name);

      faxStores.push({ name: storeName, items });
      console.log(`✅ ${storeName}: ${items.length} صنف`);
    }catch(err){
      console.error(`❌ ${storeName}: ${err.message}`);
    }
  }

  if(!faxStores.length){
    throw new Error('❌ لم يتم قراءة أي ملف فاكسات بنجاح');
  }

  console.log(`✅ تم قراءة ${faxStores.length} ملف فاكسات`);

  // ===== 3) فهرس الفاكسات: الصنف → قائمة { store, price, discount } =====
  const faxByItem = {};
  faxStores.forEach(store=>{
    store.items.forEach(it=>{
      const key = normalize(it.name);
      if(!key) return;
      if(!faxByItem[key]) faxByItem[key] = [];
      faxByItem[key].push({
        store: store.name,
        rawName: it.name,
        price: it.price,
        discount: it.discount
      });
    });
  });

  console.log(`🔎 فهرس الفاكسات: ${Object.keys(faxByItem).length} صنف فريد`);

  // ===== 4) بناء النتيجة من المجمع =====
  const result = colRows.map(r=>{
    const name = String(r[cCol.name] ?? '').trim();
    const price = toNum(r[cCol.price]);
    const discount = toNum(r[cCol.discount]);

    const key = normalize(name);
    const faxList = key ? (faxByItem[key] || []) : [];

    // إيجاد أعلى خصم في الفاكسات
    let bestFax = null;
    if(faxList.length){
      bestFax = faxList.reduce((best, cur) => (cur.discount > best.discount ? cur : best), faxList[0]);
    }

    let faxName = '';
    let faxPrice = 0;
    let faxDiscount = 0;
    let stores = '';

    if(bestFax){
      faxName = bestFax.rawName;
      faxPrice = bestFax.price;
      faxDiscount = bestFax.discount;

      // لو خصم المجمع أعلى → "خصم الفرع"
      if(discount >= faxDiscount){
        stores = 'خصم الفرع';
      } else {
        // اسم المخزن صاحب أعلى خصم (لو أكثر من مخزن بنفس الخصم → نعرضهم كلهم)
        const bestStores = faxList.filter(f => f.discount === bestFax.discount).map(f => f.store);
        stores = bestStores.join(' | ');
      }
    } else {
      // مفيش فاكسات لهذا الصنف → خصم الفرع
      stores = 'خصم الفرع';
    }

    // الفرق = خصم المجمع - خصم الفاكس
    const diff = discount - faxDiscount;

    return {
      colName: name,
      colPrice: price,
      colDiscount: discount,
      faxName,
      faxPrice,
      faxDiscount,
      diff,
      stores,
      matched: !!bestFax
    };
  });

  // ترتيب: الفرق من الأكبر إلى الأصغر
  result.sort((a,b) => (b.diff ?? -Infinity) - (a.diff ?? -Infinity));

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ خصم أعلى: ${result.length} صنف | ⏱️ ${duration}s`);

  return {
    rows: result,
    total: result.length,
    storesCount: faxStores.length
  };
},

/* ============================================================
   runOrdersZero — مصفر الطلبات (4 ملفات)
   ============================================================ */
async runOrdersZero(fileWarid, fileOrders, fileCollector, fileMokarrar){
  const startTime = performance.now();
  console.log('═══════════════════════════════════════');
  console.log('🧮 مصفر الطلبات — بدء المعالجة');

  // ===== 1) المجمع (إجباري) =====
  if(!fileCollector) throw new Error('❌ يجب رفع ملف المجمع (إجباري)');
  const dCol = await Excel.readFileAsArray(fileCollector);
  const collector = dCol.rows, colHeaders = dCol.headers;
  if(colHeaders.length < 4){
    throw new Error(`❌ ملف المجمع يجب أن يحتوي على 4 أعمدة: [الكود، الصنف، ك مخزون، ك صافي بيع]. الموجود: ${colHeaders.length}`);
  }
  const cCol = {
    code:    colHeaders[0],
    name:    colHeaders[1],
    stock:   colHeaders[2],
    netSale: colHeaders[3]
  };

  // ===== 2) المكرر (إجباري) =====
  if(!fileMokarrar) throw new Error('❌ يجب رفع ملف المكرر (إجباري)');
  const dMok = await Excel.readFileAsArray(fileMokarrar);
  const mokRows = dMok.rows, mokHeaders = dMok.headers;
  if(mokHeaders.length < 5){
    throw new Error(`❌ ملف المكرر يجب أن يحتوي على 5 أعمدة: [الصنف، المورد، الكاتب، الكمية، الخصم]. الموجود: ${mokHeaders.length}`);
  }
  const cMok = {
    name:     mokHeaders[0],
    supplier: mokHeaders[1],
    writer:   mokHeaders[2],
    qty:      mokHeaders[3],
    discount: mokHeaders[4]
  };

  // ===== 3) الوارد (اختياري) =====
  let warid = [], cWarid = null;
  if(fileWarid){
    const dWar = await Excel.readFileAsArray(fileWarid);
    warid = dWar.rows;
    const warHeaders = dWar.headers;
    if(warHeaders.length < 3){
      throw new Error(`❌ ملف الوارد يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]. الموجود: ${warHeaders.length}`);
    }
    cWarid = { code: warHeaders[0], qty: warHeaders[1], name: warHeaders[2] };
  }

  // ===== 4) الطلبات (اختياري) =====
  let orders = [], cOrd = null;
  if(fileOrders){
    const dOrd = await Excel.readFileAsArray(fileOrders);
    orders = dOrd.rows;
    const ordHeaders = dOrd.headers;
    if(ordHeaders.length < 3){
      throw new Error(`❌ ملف الطلبات يجب أن يحتوي على 3 أعمدة: [الكود، الكمية، الصنف]. الموجود: ${ordHeaders.length}`);
    }
    cOrd = { code: ordHeaders[0], qty: ordHeaders[1], name: ordHeaders[2] };
  }

  console.log(`📊 مجمع: ${collector.length} | مكرر: ${mokRows.length} | وارد: ${warid.length} | طلبات: ${orders.length}`);

  // ===== 5) فهرس الوارد: الكود → مجموع الكميات =====
  const waridMap = {};
  if(cWarid){
    warid.forEach(r=>{
      const k = normalize(r[cWarid.code]);
      if(k) waridMap[k] = (waridMap[k] || 0) + toNum(r[cWarid.qty]);
    });
  }

  // ===== 6) فهرس الطلبات: الكود → مجموع الكميات =====
  const ordersMap = {};
  if(cOrd){
    orders.forEach(r=>{
      const k = normalize(r[cOrd.code]);
      if(k) ordersMap[k] = (ordersMap[k] || 0) + toNum(r[cOrd.qty]);
    });
  }

  // ===== 7) فهرس المكرر: الصنف (مطبع) → بيانات مجمعة =====
  const mokMap = {};
  mokRows.forEach(r=>{
    const rawName = String(r[cMok.name] ?? '').trim();
    if(!rawName) return;
    const k = normalize(rawName);
    if(!k) return;

    if(!mokMap[k]){
      mokMap[k] = {
        name: rawName,
        supplier: String(r[cMok.supplier] ?? '').trim(),
        writer:   String(r[cMok.writer] ?? '').trim(),
        qty: 0,
        discount: 0
      };
    } else {
      if(!mokMap[k].supplier) mokMap[k].supplier = String(r[cMok.supplier] ?? '').trim();
      if(!mokMap[k].writer)   mokMap[k].writer   = String(r[cMok.writer] ?? '').trim();
    }
    mokMap[k].qty      += toNum(r[cMok.qty]);
    mokMap[k].discount += toNum(r[cMok.discount]);
  });

  console.log(`🔎 مكرر: ${Object.keys(mokMap).length} | وارد: ${Object.keys(waridMap).length} | طلبات: ${Object.keys(ordersMap).length}`);

  // ===== 8) بناء النتيجة من المجمع =====
  let matchedMok = 0;
  const result = collector.map(r=>{
    const code    = String(r[cCol.code] ?? '').trim();
    const name    = String(r[cCol.name] ?? '').trim();
    const stock   = toNum(r[cCol.stock]);
    const netSale = toNum(r[cCol.netSale]);

    const codeKey = normalize(code);

    const waridQty  = waridMap[codeKey]  || 0;   // لو مفيش وارد = 0
    const ordersQty = ordersMap[codeKey] || 0;   // لو مفيش طلبات = 0
    const totalQty  = stock + waridQty + ordersQty;

    // المطلوب = لو ك صافي بيع > إجمالي الكمية → الفرق، وإلا 0
    const required  = netSale > totalQty ? (netSale - totalQty) : 0;

    const mok = mokMap[normalize(name)] || null;
    if(mok) matchedMok++;

    return {
      code,
      name,
      stock,
      waridQty,
      ordersQty,
      totalQty,
      netSale,
      required,
      mokName:     mok ? mok.name     : '',
      supplier:    mok ? mok.supplier : '',
      writer:      mok ? mok.writer   : '',
      mokQty:      mok ? mok.qty      : 0,
      mokDiscount: mok ? mok.discount : 0,
      matchedMok:  !!mok
    };
  });

  // ترتيب افتراضي: المطلوب تنازلياً
  result.sort((a, b) => b.required - a.required);

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ مصفر الطلبات: ${result.length} صنف | مكرر مطبّق: ${matchedMok} | ⏱️ ${duration}s`);

  return {
    rows: result,
    total: result.length,
    matchedMok,
    hasWarid: !!fileWarid,
    hasOrders: !!fileOrders
  };
},

/* ============================================================
   runItemsDiff — فرق الأصناف (ملفين)
   ============================================================ */
async runItemsDiff(fileBranch, fileOther){
  const startTime = performance.now();
  console.log('═══════════════════════════════════════');
  console.log('🔍 فرق الأصناف — بدء المعالجة');

  if(!fileBranch) throw new Error('❌ يجب رفع ملف الفرع (إجباري)');
  if(!fileOther)  throw new Error('❌ يجب رفع ملف الفرع الآخر (إجباري)');

  // ===== 1) قراءة الملفين =====
  const dB = await Excel.readFileAsArray(fileBranch);
  const dO = await Excel.readFileAsArray(fileOther);

  if(dB.headers.length < 2){
    throw new Error(`❌ ملف الفرع يجب أن يحتوي على عمودين: [الصنف، السعر]. الموجود: ${dB.headers.length}`);
  }
  if(dO.headers.length < 2){
    throw new Error(`❌ ملف الفرع الآخر يجب أن يحتوي على عمودين: [الصنف، السعر]. الموجود: ${dO.headers.length}`);
  }

  const cB = { name: dB.headers[0], price: dB.headers[1] };
  const cO = { name: dO.headers[0], price: dO.headers[1] };

  const branchRows = dB.rows;
  const otherRows  = dO.rows;

  console.log(`📊 فرع: ${branchRows.length} | فرع آخر: ${otherRows.length}`);

  /* ---------- دوال تطبيع مساعدة (نسخة متسامحة) ---------- */
  const removeExtras = (s)=>{
    if(!s) return '';
    let t = ' ' + s + ' ';
    const extras = ['س ج','سج','س ق','سق','س.ج','س.ق','جديد','جديده','جديدة',
      'قديم','قديمه','قديمة','اقراص','اقرص','قرص','أقراص',
      'كبسول','كبسوله','كبسولة','كبسولات','امبول','امبوله','امبولة','امبولات',
      'عرض','عروض','سعر','جنيه','جنية','جنيهًا'];
    extras.forEach(w => {
      t = t.replace(new RegExp(`\\s${w.trim()}\\s`, 'gi'), ' ');
    });
    return t.replace(/\s+/g,' ').trim();
  };
  const stripNumbers = (s)=> s.replace(/\d+(?:\.\d+)?/g,' ').replace(/\s+/g,' ').trim();
  const fullClean = (str)=> removeExtras(normalize(String(str ?? '')));
  const noNumKey   = (str)=> stripNumbers(fullClean(str));

  /* ============ 2) فهرس الملف الثاني (الفرع الآخر) ============ */
  const otherByFull  = {};   // مفتاح تام
  const otherByNoNum = {};   // مفتاح بدون أرقام

  otherRows.forEach(r=>{
    const name = String(r[cO.name] ?? '').trim();
    if(!name) return;
    const fullKey = fullClean(name);
    const nnKey   = noNumKey(name);
    if(!fullKey) return;

    const data = {
      name,
      price: toNum(r[cO.price]),
      rawRow: r
    };

    if(!otherByFull[fullKey]) otherByFull[fullKey] = data;
    if(nnKey && !otherByNoNum[nnKey]) otherByNoNum[nnKey] = data;
  });

  console.log(`🔎 فهرس الفرع الآخر: ${Object.keys(otherByFull).length} (بدون أرقام: ${Object.keys(otherByNoNum).length})`);

  /* ============ 3) بحث متسامح ============ */
  const findInOther = (name)=>{
    const fullKey = fullClean(name);
    if(fullKey && otherByFull[fullKey]) return otherByFull[fullKey];
    const nnKey = noNumKey(name);
    if(nnKey && otherByNoNum[nnKey]) return otherByNoNum[nnKey];
    return null;
  };

  /* ============ 4) بناء النتيجة من الملف الأول ============ */
  const usedOther = new Set();
  const result = [];

  let matched = 0;          // مطابق
  let onlyBranch = 0;       // موجود في الأول فقط → غير مطابق للفرع الآخر
  let onlyOther = 0;        // موجود في الثاني فقط → غير مطابق للفرع

  branchRows.forEach(r=>{
    const name  = String(r[cB.name] ?? '').trim();
    const price = toNum(r[cB.price]);
    if(!name) return;

    const found = findInOther(name);

    if(found){
      matched++;
      usedOther.add(fullClean(name));
      usedOther.add(noNumKey(name));
      result.push({
        branchName: name,
        branchPrice: price,
        otherName:  found.name,
        otherPrice: found.price,
        diff:       '',                       // لا فرق
        status:     'مطابق',
        _matched:   true
      });
    } else {
      onlyBranch++;
      result.push({
        branchName: name,
        branchPrice: price,
        otherName:  '_____',
        otherPrice: '_____',
        diff:       '',
        status:     'غير مطابق للفرع الآخر',
        _matched:   false
      });
    }
  });

  /* ============ 5) إضافة الأصناف الموجودة في الثاني فقط ============ */
  otherRows.forEach(r=>{
    const name  = String(r[cO.name] ?? '').trim();
    const price = toNum(r[cO.price]);
    if(!name) return;

    const fullKey = fullClean(name);
    const nnKey   = noNumKey(name);

    if((fullKey && usedOther.has(fullKey)) || (nnKey && usedOther.has(nnKey))) return;
    if(fullKey) usedOther.add(fullKey);
    if(nnKey)   usedOther.add(nnKey);

    onlyOther++;
    result.push({
      branchName: '_____',
      branchPrice: '_____',
      otherName:  name,
      otherPrice: price,
      diff:       name,                    // ✅ اسم الصنف الموجود في الفرع الآخر
      status:     'غير مطابق للفرع',
      _matched:   false
    });
  });

  /* ============ 6) ترتيب: مطابق → غير مطابق للفرع الآخر → غير مطابق للفرع ============ */
  const order = { 'مطابق': 0, 'غير مطابق للفرع الآخر': 1, 'غير مطابق للفرع': 2 };
  result.sort((a,b)=>{
    const oa = order[a.status] ?? 3;
    const ob = order[b.status] ?? 3;
    if(oa !== ob) return oa - ob;
    return String(a.branchName || a.otherName).localeCompare(String(b.branchName || b.otherName), 'ar');
  });

  const duration = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ فرق الأصناف: ${result.length} صنف | مطابق: ${matched} | في الفرع فقط: ${onlyBranch} | في الآخر فقط: ${onlyOther} | ⏱️ ${duration}s`);

  return {
    rows: result,
    total: result.length,
    matched,
    onlyBranch,
    onlyOther,
    duration
  };
},




  /* ============================================================
     اكتشاف أعمدة دقيق
     ============================================================ */
  detectColumns(sample, keysMap){
    const cols = Object.keys(sample || {});
    const result = {};
    const normCol = (c)=> normalize(String(c));

    Object.entries(keysMap).forEach(([target, keys])=>{
      if(!keys || !keys.length){ result[target] = null; return; }
      let found = cols.find(c => keys.some(k => normCol(c) === normalize(k)));
      if(found){ result[target] = found; return; }
      found = cols.find(c => keys.some(k => normCol(c).includes(normalize(k))));
      if(found){ result[target] = found; return; }
      result[target] = null;
    });

    const used = new Set();
    Object.keys(keysMap).forEach(k=>{
      if(result[k] && used.has(result[k])) result[k] = null;
      else if(result[k]) used.add(result[k]);
    });

    return result;
  },

  guessColumns(sample, codeKeys, nameKeys, priceKeys, discountKeys){
    const cols = Object.keys(sample || {});
    if(!cols.length) return { code:'', name:'', price:'', discount:'' };

    const normCol = (c)=> normalize(String(c));
    const used = new Set();

    const find = (keys)=>{
      if(!keys || !keys.length) return null;
      let found = cols.find(c => !used.has(c) && keys.some(k => normCol(c) === normalize(k)));
      if(found) return found;
      found = cols.find(c => !used.has(c) && keys.some(k => normCol(c).includes(normalize(k))));
      return found || null;
    };

    const code = find(codeKeys) || cols[0];
    used.add(code);
    const name = find(nameKeys) || cols.find(c=>!used.has(c)) || '';
    used.add(name);
    const price = find(priceKeys) || cols.find(c=>!used.has(c)) || '';
    used.add(price);
    const discount = find(discountKeys) || cols.find(c=>!used.has(c)) || '';
    used.add(discount);

    return { code, name, price, discount };
  }
};
