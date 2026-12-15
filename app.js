const KEY = 'meteors_v3';
// بصمة النسخة: إذا كان الملف على السيرفر مختلفًا عن الملف العامل، يحدّث البرنامج نفسه مرة واحدة
const BUILD = '2026-12-14.3';

const SKEY = 'meteors_uid';
const STATES = ['مرفوع', 'في المخزن', 'قيد التوصيل', 'تم التسليم', 'قيد المرتجع', 'مرتجع'];
const ROLE = { manager: 'مدير الشركة', staff: 'موظف', courier: 'مندوب', sales: 'مندوب مبيعات', cs: 'خدمة العملاء', merchant: 'تاجر' };
const G_SHIP = 'الشحنات';
const G_MONEY = 'المالية';
const G_REP = 'التقارير';
const G_ADM = 'الإدارة';
const PERMS = [
  ['orders.view', 'يشوف الشحنات', G_SHIP],
  ['orders.create', 'يعمل بوليصة', G_SHIP],
  ['orders.edit', 'يعدّل بيانات الشحنة', G_SHIP],
  ['edits.approve', 'يوافق على تعديلات التجار', G_SHIP],
  ['orders.state', 'يغيّر حالة الشحنة', G_SHIP],
  ['orders.assign', 'يعيّن مندوب', G_SHIP],
  ['orders.note', 'يسجّل مكالمة أو ملاحظة على الشحنة', G_SHIP],
  ['orders.follow', 'متابعة الشحنات المتأخرة', G_SHIP],
  ['follow.resolve', 'يقفل طلب متابعة ويكتب نتيجته', G_SHIP],
  ['orders.batch', 'استلام وتوزيع دفعات للمندوبين', G_SHIP],
  ['returns.handle', 'يستلم ويعيد المرتجعات', G_SHIP],
  ['history.view', 'يرى حركة الطلبات مثل المدير', G_SHIP],
  ['history.delete', 'حذف حركة من سجل الشحنة', G_SHIP],
  ['fee.override', 'يعدّل سعر الشحن', G_MONEY],
  ['fee.view', 'رؤية أسعار الشحن', G_MONEY],
  ['cash.confirm', 'يأكد استلام التحصيل من المندوب', G_MONEY],
  ['custody.close', 'يقفّل عهدة مندوب ويستلمها', G_MONEY],
  ['custody.receive', 'يستلم عهدة من موظف', G_MONEY],
  ['payout.pay', 'يدفع مستحقات التاجر شحنة بشحنة', G_MONEY],
  ['payout.batch', 'يسوّي حساب تاجر ويدفع المستحق كله مرة واحدة', G_MONEY],
  ['comm.pay', 'يصرف عمولات المندوبين', G_MONEY],
  ['money.recon', 'المطابقة المالية وكشف التسويات', G_MONEY],
  ['report.view', 'التقارير والتصدير', G_REP],
  ['audit.view', 'سجل الحركة', G_REP],
  ['prices.manage', 'قوائم الأسعار', G_ADM],
  ['users.manage', 'المستخدمين والصلاحيات', G_ADM],
  ['users.add', 'إضافة مستخدمين', G_ADM],
  ['users.deactivate', 'إيقاف وتفعيل الحسابات', G_ADM],
  ['branches.manage', 'الفروع', G_ADM],
  ['settings.manage', 'إعدادات الشركة', G_ADM]
];
const SPERMS = [
  ['orders.note', 'يسجّل ملاحظة أو مكالمة على شحنات تجاره', 'تجاري'],
  ['orders.follow', 'يتابع شحنات تجاره المتأخرة', 'تجاري'],
  ['report.view', 'ينزّل تقرير تجاره ملف CSV', 'تجاري']
];
const ROLE_PERMS = {
  manager: PERMS.map(p => p[0]).filter(function (k) { return k !== 'fee.view'; }),
  sales: ['orders.note', 'orders.follow'],
  cs: ['orders.note', 'orders.follow', 'follow.resolve'],
  staff: ['orders.view', 'orders.create', 'orders.edit', 'orders.state', 'orders.assign', 'orders.batch', 'payout.pay', 'returns.handle', 'custody.close', 'report.view'],
  courier: ['pickup.see', 'cash.see'],
  merchant: []
};


// ===== إسناد إضافة المستخدمين: من ينشئ من، وبأي صلاحيات =====
const ROLE_RANK = { manager: 5, staff: 4, cs: 3, sales: 3, courier: 2, merchant: 1 };
const ADD_ROLES = ['staff', 'sales', 'cs', 'courier', 'merchant'];
function roleRank(r) { return ROLE_RANK[r] || 0; }
function myRank() { return me ? roleRank(me.role) : 0; }
// الأدوار التي يحق لي إنشاء حساب بها
function addableRoles() {
  if (!me) return [];
  if (me.role === 'manager') return ['manager'].concat(ADD_ROLES);
  if (!can('users.add')) return [];
  return (me.addRoles || []).filter(function (r) { return ADD_ROLES.indexOf(r) >= 0 && roleRank(r) <= myRank(); });
}
// الأدوار التي يحق لي منحها لشخص آخر
function delegableRoles() {
  if (!me) return [];
  if (me.role === 'manager') return ADD_ROLES.slice();
  return addableRoles().filter(function (r) { return ADD_ROLES.indexOf(r) >= 0; });
}
function mayAddRole(r) { return addableRoles().indexOf(r) >= 0; }
// لا أمسّ حسابًا أعلى مني ولا حساب مدير
function mayTouchUser(u) {
  if (!me || !u) return false;
  if (me.role === 'manager') return true;
  if (u.id === me.id) return false;
  if (roleRank(u.role) >= 5) return false;
  return roleRank(u.role) < myRank();
}
// الصلاحيات التي يحق لي منحها
function grantablePerms() {
  if (!me) return [];
  if (me.role === 'manager') return PERMS.concat(CPERMS).map(function (p) { return p[0]; });
  const mine = permsOf(me);
  return PERMS.concat(CPERMS).map(function (p) { return p[0]; }).filter(function (k) {
    return mine.indexOf(k) >= 0 && k !== 'users.add' && k !== 'users.manage';
  });
}
function permLabel(k) {
  const p = PERMS.filter(function (x) { return x[0] === k; })[0] || MPERMS.filter(function (x) { return x[0] === k; })[0];
  return p ? p[1] : k;
}
function canManageUsers() { return can('users.manage') || can('users.add'); }
// المالك: صاحب الحساب fbRole=owner، وفي النسخة المحلية أول حساب مدير
function ownerId() {
  const byFb = (db.users || []).filter(function (u) { return u.fbRole === 'owner'; })[0];
  if (byFb) return byFb.id;
  const mgrs = (db.users || []).filter(function (u) { return u.role === 'manager'; }).sort(function (a, b) { return a.id - b.id; });
  return mgrs.length ? mgrs[0].id : 0;
}
function isOwnerUser(u) { return !!u && Number(u.id) === Number(ownerId()); }
function iAmOwner() { return isOwnerUser(me); }
// من يستطيع إيقاف حساب أو تفعيله: من يملك الصلاحية، وعلى حساب أدنى منه فقط
function canLock(u) {
  if (!me || !u) return false;
  if (!can('users.deactivate')) return false;
  if (isOwnerUser(u)) return false;
  if (u.id === me.id) return false;
  return roleRank(u.role) < myRank();
}
const GOVS = ['القاهرة', 'الجيزة', 'القليوبية', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية', 'الغربية', 'كفر الشيخ', 'البحيرة', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'شمال سيناء', 'جنوب سيناء', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح'];


// العنوان بيتسجل تلات أجزاء وبينعرض بنفس الترتيب: محافظة — منطقة — تفصيل
function addrFull(c) {
  c = c || {};
  return [c.gov, c.area, c.addr].map(function (v) { return String(v === undefined || v === null ? '' : v).trim(); }).filter(Boolean).join(' — ');
}
function addrRest(c) {
  c = c || {};
  return [c.area, c.addr].map(function (v) { return String(v === undefined || v === null ? '' : v).trim(); }).filter(Boolean).join(' — ');
}const ATT_DEFAULT = ['العميل غير موجود', 'لا يوجد رد على الهاتف', 'العنوان غير صحيح', 'رفض الاستلام', 'طلب تأجيل'];
const RET_DEFAULT = ['العميل غير موجود', 'العميل رفض الاستلام', 'لا يوجد رد على الهاتف', 'الطلب أُلغي', 'العنوان غير صحيح'];
const MPERMS = [
  ['orders.view', 'يرى قائمة شحناته', 'شحناته'],
  ['orders.create', 'ينشئ شحنة جديدة بنفسه', 'شحناته'],
  ['orders.edit', 'يعدّل الشحنة قبل أن تستلمها الشركة', 'شحناته'],
  ['orders.note', 'يسجّل ملاحظة أو مكالمة على شحناته', 'شحناته'],
  ['orders.follow', 'يتابع شحناته المتأخرة', 'شحناته'],
  ['history.view', 'يرى حركة طلباته بالتفصيل (من نفّذ ماذا ومتى)', 'معلومات'],
  ['report.view', 'ينزّل شحناته ملف CSV', 'معلومات'],
  ['pickup.request', 'يطلب استلام شحناته من الشركة', 'شحناته'],
  ['profile.self', 'بياناته وأسعار الشحن المتفق عليها', 'معلومات'],
  ['prices.view', 'أسعار الشحن المتفق عليها', 'معلومات'],
  ['fee.view', 'رؤية أسعار الشحن', 'معلومات'],
  ['statement.view', 'كشف حسابه ومستحقاته', 'معلومات']
];
const MPERMS_DEFAULT = ['orders.create', 'orders.edit', 'pickup.request', 'profile.self', 'prices.view', 'statement.view'];
// صلاحيات المندوب الخاصة بشاشته
const CPERMS = [
  ['pickup.see', 'يرى طلبات الاستلام المخصصة له', 'تسليماته'],
  ['cash.see', 'يرى تحصيله وعهدته', 'تسليماته']
];
const NOTE_TYPES = ['اتصال بالعميل', 'العميل اتصل', 'شكوى', 'العميل طلب تأجيل', 'ملاحظة تشغيل'];
const NEXT = {
  'مرفوع': ['في المخزن', 'قيد التوصيل'],
  'في المخزن': ['قيد التوصيل'],
  'قيد التوصيل': ['تم التسليم', 'قيد المرتجع'],
  'قيد المرتجع': ['مرتجع'],
  'تم التسليم': [],
  'مرتجع': []
};

const $ = s => document.querySelector(s);
const money = n => Number(n || 0).toLocaleString('en-US') + ' ' + ((db && db.settings && db.settings.currency) || 'ج.م');
function cur() { return (db && db.settings && db.settings.currency) || 'ج.م'; }
function attReasons() { const l = db && db.settings && db.settings.attemptReasons; return (l && l.length) ? l : ATT_DEFAULT.slice(); }
function retReasons() { const l = db && db.settings && db.settings.returnReasons; return (l && l.length) ? l : RET_DEFAULT.slice(); }
function maxAtt() { return Number(db && db.settings && db.settings.maxAttempts) || 3; }
function attUsed(o) { return (o && o.attempts) ? o.attempts.length : 0; }
function courierMax(u) {
  const d = (db.settings && db.settings.cashLimit) || 0;
  if (!u) return d;
  const v = (u.cashMax !== undefined && u.cashMax !== null && u.cashMax !== '') ? u.cashMax : u.cashLimit;
  if (v === undefined || v === null || v === '') return d;
  return Number(v) || 0;
}
function courierLimit(u) { return courierMax(u); }
function commCfg(u) { return (u && u.comm) || { mode: 'fixed', value: 0 }; }
function commFor(u, cod) {
  const c = commCfg(u);
  const v = Number(c.value) || 0;
  if (!v) return 0;
  return c.mode === 'percent' ? Math.round((Number(cod) || 0) * v / 100) : v;
}
// صافي الشركة من شحنة مسلَّمة = الشحن ناقص عمولة المندوب (نفس حساب لوحة المالك)
function companyNetOf(list) {
  return (list || []).filter(x => x.state === 'تم التسليم')
    .reduce((a, x) => a + (x.fee || 0) - commFor(db.users.find(u => u.id === x.courierId) || {}, x.cod || 0), 0);
}
function commOf(list, u) {
  return list.filter(x => x.state === 'تم التسليم').reduce((a, x) => a + commFor(u, x.cod), 0);
}
function courierOwed(cid) {
  return (db.commLedger || []).filter(e => e.courierId === cid && !e.settled).reduce((a, e) => a + (e.amount || 0), 0);
}
// نطاق الفرع: عند تفعيل «الموظف يرى شحنات فرعه فقط» تُقفل الأرقام والكشوف على فرعه أيضًا
function branchScoped() { return !!me && me.role === 'staff' && !!(db.settings && db.settings.branchScope); }
function inBranch(x) { return !branchScoped() || (!!x && x.branchId === me.branch); }
// نطاق البيانات: كل دور يرى ما يملكه أو يُسند إليه فقط
function roleOrders() {
  const all = db.orders || [];
  if (!me) return all;
  if (me.role === 'merchant') return all.filter(x => x.merchantId === me.id);
  if (me.role === 'courier') return all.filter(x => x.courierId === me.id);
  if (me.role === 'sales') {
    const ids = myMerchants().map(m => m.id);
    return all.filter(x => ids.indexOf(x.merchantId) >= 0);
  }
  return all;
}
function myOrders() {
  const l = roleOrders();
  return branchScoped() ? l.filter(inBranch) : l;
}
// الشاشات العامة تظهر برؤية الشركة لمن مُنح صلاحيتها صراحة
const COMPANY_VIEWS = ['money', 'audit', 'brs', 'settings', 'notifs', 'prices', 'maccounts', 'caccounts'];
function viewOrders(view) {
  const scoped = ['acc', 'money', 'reports', 'report'].indexOf(view) >= 0;
  if (me && (me.role === 'manager' || me.role === 'staff')) {
    return (scoped && branchScoped()) ? db.orders.filter(inBranch) : db.orders;
  }
  return COMPANY_VIEWS.indexOf(view) >= 0 ? db.orders : myOrders();
}
function scopedList(list) { return branchScoped() ? (list || []).filter(inBranch) : (list || []); }
function courierOpen(cid) {
  return scopedList(db.orders.filter(x => x.courierId === cid && !x.holder &&
    (x.state === 'قيد التوصيل' || x.state === 'قيد المرتجع' || (x.state === 'تم التسليم' && !x.cash && !x.holder))));
}
function cashOf(list) { return list.filter(x => x.state === 'تم التسليم' && !x.cash).reduce((a, x) => a + (x.cod || 0), 0); }
function retsOf(list) { return list.filter(x => x.state === 'قيد المرتجع'); }
function holdersWithCustody(list) {
  const src = list || myOrders(), ids = [];
  src.forEach(x => { if (x.holder && ids.indexOf(x.holder) < 0) ids.push(x.holder); });
  return ids.map(id => ({ id: id, u: db.users.find(u => u.id === id) || { name: '—' }, list: src.filter(x => x.holder === id) }));
}
function cnt(n, one, two, many) { return n + ' ' + (n === 1 ? one : n === 2 ? two : many); }
function daysSince(ts) {
  const t = new Date(String(ts || '').replace(' ', 'T'));
  if (isNaN(t.getTime())) return 0;
  return Math.floor((Date.now() - t.getTime()) / 86400000);
}
const code = o => 'SH' + String(o.num || 0).padStart(5, '0');
function numStart() { return Math.max(1, Number((db.settings && db.settings.numStart) || 1) || 1); }
function nextNum() { return Math.max(numStart() - 1, db.orders.reduce((a, x) => Math.max(a, x.num || 0), 0)) + 1; }
// ترقيم الطلبات: على الجهاز كما هو، وعلى Firestore بمعاملة واحدة حتى لا يتعارض مستخدمان
function numsLocal(n) { const out = []; for (let i = 0; i < n; i++) out.push(nextNum() + i); return out; }
function companyId() { return String((db.settings && db.settings.companyId) || 'main'); }
// ترقيم وحفظ الطلب في معاملة واحدة: لا يصرف رقم دون طلب ولا العكس.
// العدّاد لكل شركة، والريتري على تعارض التزامن متعامل هنا.
function fbCreateOrders(drafts) {
  const cref = FBX.db.doc('counters/' + companyId());
  const run = tries => FBX.db.runTransaction(tx => tx.get(cref).then(d => {
    const last = d.exists ? (Number(d.data().last) || 0) : 0;
    const base = Math.max(last, numStart() - 1);
    const nums = drafts.map((_, i) => base + i + 1);
    tx.set(cref, { last: base + drafts.length }, { merge: true });
    drafts.forEach((dr, i) => {
      const full = Object.assign({}, dr, { num: nums[i] });
      tx.set(FBX.db.collection('orders').doc(String(dr.id)), fbDoc('orders', full), { merge: false });
    });
    return nums;
  }), { maxAttempts: 12 }).catch(e => {
    const c = (e && e.code) || '';
    if (tries > 0 && (c === 'aborted' || c === 'failed-precondition' || c === 'unavailable')) {
      return new Promise(r => setTimeout(r, 150 + Math.random() * 200)).then(() => run(tries - 1));
    }
    throw e;
  });
  return run(2);
}
function withNums(n, cb) {
  if (!FB_ONLINE || !FBX) { cb(numsLocal(n)); return; }
  numsRemote(n).then(cb).catch(e => {
    console.warn('numbers', (e && (e.code || e.message)) || e);
    alert('تعذّر إصدار رقم بوليصة جديد الآن. تأكد من عمل الإنترنت وحاول مرة أخرى، وإن استمرت المشكلة تواصل مع الدعم.');
  });
}
function codeKey(v) { return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
let searchQ = '';
// ما طابق في البحث: رقم الطلب، هاتف العميل، اسمه، التاجر، أو العنوان
function matchField(o, q) {
  if (!q) return '';
  if (codeHit(o, q)) return 'رقم الشحنة';
  const s = String(q).toLowerCase();
  if ((String(o.cust.phone || '') + ' ' + String(o.cust.phone2 || '')).indexOf(s) >= 0) return 'هاتف العميل';
  if (String(o.cust.name || '').toLowerCase().indexOf(s) >= 0) return 'اسم العميل';
  if ((String(o.cust.area || '') + ' ' + String(o.cust.addr || '')).toLowerCase().indexOf(s) >= 0) return 'عنوان العميل';
  if (String(userName(o.merchantId)).toLowerCase().indexOf(s) >= 0) return 'التاجر';
  return '';
}
// بحث برقم الشحنة: sh1 / SH1 / sh001 / Sh001 / 1 كلها تصل إلى الشحنة نفسها
function codeHit(o, q) {
  const k = codeKey(q);
  if (!k) return false;
  if (codeKey(code(o)).indexOf(k) >= 0) return true;
  const d = k.replace(/^SH/, '').replace(/^0+/, '');
  return d !== '' && /^[0-9]+$/.test(d) && String(o.num || 0).indexOf(d) === 0;
}
function now() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

let FB_ONLINE = false;   // true بعد الدخول على Firebase
let db = JSON.parse(localStorage.getItem(KEY) || 'null');
if (!db || !db.users) { db = seed(); save(); }
let me = null;
let fbAuthDone = false, fbBusy = false, fbRetry = null;   // حالة استعادة الجلسة عند فتح الصفحة

// ترقية قاعدة البيانات القديمة: القوائم التشغيلية وصلاحيات التاجر
function migrate() {
  let ch = false;
  db.settings = db.settings || {};
  if (!Array.isArray(db.settings.attemptReasons) || !db.settings.attemptReasons.length) { db.settings.attemptReasons = ATT_DEFAULT.slice(); ch = true; }
  if (!Array.isArray(db.settings.returnReasons) || !db.settings.returnReasons.length) { db.settings.returnReasons = RET_DEFAULT.slice(); ch = true; }
  db.users.forEach(u => { if (u.role === 'merchant' && !u.perms) { u.perms = MPERMS_DEFAULT.slice(); ch = true; } });
  // عناصر القوائم صارت مرتبطة بصلاحيات: نمنح الحسابات القديمة صلاحيات عناصرها مرة واحدة
  if (!db.settings.menuPerms) {
    db.users.forEach(u => {
      if (u.role === 'merchant') {
        const need = ['pickup.request', 'profile.self', 'prices.view', 'statement.view'];
        const p = (u.perms || MPERMS_DEFAULT).slice();
        need.forEach(k => { if (p.indexOf(k) < 0) p.push(k); });
        u.perms = p; ch = true;
      }
      if (u.role === 'courier') {
        const p = (u.perms || []).slice();
        ['pickup.see', 'cash.see'].forEach(k => { if (p.indexOf(k) < 0) p.push(k); });
        u.perms = p; ch = true;
      }
    });
    db.settings.menuPerms = 1; ch = true;
  }
  db.users.forEach(u => { if (!u.email && u.user) { u.email = u.user + '@meteors.local'; ch = true; } });
  if (!Array.isArray(db.edits)) { db.edits = []; ch = true; }
  // مندوبين مبيعات على قاعدة قديمة: نضيفهم مرة واحدة ونربط التجار
  if (!FB_ONLINE && !db.users.some(u => u.role === 'sales')) {
    db.users.push({ id: 6, name: 'أحمد سمير', user: 'ahmed', email: 'ahmed@meteors.local', pass: '1234', role: 'sales', branch: 1, on: true, phone: '01200000006', comm: { mode: 'percent', value: 2 } });
    db.users.push({ id: 7, name: 'سارة فؤاد', user: 'sara', email: 'sara@meteors.local', pass: '1234', role: 'sales', branch: 1, on: true, phone: '01200000007', comm: { mode: 'fixed', value: 3 } });
    ch = true;
  }
  // خدمة العملاء على قاعدة قديمة
  if (!FB_ONLINE && !db.users.some(u => u.role === 'cs')) {
    const nid = Math.max.apply(null, db.users.map(u => u.id).concat([0])) + 1;
    db.users.push({ id: nid, name: 'منى عادل', user: 'mona', email: 'mona@meteors.local', pass: '1234', role: 'cs', branch: 1, on: true, phone: '01200000010' });
    ch = true;
  }
  const firstSales = db.users.filter(u => u.role === 'sales')[0];
  if (firstSales) db.users.forEach(u => { if (u.role === 'merchant' && u.salesId === undefined) { u.salesId = firstSales.id; ch = true; } });
  if (db.settings.company === 'METEORS SHIPPING' || !db.settings.company) { db.settings.company = 'METEORS EXPRESS'; ch = true; }
  if (!db.settings.numStart) { db.settings.numStart = 130; ch = true; }
  if (!db.numMigrated) {
    db.numMigrated = true; ch = true;
    if (db.settings.numStart <= 1) db.settings.numStart = 130;
    if (db.orders.every(o => !o.num || o.num <= 4)) {
      let n0 = db.settings.numStart - 1;
      db.orders.slice().sort((a, b) => a.id - b.id).forEach(o => { o.num = ++n0; });
    }
  }
  let mx = numStart() - 1;
  db.orders.forEach(o => { if (o.num && o.num > mx) mx = o.num; });
  db.orders.slice().sort((a, b) => a.id - b.id).forEach(o => { if (!o.num) { o.num = ++mx; ch = true; } });
  if (!db.wbPaper) { db.wbPaper = (db.wbFormat === 'thm') ? 'thm' : 'a4'; db.wbPer = 1; ch = true; }
  if (!db.wbPer) { db.wbPer = 1; ch = true; }
  if (ch) save();
}
migrate();

/* ===== البراند: العلامة كـ SVG داخلي + الاسم من الإعدادات ===== */
const BRAND = { navy: '#0E2233', navy2: '#12263A', orange: '#F26B21' };
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function brandParts() {
  const full = String((db && db.settings && db.settings.company) || 'METEORS EXPRESS').trim() || 'METEORS EXPRESS';
  const bits = full.split(/\s+/);
  return { big: bits[0], small: bits.slice(1).join(' ') || 'EXPRESS' };
}
function brandMark(cls) {
  return '<svg class="mark ' + (cls || '') + '" viewBox="0 0 140 100" aria-hidden="true">' +
    '<rect x="40" y="0" width="100" height="100" rx="24" fill="' + BRAND.navy + '"/>' +
    '<rect x="0" y="26" width="34" height="13" rx="6.5" fill="' + BRAND.orange + '"/>' +
    '<rect x="0" y="59" width="28" height="13" rx="6.5" fill="' + BRAND.orange + '"/>' +
    '<path d="M98 33a17 17 0 1 1 0 34C75 67 48 58 26 50 48 42 75 33 98 33z" fill="#fff"/>' +
    '</svg>';
}
function brandWord() {
  const p = brandParts();
  return '<span class="wm"><b>' + esc(p.big) + '</b><i>' + esc(p.small) + '</i></span>';
}
function brandLockup(cls) {
  return '<span class="lockup ' + (cls || '') + '">' + brandMark() + brandWord() + '</span>';
}
let navOpen = false;
function paintBrands() {
  const p = brandParts();
  const t = $('#brandTop'), l = $('#brandLogin');
  if (t) t.innerHTML = brandLockup('hdr');
  if (l) l.innerHTML = brandLockup('big');
  document.title = p.big + ' ' + p.small;
}
paintBrands();
function save() { localStorage.setItem(KEY, JSON.stringify(db)); if (FB_ONLINE && typeof fbQueue === 'function') fbQueue(); }
function uid() { return db.seq++; }
function brName(id) { const b = db.branches.find(x => x.id === id); return b ? b.name : '—'; }
function userName(id) {
  const u = db.users.find(x => x.id === Number(id));
  if (u) return String(u.name || '').trim() || '—';
  const d = (db.dir || {})[String(id)];
  return d ? (String(d.name || '').trim() || '—') : '—';
}
// الاسم التجاري الذي يُطبع على البوليصة والكشوف: ما كتبه المالك حرفيًا،
// لا بريد الدخول ولا اسم الحساب
function courierPhoneOf(o) {
  const u = db.users.find(x => x.id === Number(o.courierId));
  if (u && u.phone) return u.phone;
  return o.courierPhone || '';
}
function tradeNameOf(id) {
  const u = db.users.find(x => x.id === Number(id)) || {};
  const n = String(u.name || '').trim();
  if (n) return n;
  const d = (db.dir || {})[String(id)];
  return d && String(d.name || '').trim() ? String(d.name).trim() : '—';
}

function seedDay(off, hm) {
  const d = new Date();
  d.setDate(d.getDate() + off);
  const p2 = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + hm + (String(hm).split(':').length > 2 ? '' : ':00');
}
function seed() {
  return {
    seq: 3100,
    settings: { company: 'METEORS EXPRESS', numStart: 130, currency: 'ج.م', maxAttempts: 3, requireRemit: 1, branchScope: 0, cashLimit: 3000, attemptReasons: ATT_DEFAULT.slice(), returnReasons: RET_DEFAULT.slice() },
    branches: [{ id: 1, name: 'الجيزة', main: true }, { id: 2, name: 'القاهرة' }, { id: 3, name: 'أسيوط' }],
    users: [
      { id: 1, name: 'شهاب', user: 'shehab', email: 'shehab@meteors.local', pass: '1234', role: 'manager', branch: 1, on: true },
      { id: 2, name: 'محمود', user: 'mahmoud', email: 'mahmoud@meteors.local', pass: '1234', role: 'staff', branch: 1, on: true },
      { id: 3, name: 'كريم', user: 'karim', email: 'karim@meteors.local', pass: '1234', role: 'courier', branch: 1, on: true, phone: '01200000003', comm: { mode: 'fixed', value: 15 } },
      { id: 4, name: 'نور ستور', user: 'nour', email: 'nour@meteors.local', pass: '1234', role: 'merchant', priceList: 1, perms: MPERMS_DEFAULT.slice(), on: true, phone: '01000000001', gov: 'الجيزة', addr: 'إمبابة - شارع الوحدة', salesId: 6 },
      { id: 5, name: 'هلا شوب', user: 'hala', email: 'hala@meteors.local', pass: '1234', role: 'merchant', priceList: 1, perms: MPERMS_DEFAULT.slice(), on: true, phone: '01000000002', gov: 'القاهرة', addr: 'مدينة نصر - عباس العقاد', salesId: 7 },
      { id: 6, name: 'أحمد سمير', user: 'ahmed', pass: '1234', role: 'sales', branch: 1, on: true, phone: '01200000006', comm: { mode: 'percent', value: 2 } },
      { id: 7, name: 'سارة فؤاد', user: 'sara', pass: '1234', role: 'sales', branch: 1, on: true, phone: '01200000007', comm: { mode: 'fixed', value: 3 } },
      { id: 8, name: 'تكنو زون', user: 'techno', email: 'techno@meteors.local', pass: '1234', role: 'merchant', priceList: 1, perms: MPERMS_DEFAULT.slice(), on: true, phone: '01000000008', gov: 'الجيزة', addr: 'الدقي - شارع التحرير', salesId: 6 },
      { id: 9, name: 'بيبي شوب', user: 'baby', email: 'baby@meteors.local', pass: '1234', role: 'merchant', priceList: 1, perms: MPERMS_DEFAULT.slice(), on: true, phone: '01000000009', gov: 'القاهرة', addr: 'المعادي - شارع 9', salesId: 7 },
      { id: 10, name: 'منى عادل', user: 'mona', pass: '1234', role: 'cs', branch: 1, on: true, phone: '01200000010' }
    ],
    orders: [
      { id: 1001, merchantId: 4, cust: { name: 'أحمد سيد', phone: '01111110001', phone2: '01098765432', gov: 'الجيزة', area: 'إمبابة', addr: 'شارع الوحدة - عمارة 12' }, cod: 450, fee: 45, state: 'قيد التوصيل', courierId: 3, branchId: 1, moveTo: 0, reason: '', cash: 0, paid: 0, hist: [{ ts: seedDay(0, '10:20'), by: 'محمود', text: 'استلمها المندوب كريم' }] },
      { id: 1002, merchantId: 4, cust: { name: 'منى حسن', phone: '01111110002', phone2: '01111110002', gov: 'القاهرة', area: 'مدينة نصر', addr: 'عباس العقاد - برج النور' }, cod: 320, fee: 40, state: 'تم التسليم', courierId: 3, branchId: 1, moveTo: 0, reason: '', cash: 0, paid: 0, hist: [{ ts: seedDay(0, '09:05'), by: 'كريم', text: 'تم التسليم والتحصيل 320' }] },
      { id: 1003, merchantId: 5, cust: { name: 'سامي فؤاد', phone: '01111110003', gov: 'أسيوط', addr: 'سيدي بشر - شارع خالد' }, cod: 700, fee: 60, state: 'قيد المرتجع', courierId: 3, branchId: 1, moveTo: 0, reason: 'العميل غير موجود', cash: 0, paid: 0, hist: [{ ts: seedDay(-1, '17:40'), by: 'كريم', text: 'مرتجع: العميل غير موجود' }] },
      { id: 1004, merchantId: 5, cust: { name: 'ياسمين علي', phone: '01111110004', gov: 'الجيزة', addr: 'الدقي - شارع التحرير' }, cod: 250, fee: 35, state: 'في المخزن', courierId: 0, branchId: 1, moveTo: 0, reason: '', cash: 0, paid: 0, needFollow: { by: 'محمود', byId: 2, role: 'موظف', ts: seedDay(-1, '16:20'), note: 'التاجر يسأل عنها ولا توجد حركة منذ أمس' }, hist: [{ ts: seedDay(-1, '16:20'), by: 'محمود', text: 'طلب متابعة من موظف: التاجر يسأل عنها ولا توجد حركة منذ أمس' }, { ts: seedDay(0, '08:10'), by: 'محمود', text: 'استلمها المخزن' }] },
      { id: 1005, merchantId: 8, cust: { name: 'هاني رمزي', phone: '01111110005', phone2: '01011112222', gov: 'الجيزة', area: 'الدقي', addr: 'شارع التحرير - برج النيل' }, cod: 640, fee: 45, state: 'تم التسليم', courierId: 3, branchId: 1, moveTo: 0, reason: '', cash: 1, paid: 0, hist: [{ ts: seedDay(-3, '11:10'), by: 'كريم', text: 'تم التسليم والتحصيل 640' }] },
      { id: 1006, merchantId: 8, cust: { name: 'وليد سمير', phone: '01111110006', gov: 'القاهرة', area: 'المعادي', addr: 'شارع 77 - عمارة 5' }, cod: 890, fee: 40, state: 'قيد التوصيل', courierId: 3, branchId: 1, moveTo: 0, reason: '', cash: 0, paid: 0, attempts: [{ ts: seedDay(-1, '15:30'), by: 'كريم', reason: 'العميل غير موجود' }], needFollow: { by: 'أحمد سمير', byId: 6, role: 'مندوب مبيعات', ts: seedDay(0, '09:40'), note: 'العميل لا يرد، ويحتاج من يتواصل معه قبل الإرجاع' }, hist: [{ ts: seedDay(0, '09:40'), by: 'أحمد سمير', text: 'طلب متابعة من مندوب مبيعات: العميل لا يرد، ويحتاج من يتواصل معه قبل الإرجاع' }, { ts: seedDay(-2, '09:15'), by: 'محمود', text: 'استلمها المندوب كريم' }] },
      { id: 1007, merchantId: 9, cust: { name: 'نادية فتحي', phone: '01111110007', gov: 'القاهرة', area: 'المعادي', addr: 'شارع 9 - عمارة 3' }, cod: 310, fee: 40, state: 'مرتجع', courierId: 3, branchId: 1, moveTo: 0, reason: 'العميل رفض الاستلام', cash: 0, paid: 0, hist: [{ ts: seedDay(-1, '13:05'), by: 'كريم', text: 'مرتجع: العميل رفض الاستلام' }] }
    ],
    pickups: [],
    priceLists: [{ id: 1, name: 'قائمة الشركة', govs: { 'القاهرة': 40, 'الجيزة': 45, 'القليوبية': 45, 'الإسكندرية': 50, 'الدقهلية': 55, 'الشرقية': 50, 'المنوفية': 50, 'الغربية': 50, 'كفر الشيخ': 55, 'البحيرة': 50, 'دمياط': 55, 'بورسعيد': 55, 'الإسماعيلية': 55, 'السويس': 55, 'شمال سيناء': 75, 'جنوب سيناء': 75, 'الفيوم': 50, 'بني سويف': 50, 'المنيا': 55, 'أسيوط': 60, 'سوهاج': 60, 'قنا': 65, 'الأقصر': 70, 'أسوان': 70, 'البحر الأحمر': 75, 'الوادي الجديد': 75 } }],
    notifs: [],
    edits: []
  };
}

function notify(roles, text, uids) {
  db.notifs.unshift({ id: uid(), ts: now(), text: text, roles: roles, uids: (uids && uids.length ? uids : null), read: false });
  if (db.notifs.length > 60) db.notifs.length = 60;
}
function myNotifs() {
  return db.notifs.filter(n => n.roles.indexOf(me.role) >= 0 &&
    (!n.uids || me.role === 'manager' || me.role === 'staff' || n.uids.indexOf(me.id) >= 0));
}
function unread() { return myNotifs().filter(n => !n.read).length; }

function restore() {
  const id = Number(sessionStorage.getItem(SKEY) || 0);
  if (id) { const u = db.users.find(x => x.id === id); if (u && u.on) me = u; }
}

function feeFor(merchantId, gov) {
  const u = db.users.find(x => x.id === Number(merchantId));
  const l = (db.priceLists || []).find(x => x.id === (u && u.priceList));
  if (!l || !l.govs) return 0;
  return Number(l.govs[gov]) || 0;
}

const HOME_ITEM = { merchant: ['mdash', 'شحناتي'], courier: ['cdash', 'تسليماتي'], sales: ['sdash', 'تجاري'], cs: ['csdash', 'طلبات المتابعة'] };
const OFFICE_SKIP = {
  merchant: ['own', 'dash', 'new', 'import', 'follow', 'pick', 'report', 'reports'],
  courier: ['own', 'dash', 'pick'],
  sales: ['own', 'dash', 'follow', 'pick'],
  cs: ['own', 'dash', 'follow', 'pick']
};
// عناصر المكتب المشتركة: كل عنصر مربوط بالصلاحية التي تعنيه
function officeItems(skip, strict) {
  const m = [];
  const put = function (k, t) { if ((skip || []).indexOf(k) < 0) m.push([k, t]); };
  if (can('orders.view')) {
    if (can('settings.manage')) put('own', 'لوحة المالك');
    put('dash', 'الرئيسية'); put('ship', 'الشحنات'); put('pick', 'طلبات الاستلام');
  }
  if (can('orders.create')) { put('new', 'بوليصة جديدة'); put('import', 'استيراد شحنات'); }
  if (can('returns.handle')) put('ret', 'المرتجعات');
  if (can('orders.follow')) put('follow', 'متابعة الشحنات');
  if (can('orders.batch')) put('batch', 'استلام وتوزيع');
  if (can('edits.approve')) put('edits', 'طلبات تعديل التجار');
  if (can('orders.state')) put('branch', 'تحويل بين الفروع');
  if (can('payout.pay') || can('cash.confirm')) put('acc', 'الحسابات');
  if (can('money.recon') || can('payout.batch')) put('money', 'المطابقة المالية');
  if (can('report.view')) { put('report', 'التقرير اليومي'); put('reports', 'تقارير للطباعة'); }
  if (can('prices.manage') && canFee()) put('prices', 'قوائم الأسعار');
  if (can('users.manage')) { put('maccounts', 'حسابات التجار'); put('caccounts', 'حسابات المندوبين'); }
  if (strict ? (can('custody.close') || can('custody.receive')) : (can('users.manage') || can('custody.close') || can('custody.receive'))) put('cashboard', 'العهد والتحصيل');
  if (can('branches.manage')) put('brs', 'الفروع');
  if (canManageUsers()) put('users', 'المستخدمين');
  if (can('audit.view')) put('audit', 'سجل الحركة');
  if (can('settings.manage')) { put('notifs', 'الإشعارات'); put('settings', 'إعدادات الشركة'); }
  return m;
}
// عناصر الدور الخاصة، كل واحد بصلاحيته
function roleItems(role) {
  const m = [];
  if (role === 'merchant') {
    if (can('orders.create')) m.push(['mnew', 'شحنة جديدة']);
    if (can('orders.follow')) m.push(['follow', 'شحنات تحتاج متابعة']);
    if (can('pickup.request')) m.push(['mpick', 'طلب استلام']);
    if (can('profile.self')) m.push(['mprof', 'بياناتي']);
    if (can('prices.view') && canFee()) m.push(['mprices', 'أسعار الشحن']);
    if (can('statement.view')) m.push(['macc', 'الحسابات']);
  }
  if (role === 'courier') {
    if (can('pickup.see')) m.push(['cpick', 'طلبات الاستلام']);
    if (can('cash.see')) m.push(['cash', 'التحصيل']);
  }
  if (role === 'sales' && can('orders.follow')) m.push(['follow', 'طلبات تحتاج متابعة']);
  return m;
}
function menuForRaw(u) {
  const home = HOME_ITEM[u.role];
  if (!home) {
    const m = officeItems([]);
    if (!m.length) m.push(['dash', 'الرئيسية']);
    return m;
  }
  const m = [home.slice()];
  roleItems(u.role).forEach(function (x) { m.push(x); });
  officeItems(OFFICE_SKIP[u.role] || [], true).forEach(function (x) { m.push(x); });
  return m;
}
function menuFor(u) {
  const m = menuForRaw(u);
  if (FB_ONLINE && !m.some(x => x[0] === 'pass')) m.push(['pass', 'كلمة المرور']);
  return m;
}

function render() {
  if (!me) {
    const wait = !!(FBX && (!fbAuthDone || fbBusy));
    $('#login').hidden = false; $('#app').hidden = true;
    if ($('#fbLogin')) $('#fbLogin').hidden = !!(wait || fbRetry);
    const note = $('#loginNote');
    if (note) note.textContent = fbRetry ? 'أنت مسجّل الدخول، لكن بيانات الشركة لم تصل. تحقق من الاتصال ثم أعد المحاولة.'
      : wait ? 'جارٍ التحقق من الجلسة…'
      : !FBX ? 'اختر حسابًا من القائمة أدناه.'
      : FBX.persist === 'memory' ? 'المتصفح لا يحفظ الجلسة، ستحتاج للدخول في كل مرة. ادخل بالبريد الإلكتروني أو رقم الهاتف أو اسم المستخدم.'
      : 'ادخل بالبريد الإلكتروني أو رقم الهاتف أو اسم المستخدم.';
    const errBox = $('#loginErr');
    if (errBox && fbRetry && !errBox.querySelector('#fbRetryBtn')) {
      errBox.innerHTML = '<button class="main-btn" id="fbRetryBtn">إعادة المحاولة</button>';
      errBox.querySelector('#fbRetryBtn').addEventListener('click', () => { const u = fbRetry; fbRetry = null; fbSession(u); });
    }
    if (errBox && !fbRetry && errBox.querySelector('#fbRetryBtn')) errBox.textContent = '';
    const sel = $('#loginUser');
    if (sel) {
      const cur = sel.value;
      sel.innerHTML = db.users.filter(u => u.on).map(u => '<option value="' + u.id + '">' + u.name + ' · ' + ROLE[u.role] + '</option>').join('');
      if (cur) sel.value = cur;
    }
    return;
  }
  $('#login').hidden = true; $('#app').hidden = false;
  syncAlerts();
  $('#who').textContent = me.name + ' · ' + ROLE[me.role];
  const menu = menuFor(me);
  if (!menu.some(m => m[0] === db.view) && db.view !== 'order' && db.view !== 'smer') db.view = menu[0][0];
  const curName = (menu.filter(m => m[0] === db.view)[0] || menu[0] || ['', ''])[1];
  $('#side').innerHTML = '<button class="navtoggle" id="navToggle">' + curName + '<i>☰ القائمة</i></button>' +
    '<div class="navgrid' + (navOpen ? ' open' : '') + '">' + menu.map(m =>
      '<button class="nav ' + (m[0] === db.view ? 'on' : '') + '" data-go="' + m[0] + '">' + m[1] + '</button>'
    ).join('') + '</div>';
  $('#bellBtn').classList.toggle('has', unread() > 0);
  stats();
  page();
  labelTables();
  save();
}
// على الهاتف تتحول الجداول إلى بطاقات: كل خانة تأخذ عنوان عمودها من صف العناوين
function labelTables() {
  document.querySelectorAll('#page table.tb').forEach(function (tb) {
    const rows = [].slice.call(tb.rows);
    const head = rows.filter(function (r) { return r.querySelector('th'); })[0];
    if (!head) return;
    head.classList.add('tbhead');
    const labels = [].slice.call(head.children).map(function (x) { return String(x.textContent || '').trim(); });
    rows.forEach(function (r) {
      if (r === head) return;
      [].slice.call(r.children).forEach(function (cell, i) {
        if (labels[i] && !cell.dataset.l) cell.dataset.l = labels[i];
      });
    });
    tb.classList.add('tbcard');
  });
}

function stats() {
  const o = myOrders();
  let it = [];
  if (me.role === 'sales') {
    const ids = myMerchants().map(m => m.id);
    const so = o.filter(x => ids.indexOf(x.merchantId) >= 0);
    // الشريط العلوي هو الملخص الوحيد: ملخصه على «تجاري»، وأرقام التاجر على كشفه
    const sm = db.view === 'smer' ? db.users.filter(u => u.id === db.salesMer && u.role === 'merchant' && u.salesId === me.id)[0] : null;
    if (sm) {
      const mo = so.filter(x => x.merchantId === sm.id);
      const mdel = mo.filter(x => x.state === 'تم التسليم');
      it = [['شحنات', mo.length],
        ['تم التسليم', mdel.length],
        ['تحصيل متحصل', money(mdel.reduce((a, x) => a + (x.cod || 0), 0))]];
      if (canFee()) it.push(['شحن الشركة', money(mo.reduce((a, x) => a + (x.fee || 0), 0))]);
    } else {
      const del = so.filter(x => x.state === 'تم التسليم');
      const cfg = commCfg(me);
      it = [['تجار', ids.length],
        ['شحنات', so.length],
        ['نسبة التسليم', (so.length ? Math.round(del.length * 100 / so.length) : 0) + '%']];
      if ((Number(cfg.value) || 0) > 0) it.push(['عمولتي · ' + (cfg.mode === 'percent' ? cfg.value + '% من شحن المسلّم' : money(cfg.value) + ' لكل شحنة مسلَّمة'), money(salesComm(so))]);
    }
    $('#stats').innerHTML = it.map(r => '<div class="stat"><b>' + r[1] + '</b><span>' + r[0] + '</span></div>').join('');
    return;
  }
  if (me.role === 'cs') {
    const open = o.filter(x => x.needFollow);
    const today = now().slice(0, 10);
    it = [['طلبات مفتوحة', open.length],
      ['أُغلقت اليوم', o.filter(x => x.followDone && String(x.followDone.ts).slice(0, 10) === today).length]];
    $('#stats').innerHTML = it.map(r => '<div class="stat"><b>' + r[1] + '</b><span>' + r[0] + '</span></div>').join('');
    return;
  }
  if (me.role === 'merchant') {
    const mine = o.filter(x => x.merchantId === me.id);
    const due = mine.filter(x => x.state === 'تم التسليم' && !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
    it = [['شحناتي', mine.length],
      ['قيد التوصيل', mine.filter(x => x.state === 'قيد التوصيل').length],
      ['تم التسليم', mine.filter(x => x.state === 'تم التسليم').length],
      ['مرتجع', mine.filter(x => x.state === 'مرتجع' || x.state === 'قيد المرتجع').length]];
    if (canFee()) it.push(['الباقي لك', money(due)]);
  } else if (me.role === 'courier') {
    const mine = o.filter(x => x.courierId === me.id && !x.holder);
    const due = mine.filter(x => x.state === 'تم التسليم' && !x.cash).reduce((a, x) => a + x.cod, 0);
    const ret = mine.filter(x => x.state === 'قيد المرتجع');
    it = [['تسليماتي', mine.length], ['المطلوب تحصيله', money(due)],
      ['مرتجع', ret.length], ['قيمة بضاعة مرتجعة', money(ret.reduce((a, x) => a + x.cod, 0))]];
  } else {
    it = [['إجمالي الشحنات', o.length],
      ['تم التسليم', o.filter(x => x.state === 'تم التسليم').length],
      ['في المخزن', o.filter(x => x.state === 'في المخزن').length],
      ['مرفوع ولم يُستلم بعد', o.filter(x => x.state === 'مرفوع').length],
      ['قيد التوصيل', o.filter(x => x.state === 'قيد التوصيل').length],
      ['مرتجع', o.filter(x => x.state === 'مرتجع').length],
      ['قيد مرتجع', o.filter(x => x.state === 'قيد المرتجع').length]];
  }
  $('#stats').innerHTML = it.map(r => '<div class="stat"><b>' + r[1] + '</b><span>' + r[0] + '</span></div>').join('');
}

function tableMine(list) {
  if (!list.length) return '<p class="empty">لا توجد طلبات هنا.</p>';
  const mx = maxAtt();
  // الحالة بجوار البوليصة دائمًا: هي ما يبحث عنه التاجر أولًا على الهاتف
  return '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>الحالة</th><th>العميل</th><th>المحافظة</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th>محاولات</th><th>آخر حركة</th><th></th></tr>' +
    list.map(o => {
      const n = attUsed(o);
      const pe = pendingEdit(o.id);
      const pay = o.state === 'تم التسليم' ? (o.paid ? 'دُفعت أموالك' : 'أموالك مستحقة') : '';
      return '<tr><td class="mono">' + code(o) + '</td>' +
        '<td><span class="chip s-' + STATES.indexOf(o.state) + '">' + o.state + '</span>' +
        (pe ? '<i class="sub2 pending">بانتظار الموافقة</i>' : (pay ? '<i class="sub2">' + pay + '</i>' : '')) + '</td>' +
        '<td>' + o.cust.name + '</td><td>' + o.cust.gov + '</td><td>' + money(o.cod) + '</td>' + (canFee() ? '<td>' + money(o.fee) + '</td><td>' + money((o.cod || 0) - (o.fee || 0)) + '</td>' : '') +
        '<td class="mono">' + (n ? n + ' من ' + mx : '0') + '</td>' +
        '<td class="mono">' + lastMove(o) + '</td>' +
        '<td><button class="mini" data-open="' + o.id + '">التفاصيل</button></td></tr>';
    }).join('') + '</table></div>';
}

function tableSales(list) {
  if (!list.length) return '<p class="empty">لم يرفع هذا التاجر طلبات بعد.</p>';
  const mx = maxAtt();
  return list.map(o => {
    const n = attUsed(o);
    return '<div class="card"><h3>' + code(o) + ' — ' + o.cust.name + '</h3>' +
      '<p>' + (o.courierId ? 'مع ' + userName(o.courierId) : 'بدون مندوب') +
      ' · محاولات ' + (n ? n + ' من ' + mx : '0') + ' · ' + lastMove(o) + '</p>' +
      '<p>' + o.cust.phone + (o.cust.phone2 ? ' / ' + o.cust.phone2 : '') + ' · ' + addrFull(o.cust) + '</p>' +
      (o.reason ? '<p class="bad2">سبب المرتجع: ' + o.reason + '</p>' : '') +
      '<div class="row"><span class="chip s-' + STATES.indexOf(o.state) + '">' + o.state + '</span>' +
      '<span class="chip">الموضع الحالي: ' + stageOf(o) + '</span>' +
      (o.needFollow ? '<span class="chip s-4">متابعة مطلوبة</span>' : followDoneChip(o)) +
      '<button class="mini" data-open="' + o.id + '">فتح</button>' +
      (o.needFollow
        ? '<button class="mini" data-followdone="' + o.id + '">خلصت المتابعة</button>'
        : '<button class="mini" data-follow="' + o.id + '">يحتاج متابعة</button>') +
      '</div>' +
      (o.needFollow && o.needFollow.note ? '<p class="hint">الملاحظة: ' + o.needFollow.note + '</p>' : '') +
      (db.followFor === o.id ? flagForm(o) : '') +
      '</div>';
  }).join('');
}
function table(list, pick) {
  if (!list.length) return '<p class="empty">لا توجد بيانات بعد.</p>';
  const cap = Number(db.limitN) || 60;
  const shown = list.length > cap ? list.slice(0, cap) : list;
  const head = '<tr>' + (pick ? '<th class="pickcol">تحديد</th>' : '') + '<th>البوليصة</th><th>التاجر</th><th>المستلم</th><th>المحافظة</th><th>التحصيل</th><th>الحالة</th><th>المندوب</th><th>آخر حركة</th><th></th></tr>';
  const body = shown.map(o =>
    '<tr>' + (pick ? '<td class="pickcell"><input type="checkbox" class="pick" data-pickgrp="ship" data-wpick="' + o.id + '"></td>' : '') + '<td class="mono">' + code(o) + (searchQ ? '<span class="mchip">' + matchField(o, searchQ) + '</span>' : '') + '</td><td>' + userName(o.merchantId) + '</td><td>' + o.cust.name + '</td><td>' + o.cust.gov + '</td><td>' + money(o.cod) + '</td>' +
    '<td><span class="chip s-' + STATES.indexOf(o.state) + '">' + o.state + '</span>' + (o.needFollow ? '<i class="sub2 pending">متابعة مبيعات</i>' : '') + '</td><td>' + (o.courierId ? userName(o.courierId) : '—') + '</td>' +
    '<td class="mono">' + lastMove(o) + '</td>' +
    '<td><button class="mini" data-open="' + o.id + '">فتح</button>' +
    (me.role === 'manager' || me.role === 'staff' ? '<button class="mini" data-print="' + o.id + '">طباعة</button>' : '') +
    (canEditOrder(o) ? '<button class="pen" data-open="' + o.id + '" title="تعديل حالة الشحنة">✎</button>' : '') +
    '</td></tr>'
  ).join('');
  return '<div class="tablewrap"><table class="tb">' + head + body + '</table></div>' +
    (list.length > cap
      ? '<div class="filters" style="margin-top:10px"><span class="chip">بيوري ' + shown.length + ' من ' + list.length + '</span>' +
        '<button class="fbtn" data-more="1">اعرض المزيد</button></div>'
      : '');
}

function kv(l, v) { return '<div class="kv"><span>' + l + '</span><b>' + v + '</b></div>'; }

function dayOf(ts) { return String(ts || '').slice(0, 10); }
// نص الحركة الذي يُكتب عند استلام التحصيل — الشكل الحالي والشكل الأقدم
function cashInHit(t) {
  const s = String(t || '');
  return s.indexOf('تم استلام التحصيل') === 0 || s.indexOf('تم استلام مبلغ التحصيل') === 0;
}
function lastTs(o, prefix) {
  const h = o.hist.filter(x => String(x.text || '').indexOf(prefix) === 0);
  return h.length ? h[h.length - 1].ts : '';
}
function csvText(list) {
  const fv = canFee();
  const head = ['البوليصة', 'الحالة', 'التاجر', 'العميل', 'الهاتف', 'المحافظة', 'العنوان', 'المبلغ المطلوب'];
  if (fv) head.push('سعر الشحن', 'صافي التاجر');
  head.push('المندوب', 'الفرع', 'تاريخ الرفع', 'تاريخ التسليم', 'تم التحصيل', 'مستحقات دُفعت', 'محاولات', 'العهدة مع');
  const rows = [head];
  (list || db.orders).forEach(o => {
    const r = [code(o), o.state, userName(o.merchantId), o.cust.name, o.cust.phone + (o.cust.phone2 ? ' / ' + o.cust.phone2 : ''), o.cust.gov, addrRest(o.cust), o.cod || 0];
    if (fv) r.push(o.fee || 0, (o.cod || 0) - (o.fee || 0));
    r.push(o.courierId ? userName(o.courierId) : '', brName(o.branchId),
      dayOf((o.hist[0] || {}).ts), dayOf(lastTs(o, 'تم التسليم')), o.cash ? 'نعم' : 'لا', o.paid ? 'نعم' : 'لا', (o.attempts || []).length,
      o.holder ? userName(o.holder) : (o.cash ? 'الشركة' : (o.courierId ? userName(o.courierId) : '')));
    rows.push(r);
  });
  return rows.map(r => r.map(v => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
}
// ملف التاجر: طلباته فقط، دون أسماء مندوبين أو فروع أو حركة داخلية
function csvMine(list) {
  const fv = canFee();
  const head = ['البوليصة', 'الحالة', 'العميل', 'الهاتف', 'المحافظة', 'العنوان', 'المبلغ المطلوب'];
  if (fv) head.push('سعر الشحن', 'صافي التاجر');
  head.push('تاريخ الرفع', 'تاريخ التسليم', 'محاولات', 'سبب المرتجع', 'أموالك');
  const rows = [head];
  (list || []).forEach(o => {
    const r = [code(o), o.state, o.cust.name, o.cust.phone + (o.cust.phone2 ? ' / ' + o.cust.phone2 : ''), o.cust.gov, addrRest(o.cust), o.cod || 0];
    if (fv) r.push(o.fee || 0, (o.cod || 0) - (o.fee || 0));
    r.push(dayOf((o.hist[0] || {}).ts), dayOf(lastTs(o, 'تم التسليم')),
      (o.attempts || []).length, o.reason || '', o.state !== 'تم التسليم' ? '' : (o.paid ? 'دُفعت' : 'مستحقة'));
    rows.push(r);
  });
  return rows.map(r => r.map(v => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
}
function csvCell(v) { return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"'; }
function csvLine(a) { return a.map(csvCell).join(','); }
function parseCsv(text) {
  const out = []; let row = []; let cur = ''; let q = false;
  const str = String(text || '').replace(/^\ufeff/, '');
  for (let i = 0; i < str.length; i++) {
    const c = str.charAt(i);
    if (q) {
      if (c === '"') { if (str.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); out.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); out.push(row); }
  return out.filter(r => r.some(x => String(x).trim() !== ''));
}
// أعمدة ملف الاستيراد: الأسماء الحالية أولًا، والأسماء القديمة مقبولة حتى تعمل ملفات التجار السابقة
const IMP_COLS = ['التاجر', 'اسم العميل', 'هاتف العميل', 'هاتف 2', 'المحافظة', 'المنطقة', 'العنوان', 'المبلغ المطلوب', 'سعر الشحن', 'وصف المنتج'];
const IMP_ALIAS = {
  'اسم العميل': ['اسم العميل', 'العميل'],
  'هاتف العميل': ['هاتف العميل', 'الهاتف', 'هاتف', 'موبايل العميل', 'الموبايل', 'موبايل'],
  'هاتف 2': ['هاتف 2', 'هاتف ٢', 'موبايل 2', 'موبايل ٢'],
  'المنطقة': ['المنطقة', 'منطقة العميل']
};
// سطر المثال في القالب يبدأ بكلمة «مثال» ولا يُستورد أبدًا
const IMP_EXAMPLE = 'مثال (احذف هذا السطر)';
function templateCsv() {
  return [csvLine(IMP_COLS), csvLine([IMP_EXAMPLE, 'عميل تجريبي', '01000000000', '', 'القاهرة', 'مدينة نصر', 'شارع المثال - عمارة 1', '350', '', 'طقم أواني 12 قطعة'])].join('\r\n');
}
function downloadText(name, text) {
  try {
    const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    if (a.remove) a.remove();
  } catch (err) { alert('التنزيل غير متاح هنا. افتح الملف في متصفح.'); }
}
function impExampleRow(r) {
  return String((r && r[0]) || '').trim().indexOf('مثال') === 0;
}
function impParse(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { items: [], bad: 0, skipped: 0, error: 'الملف فارغ.' };
  const head = rows[0].map(h => String(h).trim());
  const idx = {};
  IMP_COLS.forEach(c => {
    idx[c] = -1;
    (IMP_ALIAS[c] || [c]).forEach(n => {
      if (idx[c] < 0) { const j = head.indexOf(n); if (j >= 0) idx[c] = j; }
    });
  });
  const missing = ['التاجر', 'اسم العميل', 'هاتف العميل', 'المحافظة', 'العنوان', 'المبلغ المطلوب'].filter(c => idx[c] < 0);
  if (missing.length) return { items: [], bad: 0, skipped: 0, error: 'الملف ناقص أعمدة: ' + missing.join('، ') };
  const items = [];
  let skipped = 0;
  rows.slice(1).forEach((r, i) => {
    if (impExampleRow(r)) { skipped++; return; }
    const g = c => (idx[c] >= 0 ? String(r[idx[c]] === undefined || r[idx[c]] === null ? '' : r[idx[c]]).trim() : '');
    const merchantName = g('التاجر');
    const name = g('اسم العميل'), phone = g('هاتف العميل'), phone2 = g('هاتف 2'), gov = g('المحافظة'), area = g('المنطقة'), addr = g('العنوان');
    const mu = db.users.find(u => u.role === 'merchant' && (u.name === merchantName || u.user === merchantName));
    const desc = g('وصف المنتج');
    const cod = Number(String(g('المبلغ المطلوب')).replace(/[^\d.]/g, ''));
    let fee = Number(String(g('سعر الشحن')).replace(/[^\d.]/g, ''));
    const errs = [];
    if (!merchantName) errs.push('التاجر فارغ');
    else if (!mu) errs.push('تاجر غير معروف: ' + merchantName);
    if (!name) errs.push('اسم العميل فارغ');
    if (!phoneOk(phone)) errs.push('رقم الهاتف غير صحيح (11 رقمًا ويبدأ بـ 01)');
    if (phone2 && !phoneOk(phone2)) errs.push('رقم الهاتف الثاني غير صحيح (11 رقمًا ويبدأ بـ 01)');
    if (!gov) errs.push('المحافظة فارغة');
    else if (GOVS.indexOf(gov) < 0) errs.push('محافظة غير معروفة: ' + gov);
    if (!addr) errs.push('العنوان فارغ');
    if (!(cod > 0)) errs.push('المبلغ المطلوب يجب أن يكون رقمًا أكبر من صفر');
    if (!(fee > 0) && mu) fee = feeFor(mu.id, gov);
    if (!(fee > 0)) errs.push('لا يوجد سعر شحن لهذه المحافظة: اكتب سعر الشحن أو اضبط قائمة أسعار التاجر');
    items.push({ line: i + 2, merchantId: mu ? mu.id : 0, merchant: merchantName, name: name, phone: normPhone(phone), phone2: normPhone(phone2), gov: gov, area: area, addr: addr, desc: desc, cod: cod, fee: fee, errs: errs });
  });
  return { items: items, bad: items.filter(x => x.errs.length).length, skipped: skipped, error: '' };
}
function downloadCsv(list, name) {
  try {
    const blob = new Blob(['\ufeff' + csvText(list)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name || ('meteors-orders-' + now().slice(0, 10) + '.csv');
    document.body.appendChild(a); a.click();
    if (a.remove) a.remove();
  } catch (err) { alert('التنزيل غير متاح هنا. افتح الملف في متصفح.'); }
}
function wbCustomLogo() { return !!(db.settings && db.settings.logo); }
function wbTopHtml() {
  const lg = db.settings && db.settings.logo;
  return '<div class="wb-top">' + (lg ? '<img src="' + lg + '" alt="" class="wb-img">' : (brandMark('wbmark') + brandWord())) + '</div>';
}
function wbBox(title, lines, rows, totals, cols) {
  const cs = cols || (canFee() ? ['البوليصة', 'العميل', 'تحصيل', 'شحن', 'صافي'] : ['البوليصة', 'العميل', 'تحصيل']);
  return '<div class="wb">' + wbTopHtml() + '<h2>' + title + '</h2>' +
    lines.map(l => '<div class="row"><span>' + l[0] + '</span><span>' + l[1] + '</span></div>').join('') +
    (rows.length ? '<table class="wbt"><tr>' + cs.map(c => '<th>' + c + '</th>').join('') + '</tr>' +
      rows.map(r => '<tr>' + cs.map((c, i) => '<td>' + (r[i] === undefined || r[i] === null || r[i] === '' ? '—' : r[i]) + '</td>').join('') + '</tr>').join('') +
      '</table>' : '<p>لا توجد حركة.</p>') +
    (totals || []).map(t => '<div class="row big2"><span>' + t[0] + '</span><span>' + t[1] + '</span></div>').join('') +
    '<p class="wbfoot">' + wbCompany() + ' · اطبع في ' + now() + '</p></div>';
}
function printMerchantStatement(id) {
  const u = db.users.find(x => x.id === id) || {};
  const done = myOrders().filter(x => x.merchantId === id && x.state === 'تم التسليم');
  const rets = myOrders().filter(x => x.merchantId === id && (x.state === 'مرتجع' || x.state === 'قيد المرتجع'));
  const gross = done.reduce((a, x) => a + (x.cod || 0), 0);
  const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
  const paid = done.filter(x => x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
  const fv = canFee();
  const rows = done.map(x => fv ? [code(x), x.cust.name, money(x.cod), money(x.fee), money((x.cod || 0) - (x.fee || 0))] : [code(x), x.cust.name, money(x.cod)]);
  rets.forEach(x => rows.push(fv ? [code(x), x.cust.name + ' (مرتجع)', '—', '—', '—'] : [code(x), x.cust.name + ' (مرتجع)', '—']));
  $('#printArea').innerHTML = wbBox('كشف حساب تاجر', [['التاجر', u.name || '—'], ['الهاتف', u.phone || '—'], ['الشحنات المسلمة', String(done.length)], ['المرتجعات', String(rets.length)]],
    rows, fv ? [['إجمالي التحصيل', money(gross)], ['سعر الشحن', money(fees)], ['المدفوع لك', money(paid)], ['الباقي لك', money(gross - fees - paid)]] : [['إجمالي التحصيل', money(gross)]]);
  window.print();
}
/* ===== بوليصة العميل: تصميم واحد — نصفين + ملاحظات ===== */
const WBP = [['a4', 'A4'], ['a5', 'A5'], ['thm', 'حراري 80']];
function wbPaper() { return db.wbPaper || 'a4'; }
function wbPerMax(p) { return p === 'thm' ? 1 : p === 'a5' ? 2 : 3; }
function wbPer() { const n = Number(db.wbPer) || 1; return Math.min(n, wbPerMax(wbPaper())); }
// كام نسخة من نفس البوليصة — ١ أو ٢ أو ٣، وبتتطبع ورا بعضها
function wbCopies() { const n = Number(db.wbCopies) || 1; return Math.min(Math.max(n, 1), 3); }
function wbPrintList(list) {
  const k = wbCopies(), out = [];
  (list || []).forEach(function (o) { for (let i = 0; i < k; i++) out.push(o); });
  return out;
}
// عدد الأماكن في الورقة ثابت مهما كان عدد البوليصات — المقاس ما يتغيرش
function wbSlots() { const p = wbPaper(); return p === 'thm' ? 1 : p === 'a5' ? 2 : 3; }
function wbPaperName() { const p = WBP.filter(x => x[0] === wbPaper())[0]; return p ? p[1] : 'A4'; }
function wbCompany() { return (db.settings && db.settings.company) || 'METEORS EXPRESS'; }
function wbDate(o) { return dayOf((o.hist[0] || {}).ts) || now().slice(0, 10); }
function wbCustomLogo() { return !!(db.settings && db.settings.logo); }
function wbSign(label) {
  return '<div class="wb-sg"><i></i><span>' + (label || 'توقيع المستلم') + '</span></div>';
}
function wbMonoMark(cls) {
  return '<svg class="mark ' + (cls || '') + '" viewBox="0 0 140 100" aria-hidden="true">' +
    '<rect x="40" y="0" width="100" height="100" rx="24" fill="#000"/>' +
    '<rect x="0" y="26" width="34" height="13" rx="6.5" fill="#000"/>' +
    '<rect x="0" y="59" width="28" height="13" rx="6.5" fill="#000"/>' +
    '<path d="M98 33a17 17 0 1 1 0 34C75 67 48 58 26 50 48 42 75 33 98 33z" fill="#fff"/>' +
    '</svg>';
}
function wbMonoWord() {
  const p = brandParts();
  return '<span class="wm mono"><b>' + esc(p.big) + '</b><i>' + esc(p.small) + '</i></span>';
}
function wbBrandBox() {
  return '<div class="wbx-brand">' + (wbCustomLogo()
    ? '<img src="' + db.settings.logo + '" alt="" class="monoimg">'
    : (wbMonoMark('wbmark') + wbMonoWord())) + '</div>';
}
// شكل النيزك: نفس جسم اللوجو (نفس نصف القطر) ونفس بناء الذيل، لكن الذيل مقصور
// حتى يأخذ الجسم ثلثي الصف وتظهر القيمة داخله — المسار الأصلي حرفيًا ما زال في العلامة أعلاه
const COMET_D = 'M48 0a20 20 0 1 1 0 40C32.7 40 14.7 29.4 0 20 14.7 10.6 32.7 0 48 0z';
function wbCometSvg() {
  return '<svg class="wbf-svg" viewBox="0 0 68 40" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="' + COMET_D + '" fill="#fff" stroke="#000" stroke-width=".5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
}
function wbF(label, val, extra) {
  // الطول الزيادة (عنوان طويل جداً) بينزل درجة بسيطة بدل ما يخرج بره شكل النيزك
  const txt = String(val || '').replace(/<[^>]*>/g, '');
  const cls = txt.length > 90 ? ' dens' : (txt.length > 70 ? ' mid' : (txt.length > 38 ? ' sml' : ''));
  return '<div class="wbx-f' + cls + (extra ? ' ' + extra : '') + '"><span>' + label + '</span><b>' + (val ? val : '&nbsp;') + '</b></div>';
}
function wbX(o) {
  const m = db.users.find(u => u.id === o.merchantId) || {};
  const custNo = (o.cust.code ? o.cust.code + ' · ' : '') + (o.cust.phone || '') +
    '<br>' + (o.cust.phone2 || o.cust.phone || '');
  return '<div class="wbx">' +
    '<div class="wbx-top">' +
      '<div class="wbx-cod"><span>المطلوب تحصيله</span><b>' + money(o.cod) + '</b></div>' +
      wbBrandBox() +
      '<div class="wbx-no"><span>رقم الشحنة</span><b>' + code(o) + '</b></div>' +
    '</div>' +
    '<div class="wbx-halves">' +
      '<div class="wbx-col">' +
        wbF('الاسم', o.cust.name) +
        wbF('رقم العميل', '<span class="wbmono">' + custNo + '</span>', 'ph') +
        wbF('عنوان العميل', addrFull(o.cust)) +
      '</div>' +
      '<div class="wbx-col">' +
        wbF('اسم الراسل', tradeNameOf(o.merchantId)) +
        wbF('رقم الراسل', '<span class="wbmono">' + (m.phone || '') + '</span>') +
        wbF('وصف المنتج', o.desc || '') +
      '</div>' +
    '</div>' +
    '<div class="wbx-notes"><span>الملاحظات</span><i></i></div>' +
    '</div>';
}
function wbSheetHtml(chunk, per) {
  const st = db.settings.wbStyle ? ' s' + db.settings.wbStyle : '';
  // البوليصات بتترص من أول الورقة لتحت، وعلامة القص بعد كل بوليصة ما عدا الأخيرة
  const cells = chunk.map((o, i) =>
    '<div class="wbcell' + (i < chunk.length - 1 ? ' wbcut' : '') + '">' + wbX(o) + '</div>').join('');
  return '<div class="wbsheet p' + wbPaper() + ' n' + per + st + '">' + cells + '</div>';
}
function wbDocHtml(list) {
  const per = wbPer(), out = [];
  for (let i = 0; i < list.length; i += per) out.push(wbSheetHtml(list.slice(i, i + per), per));
  return out.join('');
}
// طول الورقة الحرارية بيتقاس من المحتوى نفسه، لأن الطابعة رول مستمر
function thmHeightMm() {
  const pa = $('#printArea');
  const prev = pa.getAttribute('style') || '';
  pa.setAttribute('style', 'display:block;position:absolute;left:-10000px;top:0;width:80mm;padding:10px;margin:0');
  const card = pa.querySelector('.wbx');
  const h = (card ? card.getBoundingClientRect().height : pa.scrollHeight) || 400;
  if (prev) pa.setAttribute('style', prev); else pa.removeAttribute('style');
  return Math.ceil(h * 25.4 / 96) + 10;
}
function setPageRule() {
  const p = wbPaper();
  let el = document.getElementById('pageRule');
  if (!el) { el = document.createElement('style'); el.id = 'pageRule'; document.head.appendChild(el); }
  el.textContent = p === 'thm'
    ? '@page{size:80mm ' + thmHeightMm() + 'mm;margin:0}'
    : p === 'a5' ? '@page{size:A5;margin:4mm}' : '@page{size:A4;margin:4mm}';
}
function printWaybills(list) {
  const l = wbPrintList((list || []).filter(Boolean));
  if (!l.length) { alert('لا توجد بوليصات للطباعة.'); return; }
  $('#printArea').innerHTML = wbDocHtml(l);
  setPageRule();
  logAct('طبع ' + cnt(l.length, 'بوليصة', 'بوليصتين', 'بوليصات') + ' — ' + wbPaperName() + ' · ' + wbPer() + ' في الورقة · ' + wbCopies() + ' نسخة');
  window.print();
}
function canPrintOrder(o) {
  if (!o) return false;
  if (me.role === 'merchant') return o.merchantId === me.id;
  if (me.role === 'courier') return o.courierId === me.id;
  return can('orders.view');
}
function wbBar(extra) {
  const p = wbPaper(), max = wbPerMax(p);
  return '<div class="wbbar"><span class="wbl">الورق</span>' +
    WBP.map(x => '<button class="fbtn ' + (p === x[0] ? 'on' : '') + '" data-wbp="' + x[0] + '">' + x[1] + '</button>').join('') +
    '<span class="wbl">في الورقة</span>' +
    [1, 2, 3].filter(n => n <= max).map(n => '<button class="fbtn ' + (wbPer() === n ? 'on' : '') + '" data-wbn="' + n + '">' + n + '</button>').join('') +
    '<span class="wbl">نسخ من كل بوليصة</span>' +
    [1, 2, 3].map(n => '<button class="fbtn ' + (wbCopies() === n ? 'on' : '') + '" data-wbc="' + n + '">' + n + '</button>').join('') +
    (extra || '') + '</div>';
}
function wbTopHtml() {
  const lg = db.settings && db.settings.logo;
  return '<div class="wb-top">' + (lg ? '<img src="' + lg + '" alt="" class="wb-img">' : (brandMark('wbmark') + brandWord())) + '</div>';
}
function printRecon() {
  const couriers = db.users.filter(u => u.role === 'courier');
  const holders = holdersWithCustody();
  const courierCash = couriers.reduce((a, u) => a + cashOf(courierOpen(u.id)), 0);
  const holderCash = holders.reduce((a, hd) => a + cashOf(hd.list), 0);
  const remitOn = !!(db.settings && db.settings.requireRemit);
  const unpaid = myOrders().filter(x => x.state === 'تم التسليم' && !x.paid);
  const dueReady = unpaid.filter(x => x.cash || !remitOn).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
  const duePending = unpaid.filter(x => !x.cash && remitOn).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
  const commOwed = couriers.reduce((a, u) => a + courierOwed(u.id), 0);
  $('#printArea').innerHTML = '<div class="wb">' + wbTopHtml() + '<h2>ورقة مطابقة مالية</h2>' +
    '<div class="row"><span>التاريخ</span><span>' + now() + '</span></div>' +
    '<div class="row"><span>من نفّذها</span><span>' + me.name + '</span></div>' +
    couriers.map(u => {
      const l = courierOpen(u.id), c2 = cashOf(l), cm = commOf(l, u);
      return '<div class="row"><span>عهدة ' + u.name + '</span><span>' + money(c2) + ' · عمولته ' + money(cm) +
        ' · صافي ' + money(c2 - cm) + ' · مستحق له ' + money(courierOwed(u.id)) + '</span></div>';
    }).join('') +
    holders.map(hd => '<div class="row"><span>عهدة ' + hd.u.name + '</span><span>' + money(cashOf(hd.list)) + '</span></div>').join('') +
    '<div class="row big2"><span>إجمالي مع المندوبين</span><span>' + money(courierCash) + '</span></div>' +
    '<div class="row big2"><span>إجمالي مع الموظفين</span><span>' + money(holderCash) + '</span></div>' +
    (canFee() ? '<div class="row big2"><span>مستحقات التجار (جاهزة للدفع)</span><span>' + money(dueReady) + '</span></div>' +
    '<div class="row big2"><span>مستحقات بانتظار تحصيل المندوب</span><span>' + money(duePending) + '</span></div>' : '') +
    '<div class="row big2"><span>عمولات مستحقة للمندوبين</span><span>' + money(commOwed) + '</span></div>' +
    '<p class="wbfoot">' + wbCompany() + ' · اطبع في ' + now() + '</p></div>';
  window.print();
}
function printSettle() {
  const ls = db.lastSettle;
  if (!ls) return;
  const u = db.users.find(x => x.id === ls.merchantId) || {};
  const rows = ls.ids.map(id => db.orders.find(x => x.id === id)).filter(Boolean);
  $('#printArea').innerHTML = wbBox('إيصال تسوية تاجر',
    [['التاجر', u.name || '—'], ['الهاتف', u.phone || '—'], ['التاريخ', ls.ts], ['من دفع', ls.by], ['عدد الشحنات', String(ls.count)]],
    rows.map(x => canFee() ? [code(x), x.cust.name, money(x.cod), money(x.fee), money((x.cod || 0) - (x.fee || 0))] : [code(x), x.cust.name, money(x.cod)]),
    canFee() ? [['الإجمالي المدفوع', money(ls.total)]] : []);
  window.print();
}
function printCustody(id) {
  const u = db.users.find(x => x.id === id) || {};
  const list = myOrders().filter(x => x.holder === id);
  const rows = list.map(x => [code(x), x.cust.name, x.state, money(x.state === 'تم التسليم' && !x.cash ? x.cod : 0)]);
  $('#printArea').innerHTML = wbBox('كشف عهدة موظف', [['الموظف', u.name || '—'], ['عدد الشحنات', String(list.length)]],
    rows, [['إجمالي التحصيل', money(cashOf(list))]], ['البوليصة', 'العميل', 'الحالة', 'تحصيل']);
  window.print();
}
function printCourierSettlement(id) {
  const u = db.users.find(x => x.id === id) || {};
  const mine = myOrders().filter(x => x.courierId === id && x.state === 'تم التسليم');
  const held = mine.filter(x => !x.cash), done = mine.filter(x => x.cash);
  const rows = held.map(x => [code(x), x.cust.name, money(x.cod), money(commFor(u, x.cod)), 'معه']).concat(done.map(x => [code(x), x.cust.name, money(x.cod), money(commFor(u, x.cod)), 'استُلم']));
  $('#printArea').innerHTML = wbBox('كشف تحصيل مندوب', [['المندوب', u.name || '—'], ['مسلم', String(mine.length)]],
    rows, [['معه الآن', money(held.reduce((a, x) => a + (x.cod || 0), 0))],
      ['عمولته على ما في يده', money(commOf(held, u))],
      ['يسلّم للشركة', money(held.reduce((a, x) => a + (x.cod || 0), 0) - commOf(held, u))],
      ['استُلم للشركة', money(done.reduce((a, x) => a + (x.cod || 0), 0))],
      ['عمولة مستحقة له', money(courierOwed(id))]]);
  window.print();
}

function permsOf(u) {
  if (!u) return [];
  if (u.perms) return u.perms;
  if (u.role === 'merchant') return MPERMS_DEFAULT.slice();
  return ROLE_PERMS[u.role] || [];
}
function can(k) {
  if (!me) return false;
  if (me.role === 'manager') return true;
  return permsOf(me).indexOf(k) >= 0;
}
// أسعار الشحن: يراها المالك دائمًا، ومن يملك fee.view — بما فيهم التجار.
function feeVisible(u) {
  u = u || me;
  if (!u) return false;
  if (isOwnerUser(u)) return true;
  return (permsOf(u) || []).indexOf('fee.view') >= 0;
}
function canFee() { return feeVisible(me); }
// نص حركة فيه مبلغ شحن: يُقنَّع لمن لا يرى الأسعار
function maskFeeText(t) {
  const s = String(t || '');
  if (canFee()) return s;
  if (!/سعر الشحن|بمبلغ|مستحقات التاجر|شحن مخصص|تسوية تاجر/.test(s)) return s;
  return s.replace(/[\d,]+(?:\.\d+)?\s*ج\.م/g, '—');
}
// مندوب المبيعات: لكل تاجر مندوب واحد، والمندوب بيشوف تجاره هو بس
function salesOwns(o) {
  if (!me) return false;
  if (me.role !== 'sales') return true;
  const m = db.users.filter(u => u.id === o.merchantId)[0];
  return !!m && m.salesId === me.id;
}
function myMerchants() {
  return db.users.filter(u => u.role === 'merchant' && u.salesId === (me ? me.id : 0));
}
function salesPeople() { return db.users.filter(u => u.role === 'sales'); }
// تُحسب العمولة من إيراد الشحن على الطلبات المسلَّمة — نفس أرقام كشف الشركة
function salesComm(list) {
  const cfg = commCfg(me || {});
  const v = Number(cfg.value) || 0;
  const del = (list || []).filter(x => x.state === 'تم التسليم');
  if (!v) return 0;
  return cfg.mode === 'percent' ? Math.round(del.reduce((a, x) => a + (x.fee || 0), 0) * v / 100) : v * del.length;
}
// موضع الطلب الحالي في الدورة
function stageOf(o) {
  if (o.state === 'مرفوع') return 'بانتظار المخزن';
  if (o.state === 'في المخزن') return 'في المخزن';
  if (o.state === 'قيد التوصيل') return o.courierId ? 'مع المندوب' : 'بدون مندوب';
  if (o.state === 'قيد المرتجع') return 'مرتجع في الطريق';
  if (o.state === 'مرتجع') return 'مرتجع للتاجر';
  return 'خلص';
}
function canOverrideFee() {
  return can('fee.override');
}
function ownerStats() {
  const o = db.orders;
  const today = now().slice(0, 10), month = today.slice(0, 7);
  const lastTsOf = x => String(((x.hist[x.hist.length - 1]) || {}).ts || '');
  const createdOn = x => String(((x.hist[0]) || {}).ts || '').slice(0, 10);
  const couriers = db.users.filter(u => u.role === 'courier');
  const cuOf = id => couriers.filter(u => u.id === id)[0] || {};
  const commOfOrder = x => commFor(cuOf(x.courierId), x.cod || 0);
  const profitOf = x => (x.fee || 0) - commOfOrder(x);
  const deliv = o.filter(x => x.state === 'تم التسليم');
  const delivToday = deliv.filter(x => lastTsOf(x).slice(0, 10) === today);
  const delivMonth = deliv.filter(x => lastTsOf(x).slice(0, 7) === month);
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
  return {
    today: today, month: month,
    newToday: o.filter(x => createdOn(x) === today),
    delivToday: delivToday, delivMonth: delivMonth,
    cashToday: sum(delivToday, x => x.cod || 0),
    shipToday: sum(delivToday, x => x.fee || 0),
    profitToday: sum(delivToday, profitOf),
    profitMonth: sum(delivMonth, profitOf),
    feeMonth: sum(delivMonth, x => x.fee || 0),
    commMonth: sum(delivMonth, commOfOrder),
    perCourier: couriers.map(u => ({
      u: u,
      deliv: deliv.filter(x => x.courierId === u.id).length,
      delivMonth: delivMonth.filter(x => x.courierId === u.id).length,
      ret: o.filter(x => x.courierId === u.id && (x.state === 'مرتجع' || x.state === 'قيد المرتجع')).length,
      att: sum(o.filter(x => x.courierId === u.id), x => attUsed(x)),
      cash: cashOf(courierOpen(u.id)),
      comm: commOf(courierOpen(u.id), u)
    })),
    perMerchant: db.users.filter(u => u.role === 'merchant').map(u => {
      const dm = delivMonth.filter(x => x.merchantId === u.id);
      return { u: u, n: dm.length, cod: sum(dm, x => x.cod || 0), fee: sum(dm, x => x.fee || 0) };
    }).sort((a, b) => b.cod - a.cod)
  };
}
function printOwnerReport() {
  const s2 = ownerStats();
  const box = (t, v) => '<div class="row"><span>' + t + '</span><span>' + v + '</span></div>';
  const courierRows = s2.perCourier.map(c => '<tr><td>' + c.u.name + '</td><td>' + c.delivMonth + '</td><td>' + c.ret + '</td><td>' + c.att + '</td><td>' + money(c.cash) + '</td><td>' + money(c.comm) + '</td></tr>').join('');
  $('#printArea').innerHTML = '<div class="wb">' + wbTopHtml() + '<h2>تقرير المالك — ' + s2.today + '</h2>' +
    box('بوالص جديدة اليوم', String(s2.newToday.length)) +
    box('تسليمات اليوم', String(s2.delivToday.length)) +
    box('التحصيل من المناديب اليوم', money(s2.cashToday)) +
    (canFee() ? box('إجمالي شحن اليوم', money(s2.shipToday)) : '') +
    (canFee() ? box('ربح الشركة اليوم', money(s2.profitToday)) +
      box('شحن محصّل الشهر', money(s2.feeMonth)) : '') +
    box('عمولات المندوبين الشهر', money(s2.commMonth)) +
    (canFee() ? '<div class="row big2"><span>ربح الشركة الشهر</span><span>' + money(s2.profitMonth) + '</span></div>' : '') +
    '<h2 style="margin-top:8mm">أداء المندوبين</h2>' +
    '<table class="wbt"><tr><th>المندوب</th><th>مسلّم الشهر</th><th>مرتجع</th><th>محاولات</th><th>معه الآن</th><th>عمولته</th></tr>' + courierRows + '</table>' +
    '<p class="wbfoot">' + wbCompany() + ' · اطبع في ' + now() + '</p></div>';
  window.print();
}
function alertDefs() {
  const o = db.orders;
  const out = [];
  const held = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
  db.users.filter(u => u.role === 'courier').forEach(u => {
    const sum = held.filter(x => x.courierId === u.id).reduce((a, x) => a + (x.cod || 0), 0);
    if (sum > 0 && !u.on) out.push({ key: 'closedcourier:' + u.id, level: 'warn', text: 'مبالغ مع مندوب موقوف: ' + u.name + ' معه ' + money(sum) });
    else if (sum > 0 && sum > courierMax(u)) out.push({ key: 'overlimit:' + u.id, level: 'warn', text: 'المندوب ' + u.name + ' معه ' + money(sum) + '، فوق حده الأقصى ' + money(courierMax(u)) });

  });
  const noCourier = o.filter(x => x.state === 'قيد التوصيل' && !x.courierId);
  if (noCourier.length) out.push({ key: 'nocourier', level: 'warn', text: cnt(noCourier.length, 'شحنة', 'شحنتين', 'شحنات') + ' خرجت للتوصيل من غير مندوب' });
  const retWait = o.filter(x => x.state === 'قيد المرتجع');
  if (retWait.length) out.push({ key: 'retwait', level: 'info', text: cnt(retWait.length, 'مرتجع', 'مرتجعين', 'مرتجعات') + ' بانتظار استلام المخزن' });
  const retHold = o.filter(x => x.state === 'مرتجع' && !x.toMerchant);
  if (retHold.length) out.push({ key: 'rethold', level: 'info', text: cnt(retHold.length, 'مرتجع', 'مرتجعين', 'مرتجعات') + ' في المخزن بانتظار الإرجاع إلى التاجر' });
  const slow = o.filter(x => x.state === 'قيد التوصيل' && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 3);
  if (slow.length) out.push({ key: 'slow', level: 'warn', text: cnt(slow.length, 'شحنة', 'شحنتين', 'شحنات') + ' قيد التوصيل منذ 3 أيام أو أكثر' });
  const stuck = o.filter(x => (x.state === 'مرفوع' || x.state === 'في المخزن') && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 2);
  if (stuck.length) out.push({ key: 'stuck', level: 'warn', text: cnt(stuck.length, 'شحنة', 'شحنتين', 'شحنات') + ' متوقفة دون حركة أكثر من يومين' });
  const dueList = db.users.filter(u => u.role === 'merchant').map(u => ({
    u: u,
    due: o.filter(x => x.merchantId === u.id && x.state === 'تم التسليم' && !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0)
  })).filter(r => r.due > 0);
  if (dueList.length) out.push({ key: 'dues', level: 'info', text: cnt(dueList.length, 'تاجر', 'تاجرين', 'تجار') + (dueList.length === 1 ? ' له مستحقات' : ' لهم مستحقات') + (canFee() ? '، إجمالي ' + money(dueList.reduce((a, r) => a + r.due, 0)) : '') });
  const owedTotal = db.users.filter(u => u.role === 'courier').reduce((a, u) => a + courierOwed(u.id), 0);
  if (owedTotal > 0) out.push({ key: 'commowed', level: 'info', text: 'عمولات مستحقة للمندوبين: ' + money(owedTotal) });
  const pendEdits = pendingEdits();
  if (pendEdits.length) out.push({ key: 'edits', level: 'warn', go: 'edits', goText: 'اعرض الطلبات', need: 'edits.approve', text: cnt(pendEdits.length, 'طلب تعديل', 'طلبين تعديل', 'طلبات تعديل') + ' من التجار بانتظار الموافقة' });
  const openComp = o.filter(x => (x.notes || []).some(nt => nt.type === 'شكوى' && !nt.done)).length;
  if (openComp) out.push({ key: 'comp', level: 'warn', go: 'follow', goFilter: 'comp', goText: 'اعرض الشكاوى', need: 'orders.follow', text: cnt(openComp, 'شكوى مفتوحة', 'شكوتين مفتوحتين', 'شكاوى مفتوحة') + ' على شحنات تحتاج متابعة' });
  return out;
}
function syncAlerts() {
  if (!me || me.role !== 'manager') return;
  db.notifs = db.notifs || [];
  const defs = alertDefs();
  const keys = defs.map(d => d.key);
  db.notifs = db.notifs.filter(n => !(n.key && n.key.indexOf('alert:') === 0 && keys.indexOf(n.key.slice(6)) < 0));
  defs.forEach(d => {
    const k = 'alert:' + d.key;
    const ex = db.notifs.find(n => n.key === k);
    if (!ex) db.notifs.unshift({ id: uid(), ts: now(), text: d.text, roles: ['manager'], read: false, key: k, level: d.level });
    else if (ex.text !== d.text) { ex.text = d.text; ex.read = false; ex.ts = now(); ex.level = d.level; }
  });
  if (db.notifs.length > 120) db.notifs.length = 120;
}
function notifListHtml() {
  const list = myNotifs();
  if (!list.length) return '<p class="empty">لا توجد إشعارات.</p>';
  return '<div class="filters" style="padding:0 0 8px"><button class="mini" data-nreadall="1">تحديد الكل كمقروء</button></div>' +
    list.map(n => '<div class="notif ' + (n.read ? '' : 'new') + '"><b>' + maskFeeText(n.text) + '</b><span>' + n.ts + '</span>' +
      (n.read ? '' : '<button class="mini" data-nread="' + n.id + '">تم</button>') + '</div>').join('');
}
function refreshBell() {
  const el = document.querySelector('#notifList');
  if (el) el.innerHTML = notifListHtml();
  const bell = document.querySelector('#bellBtn');
  if (bell) bell.classList.toggle('has', unread() > 0);
}
function logAct(text) {
  db.audit = db.audit || [];
  db.audit.unshift({ ts: now(), by: me.name, role: ROLE[me.role], text: text });
  if (db.audit.length > 400) db.audit.length = 400;
}
// الصلاحيات المعروضة لكل دور: ما يعمل فعلًا في شاشاته فقط
function permsListFor(u) {
  if (!u) return PERMS;
  if (u.role === 'merchant') return MPERMS;
  if (u.role === 'courier') return PERMS.concat(CPERMS);
  // المدير يملك كل الصلاحيات دائمًا، فالشيء الوحيد الذي يعمل في شاشته هو رؤية أسعار الشحن
  if (u.role === 'manager') return PERMS.filter(function (p) { return p[0] === 'fee.view'; });
  return PERMS;
}
function permsForm(u) {
  const list = permsListFor(u);
  const mine = permsOf(u);
  const groups = [];
  list.forEach(p => {
    const g = p[2] || 'أخرى';
    let grp = groups.filter(x => x[0] === g)[0];
    if (!grp) { grp = [g, []]; groups.push(grp); }
    grp[1].push(p);
  });
  return '<div class="head" style="margin-top:20px"><h2>صلاحيات ' + u.name + '</h2><p>' + (u.role === 'merchant' ? 'ما يُمنح للتاجر: رفع طلب، والتعديل قبل الاستلام، والاطلاع على حركة طلباته، وتنزيل ملف. أما الأموال والحالات فليست من حقه.' : (u.role === 'manager' ? 'المدير يملك كل الصلاحيات دائمًا. هذا الخيار وحده يتحكم في رؤية أسعار الشحن، والمالك يراها دائمًا.' : 'ما لم يُحدَّد لا يُسمح به')) + '</p></div>' +
    '<form class="form" id="pf2"><input type="hidden" name="uid" value="' + u.id + '">' +
    groups.map(g => '<div class="permgroup"><h4>' + g[0] + '</h4>' +
      g[1].map(p => '<label class="chk"><input type="checkbox" name="perm:' + p[0] + '"' + (mine.indexOf(p[0]) >= 0 ? ' checked' : '') + '> ' + p[1] + '</label>').join('') +
      '</div>').join('') +
    (u.role === 'manager' ? '' : '<div class="permgroup"><h4>الأدوار التي يمكنه إنشاء حسابات بها</h4>' +
      (delegableRoles().length
        ? delegableRoles().map(r => '<label class="chk"><input type="checkbox" name="addrole:' + r + '"' + (((u.addRoles || []).indexOf(r) >= 0) ? ' checked' : '') + '> ' + (ROLE[r] || r) + '</label>').join('')
        : '<p class="hint">لا تملك دورًا تمنحه.</p>') + '</div>') +
    '<button class="main-btn" type="submit">حفظ الصلاحيات</button></form>';
}

function canEditOrder(o) {
  if (me.role === 'manager') return NEXT[o.state].length > 0;
  if (me.role === 'staff') return can('orders.edit') && NEXT[o.state].length > 0;
  if (me.role === 'merchant') return o.merchantId === me.id && can('orders.edit') &&
    (o.state === 'مرفوع' || o.state === 'في المخزن' || o.state === 'قيد التوصيل' || o.state === 'قيد المرتجع');
  return false;
}
// يعدّل التاجر بنفسه ما دام الطلب «مرفوعًا»، وبعد ذلك يصبح التعديل طلب موافقة
function merchantDirect(o) { return me.role !== 'merchant' || o.state === 'مرفوع'; }
function pendingEdit(orderId) { return (db.edits || []).filter(e => e.orderId === orderId && e.status === 'pending')[0] || null; }
function pendingEdits() { return (db.edits || []).filter(e => e.status === 'pending'); }
function canApproveEdits() { return !!me && (me.role === 'manager' || can('edits.approve')); }
function editVal(v, isMoney) { return isMoney ? money(v) : (String(v === null || v === undefined || v === '' ? '—' : v)); }
function editLine(f) { return f.label + ': ' + editVal(f.from, f.money) + ' ← ' + editVal(f.to, f.money); }
function noteForm(o) {
  return '<form class="form" id="nf"><input type="hidden" name="oid" value="' + o.id + '">' +
    '<label>نوع الملاحظة<select name="ntype">' + NOTE_TYPES.map(t => '<option>' + t + '</option>').join('') + '</select></label>' +
    '<label class="wide">الملاحظة<input name="ntext" required placeholder="اكتب ما حدث في سطرين"></label>' +
    '<p class="hint wide">تُسجَّل باسمك ووقتك، وتظهر في حركة الطلب أيضًا.</p>' +
    '<button class="main-btn" type="submit">حفظ الملاحظة</button>' +
    '<button class="mini" type="button" data-cancelnote="1" style="width:auto;justify-self:start">إلغاء</button></form>';
}
function notesBox(o) {
  const list = o.notes || [];
  if (!list.length) return '';
  return '<div class="hist"><h4>سجل التواصل — ' + list.length + '</h4>' +
    list.map(n => '<div class="row2"><span><b>' + n.type + '</b> — ' + n.text +
      (n.type === 'شكوى'
        ? (n.done
          ? ' <span class="chip s-3">عُولجت</span>'
          : ' <span class="chip s-4">مفتوحة</span><button class="mini" data-notedone="' + n.id + '">تمت المعالجة</button>')
        : '') +
      '</span><i>' + n.by + ' · ' + n.ts + '</i></div>').join('') +
    '</div>';
}
// الشحنات التي تحتاج تدخلًا: متأخرة، محاولات، بدون مندوب، متوقفة، مرتجعات منتظرة
function followList(onlyMine) {
  const out = [];
  db.orders.forEach(o => {
    if (onlyMine) { if (me.role === 'sales') { if (!salesOwns(o)) return; } else if (o.merchantId !== me.id) return; }
    const last = (o.hist[o.hist.length - 1] || {}).ts;
    const d = daysSince(last);
    const why = [];
    if (o.state === 'قيد التوصيل' && attUsed(o) > 0) why.push({ k: 'att', t: 'محاولات ' + attUsed(o) + ' من ' + maxAtt() });
    if (o.state === 'قيد التوصيل' && !o.courierId) why.push({ k: 'nocourier', t: 'خرجت بدون مندوب' });
    if (o.state === 'قيد التوصيل' && d >= 3) why.push({ k: 'late', t: 'قيد التوصيل من ' + d + ' يوم' });
    if ((o.state === 'مرفوع' || o.state === 'في المخزن') && d >= 2) why.push({ k: 'stuck', t: 'متوقفة ' + d + ' يوم دون حركة' });
    if (o.state === 'قيد المرتجع') why.push({ k: 'ret', t: 'مرتجع بانتظار المخزن' });
    if (o.state === 'مرتجع' && !o.toMerchant) why.push({ k: 'ret', t: 'مرتجع بانتظار الإرجاع إلى التاجر' });
    if ((o.notes || []).some(nt => nt.type === 'شكوى' && !nt.done)) why.push({ k: 'comp', t: 'شكوى مفتوحة' });
    if (o.needFollow) why.push({ k: 'sales', t: 'متابعة مطلوبة: ' + o.needFollow.by + (o.needFollow.role ? ' · ' + o.needFollow.role : '') });
    if (why.length) out.push({ o: o, why: why, d: d });
  });
  return out.sort((a, b) => (b.why.length - a.why.length) || (b.d - a.d));
}

// طلب المتابعة: يُكتب في سطر، ويصل إلى خدمة العملاء والإدارة، ولا يغيّر شيئًا في الطلب
function flagForm(o) {
  return '<form class="form" id="ff"><input type="hidden" name="oid" value="' + o.id + '">' +
    '<label class="wide">الملاحظة لخدمة العملاء<input name="fnote" required placeholder="مثال: العميل لا يرد منذ يومين"></label>' +
    '<p class="hint wide">تُرسَل إلى خدمة العملاء والإدارة، وتُسجَّل في حركة الطلب. ولا تغيّر شيئًا في الطلب.</p>' +
    '<button class="main-btn" type="submit">حوّلها لخدمة العملاء</button>' +
    '<button class="mini" type="button" data-followcancel="1" style="width:auto;justify-self:start">إلغاء</button></form>';
}
function followDoneChip(o) {
  if (!o || o.needFollow || !o.followDone) return '';
  return '<span class="chip s-3">المتابعة خلصت · ' + o.followDone.by + '</span>';
}
function closeFollow(o, note) {
  const f = o.needFollow || {};
  o.followDone = { by: me.name, role: ROLE[me.role], ts: now(), note: String(note || '') };
  delete o.needFollow;
  o.hist.push({ ts: now(), by: me.name, text: 'متابعة أُغلقت' + (note ? ': ' + note : '') });
  logAct('قفل طلب متابعة على ' + code(o) + (note ? ': ' + note : ''));
  notify(['manager', 'staff', 'cs', 'sales'], 'متابعة ' + code(o) + ' أُغلقت' + (note ? ' — ' + note : '') + ' (من ' + me.name + ')', f.byId ? [f.byId] : null);
}

function clearSearch() {
  db.q = ''; db.cq = ''; db.mq = ''; db.aq2 = ''; db.aq = '';
  db.cf = 'الكل'; db.filter = 'الكل'; db.mfilter = 'الكل';
}
function canSeeHistory() {
  return me.role === 'manager' || can('history.view') || can('history.delete');
}
function lastMove(o) {
  const h = (o.hist || [])[(o.hist || []).length - 1];
  if (!h) return '—';
  const ts = /^\d{4}-\d\d-\d\d \d\d:\d\d/.test(String(h.ts || '')) ? String(h.ts).slice(0, 16) : String(h.ts || '');
  return canSeeHistory() ? (ts + ' · ' + h.by) : ts;
}
function histBox(o) {
  if (!canSeeHistory()) return '';
  return '<div class="hist"><h4>حركة الطلب — كل سطر بتاريخه ووقته ومن نفّذه</h4>' +
    (o.hist.length ? o.hist.slice().reverse().map(x => '<div class="row2"><span>' + maskFeeText(x.text) + '</span><i>' + x.by + ' · ' + x.ts + '</i></div>').join('') : '<p class="empty">لا توجد حركة.</p>') +
    '</div>';
}

function editForm(o) {
  return '<form class="form" id="ef">' +
    '<label>اسم العميل<input name="cname" value="' + o.cust.name + '" required></label>' +
    '<label>هاتف ١<input name="cphone" value="' + o.cust.phone + '" inputmode="tel" required></label>' +
    '<label>هاتف ٢<input name="cphoneB" value="' + (o.cust.phone2 || '') + '" inputmode="tel"></label>' +
    '<label>محافظة العميل<select name="cgov" required>' + GOVS.map(g => '<option' + (g === o.cust.gov ? ' selected' : '') + '>' + g + '</option>').join('') + '</select></label>' +
    '<label>منطقة العميل<input name="carea" value="' + (o.cust.area || '') + '"></label>' +
    '<label class="wide">العنوان بالتفصيل<input name="caddr" value="' + o.cust.addr + '" required></label>' +
    '<label class="wide">وصف المنتج<input name="desc" value="' + esc(o.desc || '') + '" placeholder="اختياري — يظهر على البوليصة"></label>' +
    '<label>المبلغ المطلوب<input name="cod" type="number" min="0" value="' + (o.cod || 0) + '" required></label>' +
    (canFee() ? '<label>سعر الشحن<input name="fee" type="number" min="0" value="' + (o.fee || 0) + '" required' + (canOverrideFee() ? '' : ' readonly class="ro"') + '></label>' : '') +
    '<p class="hint">' + (merchantDirect(o)
      ? (canFee() ? 'كل تعديل يُسجَّل في حركة الطلب باسم من عدّل، وتغيير المحافظة يجلب سعر الشحن من قائمة التاجر.' : 'كل تعديل يُسجَّل في حركة الطلب باسم من عدّل.')
      : 'خرج الطلب من حالة «مرفوع»، لذا سيُرسل هذا التعديل طلبًا للموافقة، ولن تتغير بياناته حتى تتم الموافقة.') + '</p>' +
    '<button class="main-btn" type="submit">' + (merchantDirect(o) ? 'حفظ التعديل' : 'إرسال طلب التعديل') + '</button>' +
    '<button class="mini" type="button" data-canceledit="1" style="width:auto;justify-self:start">إلغاء</button></form>';
}

function detail(o) {
  const m = db.users.find(u => u.id === o.merchantId) || {};let h = '<div class="head"><h2>شحنة ' + code(o) + '</h2><p><button class="mini" data-go="' + (me.role === 'merchant' ? 'mdash' : me.role === 'courier' ? 'cdash' : me.role === 'cs' ? 'csdash' : 'ship') + '">رجوع</button> <button class="mini" data-print="' + o.id + '">طباعة البوليصة</button></p></div>';
  if (db.edit === o.id && canEditOrder(o)) return h + editForm(o) + histBox(o);
  if (can('orders.note') && salesOwns(o)) {
    const csClose = me.role === 'cs' && can('follow.resolve');
    h += '<div class="filters">' + (o.needFollow
      ? '<span class="chip s-4">متابعة مطلوبة من ' + o.needFollow.by + '</span>' +
        (csClose ? '' : '<button class="mini" data-followdone="' + o.id + '">خلصت المتابعة</button>')
      : '<button class="mini" data-follow="' + o.id + '">يحتاج متابعة</button>' + followDoneChip(o)) + '</div>' +
      (o.needFollow && o.needFollow.note ? '<p class="hint">الملاحظة لخدمة العملاء: ' + o.needFollow.note + '</p>' : '') +
      (!o.needFollow && o.followDone && o.followDone.note ? '<p class="hint">نتيجة المتابعة: ' + o.followDone.note + ' — ' + o.followDone.by + ' · <span class="tsl">' + String(o.followDone.ts || '').slice(0, 16) + '</span></p>' : '') +
      (o.needFollow && csClose
        ? '<form class="form" id="fc' + o.id + '"><input type="hidden" name="oid" value="' + o.id + '">' +
          '<label class="wide">نتيجة المتابعة<input name="fres" required placeholder="مثال: تواصلت مع العميل وسيستلم غدًا"></label>' +
          '<button class="main-btn" type="submit">قفل الطلب</button></form>'
        : '') +
      (db.followFor === o.id ? flagForm(o) : '');
  }
  const isMer = me.role === 'merchant';
  const nAtt = attUsed(o), mx = maxAtt();
  const payState = o.state !== 'تم التسليم' ? 'لم تُسلَّم بعد' : (o.paid ? 'دُفعت لك' : 'مستحقة عند الشركة');
  h += '<div class="detail">' +
    kv('الحالة', '<span class="chip s-' + STATES.indexOf(o.state) + '">' + o.state + '</span>') +
    kv('آخر حركة', lastMove(o)) +
    kv('المبلغ المطلوب', money(o.cod)) +
    (canFee() ? kv('سعر الشحن', money(o.fee)) + kv('صافي التاجر', money((o.cod || 0) - (o.fee || 0))) : '') +
    (isMer ? kv('أموالك', payState)
      : kv('تحصيل المندوب', o.cash ? 'استُلم من المندوب' : (o.state === 'تم التسليم' ? 'مع المندوب' : '—')) +
        kv('مستحقات التاجر', o.paid ? 'دُفعت' : (o.state === 'تم التسليم' ? 'مستحقة' : '—'))) +
    (isMer ? '' : kv('الفرع', brName(o.branchId) + (o.moveTo ? ' → ' + brName(o.moveTo) : ''))) +
    kv('المندوب', o.courierId ? userName(o.courierId) : '—') +
    kv('اسم العميل', o.cust.name) +
    kv('هاتف العميل', '<a class="phonelink" href="tel:' + String(o.cust.phone || '').replace(/[^0-9+]/g, '') + '">' + o.cust.phone + '</a>' + phoneWarn(o.cust.phone)) +
    kv('هاتف ٢', o.cust.phone2 ? '<a class="phonelink" href="tel:' + String(o.cust.phone2).replace(/[^0-9+]/g, '') + '">' + o.cust.phone2 + '</a>' : '—') +
    kv('محافظة العميل', o.cust.gov) +
    (o.cust.area ? kv('منطقة العميل', o.cust.area) : '') +
    kv('عنوان العميل', (o.cust.addr || '') + ' <a class="maplink" target="_blank" rel="noopener" href="https://maps.google.com/?q=' +
      encodeURIComponent(addrFull(o.cust)) + '">الخريطة</a>') +
    (isMer ? '' : kv('التاجر', m.name || '—') + kv('هاتف التاجر', m.phone || '—') +
      kv('محافظة التاجر', m.gov || '—') + kv('عنوان التاجر', m.addr || '—')) +
    (o.desc ? kv('وصف المنتج', esc(o.desc)) : '') +
    (o.reason ? kv('سبب المرتجع', o.reason) : '') +
    (nAtt ? kv('محاولات التسليم', nAtt + ' من ' + mx) : '') +
    '</div>';
  if ((o.attempts || []).length) {
    h += '<div class="hist"><h4>محاولات التسليم — ' + o.attempts.length + ' من ' + mx + '</h4>' +
      o.attempts.map(a => '<div class="row2"><span>' + (a.reason || 'محاولة') + '</span><i>' + (a.by || '') + ' · ' + a.ts + '</i></div>').join('') +
      '</div>';
  }
  if (me.role !== 'merchant' || o.merchantId === me.id) h += wbBar();
  if (db.noteFor === o.id && can('orders.note') && salesOwns(o)) h += noteForm(o);
  const pe = pendingEdit(o.id);
  if (pe) {
    const canA = canApproveEdits();
    h += '<div class="hist"><h4>' + (canA ? 'طلب تعديل من التاجر — بانتظار موافقتك' : 'طلب تعديل — بانتظار الموافقة') + '</h4>' +
      pe.fields.filter(f => canFee() || f.key !== 'fee').map(f => '<div class="editrow"><span>' + f.label + '</span><b>' + editVal(f.from, f.money) + ' ← ' + editVal(f.to, f.money) + '</b></div>').join('') +
      '<p class="hint">طلبه ' + pe.by + ' في ' + pe.ts + (canA ? '' : ' — لن يتغير الطلب حتى تتم الموافقة') + '</p>' +
      (canA ? '<div class="acts"><button class="mini" data-approve="' + pe.id + '">موافقة وتنفيذ</button><button class="mini" data-reject="' + pe.id + '">رفض</button></div>' : '') +
      '</div>';
  }
  if (can('orders.note') && salesOwns(o)) h += notesBox(o);
  h += histBox(o);
  if (nAtt && (canSeeHistory() || (me.role === 'courier' && o.courierId === me.id) || (isMer && o.merchantId === me.id))) {
    h += '<div class="hist"><h4>محاولات التسليم — ' + nAtt + ' من ' + mx + '</h4>' +
      o.attempts.map(a => '<div class="row2"><span>' + a.reason + '</span><i>' + a.by + ' · ' + a.ts + '</i></div>').join('') + '</div>';
  }
  let acts = '';
  if (me.role === 'manager' || me.role === 'staff' || can('history.delete') || can('orders.edit')) {
    if (can('orders.state') && NEXT[o.state].length) {
      const opts = [o.state].concat(NEXT[o.state]);
      acts += '<select class="sel" id="stateSel">' + opts.map(s => '<option' + (s === o.state ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' +
        '<button class="mini" data-setstate="' + o.id + '">تغيير الحالة</button>';
    }
    if (can('orders.edit')) acts += '<button class="mini" data-addhist="' + o.id + '">إضافة حركة</button>';
    if (can('history.delete')) acts += '<button class="mini" data-delhist="' + o.id + '">حذف آخر حركة</button>';
    if (me.role === 'manager') {
      acts += '<button class="mini" data-delorder="' + o.id + '">حذف الشحنة</button>';
    }
    if (o.moveTo && can('orders.state')) acts += '<button class="mini" data-recv="' + o.id + '">الفرع استلم</button>';
    if (NEXT[o.state].length && can('orders.assign')) {
      acts += '<select class="sel" data-csel="' + o.id + '"><option value="0">بدون مندوب</option>' +
        db.users.filter(u => u.role === 'courier' && u.on).map(u => '<option value="' + u.id + '"' + (o.courierId === u.id ? ' selected' : '') + '>' + u.name + '</option>').join('') +
        '</select><button class="mini" data-assigncourier="' + o.id + '">تعيين مندوب</button>';
    }
  } else if (me.role === 'courier' && o.courierId === me.id && o.state === 'قيد التوصيل') {
    const left = Math.max(0, maxAtt() - attUsed(o));
    acts = '<button class="mini" data-deliver="' + o.id + '">تم التسليم</button>' +
      (left
        ? '<select class="sel" id="attSel">' + attReasons().map(a => '<option>' + a + '</option>').join('') + '</select>' +
          '<button class="mini" data-attempt="' + o.id + '">محاولة تسليم (' + attUsed(o) + ' من ' + maxAtt() + ')</button>'
        : '<span class="chip s-4">وصل الحد الأقصى للمحاولات (' + maxAtt() + ')</span>') +
      '<select class="sel" id="retSel">' + retReasons().map(a => '<option>' + a + '</option>').join('') + '</select>' +
      '<button class="mini" data-return="' + o.id + '">مرتجع</button>';
  }
  if (can('orders.note') && (me.role !== 'merchant' || o.merchantId === me.id) && salesOwns(o)) {
    acts = '<button class="mini" data-note="' + o.id + '">تسجيل مكالمة/ملاحظة</button>' + acts;
  }
  if (canEditOrder(o) && !(me.role === 'merchant' && pe)) acts = '<button class="mini" data-edit="' + o.id + '">' + (merchantDirect(o) ? 'تعديل البيانات' : 'طلب تعديل') + '</button>' + acts;
  if (acts) h += '<div class="acts">' + acts + '</div>';
  return h;
}

function newForm(merchantLocked) {
  const mer = merchantLocked
    ? ''
    : '<label>التاجر<select name="merchantId">' + db.users.filter(u => u.role === 'merchant').map(u => '<option value="' + u.id + '">' + u.name + '</option>').join('') + '</select></label>' +
      '<label>المبلغ المطلوب<input name="cod" type="number" min="0" required></label>' +
      (canFee() ? '<label>سعر الشحن (من قائمة التاجر)<input name="fee" type="number" min="0" required' + (canOverrideFee() ? '' : ' readonly class="ro"') + '></label>' : '');
  return '<form class="form" id="f">' + mer +
    '<label>اسم العميل<input name="cname" required></label>' +
    '<label>هاتف ١ للعميل<input name="cphone" inputmode="tel" required></label>' +
    '<label>هاتف ٢ للعميل<input name="cphoneB" inputmode="tel" placeholder="اختياري"></label>' +
    '<label>محافظة العميل<select name="cgov" required><option value="">اختر المحافظة</option>' + GOVS.map(g => '<option>' + g + '</option>').join('') + '</select></label>' +
    '<label>منطقة العميل<input name="carea" placeholder="المنطقة"></label>' +
    '<label class="wide">العنوان بالتفصيل<input name="caddr" placeholder="شارع / عمارة / علامة" required></label>' +
    '<label class="wide">وصف المنتج<input name="desc" placeholder="اختياري — يظهر على البوليصة"></label>' +
    (merchantLocked ? '<label>المبلغ المطلوب<input name="cod" type="number" min="0" required></label>' : '') +
    (merchantLocked && canFee() ? '<label>سعر الشحن (من قائمتك)<input name="fee" type="number" min="0" readonly class="ro"></label>' +
      '<p class="hint" id="feeNote">يُحدَّد سعر الشحن من قائمة أسعار الشركة حسب المحافظة.</p>' : '') +
    '<button class="main-btn" type="submit">حفظ البوليصة</button>' +
    '<div class="alert warn" id="orderErr" hidden style="grid-column:1/-1"></div></form>';
}

function page() {
  searchQ = '';
  // شاشات المال والتقارير تتبع نطاق فرع الموظف، مثل شاشة الشحنات
  const o = viewOrders(db.view);
  let h = '';
  switch (db.view) {
    case 'dash':
      const dq = String(db.q || '').trim().toLowerCase();
      let dlist = o.slice(-6).reverse();
      if (dq) dlist = o.filter(x => codeHit(x, dq) || (x.cust.name + ' ' + x.cust.phone + ' ' + userName(x.merchantId)).toLowerCase().indexOf(dq) >= 0);
      searchQ = dq;
      h = '<div class="head"><h2>الرئيسية</h2><p>أحدث الشحنات التي دخلت الشركة</p></div>' +
        '<div class="searchbar"><input id="q" placeholder="بحث بالبوليصة أو اسم العميل أو الهاتف" value="' + (db.q || '') + '"></div>' + table(dlist);
      break;
    case 'sdash': {
      const ms = myMerchants();
      const ids = ms.map(m => m.id);
      const mine = o.filter(x => ids.indexOf(x.merchantId) >= 0);
      const month = now().slice(0, 7);
      h = '<div class="head"><h2>تجاري</h2><p>' + (ms.length ? cnt(ms.length, 'تاجر', 'تاجرين', 'تجار') + ' في عهدتك' : 'لا يوجد تجار مسجلون لديك') + '</p></div>' +
        (ms.length ? ms.map(m => {
            const mo = mine.filter(x => x.merchantId === m.id);
            const mDel = mo.filter(x => x.state === 'تم التسليم');
            const mRet = mo.filter(x => x.state === 'مرتجع' || x.state === 'قيد المرتجع');
            const mLive = mo.filter(x => ['مرفوع', 'في المخزن', 'قيد التوصيل'].indexOf(x.state) >= 0);
            const monthN = mo.filter(x => String(((x.hist[0] || {}).ts) || '').slice(0, 7) === month).length;
            const last = mo.map(x => String(((x.hist[0] || {}).ts) || '')).sort().pop() || '';
            return '<div class="card"><h3>' + m.name + (m.on ? '' : ' <span class="chip s-2">موقوف</span>') + '</h3>' +
              '<p>شحنات الشهر ' + monthN + ' · تم التسليم ' + mDel.length + ' · مرتجع ' + mRet.length + ' · نشط ' + mLive.length + '</p>' +
              '<p>تحصيل متحصل ' + money(mDel.reduce((a, x) => a + (x.cod || 0), 0)) + (canFee() ? ' · شحن الشركة ' + money(mo.reduce((a, x) => a + (x.fee || 0), 0)) : '') + '</p>' +
              '<p class="mono">آخر شحنة: ' + (last ? last.slice(0, 16) : '—') + '</p>' +
              '<div class="row"><button class="mini" data-smer="' + m.id + '">فتح شحناته</button>' +
              (m.phone ? '<a class="mini callbtn" href="tel:' + String(m.phone).replace(/[^0-9+]/g, '') + '">اتصل</a>' : '') + '</div></div>';
          }).join('') : '<p class="empty">عند تسجيل الشركة للتجار لك ستجدهم هنا.</p>');
      break;
    }
    case 'smer': {
      const m = db.users.filter(u => u.id === db.salesMer && u.role === 'merchant' && u.salesId === me.id)[0];
      if (!m) { h = '<p class="empty">التاجر ليس في قائمتك.</p>'; break; }
      const mo = o.filter(x => x.merchantId === m.id).slice().sort((a, b) => String(lastMove(b)).localeCompare(String(lastMove(a))));
      h = '<div class="head"><h2>' + m.name + '</h2><p><button class="mini" data-go="sdash">رجوع</button> ' +
        (m.phone ? '<a class="phonelink" href="tel:' + String(m.phone).replace(/[^0-9+]/g, '') + '">' + m.phone + '</a>' : '') +
        (m.gov ? ' · ' + m.gov : '') + '</p></div>' + tableSales(mo);
      break;
    }
    case 'order': {
      const x = o.find(v => v.id === db.orderId);
      const mineOrder = !x ? false : (me.role === 'courier' ? x.courierId === me.id : (me.role === 'merchant' ? x.merchantId === me.id : (me.role === 'cs' ? can('orders.follow') : salesOwns(x))));
      h = x && mineOrder ? detail(x) : '<p class="empty">الطلب غير موجود.</p>';
      break;
    }
    case 'ship': {
      const st = db.filter || 'الكل';
      const q = (db.q || '').trim().toLowerCase();
      let list = o.filter(x => st === 'الكل' || x.state === st);
      if (me.role === 'staff' && db.settings && db.settings.branchScope) list = list.filter(x => x.branchId === me.branch);
      if (q) list = list.filter(x => codeHit(x, q) || (x.cust.name + ' ' + x.cust.phone + ' ' + addrFull(x.cust) + ' ' + userName(x.merchantId)).toLowerCase().indexOf(q) >= 0);
      searchQ = q;
      const scoped = me.role === 'staff' && db.settings && db.settings.branchScope;
      h = '<div class="head"><h2>الشحنات</h2><p>' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') + (scoped ? ' — فرعك فقط (' + brName(me.branch) + ')' : '') + '</p></div>' +
        '<div class="searchbar"><input id="q" placeholder="بحث بالبوليصة أو اسم العميل أو الهاتف أو التاجر" value="' + (db.q || '') + '"></div>' +
        '<div class="filters">' + ['الكل'].concat(STATES).map(x =>
          '<button class="fbtn ' + (x === st ? 'on' : '') + '" data-st="' + x + '">' + x + '</button>').join('') + '</div>' +
        wbBar('<button class="mini" data-selall="ship">تحديد الكل</button>' +
          '<button class="mini" data-selnone="ship">إلغاء التحديد</button>' +
          '<button class="mini off" id="wpickBtn" data-wbsel="1">طباعة المحدد</button>') + table(list, true);
      break;
    }
    case 'import': {
      const im = db.imp || null;
      h = '<div class="head"><h2>استيراد شحنات</h2><p>نزّل القالب، املأه، ارفعه، راجع كل سطر، ثم استورد. اترك «سعر الشحن» فارغًا ليُحسب من قائمة أسعار التاجر. سطر المثال في القالب يُتجاهل تلقائيًا.</p></div>' +
        '<div class="filters"><button class="mini" data-tmpl="1">تنزيل قالب CSV</button>' +
        '<label class="fbtn">اختيار ملف CSV<input type="file" id="impFile" accept=".csv,text/csv" style="display:none"></label></div>' +
        (im && im.error ? '<div class="alert warn">' + im.error + '</div>' : '') +
        (im && im.done ? '<div class="alert info">أُنشئت ' + im.done + ' بوليصة من الملف.</div>' : '') +
        (im && im.skipped ? '<div class="alert info">تم تجاهل سطر المثال في القالب: ' + im.skipped + ' سطر. لم يُستورد.</div>' : '') +
        (im && im.items && im.items.length ? (function () {
          const bad = im.items.filter(x => x.errs.length).length;
          return '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:12px">' +
            '<div class="stat"><b>' + im.items.length + '</b><span>سطور في الملف</span></div>' +
            '<div class="stat"><b>' + (im.items.length - bad) + '</b><span>جاهزة</span></div>' +
            '<div class="stat"><b' + (bad ? ' class="bad2"' : '') + '>' + bad + '</b><span>بها مشاكل</span></div></div>' +
            '<div class="tablewrap"><table class="tb"><tr><th>سطر</th><th>التاجر</th><th>العميل</th><th>الهاتف</th><th>المحافظة</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th>' : '') + '<th>وصف المنتج</th><th>الحالة</th></tr>' +
            im.items.map(x => '<tr' + (x.errs.length ? ' class="badrow"' : '') + '><td class="mono">' + x.line + '</td><td>' + x.merchant + '</td><td>' + x.name + '</td><td class="mono">' + x.phone + '</td><td>' + x.gov + '</td><td>' + money(x.cod) + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td>' : '') + '<td>' + (x.desc || '—') + '</td><td>' +
              (x.errs.length ? '<span class="chip s-2">' + x.errs.join(' · ') + '</span>' : '<span class="chip s-3">جاهز</span>') + '</td></tr>').join('') + '</table></div>' +
            '<div class="filters" style="margin-top:12px">' +
            (bad ? '<span class="chip s-2">صحّح الأسطر التي بها مشاكل أولًا — لن تُنشأ أي بوليصة</span>'
              : '<button class="main-btn" data-doimport="1">استورد ' + im.items.length + ' بوليصة</button>') + '</div>';
        })() : '');
      break;
    }
    case 'reports': {
      const from = db.rfrom || now().slice(0, 10);
      const to = db.rto || now().slice(0, 10);
      const inRangeOf = t => !!t && t >= from && t <= to;
      // البوالص الجديدة بتاريخ الرفع، والأرقام المالية بتاريخ التسليم أو الإرجاع
      const createdIn = x => inRangeOf(dayOf((x.hist[0] || {}).ts));
      const deliveredIn = x => inRangeOf(dayOf(lastTs(x, 'تم التسليم')));
      const returnedIn = x => inRangeOf(dayOf(lastTs(x, 'مرتجع')));
      const period = o.filter(createdIn);
      const done = o.filter(x => x.state === 'تم التسليم' && deliveredIn(x));
      const collected = done.reduce((a, x) => a + (x.cod || 0), 0);
      const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
      const commTaken = done.filter(x => x.cash && x.commTaken).reduce((a, x) => a + (x.comm || 0), 0);
      const commPaid = (db.custodies || []).filter(c => c.type === 'commission' && String(c.ts || '').slice(0, 10) >= from && String(c.ts || '').slice(0, 10) <= to).reduce((a, c) => a + (c.cash || 0), 0);
      const paidOut = done.filter(x => x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const rets = o.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && returnedIn(x));
      h = '<div class="head"><h2>تقارير للطباعة</h2><p>كشف تاجر، كشف مندوب وقت الإقفال، وتقرير التحصيل والعهد لفترة</p></div>' +
        '<div class="filters"><label>من <input id="rfrom" type="date" value="' + from + '"></label><label>لـ <input id="rto" type="date" value="' + to + '"></label>' +
        '<button class="mini" data-rperiod="1">طباعة تقرير الفترة</button></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:14px 0">' +
        '<div class="stat"><b>' + period.length + '</b><span>بوالص في الفترة</span></div>' +
        '<div class="stat"><b>' + done.length + '</b><span>تسليمات</span></div>' +
        '<div class="stat"><b>' + money(collected) + '</b><span>التحصيل من المناديب</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(fees) + '</b><span>شحن الشركة</span></div>' : '') +
        '<div class="stat"><b>' + money(commTaken + commPaid) + '</b><span>عمولات المندوبين</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(paidOut) + '</b><span>دُفع للتجار</span></div>' : '') +
        (canFee() ? '<div class="stat"><b>' + money(companyNetOf(done)) + '</b><span>صافي الشركة من المسلّم</span></div>' : '') +
        '<div class="stat"><b>' + rets.length + '</b><span>مرتجعات</span></div></div>' +
        '<div class="head" style="margin-top:6px"><h2>كشوف جاهزة للطباعة</h2><p>PDF من زر الطباعة في المتصفح</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th>' + (canFee() ? '<th>الباقي له</th>' : '') + '<th></th></tr>' +
        db.users.filter(u => u.role === 'merchant').map(u => '<tr><td>' + u.name + '</td>' + (canFee() ? '<td>' + money(o.filter(x => x.merchantId === u.id && x.state === 'تم التسليم' && !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0)) + '</td>' : '') + '<td><button class="mini" data-printstmt="' + u.id + '">كشف التاجر</button></td></tr>').join('') + '</table></div>' +
        '<div class="tablewrap" style="margin-top:10px"><table class="tb"><tr><th>المندوب</th><th>معه الآن</th><th>مستحق له</th><th></th></tr>' +
        db.users.filter(u => u.role === 'courier').map(u => '<tr><td>' + u.name + '</td><td>' + money(cashOf(courierOpen(u.id))) + '</td><td>' + money(courierOwed(u.id)) + '</td><td><button class="mini" data-printcourier="' + u.id + '">كشف المندوب</button></td></tr>').join('') + '</table></div>';
      break;
    }
    case 'ret': {
      const list = o.filter(x => x.state === 'مرتجع' || x.state === 'قيد المرتجع');
      h = '<div class="head"><h2>المرتجعات</h2><p>يبقى المرتجع في عهدة المندوب حتى وصوله إلى مخزن المرتجعات</p></div>' +
        (list.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>العميل</th><th>السبب</th><th>المندوب</th><th>الحالة</th><th></th></tr>' +
          list.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + x.cust.name + '</td><td>' + (x.reason || '—') + '</td><td>' + (x.courierId ? userName(x.courierId) : '—') + '</td><td>' + x.state + '</td><td>' +
            (x.state === 'قيد المرتجع' ? (can('returns.handle') ? '<button class="mini" data-recvret="' + x.id + '">استلام في المخزن</button>' : '<span class="chip s-2">بانتظار المخزن</span>')
              : (x.toMerchant ? '<span class="chip s-5">أُعيد إلى التاجر</span>' : (can('returns.handle') ? '<button class="mini" data-tomerchant="' + x.id + '">إعادة إلى التاجر</button>' : '<span class="chip s-2">في المخزن</span>'))) + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مرتجعات.</p>');
      break;
    }
    case 'csdash': {
      const open = db.orders.filter(x => x.needFollow).slice().sort((a, b) => String((b.needFollow || {}).ts || '').localeCompare(String((a.needFollow || {}).ts || '')));
      const done = db.orders.filter(x => !x.needFollow && x.followDone).slice().sort((a, b) => String((b.followDone || {}).ts || '').localeCompare(String((a.followDone || {}).ts || ''))).slice(0, 20);
      const flt = db.csFilter === 'done' ? 'done' : 'open';
      const list = flt === 'done' ? done : open;
      const canClose = can('follow.resolve');
      h = '<div class="head"><h2>طلبات المتابعة</h2><p>كل شحنة طلب أحد متابعتها، من أي قسم — الأحدث أولًا</p></div>' +
        '<div class="filters">' +
        '<button class="fbtn ' + (flt === 'open' ? 'on' : '') + '" data-csf="open">مفتوحة (' + open.length + ')</button>' +
        '<button class="fbtn ' + (flt === 'done' ? 'on' : '') + '" data-csf="done">أُغلقت (' + done.length + ')</button>' +
        '</div>' +
        (list.length ? list.map(x => {
          const f = flt === 'done' ? (x.followDone || {}) : (x.needFollow || {});
          const ph = String(x.cust.phone || '').replace(/[^0-9+]/g, '');
          const ph2 = String(x.cust.phone2 || '').replace(/[^0-9+]/g, '');
          return '<div class="card"><h3>' + code(x) + ' <span class="chip s-' + STATES.indexOf(x.state) + '">' + x.state + '</span></h3>' +
            '<p>الموضع الحالي <b>' + stageOf(x) + '</b> · ' + (x.courierId ? 'المندوب ' + userName(x.courierId) : 'بدون مندوب') + ' · آخر حركة <span class="tsl">' + lastMove(x) + '</span></p>' +
            '<p>العميل <b>' + x.cust.name + '</b> · ' + x.cust.gov + '</p>' +
            '<p>' + (ph ? '<a class="phonelink" href="tel:' + ph + '">' + x.cust.phone + '</a>' : '—') +
            (ph2 ? ' · <a class="phonelink" href="tel:' + ph2 + '">' + x.cust.phone2 + '</a>' : '') + '</p>' +
            '<p>التاجر ' + userName(x.merchantId) + ' · المطلوب تحصيله ' + money(x.cod) + '</p>' +
            (flt === 'done' ? '<p class="hint">النتيجة: ' : '<p class="bad2">') + (f.note ? f.note : 'بدون ملاحظة') + '</p>' +
            '<p class="mono">' + (flt === 'done' ? 'قفلها ' : 'طلبها ') + (f.by || '—') + (f.role ? ' · ' + f.role : '') + ' · <span class="tsl">' + String(f.ts || '').slice(0, 16) + '</span></p>' +
            (flt === 'open' && canClose
              ? '<form class="form" id="fc' + x.id + '"><input type="hidden" name="oid" value="' + x.id + '">' +
                '<label class="wide">نتيجة المتابعة<input name="fres" required placeholder="مثال: تواصلت مع العميل وسيستلم غدًا"></label>' +
                '<button class="main-btn" type="submit">قفل الطلب</button></form>'
              : '') +
            '<div class="row"><button class="mini" data-open="' + x.id + '">فتح الشحنة</button>' +
            (ph && flt === 'open' ? '<a class="mini callbtn" href="tel:' + ph + '">اتصل بالعميل</a>' : '') +
            '</div></div>';
        }).join('') : '<p class="empty">' + (flt === 'done' ? 'لا توجد طلبات مغلقة بعد.' : 'لا توجد طلبات متابعة مفتوحة الآن.') + '</p>');
      break;
    }
    case 'follow': {
      const isMer = me.role === 'merchant';
      const all = followList(isMer || me.role === 'sales');
      const ff = db.ffilter || 'الكل';
      const list = ff === 'الكل' ? all : all.filter(r => r.why.some(w => w.k === ff));
      const cntOf = k => all.filter(r => r.why.some(w => w.k === k)).length;
      const labels = { 'الكل': 'الكل', sales: 'طلبات متابعة', att: 'محاولات تسليم', late: 'متأخرة', nocourier: 'بدون مندوب', stuck: 'متوقفة', ret: 'مرتجعات', comp: 'شكاوى' };
      const chips = ['الكل', 'sales', 'att', 'late', 'nocourier', 'stuck', 'ret', 'comp'];
      h = '<div class="head"><h2>' + (isMer ? 'شحنات تحتاج متابعة' : 'متابعة الشحنات') + '</h2><p>' +
        (me.role === 'sales' ? 'طلبات تجارك التي تحتاج متابعة: متأخرة، أو عليها محاولات، أو مرتجعة'
          : isMer ? 'شحناتك التي تحتاج متابعة: متأخرة، أو عليها محاولات، أو مرتجعة' : 'الشحنات التي تحتاج تدخلًا: متأخرة، أو عليها محاولات، أو خرجت بدون مندوب، أو متوقفة، أو مرتجعات منتظرة') + '</p></div>' +
        '<div class="filters">' + chips.map(k => '<button class="fbtn ' + (ff === k ? 'on' : '') + '" data-ff="' + k + '">' +
          labels[k] + ' (' + (k === 'الكل' ? all.length : cntOf(k)) + ')</button>').join('') + '</div>' +
        (list.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>المطلوب</th><th>الحالة</th>' +
          '<th>العميل</th><th>الهاتف</th>' + (isMer ? '' : '<th>التاجر</th>') + '<th>آخر حركة</th><th>المندوب</th><th></th></tr>' +
          list.map(r => {
            const o2 = r.o;
            return '<tr data-open="' + o2.id + '"><td class="mono">' + code(o2) + '</td>' +
              '<td>' + r.why.map(w => '<span class="chip s-4">' + w.t + '</span>').join(' ') + '</td>' +
              '<td><span class="chip s-' + STATES.indexOf(o2.state) + '">' + o2.state + '</span></td>' +
              '<td>' + o2.cust.name + '</td><td class="mono">' + o2.cust.phone + '</td>' +
              (isMer ? '' : '<td>' + userName(o2.merchantId) + '</td>') +
              '<td class="mono">' + lastMove(o2) + '</td><td>' + (o2.courierId ? userName(o2.courierId) : '—') + '</td>' +
              '<td><button class="mini" data-open="' + o2.id + '">فتح</button></td></tr>';
          }).join('') + '</table></div>'
          : '<p class="empty">لا توجد شحنات تحتاج متابعة الآن.</p>');
      break;
    }
    case 'batch': {
      const toRecv = o.filter(x => x.state === 'مرفوع');
      const toSend = o.filter(x => x.state === 'في المخزن');
      const couriers = db.users.filter(u => u.role === 'courier' && u.on);
      const openOf = u => db.orders.filter(x => x.courierId === u.id && (x.state === 'قيد التوصيل' || x.state === 'قيد المرتجع')).length;
      const row = (x, grp) => '<tr class="pickrow" data-pickrow="' + x.id + '">' +
        '<td class="pickcell"><input type="checkbox" class="pick" data-pickgrp="' + grp + '" data-pick="' + x.id + '"></td>' +
        '<td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + x.cust.name + '</td>' +
        '<td>' + x.cust.gov + '</td><td>' + money(x.cod) + '</td><td class="mono">' + lastMove(x) + '</td></tr>';
      const head = '<tr><th class="pickcol">تحديد</th><th>البوليصة</th><th>التاجر</th><th>العميل</th><th>المحافظة</th><th>تحصيل</th><th>آخر حركة</th></tr>';
      const printBtns = '<button class="mini" data-wblast="recv"' + ((db.lastRecv || []).length ? '' : ' hidden') + '>طباعة بوليصات آخر استلام (' + (db.lastRecv || []).length + ')</button>' +
        '<button class="mini" data-wblast="send"' + ((db.lastSend || []).length ? '' : ' hidden') + '>طباعة بوليصات آخر تسليم (' + (db.lastSend || []).length + ')</button>';
      h = '<div class="head"><h2>استلام وتوزيع</h2><p>استلم شحنات التجار دفعة واحدة، وسلّم دفعة للمندوب، واطبع الدفعة كلها مرة واحدة</p></div>' +
        wbBar(printBtns) +
        '<div class="head" style="margin-top:6px"><h2>بانتظار استلام من التجار</h2><p>' + cnt(toRecv.length, 'شحنة', 'شحنتين', 'شحنات') + ' ما زالت مرفوعة</p></div>' +
        (toRecv.length ? '<div class="tablewrap"><table class="tb">' + head + toRecv.map(x => row(x, 'recv')).join('') + '</table></div>'
          : '<p class="empty">لا توجد شحنات في انتظار الاستلام.</p>') +
        '<div class="filters" style="margin-top:10px"><span class="chip s-1">المحدد: <b id="pickCount" data-countgrp="recv">0</b></span>' +
        '<button class="mini" data-selall="recv">تحديد الكل</button>' +
        '<button class="mini" data-selnone="recv">إلغاء التحديد</button>' +
        (toRecv.length ? '<button class="main-btn" style="width:auto;padding:8px 16px" data-recvall="1">استلم المحدد</button>' : '') + '</div>' +
        '<div class="head" style="margin-top:20px"><h2>في المخزن وجاهزة للمندوب</h2><p>' + cnt(toSend.length, 'شحنة', 'شحنتين', 'شحنات') + ' جاهزة</p></div>' +
        (toSend.length ? '<div class="tablewrap"><table class="tb">' + head + toSend.map(x => row(x, 'send')).join('') + '</table></div>'
          : '<p class="empty">لا توجد شحنات جاهزة للتوزيع.</p>') +
        '<div class="filters" style="margin-top:10px"><span class="chip s-1">المحدد: <b id="pickCount2" data-countgrp="send">0</b></span>' +
        '<button class="mini" data-selall="send">تحديد الكل</button>' +
        '<button class="mini" data-selnone="send">إلغاء التحديد</button>' +
        '<select class="sel" id="batchCourier">' + couriers.map(u => '<option value="' + u.id + '">' + u.name + ' — معه ' + openOf(u) + ' مفتوحة</option>').join('') + '</select>' +
        (toSend.length ? '<button class="main-btn" style="width:auto;padding:8px 16px" data-sendall="1">سلّم المحدد للمندوب</button>' : '') + '</div>';
      break;
    }
    case 'money': {
      const canRecon = can('money.recon');
      const canSettle = can('payout.batch');
      const couriers = db.users.filter(u => u.role === 'courier');
      const holders = holdersWithCustody(o);
      const courierCash = couriers.reduce((a, u) => a + cashOf(courierOpen(u.id)), 0);
      const holderCash = holders.reduce((a, hd) => a + cashOf(hd.list), 0);
      const doneAll = o.filter(x => x.state === 'تم التسليم');
      const remitOn = !!(db.settings && db.settings.requireRemit);
      const dueAll = doneAll.filter(x => !x.paid && (!remitOn || x.cash)).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const pendingAll = doneAll.filter(x => !x.paid && remitOn && !x.cash).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const commOwed = couriers.reduce((a, u) => a + courierOwed(u.id), 0);
      const today = now().slice(0, 10);
      const cashInSum = o.filter(x => x.hist.some(hh => dayOf(hh.ts) === today && cashInHit(hh.text))).reduce((a, x) => a + (x.cod || 0), 0);
      const paidTodaySum = o.filter(x => x.hist.some(hh => dayOf(hh.ts) === today && String(hh.text).indexOf('تم دفع مستحقات التاجر') === 0)).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const commPaidToday = (db.custodies || []).filter(c => c.type === 'commission' && String(c.ts || '').slice(0, 10) === today).reduce((a, c) => a + (c.cash || 0), 0);
      const collected = doneAll.reduce((a, x) => a + (x.cod || 0), 0);
      const fees = doneAll.reduce((a, x) => a + (x.fee || 0), 0);
      const commTaken = doneAll.filter(x => x.cash && x.commTaken).reduce((a, x) => a + (x.comm || 0), 0);
      const payableOf = mid => o.filter(x => x.merchantId === mid && x.state === 'تم التسليم' && !x.paid && (!(db.settings && db.settings.requireRemit) || x.cash));
      const dueOf = mid => payableOf(mid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const merchants = db.users.filter(u => u.role === 'merchant');
      const withDue = merchants.filter(u => dueOf(u.id) > 0);
      const pick = Number(db.settlePick) || (withDue[0] ? withDue[0].id : 0);
      const pickList = pick ? payableOf(pick) : [];
      const pickTotal = pick ? dueOf(pick) : 0;
      h = '<div class="head"><h2>المطابقة المالية</h2><p>أين المبالغ الآن: مع المندوبين، مع الموظفين، ومستحقة للتجار — وهذه الأرقام هي نفس أرقام الكشوف</p>' +
        (canRecon ? '<p><button class="mini" data-printrecon="1">طباعة ورقة المطابقة</button></p>' : '') + '</div>';
      if (canRecon) {
        h += '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
          '<div class="stat"><b>' + money(courierCash) + '</b><span>عهدة مع المندوبين</span></div>' +
          '<div class="stat"><b>' + money(holderCash) + '</b><span>عهدة مع الموظفين</span></div>' +
          (canFee() ? '<div class="stat"><b>' + money(dueAll) + '</b><span>مستحقات التجار (جاهزة للدفع)</span></div>' +
          '<div class="stat"><b>' + money(pendingAll) + '</b><span>مستحقات بانتظار تحصيل المندوب</span></div>' : '') +
          '<div class="stat"><b>' + money(commOwed) + '</b><span>عمولات مستحقة للمندوبين</span></div>' +
          '<div class="stat"><b>' + money(cashInSum) + '</b><span>تحصيل تم تأكيده اليوم</span></div>' +
          (canFee() ? '<div class="stat"><b>' + money(paidTodaySum) + '</b><span>دُفع للتجار اليوم</span></div>' : '') +
          '<div class="stat"><b>' + money(commPaidToday) + '</b><span>عمولات صُرفت اليوم</span></div>' +
          (canFee() ? '<div class="stat"><b>' + money(companyNetOf(doneAll)) + '</b><span>صافي الشركة من المسلّم</span></div>' : '') + '</div>' +
          '<div class="head" style="margin-top:6px"><h2>كل مندوب</h2><p>ما معه، وعمولته، وصافي الشركة، ومستحق له</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>معه تحصيل</th><th>عمولته على ما في يده</th><th>يسلّم للشركة</th><th>مستحق له</th><th></th></tr>' +
          couriers.map(u => {
            const l = courierOpen(u.id), c2 = cashOf(l), cm = commOf(l, u);
            return '<tr><td>' + u.name + '</td><td>' + money(c2) + '</td><td>' + money(cm) + '</td><td>' + money(c2 - cm) + '</td>' +
              '<td' + (courierOwed(u.id) > 0 ? ' class="bad"' : '') + '>' + money(courierOwed(u.id)) + '</td>' +
              '<td><button class="mini" data-printcourier="' + u.id + '">كشف</button>' +
              (can('comm.pay') && courierOwed(u.id) > 0 ? '<button class="mini" data-settlecomm="' + u.id + '">صرف العمولة</button>' : '') + '</td></tr>';
          }).join('') + '</table></div>' +
          '<div class="head" style="margin-top:18px"><h2>كل تاجر</h2><p>المسلَّم، والمدفوع، والمتبقي</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>مسلّم</th>' + (canFee() ? '<th>دُفع</th><th>الباقي له</th>' : '') + '<th></th></tr>' +
          merchants.map(u => {
            const dd = o.filter(x => x.merchantId === u.id && x.state === 'تم التسليم');
            const paid = dd.filter(x => x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
            return '<tr><td>' + u.name + '</td><td>' + dd.length + '</td>' +
              (canFee() ? '<td>' + money(paid) + '</td>' +
              '<td>' + money(dd.filter(x => !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0)) + '</td>' : '') +
              '<td><button class="mini" data-printstmt="' + u.id + '">كشف</button></td></tr>';
          }).join('') + '</table></div>' +
          (holders.length ? '<div class="head" style="margin-top:18px"><h2>عهدة الموظفين</h2></div>' +
            '<div class="tablewrap"><table class="tb"><tr><th>الموظف</th><th>شحنات</th><th>مبالغ</th><th></th></tr>' +
            holders.map(hd => '<tr><td>' + hd.u.name + '</td><td>' + hd.list.length + '</td><td>' + money(cashOf(hd.list)) + '</td>' +
              '<td><button class="mini" data-printcustody="' + hd.id + '">كشف</button></td></tr>').join('') + '</table></div>' : '');
      }
      if (canSettle) {
        h += '<div class="head" style="margin-top:22px"><h2>تسوية تاجر</h2><p>يُدفع المستحق الذي تم تحصيله فقط، طلبًا بطلب وبإيصال</p></div>' +
          (withDue.length
            ? '<div class="filters"><label>التاجر <select class="sel" id="settleMerchant">' +
              withDue.map(u => '<option value="' + u.id + '"' + (u.id === pick ? ' selected' : '') + '>' + u.name + (canFee() ? ' — ' + money(dueOf(u.id)) : '') + '</option>').join('') +
              '</select></label>' +
              '<button class="main-btn" style="width:auto;padding:9px 18px" data-settlemerchant="1">ادفع المستحق كله' + (canFee() ? ' (' + money(pickTotal) + ')' : '') + '</button></div>' +
              '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th>التحصيل استلم</th></tr>' +
              pickList.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + money(x.cod) + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td><td>' + money((x.cod || 0) - (x.fee || 0)) + '</td>' : '') + '<td>' + (x.cash ? 'نعم' : '—') + '</td></tr>').join('') +
              '</table></div>'
            : '<p class="empty">لا توجد مستحقات جاهزة للدفع لأي تاجر الآن.</p>') +
          (db.lastSettle ? '<div class="filters"><span class="chip s-3">آخر تسوية: ' + userName(db.lastSettle.merchantId) + (canFee() ? ' — ' + money(db.lastSettle.total) : '') + ' · ' + db.lastSettle.ts + '</span>' +
            '<button class="mini" data-printsettle="1">إيصال آخر تسوية</button></div>' : '');
      }
      break;
    }
    case 'edits': {
      const pend = pendingEdits();
      const done = (db.edits || []).filter(x => x.status !== 'pending').slice(0, 12);
      const card = e => {
        const x = db.orders.find(v => v.id === e.orderId);
        return '<div class="card"><h3>' + (x ? code(x) : '—') + ' — ' + userName(e.merchantId) + '</h3>' +
          '<p>الحالة الآن: ' + (x ? x.state : 'الشحنة حُذفت') + ' · طلبه ' + e.by + ' في ' + e.ts + '</p>' +
          e.fields.filter(f => canFee() || f.key !== 'fee').map(f => '<div class="editrow"><span>' + f.label + '</span><b>' + editVal(f.from, f.money) + ' ← ' + editVal(f.to, f.money) + '</b></div>').join('') +
          '<div class="row" style="margin-top:10px">' +
          '<button class="mini" data-approve="' + e.id + '">موافقة وتنفيذ</button>' +
          '<button class="mini" data-reject="' + e.id + '">رفض</button>' +
          (x ? '<button class="mini" data-open="' + x.id + '">فتح الشحنة</button>' : '') + '</div></div>';
      };
      h = '<div class="head"><h2>طلبات تعديل التجار</h2><p>بعد خروج الطلب من حالة «مرفوع» يرسل التاجر طلبًا، ويبقى الطلب كما هو حتى يتم البت فيه</p></div>' +
        (pend.length ? pend.map(card).join('') : '<p class="empty">لا توجد طلبات في الانتظار.</p>') +
        '<div class="head" style="margin-top:18px"><h2>آخر القرارات</h2><p>ما تمت الموافقة عليه وما رُفض، ومن قرره ومتى</p></div>' +
        (done.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>الطلب</th><th>القرار</th><th>من قرر</th><th>الوقت</th></tr>' +
          done.map(e => '<tr><td class="mono">MT-' + e.orderId + '</td><td>' + userName(e.merchantId) + '</td>' +
            '<td>' + e.fields.map(editLine).join(' · ') + '</td>' +
            '<td>' + (e.status === 'approved' ? '<span class="chip s-3">تمت الموافقة</span>' : '<span class="chip s-2">رُفض</span>' + (e.reason ? ' — ' + e.reason : '')) + '</td>' +
            '<td>' + (e.decidedBy || '—') + '</td><td class="mono">' + (e.decidedTs || '—') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد قرارات بعد.</p>');
      break;
    }
    case 'new':
      h = '<div class="head"><h2>بوليصة جديدة</h2><p>تُحفظ مرفوعة، وتُنزل إلى المخزن عند استلامها</p></div>' + newForm(false);
      break;
    case 'pick': {
      h = '<div class="head"><h2>طلبات الاستلام</h2><p>يطلب التاجر استلامًا، وأنتم تحوّلونه إلى مندوب</p></div>' +
        (db.pickups.length ? '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>ملاحظة</th><th>الوقت</th><th>الحالة</th><th>المندوب</th><th></th></tr>' +
          db.pickups.map(p => '<tr><td>' + userName(p.merchantId) + '</td><td>' + p.note + '</td><td>' + p.ts + '</td>' +
            '<td>' + (p.status === 'new' ? 'جديد' : p.status === 'assigned' ? 'مع مندوب' : 'تم') + '</td>' +
            '<td>' + (p.courierId ? userName(p.courierId) : '—') + '</td><td>' +
            (p.status === 'new' ? '<select class="sel" data-pc="' + p.id + '">' + db.users.filter(u => u.role === 'courier').map(u => '<option value="' + u.id + '">' + u.name + '</option>').join('') + '</select>' +
              '<button class="mini" data-assign="' + p.id + '">تحويل لمندوب</button>' : '') +
            '</td></tr>').join('') + '</table></div>' : '<p class="empty">لا توجد طلبات استلام.</p>');
      break;
    }
    case 'branch': {
      const list = (me.role === 'manager') ? o : o.filter(x => x.branchId === me.branch || x.moveTo === me.branch);
      h = '<div class="head"><h2>تحويل بين الفروع</h2><p>ينتقل الطلب من فرع إلى فرع، والفرع المستلم هو من يؤكد</p></div>' +
        (me.role === 'manager' ? '<div class="filters"><button class="fbtn" data-addbranch="1">+ إضافة فرع</button></div>' : '') +
        '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>الفرع الحالي</th><th>الحالة</th><th>تحويل لـ</th></tr>' +
        list.map(x => {
          if (x.moveTo) {
            return '<tr><td class="mono">' + code(x) + '</td><td>' + brName(x.branchId) + '</td><td>في الطريق لـ ' + brName(x.moveTo) + '</td>' +
              '<td><button class="mini" data-recv="' + x.id + '">استلم</button></td></tr>';
          }
          return '<tr><td class="mono">' + code(x) + '</td><td>' + brName(x.branchId) + '</td><td>' + x.state + '</td><td>' +
            '<select class="sel" data-br="' + x.id + '">' + db.branches.filter(b => b.id !== x.branchId).map(b => '<option value="' + b.id + '">' + b.name + '</option>').join('') + '</select> ' +
            '<button class="mini" data-move="' + x.id + '">تحويل</button></td></tr>';
        }).join('') + '</table></div>';
      break;
    }
    case 'acc': {
      const ms = {};
      o.forEach(x => {
        if (!ms[x.merchantId]) ms[x.merchantId] = { delivered: 0, cod: 0, fees: 0, paid: 0, due: 0 };
        if (x.state === 'تم التسليم') {
          const net = (x.cod || 0) - (x.fee || 0);
          ms[x.merchantId].delivered++;
          ms[x.merchantId].cod += x.cod || 0;
          ms[x.merchantId].fees += x.fee || 0;
          if (x.paid) ms[x.merchantId].paid += net; else ms[x.merchantId].due += net;
        }
      });
      const aq2 = String(db.aq2 || '').trim().toLowerCase();
      const unpaidAll = o.filter(x => x.state === 'تم التسليم' && !x.paid);
      const unpaid = aq2 ? unpaidAll.filter(x => (code(x) + ' ' + userName(x.merchantId) + ' ' + x.cust.name + ' ' + x.cust.phone).toLowerCase().indexOf(aq2) >= 0) : unpaidAll;
      const unremitted = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
      const cashVisible = me.role === 'manager' || can('cash.confirm');
      // إذا سمحت الشركة بالدفع قبل استلام التحصيل، يصبح المستحق كله متاحًا للدفع
      const remitOn = !!(db.settings && db.settings.requireRemit);
      h = '<div class="head"><h2>الحسابات</h2><p>التحصيل وسعر الشحن ومستحقات التاجر أرقام منفصلة</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>مسلمة</th><th>تحصيل</th>' + (canFee() ? '<th>شحن الشركة</th><th>دُفع للتاجر</th><th>الباقي للتاجر</th>' : '') + '</tr>' +
        Object.keys(ms).map(k => '<tr><td>' + userName(Number(k)) + '</td><td>' + ms[k].delivered + '</td><td>' + money(ms[k].cod) + '</td>' + (canFee() ? '<td>' + money(ms[k].fees) + '</td><td>' + money(ms[k].paid) + '</td><td>' + money(ms[k].due) + '</td>' : '') + '</tr>').join('') + '</table></div>' +
        '<div class="searchbar"><input id="aq2" placeholder="بحث بالبوليصة أو التاجر أو اسم العميل أو الهاتف" value="' + (db.aq2 || '') + '"></div>' +
        '<div class="head" style="margin-top:22px"><h2>مستحقات التاجر — شحنة بشحنة</h2><p>' + (remitOn ? 'يُتاح الدفع بعد استلام الشركة التحصيل من المندوب' : 'الدفع متاح لكل طلب مسلَّم حسب إعدادات الشركة') + '</p></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:12px">' +
        (canFee() ? '<div class="stat"><b>' + money(unpaid.filter(x => x.cash || !remitOn).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0)) + '</b><span>متاح للدفع</span></div>' : '') +
        (cashVisible && canFee() ? '<div class="stat"><b>' + money(unpaid.filter(x => !x.cash && remitOn).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0)) + '</b><span>بانتظار تحصيل المندوب</span></div>' : '') + '</div>' +
        (unpaid.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th></th></tr>' +
          unpaid.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + money(x.cod) + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td><td>' + money((x.cod || 0) - (x.fee || 0)) + '</td>' : '') + '<td>' + ((x.cash || !remitOn) ? (can('payout.pay') ? '<button class="mini" data-pay="' + x.id + '">تم الدفع</button>' : '<span class="chip s-3">جاهز للدفع</span>') : '<span class="chip s-2">بانتظار التحصيل</span>') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مستحقات مفتوحة.</p>') +
        (cashVisible ? '<div class="head" style="margin-top:22px"><h2>تحصيل المندوبين</h2><p>تُحصَّل المبالغ بإقفال عهدة المندوب واستلامها من الموظف ' +
          (can('custody.close') || can('custody.receive') ? '<button class="mini" data-go="cashboard">افتح العهد والتحصيل</button>' : '') + '</p></div>' +
        (unremitted.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>المندوب</th><th>المبلغ</th><th>الحالة</th></tr>' +
          unremitted.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.courierId) + '</td><td>' + money(x.cod) + '</td><td><span class="chip s-2">مع المندوب</span></td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مبالغ مع المندوبين.</p>') : '') +
        (me.role === 'manager' ? '<div class="tablewrap" style="margin-top:10px"><table class="tb"><tr><th>المندوب</th><th>الإجمالي معه</th><th>شحنات</th><th>استُلم منه</th><th></th></tr>' +
        db.users.filter(u => u.role === 'courier').map(u => {
          const list = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم' && !x.cash && !x.holder);
          const done = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم' && x.cash);
          return '<tr><td>' + u.name + '</td><td>' + money(list.reduce((a, x) => a + x.cod, 0)) + '</td><td>' + list.length + '</td><td>' + money(done.reduce((a, x) => a + x.cod, 0)) + '</td>' +
            '<td><button class="mini" data-printcourier="' + u.id + '">كشف</button></td></tr>';
        }).join('') + '</table></div>' : '');
      break;
    }
    case 'report': {
      const today = now().slice(0, 10);
      const from = db.dfrom || today;
      const to = db.dto || today;
      const inR = t => !!t && t >= from && t <= to;
      const single = from === to;
      const dl = single ? 'اليوم' : 'الفترة';
      const created = o.filter(x => inR(dayOf((x.hist[0] || {}).ts)));
      const delivered = o.filter(x => x.state === 'تم التسليم' && inR(dayOf(lastTs(x, 'تم التسليم'))));
      const paidToday = o.filter(x => x.hist.some(h => inR(dayOf(h.ts)) && String(h.text).indexOf('تم دفع مستحقات التاجر') === 0));
      const cashToday = o.filter(x => x.hist.some(h => inR(dayOf(h.ts)) && cashInHit(h.text)));
      const retToday = o.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && inR(dayOf(lastTs(x, 'مرتجع'))));
      const sum = (list, f) => list.reduce((a, x) => a + (f ? f(x) : 0), 0);
      h = '<div class="head"><h2>التقرير اليومي</h2><p>' + (single ? from + ' — أرقام اليوم فقط' : 'من ' + from + ' إلى ' + to) + '</p>' +
        (me.role === 'manager' ? '<p><button class="mini" data-csv="1">تنزيل كل الشحنات CSV</button></p>' : '') + '</div>' +
        '<div class="filters"><label>من <input id="dfrom" type="date" value="' + from + '"></label><label>لـ <input id="dto" type="date" value="' + to + '"></label></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + created.length + '</b><span>بوالص جديدة</span></div>' +
        '<div class="stat"><b>' + delivered.length + '</b><span>تسليمات</span></div>' +
        '<div class="stat"><b>' + money(sum(delivered, x => x.cod)) + '</b><span>التحصيل من المناديب</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(sum(delivered, x => x.fee)) + '</b><span>إجمالي شحن ' + dl + '</span></div>' : '') +
        (me.role === 'manager' ? '<div class="stat"><b>' + cashToday.length + '</b><span>تحصيل تم تأكيده من المندوبين</span></div>' : '') +
        (canFee() ? '<div class="stat"><b>' + money(sum(paidToday, x => (x.cod || 0) - (x.fee || 0))) + '</b><span>دُفع للتجار</span></div>' : '') +
        '<div class="stat"><b>' + retToday.length + '</b><span>مرتجعات</span></div></div>' +
        '<p class="hint">التحصيل من المناديب = إجمالي التحصيل من العملاء على الشحنات المسلَّمة، قبل خصم عمولة المندوب.</p>' +
        (me.role === 'manager' ? '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>تسليمات ' + dl + '</th><th>تحصيل ' + dl + '</th><th>معه الآن</th></tr>' +
        db.users.filter(u => u.role === 'courier').map(u => {
          const dl = delivered.filter(x => x.courierId === u.id);
          const held = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم' && !x.cash && !x.holder);
          return '<tr><td>' + u.name + '</td><td>' + dl.length + '</td><td>' + money(sum(dl, x => x.cod)) + '</td><td>' + money(sum(held, x => x.cod)) + '</td></tr>';
        }).join('') + '</table></div>' : '') +
        '<div class="head" style="margin-top:18px"><h2>بوالص ' + (single ? 'اليوم' : 'الفترة') + '</h2></div>' +
        (created.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>العميل</th><th>تحصيل</th><th>الحالة</th></tr>' +
          created.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + x.cust.name + '</td><td>' + money(x.cod) + '</td><td>' + x.state + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لم تُسجَّل بوليصات اليوم.</p>');
      break;
    }
    case 'own': {
      const st = db.settings || {};
      const openS = ['مرفوع', 'في المخزن', 'قيد التوصيل', 'قيد المرتجع'];
      const open = o.filter(x => openS.indexOf(x.state) >= 0);
      const noCourier = o.filter(x => x.state === 'قيد التوصيل' && !x.courierId);
      const retWait = o.filter(x => x.state === 'قيد المرتجع');
      const retHold = o.filter(x => x.state === 'مرتجع' && !x.toMerchant);
      const slow = o.filter(x => x.state === 'قيد التوصيل' && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 3);
      const dueSum = o.filter(x => x.state === 'تم التسليم' && !x.paid && (!(db.settings && db.settings.requireRemit) || x.cash)).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const held = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
      const heldSum = held.reduce((a, x) => a + (x.cod || 0), 0);
      const stuck = o.filter(x => (x.state === 'مرفوع' || x.state === 'في المخزن') && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 2);
      const couriers = db.users.filter(u => u.role === 'courier');
      const over = couriers.map(u => ({ u: u, sum: held.filter(x => x.courierId === u.id).reduce((a, x) => a + (x.cod || 0), 0) }))
        .filter(r => r.sum > 0 && (r.sum > courierLimit(r.u) || !r.u.on));
      const alerts = alertDefs().map(d => [d.level, d.text, d.go || '', d.goText || 'اعرض', d.need || '', d.goFilter || '']);
      const holderCashSum = holdersWithCustody().reduce((a, hd) => a + cashOf(hd.list), 0);
      const owedSum = couriers.reduce((a, u) => a + courierOwed(u.id), 0);
      const dueByMerchant = db.users.filter(u => u.role === 'merchant').map(u => {
        const d2 = o.filter(x => x.merchantId === u.id && x.state === 'تم التسليم' && !x.paid);
        return { u: u, due: d2.reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0) };
      }).filter(r => r.due > 0);
      h = '<div class="head"><h2>لوحة المالك</h2><p>' + ((st.company) || 'METEORS EXPRESS') + ' — نظرة على الشركة كلها</p></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + open.length + '</b><span>شحنات مفتوحة</span></div>' +
        '<div class="stat"><b>' + money(heldSum) + '</b><span>أموال مع المندوبين</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(dueSum) + '</b><span>مستحقات التجار</span></div>' : '') +
        '<div class="stat"><b>' + o.filter(x => x.state === 'تم التسليم').length + '</b><span>إجمالي المسلّم</span></div>' +
        '<div class="stat"><b>' + couriers.filter(u => u.on).length + '</b><span>مندوبون نشطون</span></div>' +
        '<div class="stat"><b>' + db.users.filter(u => u.role === 'merchant').length + '</b><span>تجار</span></div>' +
        '<div class="stat"><b>' + money(holderCashSum) + '</b><span>عهدة مع الموظفين</span></div>' +
        '<div class="stat"><b>' + money(owedSum) + '</b><span>عمولات مستحقة للمندوبين</span></div></div>' +
        '<div class="searchbar"><input id="qo" placeholder="بحث بالبوليصة أو هاتف العميل أو اسم العميل"><button class="mini" data-gosearch="1">بحث</button></div>' +
        (function () {
          const s2 = ownerStats();
          return '<div class="own-quick">' +
            '<button class="mini" data-go="new">بوليصة جديدة</button>' +
            '<button class="mini" data-go="money">المطابقة المالية</button>' +
            '<button class="mini" data-go="cashboard">العهد والتحصيل</button>' +
            '<button class="mini" data-printowner="1">طباعة تقرير المالك</button></div>' +
            '<div class="head" style="margin-top:14px"><h2>اليوم</h2><p>' + s2.today + ' — أرقام اليوم حتى الآن</p></div>' +
            '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
            '<div class="stat"><b>' + s2.newToday.length + '</b><span>بوالص جديدة</span></div>' +
            '<div class="stat"><b>' + s2.delivToday.length + '</b><span>تسليمات</span></div>' +
            '<div class="stat"><b>' + money(s2.cashToday) + '</b><span>التحصيل من المناديب</span></div>' +
            (canFee() ? '<div class="stat"><b>' + money(s2.profitToday) + '</b><span>ربح الشركة</span></div>' : '') + '</div>' +
            (canFee() ? '<div class="head" style="margin-top:18px"><h2>أرباح الشركة</h2><p>سعر الشحن المحصّل ناقص عمولة المندوب — دون أموال التجار</p></div>' +
            '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
            '<div class="stat"><b>' + money(s2.profitMonth) + '</b><span>ربح الشهر</span></div>' +
            '<div class="stat"><b>' + money(s2.feeMonth) + '</b><span>شحن محصّل الشهر</span></div>' +
            '<div class="stat"><b>' + money(s2.commMonth) + '</b><span>عمولات المندوبين</span></div></div>' : '') +
            '<div class="head" style="margin-top:18px"><h2>أداء المندوبين</h2><p>هذا الشهر: تسليم، إرجاع، محاولات، ومال في يده</p></div>' +
            (s2.perCourier.length ? '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>مسلّم الشهر</th><th>مرتجع</th><th>محاولات</th><th>معه الآن</th><th>عمولته</th></tr>' +
              s2.perCourier.map(c => '<tr><td>' + c.u.name + '</td><td>' + c.delivMonth + '</td><td>' + c.ret + '</td><td>' + c.att + '</td><td>' + money(c.cash) + '</td><td>' + money(c.comm) + '</td></tr>').join('') +
              '</table></div>' : '<p class="empty">لا يوجد مندوبون بعد.</p>') +
            '<div class="head" style="margin-top:18px"><h2>التجار هذا الشهر</h2><p>الأعلى تحصيلاً على الشركة</p></div>' +
            (s2.perMerchant.length ? '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>مسلّم</th><th>تحصيل</th>' + (canFee() ? '<th>شحن الشركة</th>' : '') + '</tr>' +
              s2.perMerchant.map(m2 => '<tr><td>' + m2.u.name + '</td><td>' + m2.n + '</td><td>' + money(m2.cod) + '</td>' + (canFee() ? '<td>' + money(m2.fee) + '</td>' : '') + '</tr>').join('') +
              '</table></div>' : '');
        })() +
        '<div class="head" style="margin-top:6px"><h2>يحتاج قرارًا منك</h2></div>' +
        (alerts.length ? alerts.map(a => '<div class="alert ' + a[0] + '">' + a[1] +
          (a[2] && (!a[4] || can(a[4])) ? ' <button class="mini" data-go="' + a[2] + '"' + (a[5] ? ' data-ff="' + a[5] + '"' : '') + '>' + a[3] + '</button>' : '') + '</div>').join('') : '<p class="empty">لا يوجد ما ينتظر قرارًا.</p>') +
        '<div class="head" style="margin-top:18px"><h2>الفروع</h2><p>كل فرع بشحناته وفلوسه</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>الفرع</th><th>مفتوحة</th><th>مسلّمة</th><th>مبالغ مع مندوبيه</th><th>فريق</th></tr>' +
        db.branches.map(b => {
          const bo = o.filter(x => x.branchId === b.id);
          const bheld = bo.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder).reduce((a, x) => a + (x.cod || 0), 0);
          return '<tr><td>' + b.name + (b.main ? ' <span class="chip s-3">رئيسي</span>' : '') + '</td><td>' + bo.filter(x => openS.indexOf(x.state) >= 0).length + '</td><td>' +
            bo.filter(x => x.state === 'تم التسليم').length + '</td><td>' + money(bheld) + '</td><td>' + db.users.filter(u => u.branch === b.id).length + '</td></tr>';
        }).join('') + '</table></div>' +
        (canFee() ? '<div class="head" style="margin-top:18px"><h2>مستحقات التجار</h2></div>' +
        (dueByMerchant.length ? '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>الباقي له</th><th></th></tr>' +
          dueByMerchant.map(r => '<tr><td>' + r.u.name + '</td><td>' + money(r.due) + '</td><td><button class="mini" data-printstmt="' + r.u.id + '">كشف</button></td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مستحقات مفتوحة.</p>') : '');
      break;
    }
    case 'maccounts': {
      const ms = db.users.filter(u => u.role === 'merchant');
      h = '<div class="head"><h2>حسابات التجار</h2><p>القائمة، الشروط، والحساب المفتوح لكل تاجر</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>مندوب المبيعات</th><th>القائمة</th><th>شروط الدفع</th><th>شحنات</th><th>مسلّم</th>' + (canFee() ? '<th>الباقي له</th>' : '') + '<th></th></tr>' +
        ms.map(u => {
          const mo = o.filter(x => x.merchantId === u.id);
          const done = mo.filter(x => x.state === 'تم التسليم');
          const due = done.filter(x => !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
          return '<tr><td>' + u.name + (u.on ? '' : ' <span class="chip s-2">موقوف</span>') + '</td>' +
            '<td><select class="sel" data-salespick="' + u.id + '"><option value="0">بدون مندوب</option>' +
            salesPeople().map(s => '<option value="' + s.id + '"' + (u.salesId === s.id ? ' selected' : '') + '>' + s.name + '</option>').join('') +
            '</select><button class="mini" data-msales="' + u.id + '">حفظ</button></td>' +
            '<td><select class="sel" data-mlist="' + u.id + '"><option value="0">بدون قائمة</option>' +
            (db.priceLists || []).map(l => '<option value="' + l.id + '"' + (u.priceList === l.id ? ' selected' : '') + '>' + l.name + '</option>').join('') + '</select></td>' +
            '<td><input class="sel" name="terms' + u.id + '" value="' + (u.terms || '') + '" placeholder="مثلاً: كل أسبوع"><button class="mini" data-saveterms="' + u.id + '">حفظ الشروط</button></td>' +
            '<td>' + mo.length + '</td><td>' + done.length + '</td>' + (canFee() ? '<td>' + money(due) + '</td>' : '') +
            '<td><button class="mini" data-assignlist="' + u.id + '">حفظ القائمة</button>' +
            '<button class="mini" data-printstmt="' + u.id + '">كشف</button>' +
            (canLock(u) ? '<button class="mini" data-lock="' + u.id + '">' + (u.on ? 'إيقاف' : 'تفعيل') + '</button>' : '') + '</td></tr>';
        }).join('') + '</table></div>' +
        (salesPeople().length ? '<div class="head" style="margin-top:20px"><h2>مندوبين المبيعات</h2><p>تُحسب عمولة المندوب من إيراد الشحن على الطلبات المسلَّمة</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>تجار</th><th>العمولة</th><th>عمولته المستحقة</th></tr>' +
          salesPeople().map(s => {
            const sm = db.users.filter(u => u.role === 'merchant' && u.salesId === s.id);
            const so = o.filter(x => sm.some(m => m.id === x.merchantId));
            const cfg = commCfg(s);
            const due = cfg.mode === 'percent'
              ? Math.round(so.filter(x => x.state === 'تم التسليم').reduce((a, x) => a + (x.fee || 0), 0) * (Number(cfg.value) || 0) / 100)
              : (Number(cfg.value) || 0) * so.filter(x => x.state === 'تم التسليم').length;
            return '<tr><td>' + s.name + '</td><td class="mono">' + sm.length + '</td>' +
              '<td><select class="sel" data-cmode="' + s.id + '"><option value="fixed"' + (cfg.mode === 'fixed' ? ' selected' : '') + '>مبلغ ثابت</option><option value="percent"' + (cfg.mode === 'percent' ? ' selected' : '') + '>نسبة %</option></select>' +
              '<input class="sel" data-cval="' + s.id + '" type="number" min="0" value="' + (Number(cfg.value) || 0) + '"><button class="mini" data-savecomm="' + s.id + '">حفظ</button></td>' +
              '<td class="mono">' + money(due) + '</td></tr>';
          }).join('') + '</table></div>' : '') +
        '<div class="head" style="margin-top:20px"><h2>إضافة تاجر</h2><p>كلمة المرور الافتراضية 1234</p></div>' +
        '<form class="form" id="mf">' +
        '<label>اسم التاجر<input name="mname" required></label>' +
        '<label>الهاتف<input name="mphone" inputmode="tel" required></label>' +
        '<label>المحافظة<select name="mgov">' + GOVS.map(g => '<option>' + g + '</option>').join('') + '</select></label>' +
        '<label class="wide">العنوان<input name="maddr" required></label>' +
        '<label>قائمة الأسعار<select name="mlist"><option value="0">بدون قائمة</option>' + (db.priceLists || []).map(l => '<option value="' + l.id + '">' + l.name + '</option>').join('') + '</select></label>' +
        '<button class="main-btn" type="submit">إضافة تاجر</button></form>';
      break;
    }
    case 'caccounts': {
      const cs = db.users.filter(u => u.role === 'courier');
      const st = db.settings || {};
      h = '<div class="head"><h2>حسابات المندوبين</h2><p>الأموال الموجودة مع كل مندوب وحد التحصيل</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>الفرع</th><th>الحالة</th><th>معه الآن</th><th>استُلم منه</th>' + (me.role === 'manager' ? '<th>العمولة</th><th>مستحق له</th>' : '') + '<th></th></tr>' +
        cs.map(u => {
          const mine = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم');
          const held = mine.filter(x => !x.cash).reduce((a, x) => a + (x.cod || 0), 0);
          const done = mine.filter(x => x.cash).reduce((a, x) => a + (x.cod || 0), 0);
          const over = held > courierLimit(u);
          return '<tr><td>' + u.name + '</td><td>' + (u.branch ? brName(u.branch) : '—') + '</td><td>' + (u.on ? 'نشط' : 'موقوف') + '</td>' +
            '<td' + (over ? ' class="bad"' : '') + '>' + money(held) + '</td>' +
            '<td>' + money(done) + '</td>' +
            (me.role === 'manager' ? '<td><select class="sel" data-cmode="' + u.id + '"><option value="fixed"' + (commCfg(u).mode === 'fixed' ? ' selected' : '') + '>مبلغ ثابت</option><option value="percent"' + (commCfg(u).mode === 'percent' ? ' selected' : '') + '>نسبة %</option></select>' +
              '<input class="sel" data-cval="' + u.id + '" type="number" min="0" value="' + (Number(commCfg(u).value) || 0) + '"><button class="mini" data-savecomm="' + u.id + '">حفظ</button></td>' +
              '<td' + (courierOwed(u.id) > 0 ? ' class="bad"' : '') + '>' + money(courierOwed(u.id)) + '</td>' : '') +
            '<td><button class="mini" data-printcourier="' + u.id + '">كشف</button>' + (canLock(u) ? '<button class="mini" data-lock="' + u.id + '">' + (u.on ? 'إيقاف' : 'تفعيل') + '</button>' : '') + '</td></tr>';
        }).join('') + '</table></div>' +
        '<div class="head" style="margin-top:20px"><h2>إضافة مندوب</h2></div>' +
        '<form class="form" id="cf">' +
        '<label>اسم المندوب<input name="cname2" required></label>' +
        '<label>الهاتف<input name="cphone2" inputmode="tel" required></label>' +
        '<label>الفرع<select name="cbranch">' + db.branches.map(b => '<option value="' + b.id + '">' + b.name + '</option>').join('') + '</select></label>' +
        '<button class="main-btn" type="submit">إضافة مندوب</button></form>';
      break;
    }
    case 'cashboard': {
      const cs = db.users.filter(u => u.role === 'courier');
      const holders = holdersWithCustody(o);
      const courierCash = cs.reduce((a, u) => a + cashOf(courierOpen(u.id)), 0);
      const holderCash = holders.reduce((a, h) => a + cashOf(h.list), 0);
      const overCount = cs.filter(u => cashOf(courierOpen(u.id)) > courierMax(u)).length;
      const log = (db.custodies || []).filter(c => !branchScoped() || c.to === me.id ||
        ((db.users.find(u => u.id === c.from) || {}).branch === me.branch)).slice(0, 12);
      const mineList = db.orders.filter(x => x.holder === me.id);
      h = '<div class="head"><h2>العهد والتحصيل</h2><p>من يحمل ماذا الآن، ومن حان وقت إقفال عهدته</p></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + money(courierCash) + '</b><span>عهدة مع المندوبين</span></div>' +
        '<div class="stat"><b>' + money(holderCash) + '</b><span>عهدة مع الموظفين</span></div>' +
        (me.role === 'manager' ? '<div class="stat"><b>' + overCount + '</b><span>مندوبين فوق الحد الأعلى</span></div>' : '') + '</div>' +
        (mineList.length ? '<div class="alert info">لديك الآن عهدة: ' + cnt(mineList.length, 'شحنة', 'شحنتين', 'شحنات') + '، ' + money(cashOf(mineList)) + '. سلّمها للمدير أو المحاسب حتى تخرج من عهدتك.</div>' : '') +
        '<div class="head" style="margin-top:6px"><h2>عهدة المندوبين</h2><p>ما زال في عهدتهم' + (me.role === 'manager' ? '، والحد الأعلى لكل واحد' : '') + '</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>عمل مفتوح</th><th>تحصيل</th><th>عمولة</th><th>صافي للشركة</th><th>مرتجعات</th>' + (me.role === 'manager' ? '<th>الحد الأعلى</th>' : '') + '<th></th></tr>' +
        cs.map(u => {
          const list = courierOpen(u.id);
          const sum = cashOf(list);
          const over = sum > courierMax(u);
          const cm = commOf(list, u);
          return '<tr><td>' + u.name + (u.on ? '' : ' <span class="chip s-2">موقوف</span>') + '</td>' +
            '<td>' + list.length + '</td>' +
            '<td' + (over ? ' class="bad"' : '') + '>' + money(sum) + (over ? ' ▲' : '') + '</td>' +
            '<td>' + money(cm) + '</td><td>' + money(sum - cm) + '</td>' +
            '<td>' + retsOf(list).length + '</td>' +
            (me.role === 'manager' ? '<td><input class="sel" name="cmax' + u.id + '" type="number" min="0" value="' + courierMax(u) + '"><button class="mini" data-savelimit="' + u.id + '">حفظ</button></td>' : '') +
            '<td>' + (list.length ? '<select class="sel" data-taken="' + u.id + '"><option value="1">المندوب استلم عمولته</option><option value="0">لم يستلمها بعد</option></select><button class="mini" data-closecustody="' + u.id + '">إقفال العهدة عليّ</button>' : '<span class="chip s-3">لا توجد عهدة</span>') +
            '<button class="mini" data-printcourier="' + u.id + '">كشف</button></td></tr>';
        }).join('') + '</table></div>' +
        (cs.some(u => courierOwed(u.id) > 0) ? '<div class="head" style="margin-top:18px"><h2>عمولات مستحقة للمندوبين</h2><p>عمولة خُصمت من التحصيل ولم تُصرف بعد</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>مستحق له</th><th></th></tr>' +
          cs.filter(u => courierOwed(u.id) > 0).map(u => '<tr><td>' + u.name + '</td><td>' + money(courierOwed(u.id)) + '</td><td>' +
            (can('comm.pay') ? '<button class="mini" data-settlecomm="' + u.id + '">صرف العمولة</button>' : '') + '</td></tr>').join('') + '</table></div>' : '') +
        '<div class="head" style="margin-top:18px"><h2>عهدة الموظفين</h2><p>الأموال والمرتجعات المحوّلة من المندوبين حتى تحصيلها</p></div>' +
        (holders.length ? '<div class="tablewrap"><table class="tb"><tr><th>الموظف</th><th>شحنات</th><th>مبالغ</th><th>مرتجعات</th><th>آخر تحويل</th><th></th></tr>' +
          holders.map(hd => '<tr><td>' + hd.u.name + '</td><td>' + hd.list.length + '</td><td>' + money(cashOf(hd.list)) + '</td><td>' + retsOf(hd.list).length + '</td>' +
            '<td class="mono">' + ((hd.list[0] || {}).custodyTs || '—') + '</td>' +
            '<td>' + (can('custody.receive') ? '<button class="mini" data-receivecustody="' + hd.id + '">استلمت العهدة</button>' : '<span class="chip s-2">بانتظار الاستلام</span>') +
            '<button class="mini" data-printcustody="' + hd.id + '">كشف</button></td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد عهد مع الموظفين.</p>') +
        '<div class="head" style="margin-top:18px"><h2>سجل تحويل العهد</h2><p>من سلّم لمن، ومتى</p></div>' +
        (log.length ? '<div class="tablewrap"><table class="tb"><tr><th>الوقت</th><th>من</th><th>لـ</th><th>شحنات</th><th>مبالغ</th><th>من نفّذها</th></tr>' +
          log.map(c => '<tr><td class="mono">' + c.ts + '</td><td>' + userName(c.from) + '</td><td>' + (c.to === me.id ? me.name : userName(c.to)) + '</td><td>' + c.orders + '</td><td>' + money(c.cash) + '</td><td>' + c.by + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد تحويلات عهد بعد.</p>');
      break;
    }
    case 'settings': {
      const st = db.settings || {};
      const canLists = me.role === 'manager';
      const usedAtt = v => o.filter(x => (x.attempts || []).some(a => a.reason === v)).length;
      const usedRet = v => o.filter(x => x.reason === v).length;
      const listBox = (title, sub, kind, arr, used) => '<div class="head" style="margin-top:20px"><h2>' + title + '</h2><p>' + sub + '</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>السبب</th><th>سُجّل في</th>' + (canLists ? '<th></th>' : '') + '</tr>' +
        arr.map((v, i) => '<tr><td>' + v + '</td><td class="mono">' + (used(v) ? cnt(used(v), 'طلب', 'طلبان', 'طلبات') : '—') + '</td>' +
          (canLists ? '<td><button class="mini" data-del' + kind + '="' + i + '">حذف</button></td>' : '') + '</tr>').join('') +
        '</table></div>' +
        (canLists
          ? '<div class="searchbar" style="margin-top:8px"><input id="new' + kind + '" placeholder="سبب جديد"><button class="mini" data-add' + kind + '="1">+ إضافة سبب</button></div>' +
            '<p class="hint">إذا حذفت سببًا فلن تتغير الطلبات القديمة المسجلة به، وسيظل ظاهرًا في كشوفها.</p>'
          : '<p class="hint">التعديل للمدير فقط. أنت تستخدم القائمة كما هي.</p>');
      h = '<div class="head"><h2>إعدادات الشركة</h2><p>الإعدادات التي تتحكم في عمل النظام بالكامل</p></div>' +
        '<form class="form" id="sf">' +
        '<label>اسم الشركة<input name="company" value="' + (st.company || '') + '" required></label>' +
        '<label>ترقيم البوالص يبدأ من<input name="numStart" type="number" min="1" value="' + (st.numStart || 1) + '"></label>' +
        '<label>رمز العملة<input name="currency" value="' + (st.currency || 'ج.م') + '" required></label>' +
        '<label>أقصى عدد محاولات تسليم<input name="maxAttempts" type="number" min="1" max="9" value="' + (st.maxAttempts || 3) + '" required></label>' +
        '<label>حد التحصيل للمندوب<input name="cashLimit" type="number" min="0" value="' + (st.cashLimit || 3000) + '" required></label>' +
        '<label class="chk"><input type="checkbox" name="requireRemit"' + (st.requireRemit ? ' checked' : '') + '> ممنوع دفع مستحقات التاجر قبل استلام التحصيل من المندوب</label>' +
        '<label class="chk"><input type="checkbox" name="branchScope"' + (st.branchScope ? ' checked' : '') + '> الموظف يرى شحنات فرعه فقط</label>' +
        '<p class="hint wide">إذا بلغ المندوب الحد الأقصى للمحاولات فلن يستطيع تسجيل محاولة أخرى، وعليه إرجاع الشحنة أو انتظار قرار المكتب.</p>' +
        '<button class="main-btn" type="submit">حفظ الإعدادات</button></form>' +
        '<div class="head" style="margin-top:26px"><h2>قوائم التشغيل</h2><p>أسباب محاولات التسليم وأسباب الإرجاع التي يختار منها المندوب. التعديل للمدير فقط، والبقية تطّلع عليها.</p></div>' +
        listBox('أسباب محاولات التسليم', 'تظهر للمندوب عند تسجيل محاولة', 'att', attReasons(), usedAtt) +
        listBox('أسباب المرتجع', 'تظهر للمندوب عند إرجاع شحنة', 'ret', retReasons(), usedRet);
      break;
    }
    case 'brs': {
      h = '<div class="head"><h2>الفروع</h2><p>الفروع التي تُوزَّع عليها الشحنات والأموال</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>الفرع</th><th>الشحنات</th><th>الفريق</th><th></th></tr>' +
        db.branches.map(b => '<tr><td>' + b.name + (b.main ? ' <span class="chip s-3">رئيسي</span>' : '') + '</td><td>' + o.filter(x => x.branchId === b.id).length + '</td><td>' +
          db.users.filter(u => u.branch === b.id).map(u => u.name).join(' · ') + '</td><td>' +
          '<button class="mini" data-renbranch="' + b.id + '">تغيير الاسم</button>' +
          (b.main ? '' : '<button class="mini" data-mainbranch="' + b.id + '">اجعله رئيسيًا</button>') + '</td></tr>').join('') + '</table></div>' +
        '<form class="form" id="bf" style="margin-top:16px"><label>فرع جديد<input name="bname" required></label>' +
        '<button class="main-btn" type="submit">إضافة فرع</button></form>';
      break;
    }
    case 'prices': {
      if (!canFee()) { h = '<div class="head"><h2>قوائم الأسعار</h2></div><p class="empty">لا تملك صلاحية رؤية أسعار الشحن. اطلبها من مالك الحساب.</p>'; break; }
      const lists = db.priceLists || [];
      const sel = (lists.some(l => l.id === db.priceEdit) ? db.priceEdit : (lists[0] && lists[0].id)) || 0;
      const cur = lists.find(l => l.id === sel);
      h = '<div class="head"><h2>قوائم الأسعار</h2><p>يُربط كل تاجر بقائمة، ويُحدَّد سعر الشحن منها حسب محافظة العميل</p></div>' +
        '<div class="filters"><input id="listName" placeholder="اسم القائمة الجديدة"><button class="mini" data-newlist="1">+ إضافة قائمة</button></div>' +
        (lists.length ? '<div class="filters">' + lists.map(l => '<button class="fbtn ' + (l.id === sel ? 'on' : '') + '" data-picklist="' + l.id + '">' + (l.id === sel ? '✓ ' : '') + l.name + '</button>').join('') + '</div>' +
          (cur ? '<div class="head" style="margin-top:14px"><h2>' + cur.name + '</h2><p>سعر الشحن لكل محافظة، اترك الخانة فارغة إذا كانت المحافظة غير مغطاة</p></div>' +
            '<div class="form">' + GOVS.map(g =>
              '<label>' + g + '<input name="' + g + '" type="number" min="0" value="' + ((cur.govs && cur.govs[g]) || '') + '"></label>').join('') +
            '<button class="main-btn" data-saverates="' + cur.id + '">حفظ الأسعار</button>' +
            '<button class="mini" data-dellist="' + cur.id + '">حذف القائمة</button></div>' : '') +
          '<div class="head" style="margin-top:18px"><h2>ربط التجار بالقوائم</h2></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>القائمة</th><th></th></tr>' +
          db.users.filter(u => u.role === 'merchant').map(u => '<tr><td>' + u.name + '</td><td><select class="sel" data-mlist="' + u.id + '">' +
            '<option value="0">بدون قائمة</option>' + lists.map(l => '<option value="' + l.id + '"' + (u.priceList === l.id ? ' selected' : '') + '>' + l.name + '</option>').join('') + '</select></td>' +
            '<td><button class="mini" data-assignlist="' + u.id + '">حفظ</button></td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد قوائم أسعار بعد. أضف قائمة وابدأ تسعير المحافظات.</p>');
      break;
    }
    case 'users': {
      const pu = db.permUser && db.users.find(u => u.id === db.permUser);
      const vusers = me.role === 'manager' ? db.users : db.users.filter(u => u.createdBy === me.id);
      h = '<div class="head"><h2>المستخدمين والصلاحيات</h2><p>من يدخل، وماذا يعمل، وعلى أي فرع</p></div>' +
        '<div class="head" style="margin-top:22px"><h2>إضافة مستخدم</h2><p>' + (FB_ONLINE ? 'البريد الإلكتروني وكلمة المرور يُستخدمان من أول يوم' : 'كلمة المرور الافتراضية 1234') + '</p></div>' +
        '<form class="form" id="uf">' +
        '<label>الاسم<input name="uname" required></label>' +
        (FB_ONLINE ? '<label>البريد الإلكتروني (اختياري)<input name="uemail" type="email" dir="ltr"></label>' : '') +
        '<label>الهاتف<input name="uphone" type="text" dir="ltr" placeholder="01xxxxxxxxx"></label>' +
        '<label>اسم المستخدم<input name="uusername" type="text" dir="ltr" placeholder="مثال: nour"></label>' +
        (FB_ONLINE ?
          '<label>كلمة المرور<input name="upass" type="text" dir="ltr" minlength="6" required placeholder="٦ حروف على الأقل"></label>' +
          '<label>رقم سجل موجود (عند إعادة إنشاء حساب لتاجر نشط)<input name="urecid" type="number" min="0" placeholder="اتركه فارغًا لحساب جديد"></label>' : '') +
        '<label>الدور<select name="urole">' + (FB_ONLINE
          ? Object.keys(FB_ROLE_LABEL).filter(r => addableRoles().indexOf(FB_APP_ROLE[r] || 'staff') >= 0).map(r => '<option value="' + r + '"' + (r === 'warehouse' ? ' selected' : '') + '>' + FB_ROLE_LABEL[r] + '</option>').join('')
          : Object.keys(ROLE).filter(r => addableRoles().indexOf(r) >= 0).map(r => '<option value="' + r + '"' + (r === 'staff' ? ' selected' : '') + '>' + ROLE[r] + '</option>').join('')) + '</select></label>' +
        '<label>الفرع<select name="ubranch">' + db.branches.map(b => '<option value="' + b.id + '">' + b.name + '</option>').join('') + '</select></label>' +
        ((FB_ONLINE || me.role !== 'manager')
          ? '<div class="permgroup"><h4>الصلاحيات (ما لم يُحدَّد لا يُسمح به)</h4>' +
            PERMS.concat(CPERMS).concat(MPERMS.filter(p => !PERMS.some(q => q[0] === p[0]) && !CPERMS.some(q => q[0] === p[0])))
              .filter(p => me.role === 'manager' || grantablePerms().indexOf(p[0]) >= 0).map(p =>
              '<label class="chk"><input type="checkbox" name="perm:' + p[0] + '"> ' + p[1] + '</label>').join('') + '</div>' +
            (FB_ONLINE ? '<label class="chk"><input type="checkbox" name="uon" checked> الحساب نشط</label>' : '')
          : '') +
        '<button class="main-btn" type="submit">إضافة</button></form>' +
        '<div id="permsBox">' + (pu && me.role === 'manager' && !isOwnerUser(pu) && (pu.role === 'staff' || pu.role === 'merchant' || pu.role === 'cs' || pu.role === 'sales' || pu.role === 'courier' || pu.role === 'manager') ? permsForm(pu) : '') + '</div>' +
        (db.resetFor && FB_ONLINE ? (function () {
          const ru = db.users.find(v => v.id === Number(db.resetFor));
          if (!ru) return '';
          if (ru.emailInternal) {
            return '<div class="alert warn" style="margin-top:10px">' + ru.name + ' مسجل بدون بريد إلكتروني حقيقي، لذلك لا يمكن إرسال رابط إعادة تعيين له. '
              + 'يمكنه تغيير كلمة المرور من شاشة «كلمة المرور» وهو داخل، أو احذف الحساب وأنشئه من جديد بنفس رقم السجل ' + ru.id + '. '
              + '<button class="mini" data-resetcancel="1">تمام</button></div>';
          }
          return '<form class="form" id="rpw" style="margin-top:10px"><input type="hidden" name="uid" value="' + ru.id + '">' +
            '<label class="wide">البريد الإلكتروني: ' + ru.name + '<input name="remail" type="email" dir="ltr" value="' + (ru.email || '') + '" required></label>' +
            '<p class="hint wide">سيُرسل إليه رابط يعيّن به كلمة مرور جديدة. كلمة المرور لا تظهر لك.</p>' +
            '<button class="main-btn" type="submit">أرسل رابط إعادة التعيين</button>' +
            '<button class="mini" type="button" data-resetcancel="1" style="width:auto;justify-self:start">إلغاء</button></form>';
        })() : '') +
        '<div class="head" style="margin-top:26px"><h2>المستخدمين الموجودين</h2><p>كل حساب في الشركة: دوره وفرعه وحالته وصلاحياته</p></div>' +
        (vusers.length ? '<div class="tablewrap"><table class="tb"><tr><th>' + (FB_ONLINE ? 'الاسم التجاري / الاسم' : 'الاسم') + '</th>' + (FB_ONLINE ? '<th>بريد الدخول</th>' : '') + '<th>الدور</th><th>الفرع</th><th>الحالة</th><th>الصلاحيات</th><th></th></tr>' +
        vusers.map(u => '<tr><td>' + (mayTouchUser(u)
            ? '<input class="sel" name="uname' + u.id + '" value="' + u.name + '"><button class="mini" data-rename="' + u.id + '">حفظ</button>'
            : '<b>' + u.name + '</b>') + (u.id === me.id ? ' <span class="chip s-3">أنت</span>' : '') + '</td>' +
          (FB_ONLINE ? '<td class="mono" dir="ltr">' + (u.email || '—') + (u.emailInternal ? ' <span class="chip s-2">داخلي</span>' : '') +
            (u.username ? '<br>@' + u.username : '') + (u.phone ? '<br>' + u.phone : '') + '</td>' : '') +
          '<td>' + (FB_ONLINE && u.fbRole && u.fbRole !== 'owner' && mayTouchUser(u)
            ? '<select class="sel" data-rolesel="' + u.id + '">' + Object.keys(FB_ROLE_LABEL).filter(r => r === u.fbRole || mayAddRole(FB_APP_ROLE[r] || 'staff')).map(r =>
                '<option value="' + r + '"' + (r === u.fbRole ? ' selected' : '') + '>' + FB_ROLE_LABEL[r] + '</option>').join('') + '</select>' +
              '<button class="mini" data-rolepick="' + u.id + '">حفظ</button>'
            : (u.fbRole && FB_ROLE_LABEL[u.fbRole] ? FB_ROLE_LABEL[u.fbRole] : ROLE[u.role])) + '</td>' +
          '<td>' + (u.branch ? brName(u.branch) : '—') + '</td><td>' + (u.on ? 'نشط' : 'موقوف') + '</td>' +
          '<td>' + (u.role === 'manager' ? 'كل الصلاحيات' + ((me.role === 'manager' && mayTouchUser(u) && !isOwnerUser(u)) ? ' <button class="mini" data-perms="' + u.id + '">تعديل</button>' : '')
            : permsOf(u).length + ' من ' + permsListFor(u).length + ((me.role === 'manager' && mayTouchUser(u)) ? ' <button class="mini" data-perms="' + u.id + '">تعديل</button>' : '')) +
            ((u.addRoles || []).length && can('users.add') ? ' <span class="chip s-3">ينشئ: ' + u.addRoles.map(r => ROLE[r] || r).join('، ') + '</span>' : '') + '</td>' +
          '<td>' + (mayTouchUser(u)
            ? (canLock(u) ? '<button class="mini" data-lock="' + u.id + '">' + (u.on ? 'إيقاف' : 'تفعيل') + '</button>' : '') +
              (FB_ONLINE
                ? '<button class="mini" data-resetpw="' + u.id + '">إعادة تعيين كلمة المرور</button>'
                : (iAmOwner() && u.id !== me.id && u.role !== 'manager' ? '<button class="mini" data-deluser="' + u.id + '">حذف</button>' : ''))
            : '') + '</td></tr>').join('') + '</table></div>' : '<p class="empty">لم تُضِف أي مستخدم بعد.</p>');
      break;
    }
    case 'pass': {
      h = '<div class="head"><h2>كلمة المرور</h2><p>غيّر كلمة مرور حسابك — اكتب كلمة المرور الحالية</p></div>' +
        (FB_ONLINE
          ? '<form class="form" id="pwf">' +
            '<label>كلمة المرور الحالية<input name="pwold" type="password" dir="ltr" autocomplete="current-password" required></label>' +
            '<label>كلمة المرور الجديدة<input name="pwnew" type="password" dir="ltr" autocomplete="new-password" minlength="6" required></label>' +
            '<label>تأكيد كلمة المرور الجديدة<input name="pwnew2" type="password" dir="ltr" autocomplete="new-password" minlength="6" required></label>' +
            '<p class="hint wide">كلمة المرور لا تُخزَّن داخل التطبيق، بل تحتفظ بها خدمة Firebase.</p>' +
            '<button class="main-btn" type="submit">تغيير كلمة المرور</button></form>'
          : '<p class="empty">تغيير كلمة المرور متاح في النسخة المتصلة فقط.</p>');
      break;
    }
    case 'notifs': {
      const onlyUnread = db.nfilter === 'unread';
      const list = myNotifs().filter(n => !onlyUnread || !n.read);
      h = '<div class="head"><h2>الإشعارات</h2><p>' + myNotifs().filter(n => !n.read).length + ' غير مقروء من ' + myNotifs().length + '</p>' +
        '<p><button class="mini" data-nreadall="1">تحديد الكل كمقروء</button> ' +
        '<button class="fbtn ' + (onlyUnread ? 'on' : '') + '" data-nfilter="' + (onlyUnread ? 'all' : 'unread') + '">' + (onlyUnread ? 'اعرض الكل' : 'غير المقروء فقط') + '</button></p></div>' +
        (list.length ? list.map(n => '<div class="notif ' + (n.read ? '' : 'new') + ' ' + (n.level || '') + '"><b>' + maskFeeText(n.text) + '</b><span>' + n.ts + '</span>' +
          (n.read ? '' : '<button class="mini" data-nread="' + n.id + '">تم</button>') + '</div>').join('')
          : '<p class="empty">لا توجد إشعارات.</p>');
      break;
    }
    case 'audit': {
      const aq = String(db.aq || '').trim();
      const rows = (db.audit || []).filter(a => !aq || (a.text + ' ' + a.by + ' ' + a.role).indexOf(aq) >= 0).slice(0, 150);
      h = '<div class="head"><h2>سجل الحركة</h2><p>كل تغيير مهم: من نفّذه، وبماذا، ومتى</p></div>' +
        '<div class="searchbar"><input id="aq" placeholder="بحث في السجل بالاسم أو الحركة" value="' + (db.aq || '') + '"></div>' +
        (rows.length ? '<div class="tablewrap"><table class="tb"><tr><th>الوقت</th><th>من نفّذه</th><th>الدور</th><th>الحركة</th></tr>' +
          rows.map(a => '<tr><td class="mono">' + a.ts + '</td><td>' + a.by + '</td><td>' + (a.role || '') + '</td><td>' + maskFeeText(a.text) + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد حركة مسجلة بعد.</p>');
      break;
    }
    case 'mdash': {
      const all = o.filter(x => x.merchantId === me.id);
      const mf = db.mfilter || 'الكل';
      const mq = String(db.mq || '').trim().toLowerCase();
      let mine = all.filter(x => mf === 'الكل' || x.state === mf);
      if (mq) mine = mine.filter(x => codeHit(x, mq) || (x.cust.name + ' ' + x.cust.phone + ' ' + addrFull(x.cust)).toLowerCase().indexOf(mq) >= 0);
      searchQ = mq;
      const doneAll = all.filter(x => x.state === 'تم التسليم');
      const net = doneAll.reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const due = doneAll.filter(x => !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const notIn = all.filter(x => x.state === 'مرفوع');
      const attn = all.filter(x => attUsed(x) > 0 && x.state === 'قيد التوصيل');
      const back = all.filter(x => x.state === 'قيد المرتجع');
      const pend = all.filter(x => pendingEdit(x.id));
      const notes = [];
      if (pend.length) notes.push(['info', cnt(pend.length, 'طلب تعديل', 'طلبين تعديل', 'طلبات تعديل') + ' بانتظار موافقة الشركة', '']);
      if (notIn.length) notes.push(['info', cnt(notIn.length, 'طلب', 'طلبان', 'طلبات') + ' ما زال مرفوعًا ولم تستلمه الشركة', '<button class="mini" data-mf="مرفوع">اعرض</button>']);
      if (attn.length) notes.push(['warn', cnt(attn.length, 'طلب', 'طلبان', 'طلبات') + ' عليها محاولات تسليم ولم تُسلَّم بعد', '<button class="mini" data-mf="قيد التوصيل">اعرض</button>']);
      if (back.length) notes.push(['info', cnt(back.length, 'مرتجع', 'مرتجعين', 'مرتجعات') + ' في الطريق إليك', '<button class="mini" data-mf="قيد المرتجع">اعرض</button>']);
      if (due > 0 && canFee()) notes.push(['info', 'الباقي لك عند الشركة ' + money(due), '<button class="mini" data-go="macc">الحسابات</button>']);
      h = '<div class="head"><h2>شحناتي</h2><p>' + all.length + ' شحنة عند الشركة' + (canFee() ? ' · صافي المسلّم ' + money(net) + ' · الباقي لك ' + money(due) : '') + '</p>' +
        (can('report.view') ? '<p><button class="mini" data-mycsv="1">تنزيل شحناتي CSV</button></p>' : '') + '</div>' +
        '<div class="searchbar"><input id="mq" placeholder="بحث بالبوليصة أو اسم العميل أو الهاتف" value="' + (db.mq || '') + '"></div>' +
        '<div class="filters">' + ['الكل'].concat(STATES).map(x =>
          '<button class="fbtn ' + (x === mf ? 'on' : '') + '" data-mf="' + x + '">' + x + '</button>').join('') + '</div>' +
        '<div class="head" style="margin-top:6px"><h2>يحتاج منك</h2><p>أمور تحتاج مراجعتك قبل المتابعة</p></div>' +
        (notes.length ? notes.map(n => '<div class="alert ' + n[0] + '">' + n[1] + ' ' + n[2] + '</div>').join('')
          : '<p class="empty">لا يوجد ما ينتظرك.</p>') +
        tableMine(mine);
      break;
    }
    case 'mnew':
      h = '<div class="head"><h2>شحنة جديدة</h2><p>يُسجَّل الطلب باسمك: ' + me.name + ' — بياناتك محفوظة، اكتب بيانات العميل فقط</p></div>' + newForm(true);
      break;
    case 'mpick': {
      const mine = db.pickups.filter(p => p.merchantId === me.id);
      h = '<div class="head"><h2>طلب استلام</h2><p>سنرسل مندوبًا للاستلام منك</p></div>' +
        '<form class="form" id="pf"><label class="wide">ملاحظة (عدد الشحنات أو العنوان)<input name="note" required></label>' +
        '<button class="main-btn" type="submit">اطلب استلامًا</button></form>' +
        (mine.length ? '<div class="tablewrap" style="margin-top:14px"><table class="tb"><tr><th>ملاحظة</th><th>الوقت</th><th>الحالة</th></tr>' +
          mine.map(p => '<tr><td>' + p.note + '</td><td>' + p.ts + '</td><td>' + (p.status === 'new' ? 'بانتظار الموافقة' : p.status === 'assigned' ? 'مع مندوب' : 'تم') + '</td></tr>').join('') + '</table></div>' : '');
      break;
    }
    case 'mprices': {
      if (!canFee()) { h = '<div class="head"><h2>أسعار الشحن</h2></div><p class="empty">أسعار الشحن غير ظاهرة في حسابك. كشف الحساب الكامل يرسله لك المالك عند الدفع.</p>'; break; }
      const list = (db.priceLists || []).find(l => l.id === me.priceList);
      h = '<div class="head"><h2>أسعار الشحن</h2><p>سعر الشحن المحتسب عليك من قائمة أسعار الشركة</p></div>' +
        (list ? '<div class="head" style="margin-top:6px"><h2>' + list.name + '</h2></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>المحافظة</th><th>سعر الشحن</th></tr>' +
          GOVS.map(g => {
            const v = list.govs && list.govs[g];
            return '<tr><td>' + g + '</td><td>' + (v ? money(v) : '<span class="chip s-2">غير مغطاة</span>') + '</td></tr>';
          }).join('') + '</table></div>'
          : '<p class="empty">لا توجد قائمة أسعار مرتبطة بحسابك. تواصل مع الشركة.</p>');
      break;
    }
    case 'mprof':
      h = '<div class="head"><h2>بياناتي</h2><p>تُسجَّل تلقائيًا في كل طلب جديد، ويمكنك تغييرها في أي وقت</p></div>' +
        '<form class="form" id="prof">' +
        '<label>الاسم<input name="name" value="' + me.name + '" required></label>' +
        '<label>الهاتف<input name="phone" value="' + (me.phone || '') + '" inputmode="tel" required></label>' +
        '<label>المحافظة<input name="gov" value="' + (me.gov || '') + '" required></label>' +
        '<label class="wide">العنوان<input name="addr" value="' + (me.addr || '') + '" required></label>' +
        '<button class="main-btn" type="submit">حفظ البيانات</button></form>';
      break;
    case 'macc': {
      const done = o.filter(x => x.merchantId === me.id && x.state === 'تم التسليم');
      const gross = done.reduce((a, x) => a + (x.cod || 0), 0);
      const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
      const paid = done.filter(x => x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const due = done.filter(x => !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
      const rets = o.filter(x => x.merchantId === me.id && (x.state === 'مرتجع' || x.state === 'قيد المرتجع'));
      h = '<div class="head"><h2>الحسابات</h2><p>' + (canFee() ? 'أموالك لدى الشركة، بالتفصيل' : 'ما تم تحصيله من شحناتك وما دُفع لك') + '</p>' +
        '<p><button class="mini" data-printstmt="' + me.id + '">طباعة كشف الحساب</button></p></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        (canFee() ? '' : '<div class="stat"><b>' + done.length + '</b><span>شحنات مسلَّمة</span></div>') +
        '<div class="stat"><b>' + money(gross) + '</b><span>إجمالي التحصيل المسلّم</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(fees) + '</b><span>سعر الشحن</span></div>' : '') +
        '<div class="stat"><b>' + money(paid) + '</b><span>المدفوع لك</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(due) + '</b><span>الباقي لك</span></div>' : '') + '</div>' +
        (canFee() ? '' : '<p class="hint">سعر الشحن وصافي كل شحنة غير ظاهرين في حسابك. كشف الحساب الكامل يرسله لك المالك عند الدفع.</p>') +
        (done.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>تاريخ التسليم</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th>حالتك</th></tr>' +
          done.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td class="mono">' + dayOf(lastTs(x, 'تم التسليم')) + '</td><td>' + money(x.cod) + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td><td>' + money((x.cod || 0) - (x.fee || 0)) + '</td>' : '') + '<td>' + (x.paid ? 'دُفع' : 'مستحق') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد شحنات مسلَّمة بعد.</p>') +
        '<div class="head" style="margin-top:18px"><h2>مرتجعاتي</h2><p>الشحنات التي عادت إلى الشركة</p></div>' +
        (rets.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>السبب</th><th>الحالة</th></tr>' +
          rets.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + (x.reason || '—') + '</td><td>' + (x.toMerchant ? 'وصل إليك' : 'في الشركة') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مرتجعات.</p>');
      break;
    }
    case 'cdash': {
      const mine = o.filter(x => x.courierId === me.id && !x.holder);
      const today = now().slice(0, 10);
      let todayList = mine.filter(x => x.hist.some(h => dayOf(h.ts) === today));
      let openList = courierOpen(me.id);
      let myRets = mine.filter(x => x.state === 'قيد المرتجع');
      const held = mine.filter(x => x.state === 'تم التسليم' && !x.cash).reduce((a, x) => a + (x.cod || 0), 0);
      const card = x => '<div class="card"><h3>' + code(x) + ' — ' + x.cust.name + '</h3>' +
        '<p>من: ' + userName(x.merchantId) + ' · ' + addrFull(x.cust) + ' · ' + x.cust.phone + (x.cust.phone2 ? ' / ' + x.cust.phone2 : '') + '</p>' +
        '<p>تحصيل ' + money(x.cod) + (attUsed(x) ? ' · محاولات ' + attUsed(x) + ' من ' + maxAtt() : '') + '</p>' +
        '<p class="mono">آخر حركة: ' + lastMove(x) + '</p>' +
        '<div class="row"><span class="chip s-' + STATES.indexOf(x.state) + '">' + x.state + '</span>' +
        (openList.indexOf(x) >= 0 ? '<span class="chip s-2">ما زالت في عهدتك</span>' : '') +
        '<a class="mini callbtn" href="tel:' + String(x.cust.phone || '').replace(/[^0-9+]/g, '') + '">اتصل بالعميل</a>' +
        '<a class="mini callbtn" target="_blank" rel="noopener" href="https://maps.google.com/?q=' + encodeURIComponent(addrFull(x.cust)) + '">الخريطة</a>' +
        '<button class="mini" data-open="' + x.id + '">فتح</button>' +
        '<button class="mini" data-print="' + x.id + '">طباعة البوليصة</button></div>' +
        (x.state === 'قيد التوصيل' ? '<div class="row cardacts">' +
          '<button class="mini go" data-deliver="' + x.id + '">سلّمت والعميل دفع</button></div>' +
          '<div class="row cardacts">' +
          (attUsed(x) < maxAtt()
            ? '<span class="wbl">لم أتمكن من التسليم:</span>' +
              '<select class="sel" data-attcard="' + x.id + '">' + attReasons().map(a => '<option>' + a + '</option>').join('') + '</select>' +
              '<button class="mini" data-attempt="' + x.id + '">سجّل المحاولة</button>'
            : '<span class="chip s-4">الحد الأقصى للمحاولات (' + maxAtt() + ')</span>') +
          '</div><div class="row cardacts">' +
          '<span class="wbl">أو إرجاعها:</span>' +
          '<select class="sel" data-retcard="' + x.id + '">' + retReasons().map(a => '<option>' + a + '</option>').join('') + '</select>' +
          '<button class="mini" data-return="' + x.id + '">إرجاع الشحنة</button></div>' : '') + '</div>';
      const cf = db.cf || 'الكل';
      if (cf === 'مفتوح') { myRets = []; todayList = todayList.filter(x => openList.indexOf(x) >= 0); }
      else if (cf === 'مسلّم') { myRets = []; todayList = todayList.filter(x => x.state === 'تم التسليم'); openList = openList.filter(x => x.state === 'تم التسليم'); }
      else if (cf === 'مرتجع') { todayList = todayList.filter(x => x.state === 'قيد المرتجع'); openList = openList.filter(x => x.state === 'قيد المرتجع'); }
      const month = now().slice(0, 7);
      const monthDone = mine.filter(x => x.state === 'تم التسليم' && String(lastTs(x, 'تم التسليم')).slice(0, 7) === month);
      const monthRet = mine.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && String((x.hist.filter(h => String(h.text).indexOf('مرتجع') === 0).pop() || {}).ts || '').slice(0, 7) === month);
      const rate = (monthDone.length + monthRet.length) ? Math.round(monthDone.length * 100 / (monthDone.length + monthRet.length)) : 0;
      const expectCash = openList.reduce((a, x) => a + (x.cod || 0), 0);
      const expectComm = openList.reduce((a, x) => a + commFor(me, x.cod), 0);
      const cq = String(db.cq || '').trim().toLowerCase();
      if (cq) {
        const hit = x => codeHit(x, cq) || (x.cust.name + ' ' + x.cust.phone + ' ' + addrFull(x.cust)).toLowerCase().indexOf(cq) >= 0;
        todayList = todayList.filter(hit); openList = openList.filter(hit); myRets = myRets.filter(hit);
      }
      h = '<div class="head"><h2>تسليماتي</h2><p>' + cnt(todayList.length, 'شحنة', 'شحنتين', 'شحنات') + ' اليوم · ' + cnt(openList.length, 'شحنة', 'شحنتين', 'شحنات') + ' لم يُقفل معك بعد</p></div>' +
        '<div class="searchbar"><input id="cq" placeholder="بحث بالبوليصة أو اسم العميل أو الهاتف" value="' + (db.cq || '') + '"></div>' +
        '<div class="filters">' + ['الكل', 'مفتوح', 'مسلّم', 'مرتجع'].map(f =>
          '<button class="fbtn ' + (f === cf ? 'on' : '') + '" data-cf="' + f + '">' + f + '</button>').join('') + '</div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin-bottom:12px">' +
        '<div class="stat"><b>' + money(held) + '</b><span>تحصيل معك</span></div>' +
        '<div class="stat"><b>' + money(commOf(openList, me)) + '</b><span>عمولتك</span></div>' +
        '<div class="stat"><b>' + money(held - commOf(openList, me)) + '</b><span>سيُسلَّم للشركة</span></div>' +
        '<div class="stat"><b>' + myRets.length + '</b><span>مرتجع معك</span></div>' +
        '<div class="stat"><b>' + money(expectCash) + '</b><span>متوقع تحصّله</span></div>' +
        '<div class="stat"><b>' + money(expectComm) + '</b><span>عمولتك المتوقعة</span></div>' +
        '<div class="stat"><b>' + monthDone.length + '</b><span>تسليمات الشهر</span></div>' +
        '<div class="stat"><b>' + rate + '%</b><span>نسبة التسليم</span></div></div>' +
        '<div class="head" style="margin-top:8px"><h2>عمل اليوم</h2><p>كل ما تحرّك اليوم</p></div>' +
        (todayList.length ? todayList.map(card).join('') : '<p class="empty">لا توجد حركة اليوم.</p>') +
        (myRets.length ? '<div class="head" style="margin-top:14px"><h2>مرتجعات معك</h2></div>' + myRets.map(x =>
          '<div class="card"><h3>' + code(x) + ' — ' + x.cust.name + '</h3><p>' + (x.reason || 'مرتجع') + '</p>' +
          '<div class="row"><span class="chip s-' + STATES.indexOf(x.state) + '">' + x.state + '</span>' +
          '<button class="mini" data-open="' + x.id + '">فتح</button></div></div>').join('') : '') +
        '<div class="head" style="margin-top:14px"><h2>لم يُقفل معك بعد</h2><p>عمل ومال ما زال في عهدتك حتى يُقفل</p></div>' +
        (openList.length ? openList.map(card).join('') : '<p class="empty">لا توجد شحنات مفتوحة معك.</p>');
      break;
    }
    case 'cpick': {
      const mine = db.pickups.filter(p => p.courierId === me.id);
      h = '<div class="head"><h2>طلبات الاستلام</h2><p>طلبات الاستلام المحوّلة إليك</p></div>' +
        (mine.length ? mine.map(p => '<div class="card"><h3>' + userName(p.merchantId) + '</h3><p>' + p.note + ' · ' + p.ts +
          (function () { const mu = db.users.find(u => u.id === p.merchantId) || {}; return mu.phone ? ' · ' + mu.phone : ''; })() + '</p>' +
          '<div class="row">' + (p.status === 'assigned' ? '<button class="mini" data-pdone="' + p.id + '">استلمت</button>' : '<span class="chip s-3">تم</span>') + '</div></div>').join('')
          : '<p class="empty">لا توجد طلبات استلام مسندة إليك.</p>');
      break;
    }
    case 'cash': {
      const mine = o.filter(x => x.courierId === me.id && x.state === 'تم التسليم' && !x.cash && !x.holder);
      const closed = o.filter(x => x.courierId === me.id && x.holder);
      const handed = o.filter(x => x.courierId === me.id && x.state === 'تم التسليم' && x.cash);
      const due = mine.reduce((a, x) => a + x.cod, 0);
      const today = now().slice(0, 10);
      const deliveredToday = o.filter(x => {
        const last = x.hist[x.hist.length - 1] || {};
        return x.courierId === me.id && x.state === 'تم التسليم' && String(last.ts || '').slice(0, 10) === today;
      });
      const returned = o.filter(x => x.courierId === me.id && x.state === 'قيد المرتجع');
      h = '<div class="head"><h2>التحصيل</h2><p>يُخصم المبلغ منك طلبًا بطلب عند وصول المبالغ إلى الشركة</p></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + money(due) + '</b><span>تحصيل معك</span></div>' +
        '<div class="stat"><b>' + money(commOf(mine, me)) + '</b><span>عمولتك</span></div>' +
        '<div class="stat"><b>' + money(due - commOf(mine, me)) + '</b><span>سيُسلَّم للشركة</span></div>' +
        '<div class="stat"><b>' + deliveredToday.length + '</b><span>تسليمات اليوم</span></div>' +
        '<div class="stat"><b>' + money(deliveredToday.reduce((a, x) => a + x.cod, 0)) + '</b><span>تحصيل اليوم</span></div>' +
        '<div class="stat"><b>' + returned.length + '</b><span>مرتجع معك</span></div>' +
        '<div class="stat"><b>' + money(courierOwed(me.id)) + '</b><span>عمولة مستحقة لك</span></div></div>' +
        '<div class="filters"><button class="mini" data-printcourier="' + me.id + '">كشف حسابي للطباعة</button>' +
        '<button class="mini" data-wbcourier="1">طباعة بوليصات الشحنات المسندة إليّ</button></div>' +
        wbBar() +

        (mine.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>المبلغ</th></tr>' +
          mine.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + money(x.cod) + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مبالغ معك.</p>') +
        '<p class="empty">يُعتمد الاستلام من الموظف أو المدير، وليس من هنا.</p>' +
        (closed.length ? '<div class="alert info">' + closed.length + ' شحنة من عملك أُقفلت عهدتها مع موظف الشركة، وليست عليك الآن.</div>' : '') +
        (handed.length ? '<div class="head" style="margin-top:18px"><h2>استُلم للشركة</h2><p>مبالغ تم تأكيد استلامها منك</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>المبلغ</th></tr>' +
          handed.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + money(x.cod) + '</td></tr>').join('') +
          '</table></div>' : '');
      break;
    }
  }
  $('#page').innerHTML = h;
}

function openOrder(id) { db.orderId = id; db.view = 'order'; render(); }

document.addEventListener('click', e => {
  let t;
  if (t = e.target.closest('#navToggle')) {
    navOpen = !navOpen;
    const g = document.querySelector('.side .navgrid');
    if (g) g.classList.toggle('open', navOpen);
    return;
  }
  if (t = e.target.closest('[data-go]')) { db.view = t.dataset.go; if (t.dataset.ff) db.ffilter = t.dataset.ff; db.limitN = 60; navOpen = false; render(); return; }
  if (t = e.target.closest('[data-more]')) {
    db.limitN = (Number(db.limitN) || 60) + 60;
    if (FB_ONLINE && FBX && FBX.more) {
      const btn = t;
      btn.disabled = true; btn.textContent = 'جارٍ القراءة…';
      fbOrdersPage(FBX.more).then(page => {
        FBX.more = page.more ? page.last : null;
        appendOrders(page.docs);
        save(); loadChip(); render();
      }).catch(e => { console.warn('more', (e && (e.code || e.message)) || e); btn.disabled = false; btn.textContent = 'اعرض المزيد'; render(); });
      return;
    }
    render(); return;
  }
  if (t = e.target.closest('[data-open]')) { openOrder(Number(t.dataset.open)); return; }
  if (t = e.target.closest('[data-smer]')) {
    db.salesMer = Number(t.dataset.smer); db.view = 'smer'; render(); return;
  }
  if (t = e.target.closest('[data-follow]')) {
    if (!can('orders.note')) return;
    const x = db.orders.find(v => v.id === Number(t.dataset.follow));
    if (!x || !salesOwns(x) || x.needFollow) return;
    db.followFor = x.id; render(); return;
  }
  if (t = e.target.closest('[data-followcancel]')) { db.followFor = 0; render(); return; }
  if (t = e.target.closest('[data-followdone]')) {
    const x = db.orders.find(v => v.id === Number(t.dataset.followdone));
    if (!x || !x.needFollow) return;
    if (me.role === 'sales' && !salesOwns(x)) return;
    if (me.role !== 'sales' && !can('orders.state') && me.role !== 'manager' && !can('follow.resolve')) return;
    closeFollow(x, '');
    render(); return;
  }
  if (t = e.target.closest('[data-csf]')) { db.csFilter = t.dataset.csf; render(); return; }
  if (t = e.target.closest('[data-msales]')) {
    if (!can('users.manage')) return;
    const id = Number(t.dataset.msales);
    const u = db.users.filter(v => v.id === id && v.role === 'merchant')[0];
    if (!u) return;
    const sel = document.querySelector('[data-salespick="' + id + '"]');
    const val = Number(sel && sel.value) || 0;
    u.salesId = val || null;
    logAct((val ? 'ربط ' + u.name + ' بمندوب مبيعات: ' + userName(val) : 'فصل مندوب المبيعات عن ' + u.name));
    render(); return;
  }
  if (t = e.target.closest('[data-gosearch]')) {
    const el = document.querySelector('#qo');
    db.q = el ? String(el.value || '').trim() : '';
    db.view = 'ship'; render(); return;
  }
  if (t = e.target.closest('[data-st]')) { db.filter = t.dataset.st; db.view = 'ship'; render(); return; }
  if (t = e.target.closest('[data-cf]')) { db.cf = t.dataset.cf; db.view = 'cdash'; render(); return; }
  if (t = e.target.closest('[data-mf]')) { db.mfilter = t.dataset.mf; db.view = 'mdash'; render(); return; }
  if (t = e.target.closest('[data-move]')) {
    if (!can('orders.state')) return;
    const x = db.orders.find(v => v.id == t.dataset.move);
    if (!NEXT[x.state].length) { alert('الطلب مغلق ولا يُحوَّل بين الفروع'); return; }
    const s = document.querySelector('[data-br="' + x.id + '"]');
    x.moveTo = Number(s.value);
    x.hist.push({ ts: now(), by: me.name, text: 'تحويل من ' + brName(x.branchId) + ' لـ ' + brName(x.moveTo) });
    notify(['manager', 'staff'], 'تحويل الشحنة ' + code(x) + ' لفرع ' + brName(x.moveTo));
    render(); return;
  }
  if (t = e.target.closest('[data-recv]')) {
    if (!can('orders.state')) return;
    const x = db.orders.find(v => v.id == t.dataset.recv);
    x.branchId = x.moveTo; x.moveTo = 0;
    x.hist.push({ ts: now(), by: me.name, text: 'الفرع استلم الشحنة' });
    notify(['manager', 'staff'], 'فرع ' + brName(x.branchId) + ' استلم الشحنة ' + code(x));
    render(); return;
  }
  if (t = e.target.closest('[data-renbranch]')) {
    if (!can('branches.manage')) return;
    const b = db.branches.find(v => v.id == t.dataset.renbranch);
    if (!b) return;
    const n2 = prompt('اسم الفرع', b.name); if (!n2) return;
    logAct('غيّر اسم فرع ' + b.name + ' لـ ' + n2);
    b.name = n2; render(); return;
  }
  if (t = e.target.closest('[data-mainbranch]')) {
    if (!can('branches.manage')) return;
    const b = db.branches.find(v => v.id == t.dataset.mainbranch);
    if (!b) return;
    db.branches.forEach(v => v.main = false);
    b.main = true;
    logAct('جعل فرع ' + b.name + ' رئيسي');
    render(); return;
  }
  if (t = e.target.closest('[data-addbranch]')) {
    if (!can('branches.manage')) return;
    const n = String(prompt('اسم الفرع الجديد') || '').trim();
    if (!n) return;
    if (db.branches.some(b => String(b.name || '').trim() === n)) { alert('يوجد فرع بهذا الاسم بالفعل.'); return; }
    db.branches.push({ id: uid(), name: n }); save(); render(); return;
  }
  if (t = e.target.closest('[data-rename]')) {
    if (!canManageUsers()) return;
    const u = db.users.find(v => v.id == t.dataset.rename);
    if (!u) return;
    if (!mayTouchUser(u)) { alert('لا يمكنك تعديل حساب أعلى منك.'); return; }
    const inp = document.querySelector('[name="uname' + u.id + '"]');
    const nm = inp ? String(inp.value).trim() : '';
    if (!nm || nm === u.name) return;
    logAct('غيّر اسم ' + u.name + ' لـ ' + nm);
    u.name = nm;
    if (me.id === u.id) me.name = nm;
    render(); return;
  }
  if (t = e.target.closest('[data-perms]')) {
    if (me.role !== 'manager') return;
    const pu = db.users.find(v => v.id === Number(t.dataset.perms));
    if (!pu || !mayTouchUser(pu)) return;
    db.permUser = pu.id; render();
    const pbox = document.getElementById('permsBox');
    if (pbox && pbox.scrollIntoView) pbox.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  if (t = e.target.closest('[data-addatt]')) {
    if (me.role !== 'manager') return;
    const inp = document.querySelector('#newatt');
    const v = String((inp && inp.value) || '').trim();
    if (!v) return;
    const l = attReasons();
    if (l.indexOf(v) >= 0) { alert('هذا السبب موجود في القائمة.'); return; }
    db.settings.attemptReasons = l.concat([v]);
    logAct('أضاف سبب محاولة تسليم: ' + v);
    render(); return;
  }
  if (t = e.target.closest('[data-delatt]')) {
    if (me.role !== 'manager') return;
    const i = Number(t.dataset.delatt);
    const l = attReasons();
    const v = l[i];
    if (v === undefined) return;
    if (l.length <= 1) { alert('يجب الإبقاء على سبب واحد على الأقل.'); return; }
    const used = db.orders.filter(x => (x.attempts || []).some(a => a.reason === v)).length;
    if (!confirm('تحذف سبب «' + v + '»؟' + (used ? ' في ' + used + ' طلب مسجل بهذا السبب وسيبقى كما هو.' : ''))) return;
    db.settings.attemptReasons = l.filter((x, k) => k !== i);
    logAct('حذف سبب محاولة تسليم: ' + v);
    render(); return;
  }
  if (t = e.target.closest('[data-addret]')) {
    if (me.role !== 'manager') return;
    const inp = document.querySelector('#newret');
    const v = String((inp && inp.value) || '').trim();
    if (!v) return;
    const l = retReasons();
    if (l.indexOf(v) >= 0) { alert('هذا السبب موجود في القائمة.'); return; }
    db.settings.returnReasons = l.concat([v]);
    logAct('أضاف سبب مرتجع: ' + v);
    render(); return;
  }
  if (t = e.target.closest('[data-delret]')) {
    if (me.role !== 'manager') return;
    const i = Number(t.dataset.delret);
    const l = retReasons();
    const v = l[i];
    if (v === undefined) return;
    if (l.length <= 1) { alert('يجب الإبقاء على سبب واحد على الأقل.'); return; }
    const used = db.orders.filter(x => x.reason === v).length;
    if (!confirm('تحذف سبب «' + v + '»؟' + (used ? ' في ' + used + ' طلب مسجل بهذا السبب وسيبقى كما هو.' : ''))) return;
    db.settings.returnReasons = l.filter((x, k) => k !== i);
    logAct('حذف سبب مرتجع: ' + v);
    render(); return;
  }

  if (t = e.target.closest('[data-lock]')) {
    if (!can('users.deactivate')) { alert('لا تملك صلاحية إيقاف الحسابات أو تفعيلها.'); return; }
    const u = db.users.find(v => v.id == t.dataset.lock);
    if (!u) return;
    if (isOwnerUser(u)) { alert('لا يمكن إيقاف حساب المالك أو تفعيله.'); return; }
    if (u.id === me.id) { alert('لا يمكنك إيقاف حسابك أنت.'); return; }
    if (roleRank(u.role) >= myRank()) { alert('لا يمكنك إيقاف أو تفعيل حساب في مستواك أو أعلى منك.'); return; }
    u.on = !u.on;
    logAct((u.on ? 'فتح حساب ' : 'قفل حساب ') + u.name);
    render(); return;
  }
  if (t = e.target.closest('[data-rolepick]')) {
    if (!canManageUsers()) return;
    const u = db.users.find(v => v.id === Number(t.dataset.rolepick));
    if (!u) return;
    const sel = document.querySelector('[data-rolesel="' + u.id + '"]');
    const v = sel ? String(sel.value) : '';
    if (!FB_ROLE_LABEL[v] || u.fbRole === v) return;
    if (!mayTouchUser(u)) { alert('لا يمكنك تعديل حساب أعلى منك.'); return; }
    if (!mayAddRole(FB_APP_ROLE[v] || 'staff')) { alert('لا تملك صلاحية تعيين دور ' + FB_ROLE_LABEL[v] + '.'); return; }
    logAct('غيّر دور ' + u.name + ' من ' + (FB_ROLE_LABEL[u.fbRole] || u.role) + ' لـ ' + FB_ROLE_LABEL[v]);
    u.fbRole = v;
    u.role = FB_APP_ROLE[v] || 'staff';
    u.perms = (FB_PERMS[v] || []).slice();
    render(); return;
  }
  if (t = e.target.closest('[data-resetpw]')) {
    if (!canManageUsers()) return;
    const ru = db.users.find(v => v.id === Number(t.dataset.resetpw));
    if (!ru || !mayTouchUser(ru)) return;
    db.resetFor = ru.id; render(); return;
  }
  if (t = e.target.closest('[data-resetcancel]')) { db.resetFor = 0; render(); return; }
  if (t = e.target.closest('[data-deluser]')) {
    if (!iAmOwner()) { alert('حذف الحساب قرار المالك وحده.'); return; }
    const u = db.users.find(v => v.id == t.dataset.deluser);
    if (!u) return;
    if (u.id === me.id) { alert('لا يمكنك حذف حسابك أنت.'); return; }
    if (u.role === 'manager') { alert('لا يمكنك حذف حساب مدير.'); return; }
    if (!mayTouchUser(u)) { alert('لا يمكنك حذف حساب أعلى منك.'); return; }
    if (!confirm('تحذف حساب ' + u.name + '؟')) return;
    db.users = db.users.filter(v => v.id != u.id);
    logAct('حذف حساب ' + u.name);
    render(); return;
  }
  if (t = e.target.closest('[data-assign]')) {
    if (!can('orders.assign')) return;
    const p = db.pickups.find(v => v.id == t.dataset.assign);
    const s = document.querySelector('[data-pc="' + p.id + '"]');
    p.courierId = Number(s.value); p.status = 'assigned';
    notify(['courier'], 'طلب استلام جديد من ' + userName(p.merchantId));
    render(); return;
  }
  if (t = e.target.closest('[data-pdone]')) {
    const p = db.pickups.find(v => v.id == t.dataset.pdone);
    if (!p || p.status !== 'assigned') return;
    if (me.role === 'courier' ? p.courierId !== me.id : !can('orders.assign')) return;
    p.status = 'done';
    notify(['manager', 'staff', 'merchant'], 'المندوب استلم طلب الاستلام ' + userName(p.merchantId), [p.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-assigncourier]')) {
    if (!can('orders.assign')) return;
    const x = db.orders.find(v => v.id == t.dataset.assigncourier);
    if (!x) return;
    const selEl = document.querySelector('[data-csel="' + x.id + '"]');
    if (!selEl) return;
    const id = Number(selEl.value);
    if (!id) return;
    x.courierId = id;
    x.courierPhone = (db.users.find(u => u.id === id) || {}).phone || '';
    x.hist.push({ ts: now(), by: me.name, text: 'تم تعيين مندوب: ' + userName(id) });
    logAct('عيّن مندوب ' + userName(id) + ' على ' + code(x));
    notify(['manager', 'staff', 'courier'], 'الشحنة ' + code(x) + ' تم تعيينها للمندوب ' + userName(id));
    render(); return;
  }
  if (t = e.target.closest('[data-edit]')) {
    const x = db.orders.find(v => v.id == t.dataset.edit);
    if (!x || !canEditOrder(x)) return;
    db.edit = x.id; db.orderId = x.id; db.view = 'order'; render(); return;
  }
  if (t = e.target.closest('[data-note]')) {
    if (!can('orders.note')) return;
    const x = db.orders.find(v => v.id == t.dataset.note);
    if (!x) return;
    if (me.role === 'merchant' && x.merchantId !== me.id) return;
    if (!salesOwns(x)) return;
    db.noteFor = x.id; db.orderId = x.id; db.view = 'order'; render(); return;
  }
  if (t = e.target.closest('[data-cancelnote]')) { db.noteFor = 0; render(); return; }
  if (t = e.target.closest('[data-notedone]')) {
    if (!can('orders.note') || me.role === 'merchant') return;
    const nid = Number(t.dataset.notedone);
    const o2 = db.orders.filter(x => (x.notes || []).some(nt => nt.id === nid))[0];
    if (!o2) return;
    const nt = o2.notes.filter(n => n.id === nid)[0];
    if (!nt || nt.done) return;
    nt.done = 1; nt.doneTs = now(); nt.doneBy = me.name;
    o2.hist.push({ ts: now(), by: me.name, text: 'عُولجت شكوى: ' + nt.text });
    logAct('علّم شكوى ' + code(o2) + ' كمعالَجة');
    render(); return;
  }
  if (t = e.target.closest('[data-ff]')) { db.ffilter = t.dataset.ff; render(); return; }
  if (t = e.target.closest('[data-selall]')) {
    const g = t.dataset.selall;
    document.querySelectorAll('input.pick[data-pickgrp="' + g + '"]').forEach(el => { el.checked = true; });
    syncPickCounts(); return;
  }
  if (t = e.target.closest('[data-selnone]')) {
    const g = t.dataset.selnone;
    document.querySelectorAll('input.pick[data-pickgrp="' + g + '"]').forEach(el => { el.checked = false; });
    syncPickCounts(); return;
  }
  if (t = e.target.closest('[data-pickrow]')) {
    if (e.target.tagName === 'INPUT') return;
    const box = t.querySelector('input.pick');
    if (!box) return;
    box.checked = !box.checked;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (t = e.target.closest('[data-recvall]')) {
    if (!can('orders.batch')) return;
    const ids = [];
    document.querySelectorAll('[data-pick]:checked').forEach(el => ids.push(Number(el.dataset.pick)));
    const list = ids.map(id => db.orders.find(x => x.id === id)).filter(x => x && x.state === 'مرفوع');
    if (!list.length) { alert('اختر شحنة واحدة على الأقل من الشحنات في انتظار الاستلام.'); return; }
    if (!confirm('تستلم ' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') + ' في المخزن؟')) return;
    list.forEach(x => {
      x.state = 'في المخزن';
      x.hist.push({ ts: now(), by: me.name, text: 'استلام دفعة — استلمها المخزن' });
      notify(['merchant'], 'شحنتك ' + code(x) + ' وصلت المخزن', [x.merchantId]);
    });
    db.lastRecv = list.map(x => x.id);
    logAct('استلم دفعة ' + list.length + ' شحنة: ' + list.slice(0, 5).map(code).join('، ') + (list.length > 5 ? ' و' + (list.length - 5) + ' أخرى' : ''));
    render(); return;
  }
  if (t = e.target.closest('[data-sendall]')) {
    if (!can('orders.batch')) return;
    const selEl = document.querySelector('#batchCourier');
    const cid = Number(selEl && selEl.value);
    const cu = db.users.find(u => u.id === cid);
    if (!cu) { alert('اختر المندوب أولًا.'); return; }
    const ids = [];
    document.querySelectorAll('[data-pick]:checked').forEach(el => ids.push(Number(el.dataset.pick)));
    const list = ids.map(id => db.orders.find(x => x.id === id)).filter(x => x && x.state === 'في المخزن');
    if (!list.length) { alert('اختر شحنة واحدة على الأقل من شحنات المستودع.'); return; }
    const openNow = db.orders.filter(x => x.courierId === cid && (x.state === 'قيد التوصيل' || x.state === 'قيد المرتجع')).length;
    if (!confirm('تسلّم ' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') + ' لـ ' + cu.name + '؟ معه الآن ' + openNow + ' مفتوحة.')) return;
    list.forEach(x => {
      x.courierId = cid; x.state = 'قيد التوصيل';
      x.hist.push({ ts: now(), by: me.name, text: 'سُلّمت للمندوب ' + cu.name });
    });
    notify(['courier'], 'معك ' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') + ' جديدة من المكتب', [cid]);
    notify(['manager'], 'المكتب سلّم ' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') + ' للمندوب ' + cu.name);
    db.lastSend = list.map(x => x.id);
    logAct('سلّم دفعة ' + list.length + ' شحنة للمندوب ' + cu.name + ': ' + list.slice(0, 5).map(code).join('، '));
    render(); return;
  }
  if (t = e.target.closest('[data-approve]')) {
    if (!canApproveEdits()) return;
    const pe = (db.edits || []).find(v => v.id == t.dataset.approve && v.status === 'pending');
    if (!pe) return;
    const x = db.orders.find(v => v.id === pe.orderId);
    if (!x) { alert('الطلب غير موجود.'); return; }
    if (!NEXT[x.state].length) { alert('الطلب ' + code(x) + ' مغلق (' + x.state + ')، ولا يمكن تعديله. ارفض الطلب وأبلغ التاجر بالسبب.'); return; }
    if (!confirm('تنفّذ طلب تعديل ' + code(x) + '؟\n' + pe.fields.map(editLine).join('\n'))) return;
    pe.fields.forEach(f => {
      if (f.key === 'cod' || f.key === 'fee') x[f.key] = Number(f.to) || 0;
      else if (f.key === 'desc') x.desc = String(f.to);
      else x.cust[f.key] = String(f.to);
    });
    pe.status = 'approved'; pe.decidedTs = now(); pe.decidedBy = me.name;
    x.hist.push({ ts: now(), by: me.name, text: 'موافقة على تعديل التاجر — ' + pe.fields.map(editLine).join(' | ') });
    logAct('وافق على تعديل التاجر على ' + code(x) + ': ' + pe.fields.map(editLine).join(' | '));
    notify(['merchant'], 'تعديلك على ' + code(x) + ' تمت الموافقة عليه وتنفيذه', [pe.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-reject]')) {
    if (!canApproveEdits()) return;
    const pe = (db.edits || []).find(v => v.id == t.dataset.reject && v.status === 'pending');
    if (!pe) return;
    const x = db.orders.find(v => v.id === pe.orderId);
    const r = prompt('سبب رفض طلب التعديل؟ سيرى التاجر هذا السبب.');
    if (r === null) return;
    const rr = String(r).trim();
    if (!rr) { alert('يجب كتابة سبب الرفض ليعرفه التاجر.'); return; }
    pe.status = 'rejected'; pe.decidedTs = now(); pe.decidedBy = me.name; pe.reason = rr;
    if (x) x.hist.push({ ts: now(), by: me.name, text: 'رُفض طلب تعديل التاجر — ' + rr });
    logAct('رفض تعديل التاجر على MT-' + pe.orderId + ': ' + rr);
    notify(['merchant'], 'طلب تعديلك على MT-' + pe.orderId + ' رُفض — ' + rr, [pe.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-canceledit]')) { db.edit = 0; render(); return; }
  if (t = e.target.closest('[data-savecomm]')) {
    if (me.role !== 'manager') return;
    const u = db.users.find(v => v.id == t.dataset.savecomm);
    if (!u) return;
    const mEl = document.querySelector('[data-cmode="' + u.id + '"]');
    const vEl = document.querySelector('[data-cval="' + u.id + '"]');
    const mode = mEl && mEl.value === 'percent' ? 'percent' : 'fixed';
    const value = Number(vEl && vEl.value) || 0;
    u.comm = { mode: mode, value: value };
    logAct('عمولة ' + u.name + ': ' + (mode === 'percent' ? value + '%' : money(value)) + ' لكل شحنة مسلّمة');
    render(); return;
  }
  if (t = e.target.closest('[data-savelimit]')) {
    if (me.role !== 'manager') return;
    const u = db.users.find(v => v.id == t.dataset.savelimit);
    if (!u) return;
    const iMax = document.querySelector('[name="cmax' + u.id + '"]');
    const vMax = Number(iMax && iMax.value);
    if (!(vMax > 0)) { alert('يجب أن يكون الحد الأعلى أكبر من صفر.'); return; }
    u.cashMax = vMax; delete u.cashMin; delete u.cashLimit;
    logAct('حد التحصيل الأقصى لـ ' + u.name + ': ' + money(vMax));
    render(); return;
  }
  if (t = e.target.closest('[data-closecustody]')) {
    if (!can('custody.close')) return;
    const cid = Number(t.dataset.closecustody);
    const list = courierOpen(cid);
    if (!list.length) { alert('لا توجد عهدة مع هذا المندوب.'); return; }
    const cash = cashOf(list);
    const cu = db.users.find(u => u.id === cid) || {};
    const comm = commOf(list, cu);
    const net = cash - comm;
    const takenEl = document.querySelector('[data-taken="' + cid + '"]');
    const taken = takenEl ? takenEl.value === '1' : true;
    const inTransit = list.filter(x => x.state === 'قيد التوصيل').length;
    const inReturn = list.filter(x => x.state === 'قيد المرتجع').length;
    let msg = 'تُقفل عهدة ' + userName(cid) + ' عليك؟ ' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') +
      ' · تحصيل نقدي ' + money(cash) + ' · عمولة ' + money(comm) + ' · صافي للشركة ' + money(taken ? net : cash) +
      (taken ? ' (استلم المندوب عمولته)' : ' (العمولة تبقى مستحقة للمندوب)');
    if (inTransit) msg += '\n\nتنبيه: ' + cnt(inTransit, 'شحنة', 'شحنتان', 'شحنات') + ' ما زالت في الطريق ولم تُسلَّم، وستعود إلى المخزن مع هذه العهدة.';
    if (inReturn) msg += '\nتنبيه: ' + cnt(inReturn, 'شحنة', 'شحنتان', 'شحنات') + ' مرتجعة ستُسجَّل في مخزن المرتجعات.';
    if (!confirm(msg)) return;
    list.forEach(x => {
      x.holder = me.id; x.custodyTs = now();
      if (x.state === 'تم التسليم') { x.comm = commFor(cu, x.cod); x.commTaken = taken ? 1 : 0; }
      x.hist.push({ ts: now(), by: me.name, text: 'عهدة حُوّلت إلى ' + me.name + (x.comm ? ' · عمولة ' + money(x.comm) : '') });
    });
    db.custodies = db.custodies || [];
    const recId = uid();
    db.custodies.unshift({ id: recId, ts: now(), type: 'close', from: cid, to: me.id, by: me.name, orders: list.length, cash: cash, commission: comm, net: taken ? net : cash, taken: taken ? 1 : 0 });
    if (!taken && comm > 0) {
      db.commLedger = db.commLedger || [];
      db.commLedger.unshift({ id: uid(), ts: now(), courierId: cid, amount: comm, custodyId: recId, settled: 0 });
    }
    logAct('قفل عهدة ' + userName(cid) + ' وحوّلها لـ ' + me.name + ' — تحصيل ' + money(cash) + '، عمولة ' + money(comm) + (taken ? ' خُصمت' : ' مستحقة للمندوب'));
    notify(['manager'], 'عهدة حُوّلت من ' + userName(cid) + ' لـ ' + me.name + ' — تحصيل ' + money(cash) + '، عمولة ' + money(comm) + (taken ? ' خُصمت' : ' ستبقى مستحقة'));
    render(); return;
  }
  if (t = e.target.closest('[data-settlecomm]')) {
    if (!can('comm.pay')) return;
    const cid = Number(t.dataset.settlecomm);
    const open = (db.commLedger || []).filter(e => e.courierId === cid && !e.settled);
    if (!open.length) return;
    const sum = open.reduce((a, e) => a + (e.amount || 0), 0);
    if (!confirm('تصرف عمولة ' + money(sum) + ' لـ ' + userName(cid) + '؟')) return;
    open.forEach(e => { e.settled = 1; e.settledTs = now(); e.settledBy = me.name; });
    db.custodies = db.custodies || [];
    db.custodies.unshift({ id: uid(), ts: now(), type: 'commission', from: cid, to: me.id, by: me.name, orders: 0, cash: sum, commission: sum, net: 0, taken: 1 });
    logAct('صرف عمولة ' + money(sum) + ' لـ ' + userName(cid));
    notify(['manager', 'courier'], 'عمولة صُرفت: ' + money(sum) + ' لـ ' + userName(cid));
    render(); return;
  }
  if (t = e.target.closest('[data-receivecustody]')) {
    if (!can('custody.receive')) return;
    const uid2 = Number(t.dataset.receivecustody);
    const list = db.orders.filter(x => x.holder === uid2);
    if (!list.length) return;
    const cash = cashOf(list);
    if (!confirm('تستلم عهدة ' + userName(uid2) + '؟ ' + cnt(list.length, 'شحنة', 'شحنتين', 'شحنات') + '، ' + money(cash) + ' تحصيل.')) return;
    list.forEach(x => {
      x.holder = 0;
      if (x.state === 'تم التسليم' && !x.cash) { x.cash = 1; x.hist.push({ ts: now(), by: me.name, text: 'تم استلام التحصيل ' + money(x.cod) + ' من عهدة ' + userName(uid2) }); }
      else if (x.state === 'قيد المرتجع') { x.state = 'مرتجع'; x.hist.push({ ts: now(), by: me.name, text: 'المرتجع وصل المخزن من عهدة ' + userName(uid2) }); }
      else if (x.state === 'قيد التوصيل') { x.state = 'في المخزن'; x.hist.push({ ts: now(), by: me.name, text: 'رجع المخزن من عهدة ' + userName(uid2) }); }
      else x.hist.push({ ts: now(), by: me.name, text: 'خرج من عهدة ' + userName(uid2) });
    });
    db.custodies = db.custodies || [];
    db.custodies.unshift({ id: uid(), ts: now(), type: 'receive', from: uid2, to: me.id, by: me.name, orders: list.length, cash: cash });
    logAct('استلم عهدة ' + userName(uid2) + ' — ' + list.length + ' شحنة، ' + money(cash));
    notify(['manager'], 'عهدة استُلمت من ' + userName(uid2) + ' — ' + list.length + ' شحنة، ' + money(cash));
    render(); return;
  }
  if (t = e.target.closest('[data-saveterms]')) {
    if (!can('users.manage')) return;
    const u = db.users.find(v => v.id == t.dataset.saveterms);
    if (!u) return;
    const inp = document.querySelector('[name="terms' + u.id + '"]');
    u.terms = inp ? String(inp.value).trim() : '';
    logAct('حفظ شروط دفع ' + u.name + ': ' + (u.terms || 'بدون'));
    render(); return;
  }
  if (t = e.target.closest('[data-newlist]')) {
    if (!can('prices.manage')) return;
    const inp = document.querySelector('#listName');
    const name = String((inp && inp.value) || '').trim();
    if (!name) return;
    const id = uid();
    db.priceLists.push({ id: id, name: name, govs: {} });
    logAct('أنشأ قائمة أسعار ' + name);
    db.priceEdit = id;
    render(); return;
  }
  if (t = e.target.closest('[data-picklist]')) {
    db.priceEdit = Number(t.dataset.picklist); render(); return;
  }
  if (t = e.target.closest('[data-saverates]')) {
    if (!can('prices.manage')) return;
    const l = db.priceLists.find(v => v.id == t.dataset.saverates);
    if (!l) return;
    l.govs = {};
    GOVS.forEach(g => {
      const inp = document.querySelector('[name="' + g + '"]');
      const v = Number(inp && inp.value);
      if (v > 0) l.govs[g] = v;
    });
    logAct('حدّث أسعار ' + l.name + ' (' + Object.keys(l.govs).length + ' محافظة)');
    render(); return;
  }
  if (t = e.target.closest('[data-dellist]')) {
    if (!can('prices.manage')) return;
    const id = Number(t.dataset.dellist);
    const l = db.priceLists.find(v => v.id === id);
    if (!l || !confirm('تحذف قائمة ' + l.name + '؟ التجار المرتبطون بها سيبقون بدون قائمة.')) return;
    logAct('حذف قائمة أسعار ' + l.name);
    db.priceLists = db.priceLists.filter(v => v.id !== id);
    db.users.forEach(u => { if (u.priceList === id) u.priceList = 0; });
    db.priceEdit = (db.priceLists[0] && db.priceLists[0].id) || 0;
    render(); return;
  }
  if (t = e.target.closest('[data-assignlist]')) {
    if (!can('prices.manage')) return;
    const id = Number(t.dataset.assignlist);
    const u = db.users.find(v => v.id === id);
    const selEl = document.querySelector('[data-mlist="' + id + '"]');
    if (!u || !selEl) return;
    u.priceList = Number(selEl.value) || 0;
    logAct('ربط ' + u.name + ' بقائمة أسعار');
    render(); return;
  }
  if (t = e.target.closest('[data-setstate]')) {
    if (!can('orders.state')) return;
    const x = db.orders.find(v => v.id == t.dataset.setstate);
    const s = document.querySelector('#stateSel').value;
    if (s !== x.state && NEXT[x.state].indexOf(s) < 0) { $('#loginErr').textContent = ''; alert('التحويل من ' + x.state + ' إلى ' + s + ' غير مسموح'); return; }
    if (s !== x.state) {
      x.state = s;
      x.hist.push({ ts: now(), by: me.name, text: 'الحالة أصبحت ' + s });
      logAct('غيّر حالة ' + code(x) + ' لـ ' + s);
      const outNow = (s === 'قيد التوصيل' && x.courierId);
      notify(['manager', 'staff', 'merchant'],
        outNow
          ? 'الشحنة ' + code(x) + ' خارجة للتوصيل مع ' + userName(x.courierId) + ' — ' + (courierPhoneOf(x) || 'بدون رقم')
          : 'تغيير حالة ' + code(x) + ' لـ ' + s,
        [x.merchantId]);
    }
    render(); return;
  }
  if (t = e.target.closest('[data-addhist]')) {
    if (!can('orders.edit')) return;
    const x = db.orders.find(v => v.id == t.dataset.addhist);
    const n = prompt('الحركة'); if (!n) return;
    x.hist.push({ ts: now(), by: me.name, text: n }); render(); return;
  }
  if (t = e.target.closest('[data-delhist]')) {
    if (!can('history.delete')) return;
    const x = db.orders.find(v => v.id == t.dataset.delhist);
    if (!x || !x.hist.length) return;
    const last = x.hist[x.hist.length - 1];
    if (!confirm('تحذف آخر حركة في ' + code(x) + '؟\n\n«' + last.text + '»\n\nحالة الطلب نفسها لن تتغير، لكن تاريخ آخر حركة سيتغير.')) return;
    x.hist.pop(); logAct('حذف حركة من ' + code(x) + ': ' + last.text); render(); return;
  }
  if (t = e.target.closest('[data-delorder]')) {
    if (me.role !== 'manager') return;
    const x = db.orders.find(v => v.id == t.dataset.delorder);
    if (!x) return;
    const hasMoney = x.state === 'تم التسليم' || x.cash || x.paid;
    if (!confirm('تحذف الطلب ' + code(x) + ' نهائيًا؟' +
      (hasMoney ? '\n\nهذا الطلب به تحصيل ' + money(x.cod) + (x.paid ? ' ودُفع للتاجر' : '') +
        ' — إذا حذفته فسيخرج من كل الحسابات والكشوف، ولا يمكن التراجع.' : ''))) return;
    logAct('حذف الطلب ' + code(x) + (hasMoney ? ' — كان به تحصيل ' + money(x.cod) : ''));
    db.orders = db.orders.filter(v => v.id != x.id);
    db.view = 'ship'; render(); return;
  }
  if (t = e.target.closest('[data-pay]')) {
    if (!can('payout.pay')) return;
    const x = db.orders.find(v => v.id == t.dataset.pay);
    if (!x || x.paid || x.state !== 'تم التسليم') return;
    if ((db.settings && db.settings.requireRemit) && !x.cash) return;
    x.paid = 1;
    x.hist.push({ ts: now(), by: me.name, text: 'تم دفع مستحقات التاجر ' + money((x.cod || 0) - (x.fee || 0)) });
    logAct('دفع مستحقات التاجر عن ' + code(x) + ' بمبلغ ' + money((x.cod || 0) - (x.fee || 0)));
    render(); return;
  }

  if (t = e.target.closest('[data-recvret]')) {
    if (!can('returns.handle')) return;
    const x = db.orders.find(v => v.id == t.dataset.recvret);
    if (!x || x.state !== 'قيد المرتجع') return;
    x.state = 'مرتجع';
    x.hist.push({ ts: now(), by: me.name, text: 'وصل المرتجع إلى مخزن المرتجعات' });
    logAct('استلم مرتجع ' + code(x) + ' في المخزن');
    notify(['manager', 'staff', 'merchant'], 'مرتجع ' + code(x) + ' وصل إلى المخزن', [x.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-tomerchant]')) {
    if (!can('returns.handle')) return;
    const x = db.orders.find(v => v.id == t.dataset.tomerchant);
    if (!x || x.state !== 'مرتجع' || x.toMerchant) return;
    x.toMerchant = 1;
    x.hist.push({ ts: now(), by: me.name, text: 'المرتجع رجع للتاجر' });
    logAct('أعاد مرتجعًا ' + code(x) + ' للتاجر ' + userName(x.merchantId));
    notify(['manager', 'staff', 'merchant'], 'مرتجع ' + code(x) + ' رجع للتاجر', [x.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-printstmt]')) {
    if (me.role === 'merchant' ? Number(t.dataset.printstmt) !== me.id : !can('report.view')) return;
    printMerchantStatement(Number(t.dataset.printstmt)); return;
  }
  if (t = e.target.closest('[data-printowner]')) {
    if (!can('settings.manage')) return;
    printOwnerReport(); return;
  }
  if (t = e.target.closest('[data-printrecon]')) {
    if (!can('money.recon')) return;
    printRecon(); return;
  }
  if (t = e.target.closest('[data-printsettle]')) {
    if (!can('payout.batch')) return;
    printSettle(); return;
  }
  if (t = e.target.closest('[data-settlemerchant]')) {
    if (!can('payout.batch')) return;
    const mid = Number(document.querySelector('#settleMerchant') && document.querySelector('#settleMerchant').value);
    const mu = db.users.find(x => x.id === mid);
    const list = db.orders.filter(x => x.merchantId === mid && x.state === 'تم التسليم' && !x.paid && (!(db.settings && db.settings.requireRemit) || x.cash));
    if (!mu || !list.length) { alert('لا توجد مستحقات جاهزة للدفع لهذا التاجر.'); return; }
    const total = list.reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
    if (!confirm('تدفع لـ ' + mu.name + ' ' + money(total) + ' عن ' + cnt(list.length, 'طلب', 'طلبان', 'طلبات') + '؟')) return;
    list.forEach(x => {
      x.paid = 1;
      x.hist.push({ ts: now(), by: me.name, text: 'تم دفع مستحقات التاجر ' + money((x.cod || 0) - (x.fee || 0)) + ' (تسوية)' });
    });
    db.lastSettle = { merchantId: mid, ts: now(), by: me.name, count: list.length, total: total, ids: list.map(x => x.id) };
    logAct('سوّى حساب ' + mu.name + ': ' + money(total) + ' عن ' + list.length + ' شحنة');
    notify(['merchant'], 'دُفع لك ' + money(total) + ' عن ' + cnt(list.length, 'طلب', 'طلبان', 'طلبات'), [mid]);
    notify(['manager'], 'تسوية تاجر: ' + mu.name + ' — ' + money(total));
    render(); return;
  }
  if (t = e.target.closest('[data-printcustody]')) {
    const hid = Number(t.dataset.printcustody);
    if (!(me.role === 'manager' || me.id === hid || can('custody.receive'))) return;
    printCustody(hid); return;
  }
  if (t = e.target.closest('[data-printcourier]')) {
    const cid = Number(t.dataset.printcourier);
    if (!(me.role === 'manager' || (me.role === 'courier' && me.id === cid) || can('cash.confirm') || can('custody.close') || can('comm.pay'))) return;
    printCourierSettlement(cid); return;
  }
  if (t = e.target.closest('[data-nread]')) {
    const n = (db.notifs || []).find(v => v.id == t.dataset.nread);
    if (n && myNotifs().some(v => v.id === n.id)) { n.read = true; save(); }
    render(); refreshBell(); return;
  }
  if (t = e.target.closest('[data-nreadall]')) {
    myNotifs().forEach(n => n.read = true);
    save(); render(); refreshBell(); return;
  }
  if (t = e.target.closest('[data-nfilter]')) {
    db.nfilter = t.dataset.nfilter === 'unread' ? 'unread' : 'all';
    render(); return;
  }
  if (t = e.target.closest('[data-retryorder]')) {
    const fm = document.querySelector('#f');
    if (fm) fm.requestSubmit();
    return;
  }
  if (t = e.target.closest('[data-tmpl]')) {
    downloadText('meteors-import-template.csv', templateCsv()); return;
  }
  if (t = e.target.closest('[data-doimport]')) {
    if (!can('orders.create')) return;
    const im = db.imp || {};
    const items = (im.items || []);
    if (!items.length || items.some(x => x.errs.length)) return;
    const drafts = items.map(x => ({
      id: uid(), merchantId: x.merchantId,
      cust: { name: x.name, phone: x.phone, phone2: x.phone2 || '', gov: x.gov, area: x.area || '', addr: x.addr },
      desc: x.desc || '',
      cod: x.cod, fee: x.fee, state: 'مرفوع', courierId: 0, branchId: me.branch || 1, moveTo: 0, reason: '', cash: 0, paid: 0, attempts: [],
      hist: [{ ts: now(), by: me.name, text: 'رفع بوليصة من ملف استيراد' }]
    }));
    const fin = nums => {
      drafts.forEach((d2, i) => db.orders.push(Object.assign({}, d2, { num: nums[i] })));
      const n = drafts.length;
      db.imp = { items: [], bad: 0, done: n, error: '' };
      logAct('استورد ' + n + ' بوليصة من ملف CSV');
      notify(['manager', 'staff'], n + ' بوليصة استُوردت من ملف');
      render();
    };
    if (!FB_ONLINE || !FBX) { fin(numsLocal(drafts.length)); return; }
    fbCreateOrders(drafts).then(fin).catch(err => {
      console.warn('import', (err && (err.code || err.message)) || err);
      db.imp = Object.assign({}, db.imp, { error: 'لم يتم الاستيراد. حاول مرة أخرى — لم يُحفظ أي طلب ولم يُصرف أي رقم.' });
      render();
    });
    return;
  }
  if (t = e.target.closest('[data-rperiod]')) {
    if (!can('report.view')) return;
    const from = db.rfrom || now().slice(0, 10), to = db.rto || now().slice(0, 10);
    const inRangeOf = t => !!t && t >= from && t <= to;
    const createdIn = x => inRangeOf(dayOf((x.hist[0] || {}).ts));
    const deliveredIn = x => inRangeOf(dayOf(lastTs(x, 'تم التسليم')));
    const returnedIn = x => inRangeOf(dayOf(lastTs(x, 'مرتجع')));
    const period = myOrders().filter(createdIn);
    const done = myOrders().filter(x => x.state === 'تم التسليم' && deliveredIn(x));
    const collected = done.reduce((a, x) => a + (x.cod || 0), 0);
    const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
    const commTaken = done.filter(x => x.cash && x.commTaken).reduce((a, x) => a + (x.comm || 0), 0);
    const commPaid = (db.custodies || []).filter(c => c.type === 'commission' && String(c.ts || '').slice(0, 10) >= from && String(c.ts || '').slice(0, 10) <= to).reduce((a, c) => a + (c.cash || 0), 0);
    const paidOut = done.filter(x => x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
    const withCourier = myOrders().filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder).reduce((a, x) => a + (x.cod || 0), 0);
    const withStaff = myOrders().filter(x => x.holder).reduce((a, x) => a + cashOf([x]), 0);
    const owedCouriers = db.users.filter(u => u.role === 'courier').reduce((a, u) => a + courierOwed(u.id), 0);
    const owedMerchants = myOrders().filter(x => x.state === 'تم التسليم' && !x.paid).reduce((a, x) => a + (x.cod || 0) - (x.fee || 0), 0);
    $('#printArea').innerHTML = wbBox('تقرير التحصيل والعهد', [
      ['من', from], ['لـ', to],
      ['بوالص في الفترة', String(period.length)],
      ['تسليمات', String(done.length)],
      ['مرتجعات', String(myOrders().filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && returnedIn(x)).length)]
    ], done.map(x => canFee() ? [code(x), x.cust.name, money(x.cod), money(x.fee), money((x.cod || 0) - (x.fee || 0))] : [code(x), x.cust.name, money(x.cod)]),
    [['التحصيل من المناديب', money(collected)]]
      .concat(canFee() ? [['شحن الشركة', money(fees)]] : [])
      .concat([['عمولة المندوبين (مخصومة + مصروفة)', money(commTaken + commPaid)]])
      .concat(canFee() ? [['دُفع للتجار', money(paidOut)], ['صافي الشركة من المسلّم', money(companyNetOf(done))]] : [])
      .concat([['أموال مع المندوبين', money(withCourier)],
        ['أموال مع الموظفين', money(withStaff)],
        ['مستحق للمندوبين', money(owedCouriers)]])
      .concat(canFee() ? [['مستحق للتجار', money(owedMerchants)]] : []));
    window.print(); return;
  }
  if (t = e.target.closest('[data-csv]')) {
    if (me.role !== 'manager') return;
    downloadCsv(); return;
  }
  if (t = e.target.closest('[data-mycsv]')) {
    if (me.role !== 'merchant' || !can('report.view')) return;
    const mine = db.orders.filter(x => x.merchantId === me.id);
    downloadText('meteors-my-orders-' + now().slice(0, 10) + '.csv', csvMine(mine));
    logAct('نزّل شحناته CSV (' + mine.length + ' شحنة)');
    save(); return;
  }
  if (t = e.target.closest('[data-print]')) {
    const x = db.orders.find(v => v.id == t.dataset.print);
    if (!canPrintOrder(x)) return;
    printWaybills([x]);
    return;
  }
  if (t = e.target.closest('[data-wbp]')) {
    db.wbPaper = t.dataset.wbp;
    if (wbPer() > wbPerMax(db.wbPaper)) db.wbPer = wbPerMax(db.wbPaper);
    render(); return;
  }
  if (t = e.target.closest('[data-wbn]')) { db.wbPer = Math.min(Number(t.dataset.wbn) || 1, wbPerMax(wbPaper())); render(); return; }
  if (t = e.target.closest('[data-wbc]')) { db.wbCopies = Math.min(Math.max(Number(t.dataset.wbc) || 1, 1), 3); render(); return; }
  if (t = e.target.closest('[data-wbsel]')) {
    const ids = [];
    document.querySelectorAll('[data-wpick]:checked').forEach(el => ids.push(Number(el.dataset.wpick)));
    const list = ids.map(id => db.orders.find(x => x.id === id)).filter(canPrintOrder);
    if (!list.length) { alert('اختر شحنة واحدة على الأقل من عمود التحديد.'); return; }
    printWaybills(list); return;
  }
  if (t = e.target.closest('[data-wblast]')) {
    if (!can('orders.view')) return;
    const k = t.dataset.wblast === 'send' ? 'lastSend' : 'lastRecv';
    printWaybills((db[k] || []).map(id => db.orders.find(x => x.id === id)).filter(canPrintOrder));
    return;
  }
  if (t = e.target.closest('[data-wbcourier]')) {
    if (me.role !== 'courier') return;
    printWaybills(courierOpen(me.id));
    return;
  }
  if (t = e.target.closest('[data-attempt]')) {
    if (me.role !== 'courier') return;
    const x = db.orders.find(v => v.id == t.dataset.attempt);
    if (!x || x.courierId !== me.id || x.state !== 'قيد التوصيل') return;
    const mx = maxAtt();
    if (attUsed(x) >= mx) { alert('وصلت الحد الأقصى للمحاولات (' + mx + '). يجب إرجاع الشحنة أو التواصل مع المكتب.'); return; }
    const sel = document.querySelector('#attSel') || document.querySelector('[data-attcard="' + x.id + '"]');
    const reason = (sel && sel.value) || attReasons()[0];
    x.attempts = x.attempts || [];
    x.attempts.push({ ts: now(), by: me.name, reason: reason });
    logAct('محاولة تسليم ' + code(x) + ': ' + reason + ' (' + x.attempts.length + ' من ' + mx + ')');
    x.hist.push({ ts: now(), by: me.name, text: 'محاولة تسليم (' + x.attempts.length + ' من ' + mx + '): ' + reason });
    notify(['manager', 'staff'], 'محاولة تسليم ' + code(x) + ' — ' + reason);
    notify(['merchant'], 'محاولة تسليم فاشلة على ' + code(x) + ' — ' + reason, [x.merchantId]);
    if (x.attempts.length >= mx) notify(['manager'], code(x) + ' وصل ' + x.attempts.length + ' محاولات تسليم، يحتاج قرار مرتجع');
    render(); return;
  }
  if (t = e.target.closest('[data-deliver]')) {
    if (me.role !== 'courier') return;
    const x = db.orders.find(v => v.id == t.dataset.deliver);
    if (!x || x.courierId !== me.id || x.state !== 'قيد التوصيل') return;
    x.state = 'تم التسليم'; x.hist.push({ ts: now(), by: me.name, text: 'تم التسليم والتحصيل ' + x.cod });
    const lim = courierLimit(me);
    const heldNow = db.orders.filter(v => v.courierId === me.id && v.state === 'تم التسليم' && !v.cash).reduce((a, v) => a + (v.cod || 0), 0);
    if (lim && heldNow > lim) notify(['manager'], 'المندوب ' + me.name + ' معه ' + money(heldNow) + '، فوق حده الأقصى');
    logAct('سلّم ' + code(x) + ' وحصّل ' + money(x.cod));
    notify(['manager', 'staff', 'merchant'], 'المندوب سلّم الشحنة ' + code(x), [x.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-return]')) {
    if (me.role !== 'courier') return;
    const x = db.orders.find(v => v.id == t.dataset.return);
    if (!x || x.courierId !== me.id || x.state !== 'قيد التوصيل') return;
    const sel = document.querySelector('#retSel') || document.querySelector('[data-retcard="' + x.id + '"]');
    const r = String((sel && sel.value) || retReasons()[0] || '').trim();
    if (!r) { alert('اختر سبب الإرجاع أولًا.'); return; }
    if (!confirm('إرجاع الشحنة ' + code(x) + ' بسبب «' + r + '»؟')) return;
    x.state = 'قيد المرتجع'; x.reason = r; x.hist.push({ ts: now(), by: me.name, text: 'مرتجع: ' + r });
    logAct('أعاد الطلب ' + code(x) + ': ' + r);
    notify(['manager', 'staff', 'merchant'], 'المندوب أعاد الطلب ' + code(x) + ' — ' + r, [x.merchantId]);
    render(); return;
  }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'f') {
    e.preventDefault();
    if (!can('orders.create')) { alert('غير مسموح لك برفع طلب جديد. تواصل مع الشركة.'); return; }
    const f = new FormData(e.target);
    const merchantId = me.role === 'merchant' ? me.id : Number(f.get('merchantId'));
    const govIn = String(f.get('cgov') || '').trim();
    const listFee = feeFor(merchantId, govIn);
    const feeIn = Number(f.get('fee')) || 0;
    const feeOut = (canFee() && canOverrideFee()) ? feeIn : (listFee || feeIn);
    if (me.role === 'merchant' && !(feeOut > 0)) {
      alert('هذه المحافظة غير مغطاة في قائمة أسعارك. تواصل مع الشركة قبل رفع البوليصة.');
      return;
    }
    const ph1 = normPhone(f.get('cphone'));
    const ph2 = normPhone(f.get('cphoneB'));
    if (!phoneOk(ph1)) { alert(PHONE_MSG); return; }
    if (String(f.get('cphoneB') || '').trim() && !phoneOk(ph2)) { alert('رقم الهاتف الثاني: ' + PHONE_MSG); return; }
    const draft = {
      id: uid(), merchantId: merchantId,
      cust: { name: f.get('cname'), phone: ph1, phone2: ph2, gov: f.get('cgov'), area: String(f.get('carea') || '').trim(), addr: f.get('caddr') },
      desc: String(f.get('desc') || '').trim(),
      cod: Number(f.get('cod')) || 0, fee: feeOut, state: 'مرفوع', courierId: 0, branchId: me.branch || 1, moveTo: 0, reason: '', cash: 0, paid: 0, attempts: [],
      hist: [{ ts: now(), by: me.name, text: 'تم رفع البوليصة' }]
    };
    const done = nums => {
      db.orders.push(Object.assign({}, draft, { num: nums[0] }));
      logAct('رفع بوليصة ' + code(db.orders[db.orders.length - 1]) + ' لـ ' + userName(merchantId) + (canFee() ? ' بمبلغ ' + money(feeOut) : ''));
      notify(['manager', 'staff'], 'بوليصة جديدة من ' + (me.role === 'merchant' ? me.name : userName(merchantId)) +
        (canFee() && listFee && feeOut !== listFee ? ' — سعر شحن مخصص ' + money(feeOut) + ' بدل ' + money(listFee) : ''));
      db.view = me.role === 'merchant' ? 'mdash' : 'ship';
      render();
    };
    const btn = e.target.querySelector('button[type="submit"]');
    const old = btn ? btn.textContent : '';
    const fail = msg => {
      if (btn) { btn.disabled = false; btn.textContent = old; }
      const box = document.querySelector('#orderErr');
      if (box) {
        box.innerHTML = '<b>' + msg + '</b> <button type="button" class="mini" data-retryorder="1">حاول مرة أخرى</button>';
        box.hidden = false;
      } else { alert(msg); }
    };
    if (!FB_ONLINE || !FBX) { done(numsLocal(1)); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; }
    fbCreateOrders([draft]).then(nums => { done(nums); })
      .catch(err => {
        console.warn('create order', (err && (err.code || err.message)) || err);
        fail('لم يُحفظ الطلب. توقف الاتصال أو الخدمة — بياناتك ما زالت في النموذج، اضغط «حاول مرة أخرى».');
      });
    return;
  }
  if (e.target.id === 'ef') {
    e.preventDefault();
    const x = db.orders.find(v => v.id === db.edit);
    if (!x || !canEditOrder(x)) { db.edit = 0; render(); return; }
    const f = new FormData(e.target);
    const fields = [], ch = [];
    [['cname', 'name', 'اسم العميل'], ['cphone', 'phone', 'الهاتف'], ['cphoneB', 'phone2', 'هاتف ٢'], ['cgov', 'gov', 'المحافظة'], ['carea', 'area', 'المنطقة'], ['caddr', 'addr', 'العنوان']].forEach(function (k) {
      const raw = f.get(k[0]);
      if (raw === null || raw === undefined) return;
      const v = String(raw);
      const was = String(x.cust[k[1]] || '');
      if (was !== v) {
        fields.push({ key: k[1], label: k[2], from: was, to: v });
        ch.push(k[2] + ': ' + (was || '—') + ' ← ' + (v || '—'));
      }
    });
    const descNow = String(f.get('desc') === null ? (x.desc || '') : f.get('desc')).trim();
    if (String(x.desc || '') !== descNow) {
      fields.push({ key: 'desc', label: 'وصف المنتج', from: String(x.desc || ''), to: descNow });
      ch.push('وصف المنتج: ' + (x.desc || '—') + ' ← ' + (descNow || '—'));
    }
    const cod = Number(f.get('cod')) || 0;
    const govNow = String(f.get('cgov') || x.cust.gov);
    const listFee2 = feeFor(x.merchantId, govNow);
    const hasFeeIn = f.get('fee') !== null && f.get('fee') !== undefined;
    const feeIn2 = hasFeeIn ? (Number(f.get('fee')) || 0) : (x.fee || 0);
    const fee = hasFeeIn
      ? ((canFee() && canOverrideFee()) ? feeIn2 : (listFee2 || feeIn2))
      : (govNow !== String(x.cust.gov || '') && listFee2 ? listFee2 : (x.fee || 0));
    if (cod !== (x.cod || 0)) {
      fields.push({ key: 'cod', label: 'المبلغ المطلوب', from: x.cod || 0, to: cod, money: true });
      ch.push('المبلغ المطلوب: ' + money(x.cod) + ' ← ' + money(cod));
    }
    if (fee !== (x.fee || 0)) {
      fields.push({ key: 'fee', label: 'سعر الشحن', from: x.fee || 0, to: fee, money: true });
      if (canFee()) ch.push('سعر الشحن: ' + money(x.fee) + ' ← ' + money(fee) + (listFee2 && fee !== listFee2 ? ' (قائمة: ' + money(listFee2) + ')' : ''));
    }
    if (!fields.length) { db.edit = 0; render(); return; }
    // التاجر بعد «مرفوع»: طلب موافقة، لا تعديل مباشر
    if (me.role === 'merchant' && x.state !== 'مرفوع') {
      if (pendingEdit(x.id)) { alert('يوجد طلب تعديل على هذا الطلب في انتظار الموافقة بالفعل.'); db.edit = 0; render(); return; }
      db.edits = db.edits || [];
      db.edits.unshift({ id: uid(), ts: now(), orderId: x.id, merchantId: me.id, by: me.name, byId: me.id, status: 'pending', fields: fields });
      x.hist.push({ ts: now(), by: me.name, text: 'طلب تعديل من التاجر — بانتظار الموافقة (' + ch.join(' | ') + ')' });
      logAct('طلب تعديل على ' + code(x) + ' من ' + me.name + ': ' + ch.join(' | '));
      notify(['manager', 'staff'], 'طلب تعديل من ' + me.name + ' على ' + code(x) + ' — بانتظار الموافقة');
      db.edit = 0; db.view = 'mdash'; render();
      alert('أُرسل طلبك إلى الشركة وهو بانتظار الموافقة. يبقى الطلب كما هو حتى تتم الموافقة.');
      return;
    }
    fields.forEach(function (fd) {
      if (fd.key === 'cod' || fd.key === 'fee') x[fd.key] = Number(fd.to) || 0;
      else if (fd.key === 'desc') x.desc = String(fd.to);
      else x.cust[fd.key] = String(fd.to);
    });
    x.hist.push({ ts: now(), by: me.name, text: 'تعديل بيانات — ' + ch.join(' | ') });
    logAct('عدّل بيانات ' + code(x) + ': ' + ch.join(' | '));
    notify(['manager', 'staff'], 'تعديل على ' + code(x) + ' بواسطة ' + me.name);
    db.edit = 0; render(); return;
  }
  if (e.target.id === 'nf') {
    e.preventDefault();
    if (!can('orders.note')) return;
    const f = new FormData(e.target);
    const x = db.orders.find(v => v.id === Number(f.get('oid')));
    if (!x) return;
    if (me.role === 'merchant' && x.merchantId !== me.id) return;
    if (!salesOwns(x)) return;
    const type = String(f.get('ntype') || 'ملاحظة');
    const text = String(f.get('ntext') || '').trim();
    if (!text) return;
    x.notes = x.notes || [];
    x.notes.unshift({ id: uid(), ts: now(), by: me.name, role: ROLE[me.role], type: type, text: text });
    x.hist.push({ ts: now(), by: me.name, text: type + ': ' + text });
    logAct('سجّل «' + type + '» على ' + code(x) + ': ' + text);
    if (me.role === 'merchant' || me.role === 'sales') notify(['manager', 'staff'], type + ' على ' + code(x) + ' من ' + (me.role === 'sales' ? 'مندوب المبيعات ' : 'التاجر ') + me.name);
    else if (type === 'شكوى' || type === 'العميل طلب تأجيل') notify(['manager'], type + ' على ' + code(x) + ' من ' + me.name + ': ' + text.slice(0, 80));
    db.noteFor = 0; render(); return;
  }
  if (e.target.id === 'ff') {
    e.preventDefault();
    if (!can('orders.note')) return;
    const f = new FormData(e.target);
    const x = db.orders.find(v => v.id === Number(f.get('oid')));
    if (!x || !salesOwns(x) || x.needFollow) return;
    const note = String(f.get('fnote') || '').trim();
    x.needFollow = { by: me.name, byId: me.id, role: ROLE[me.role], ts: now(), note: note };
    x.hist.push({ ts: now(), by: me.name, text: 'طلب متابعة من ' + ROLE[me.role] + (note ? ': ' + note : '') });
    logAct('طلب متابعة على ' + code(x) + (note ? ': ' + note : ''));
    notify(['manager', 'staff', 'cs'], 'متابعة مطلوبة على ' + code(x) + ' — ' + userName(x.merchantId) + ' (من ' + me.name + ')' + (note ? ': ' + note : ''), null);
    db.followFor = 0; render(); return;
  }
  if (/^fc[0-9]+$/.test(e.target.id)) {
    e.preventDefault();
    if (!can('follow.resolve')) return;
    const f = new FormData(e.target);
    const x = db.orders.find(v => v.id === Number(f.get('oid')));
    if (!x || !x.needFollow) return;
    const note = String(f.get('fres') || '').trim();
    if (!note) return;
    closeFollow(x, note);
    render(); return;
  }
  if (e.target.id === 'uf') {
    e.preventDefault();
    if (!can('users.add')) return;
    const f = new FormData(e.target);
    const name = String(f.get('uname') || '').trim();
    const role = String(f.get('urole') || 'staff');
    if (!name) return;
    const appRole = FB_ONLINE ? (FB_APP_ROLE[role] || 'staff') : role;
    if (!mayAddRole(appRole)) { alert('لا تملك صلاحية إنشاء حساب بدور ' + (ROLE[appRole] || role) + '.'); return; }
    const reqPerms = [];
    f.forEach((v, k) => { if (k.indexOf('perm:') === 0 && v) reqPerms.push(k.slice(5)); });
    if (me.role !== 'manager') {
      const extra = reqPerms.filter(k => grantablePerms().indexOf(k) < 0);
      if (extra.length) { alert('لا يمكنك منح صلاحية لا تملكها: ' + extra.map(permLabel).join('، ')); return; }
    }
    if (FB_ONLINE) {
      const emailIn = String(f.get('uemail') || '').trim();
      const phoneIn = String(f.get('uphone') || '').trim();
      const userIn = String(f.get('uusername') || '').trim().toLowerCase();
      const pass = String(f.get('upass') || '');
      if (!FB_ROLE_LABEL[role]) return;
      if (phoneIn && !phoneOk(phoneIn)) { alert(PHONE_MSG); return; }
      if (pass.length < 6) { alert('كلمة المرور يجب ألا تقل عن ٦ أحرف.'); return; }
      if (!emailIn && !phoneIn && !userIn) { alert('اكتب بريدًا إلكترونيًا أو رقم هاتف أو اسم مستخدم، فبها يتم الدخول.'); return; }
      const pKey = phoneIn ? normIdent(phoneIn) : '';
      const uKey = userIn || '';
      const dupe = db.users.some(u => (pKey && u.phone && normPhone(u.phone) === normPhone(pKey)) || (uKey && String(u.username || '').toLowerCase() === uKey));
      if (dupe) { alert(pKey && db.users.some(u => u.phone && normPhone(u.phone) === normPhone(pKey)) ? 'رقم الهاتف مستخدم بالفعل لحساب آخر.' : 'اسم المستخدم مستخدم بالفعل.'); return; }
      const perms = reqPerms.slice();
      const recIn = Number(f.get('urecid')) || 0;
      const newId = recIn || uid();
      const btn = e.target.querySelector('button[type="submit"]');
      const reset = () => { if (btn) { btn.disabled = false; btn.textContent = 'إضافة'; } };
      if (btn) { btn.disabled = true; btn.textContent = 'جارٍ التنفيذ…'; }
      Promise.all([pKey ? fbIdentTaken(pKey) : false, uKey ? fbIdentTaken(uKey) : false]).then(res => {
        if (res[0]) { reset(); alert('رقم الهاتف مستخدم بالفعل لحساب آخر.'); return; }
        if (res[1]) { reset(); alert('اسم المستخدم مستخدم بالفعل.'); return; }
        const authEmail = emailIn || ('u' + newId + '@meteors-express.internal');
        return fbCreateUser({
          id: newId, name: name, email: authEmail, emailInternal: !emailIn,
          phone: phoneIn, username: userIn, pass: pass, fbRole: role,
          on: !!f.get('uon'), branch: Number(f.get('ubranch')) || 1, perms: perms, createdBy: me.id
        }).then(newUid => {
          const u = {
            id: newId, uid: newUid, name: name, email: authEmail, emailInternal: !emailIn,
            phone: phoneIn, username: userIn, user: userIn || authEmail, pass: '',
            role: FB_APP_ROLE[role] || 'staff', fbRole: role, branch: Number(f.get('ubranch')) || 1,
            on: !!f.get('uon'), perms: perms, addRoles: [], createdBy: me.id
          };
          if (role === 'merchant') { u.priceList = 0; u.terms = ''; if (!perms.length) u.perms = MPERMS_DEFAULT.slice(); }
          if (role === 'sales') u.comm = { mode: 'percent', value: 0 };
          db.users = db.users.filter(x => x.id !== newId);
          db.users.push(u);
          logAct('أضاف مستخدم ' + name + ' (' + FB_ROLE_LABEL[role] + ')' + (perms.length ? ' بصلاحيات: ' + perms.length : ''));
          notify(['manager'], 'مستخدم جديد: ' + name + ' — ' + FB_ROLE_LABEL[role]);
          render();
        });
      }).catch(err => { reset(); alert(fbUserErr(err)); });
      return;
    }
    if (!ROLE[role]) return;
    const dPhone = String(f.get('uphone') || '').trim();
    const dUser = String(f.get('uusername') || '').trim().toLowerCase();
    if (dPhone && !phoneOk(dPhone)) { alert(PHONE_MSG); return; }
    const clash = identConflict(dPhone, dUser, 0);
    if (clash === 'phone') { alert('رقم الهاتف مستخدم بالفعل لحساب آخر.'); return; }
    if (clash === 'username') { alert('اسم المستخدم مستخدم بالفعل.'); return; }
    const id = uid();
    const u = { id: id, name: name, user: dUser || ('user' + id), pass: '1234', role: role, branch: Number(f.get('ubranch')) || 1, on: true, phone: dPhone, username: dUser, addRoles: [], createdBy: me.id };
    if (role === 'merchant') { u.priceList = 0; u.terms = ''; u.perms = MPERMS_DEFAULT.slice(); }
    else if (reqPerms.length) u.perms = reqPerms.slice();
    else if (ROLE_PERMS[role]) u.perms = ROLE_PERMS[role].slice();
    if (role === 'sales') { u.comm = { mode: 'percent', value: 0 }; }
    db.users.push(u);
    logAct('أضاف مستخدم ' + name + ' (' + ROLE[role] + ')' + (u.perms ? ' بصلاحيات: ' + u.perms.length : ''));
    notify(['manager'], 'مستخدم جديد: ' + name + ' — ' + ROLE[role]);
    render(); return;
  }
  if (e.target.id === 'pwf') {
    e.preventDefault();
    if (!FB_ONLINE || !FBX || !FBX.auth.currentUser) { alert('تغيير كلمة المرور متاح في النسخة المتصلة فقط.'); return; }
    const f = new FormData(e.target);
    const oldP = String(f.get('pwold') || '');
    const n1 = String(f.get('pwnew') || '');
    const n2 = String(f.get('pwnew2') || '');
    if (n1.length < 6) { alert('كلمة المرور الجديدة ٦ أحرف على الأقل.'); return; }
    if (n1 !== n2) { alert('التأكيد لا يطابق كلمة المرور الجديدة.'); return; }
    const cu = FBX.auth.currentUser;
    cu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(cu.email, oldP))
      .then(() => cu.updatePassword(n1))
      .then(() => { alert('تم تغيير كلمة المرور.'); e.target.reset(); })
      .catch(err => {
        const c = (err && err.code) || '';
        if (c === 'auth/wrong-password' || c === 'auth/invalid-credential') alert('كلمة المرور الحالية غير صحيحة.');
        else if (c === 'auth/weak-password') alert('كلمة المرور الجديدة ضعيفة، يجب ألا تقل عن ٦ أحرف.');
        else if (c === 'auth/requires-recent-login') alert('سجّل الخروج ثم الدخول من جديد، وبعدها غيّر كلمة المرور.');
        else alert(fbErrMsg(err));
      });
    return;
  }
  if (e.target.id === 'rpw') {
    e.preventDefault();
    if (!can('users.manage') || !FB_ONLINE) return;
    const f = new FormData(e.target);
    const email = String(f.get('remail') || '').trim();
    if (!email) return;
    fbResetPw(email).then(() => {
      alert('أُرسل رابط إعادة التعيين إلى ' + email + '.');
      db.resetFor = 0; render();
    }).catch(err => alert(fbUserErr(err)));
    return;
  }
  if (e.target.id === 'mf') {
    e.preventDefault();
    if (!can('users.manage')) return;
    const f = new FormData(e.target);
    const nm = String(f.get('mname') || '').trim();
    if (!nm) return;
    const mph = normPhone(f.get('mphone'));
    if (!phoneOk(mph)) { alert(PHONE_MSG); return; }
    const id = uid();
    db.users.push({ id: id, name: nm, user: 'merchant' + id, pass: '1234', role: 'merchant', on: true,
      phone: mph, gov: String(f.get('mgov') || ''), addr: String(f.get('maddr') || ''),
      priceList: Number(f.get('mlist')) || 0, terms: '', perms: MPERMS_DEFAULT.slice() });
    logAct('أضاف تاجر ' + nm);
    render(); return;
  }
  if (e.target.id === 'cf') {
    e.preventDefault();
    if (!can('users.manage')) return;
    const f = new FormData(e.target);
    const nm = String(f.get('cname2') || '').trim();
    if (!nm) return;
    const cph = normPhone(f.get('cphone2'));
    if (!phoneOk(cph)) { alert(PHONE_MSG); return; }
    const id = uid();
    db.users.push({ id: id, name: nm, user: 'courier' + id, pass: '1234', role: 'courier', on: true,
      phone: cph, branch: Number(f.get('cbranch')) || 1,
      cashMin: 0, cashMax: (db.settings && db.settings.cashLimit) || 0 });
    logAct('أضاف مندوب ' + nm);
    render(); return;
  }
  if (e.target.id === 'pf2') {
    e.preventDefault();
    if (!canManageUsers()) return;
    const f = new FormData(e.target);
    const u = db.users.find(v => v.id === Number(f.get('uid')));
    if (!u || isOwnerUser(u)) return;
    if (me.role !== 'manager') { alert('لا يمكنك تعديل حساب أعلى منك.'); return; }
    if (!mayTouchUser(u)) { alert('لا يمكنك تعديل حساب أعلى منك.'); return; }
    const plist = permsListFor(u);
    const picked = plist.filter(p => f.get('perm:' + p[0])).map(p => p[0]);
    const roles = [];
    f.forEach((v, k) => { if (k.indexOf('addrole:') === 0 && v) roles.push(k.slice(8)); });
    if (me.role !== 'manager') {
      const extra = picked.filter(k => grantablePerms().indexOf(k) < 0);
      if (extra.length) { alert('لا يمكنك منح صلاحية لا تملكها: ' + extra.map(permLabel).join('، ')); return; }
      const badRoles = roles.filter(r => delegableRoles().indexOf(r) < 0);
      if (badRoles.length) { alert('لا يمكنك منح دور لا تملكه: ' + badRoles.map(r => ROLE[r] || r).join('، ')); return; }
    }
    u.perms = u.role === 'manager' ? picked.filter(function (k) { return k === 'fee.view'; }) : picked;
    u.addRoles = u.role === 'manager' ? [] : roles.filter(r => ADD_ROLES.indexOf(r) >= 0);
    logAct('عدّل صلاحيات ' + u.name + ': ' + picked.length + ' من ' + plist.length +
      (u.addRoles.length ? '، ينشئ: ' + u.addRoles.map(r => ROLE[r] || r).join('، ') : ''));
    render(); return;
  }
  if (e.target.id === 'prof') {
    e.preventDefault();
    const f = new FormData(e.target);
    const pph = normPhone(f.get('phone'));
    if (String(f.get('phone') || '').trim() && !phoneOk(pph)) { alert(PHONE_MSG); return; }
    me.name = f.get('name'); me.phone = pph; me.gov = f.get('gov'); me.addr = f.get('addr');
    const u = db.users.find(v => v.id === me.id);
    u.name = me.name; u.phone = me.phone; u.gov = me.gov; u.addr = me.addr;
    render(); return;
  }
  if (e.target.id === 'sf') {
    e.preventDefault();
    if (!can('settings.manage')) return;
    const f = new FormData(e.target);
    db.settings = db.settings || {};
    const before = db.settings.maxAttempts;
    db.settings.company = String(f.get('company') || 'METEORS EXPRESS');
    db.settings.numStart = Math.max(1, Number(f.get('numStart')) || 1);
    db.settings.currency = String(f.get('currency') || 'ج.م');
    db.settings.maxAttempts = Number(f.get('maxAttempts')) || 3;
    db.settings.cashLimit = Number(f.get('cashLimit')) || 0;
    db.settings.requireRemit = f.get('requireRemit') ? 1 : 0;
    db.settings.branchScope = f.get('branchScope') ? 1 : 0;
    logAct('حفظ إعدادات الشركة (محاولات: ' + before + ' ← ' + db.settings.maxAttempts + ')');
    paintBrands(); render(); return;
  }
  if (e.target.id === 'bf') {
    e.preventDefault();
    if (!can('branches.manage')) return;
    const f = new FormData(e.target);
    const nm = String(f.get('bname') || '').trim();
    if (!nm) return;
    db.branches.push({ id: uid(), name: nm });
    logAct('أضاف فرع ' + nm);
    render(); return;
  }
  if (e.target.id === 'pf') {
    e.preventDefault();
    const f = new FormData(e.target);
    db.pickups.unshift({ id: uid(), merchantId: me.id, note: f.get('note'), ts: now(), status: 'new', courierId: 0 });
    notify(['manager', 'staff'], 'طلب استلام من ' + me.name);
    render(); return;
  }
});

$('#bellBtn').addEventListener('click', () => {
  refreshBell();
  $('#drawer').classList.add('open');
});
$('#closeDrawer').addEventListener('click', () => $('#drawer').classList.remove('open'));
$('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer') $('#drawer').classList.remove('open'); });
// مسح بيانات الحساب من الجهاز: الكاش في المتصفح وكاش فايربيز على الجهاز
async function clearDeviceData() {
  try { localStorage.removeItem(KEY); } catch (e) { }
  try {
    if (FBX && FBX.db) {
      FBX.db.terminate();
      await FBX.db.clearPersistence();
    }
  } catch (e) { }
}
$('#outBtn').addEventListener('click', async () => {
  const wasOnline = FB_ONLINE;
  try { if (wasOnline && FBX) await FBX.auth.signOut(); } catch (e) { }
  FB_ONLINE = false;
  me = null;
  try { sessionStorage.removeItem(SKEY); sessionStorage.removeItem('meteors_updated'); } catch (e) { }
  if (wasOnline) {
    // هاتف مشترك: لا يبقى أي شيء من هذا الحساب على الجهاز
    await clearDeviceData();
    db = null;
    location.reload();
    return;
  }
  // النسخة التجريبية على الجهاز: بيانات وهمية، ولا يُمسح حساب حقيقي
  render();
});

$('#loginUserBtn').addEventListener('click', () => {
  const id = Number($('#loginUser').value);
  const u = db.users.find(x => x.id === id && x.on);
  if (!u) { $('#loginErr').textContent = 'اختر حسابًا من القائمة.'; return; }
  $('#loginErr').textContent = '';
  me = u; db.view = ''; clearSearch(); sessionStorage.setItem(SKEY, u.id); render();
});

$('#login').addEventListener('click', e => {
  const b = e.target.closest('[data-role]');
  if (!b) return;
  const u = db.users.find(x => x.role === b.dataset.role && x.on);
  if (!u) { $('#loginErr').textContent = 'لا يوجد مستخدم بهذا الدور.'; return; }
  $('#loginErr').textContent = '';
  me = u; db.view = ''; clearSearch(); sessionStorage.setItem(SKEY, u.id); render();
});

// عدد المحدد في كل جدول، وزر الطباعة يحمل العدد الحالي
function syncPickCounts() {
  document.querySelectorAll('[data-countgrp]').forEach(function (el) {
    el.textContent = document.querySelectorAll('input.pick[data-pickgrp="' + el.dataset.countgrp + '"]:checked').length;
  });
  const b = document.querySelector('#wpickBtn');
  if (b) {
    const n = document.querySelectorAll('input.pick[data-pickgrp="ship"]:checked').length;
    b.textContent = n ? 'طباعة المحدد (' + n + ')' : 'طباعة المحدد';
    b.classList.toggle('off', !n);
  }
}

document.addEventListener('change', e => {
  if (e.target.classList && e.target.classList.contains('pick')) {
    syncPickCounts();
    return;
  }
  if (e.target.id === 'impFile') {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { db.imp = impParse(String(rd.result || '')); render(); };
    rd.readAsText(f, 'utf-8');
    return;
  }
  if (e.target.id === 'cq') { db.cq = String(e.target.value || ''); render(); return; }
  if (e.target.id === 'aq2') { db.aq2 = String(e.target.value || ''); render(); return; }
  if (e.target.id === 'settleMerchant') { db.settlePick = Number(e.target.value) || 0; render(); return; }
  if (e.target.id === 'dfrom') { db.dfrom = String(e.target.value || ''); render(); return; }
  if (e.target.id === 'dto') { db.dto = String(e.target.value || ''); render(); return; }
  if (e.target.id === 'rfrom') { db.rfrom = String(e.target.value || ''); render(); return; }
  if (e.target.id === 'rto') { db.rto = String(e.target.value || ''); render(); return; }
  const form = e.target.closest('#f') || e.target.closest('#ef');
  if (!form) return;
  const govEl = form.querySelector('[name="cgov"]');
  const feeEl = form.querySelector('[name="fee"]');
  if (!govEl || !feeEl) return;
  const mEl = form.querySelector('[name="merchantId"]');
  const editing = form.id === 'ef' ? db.orders.find(v => v.id === db.edit) : null;
  const mid = mEl ? Number(mEl.value) : (editing ? editing.merchantId : me.id);
  const gov = String(govEl.value).trim();
  const v = feeFor(mid, gov);
  if (v > 0) feeEl.value = v;
  const note = form.querySelector('#feeNote');
  if (note) note.textContent = v > 0
    ? 'سعر الشحن ' + money(v) + ' لمحافظة ' + gov + ' من قائمة أسعارك.'
    : (gov ? 'هذه المحافظة غير مغطاة في قائمة أسعارك. تواصل مع الشركة.' : 'يُحدَّد سعر الشحن من قائمة أسعار الشركة حسب المحافظة.');
});

let searchTimer = null;
function searchRender(fn) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(fn, 140);
}
document.addEventListener('input', e => {
  if (e.target.id === 'mq') {
    db.mq = e.target.value;
    searchRender(render);
    return;
    render();
    const boxM = $('#mq');
    if (boxM) { boxM.focus(); boxM.setSelectionRange(e.target.value.length, e.target.value.length); }
    return;
  }
  if (e.target.id === 'cq' || e.target.id === 'aq2') {
    db[e.target.id] = e.target.value;
    searchRender(render);
    return;
    render();
    const bx = document.querySelector('#' + e.target.id);
    if (bx) { bx.focus(); bx.setSelectionRange(e.target.value.length, e.target.value.length); }
    return;
  }
  if (e.target.id === 'aq') {
    db.aq = e.target.value;
    searchRender(render);
    return;
    render();
    const box2 = $('#aq');
    if (box2) { box2.focus(); box2.setSelectionRange(e.target.value.length, e.target.value.length); }
    return;
  }
  if (e.target.id !== 'q') return;
  db.q = e.target.value;
  const pos = e.target.value.length;
  db.limitN = 60;
  searchRender(() => {
    render();
    const box = $('#q');
    if (box) { box.focus(); box.setSelectionRange(pos, pos); }
  });
});

// تسجيل service worker: يعمل من أي مكان على الويب (GitHub Pages أو مجلد)، ولا يعمل من ملف على الجهاز
// إذا نزلت نسخة جديدة على السيرفر، يعرض البرنامج المحفوظ فورًا ويجلب الجديد في الخلفية ثم يعيد التحميل مرة واحدة
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type !== 'meteors-updated') return;
    if (sessionStorage.getItem('meteors_updated')) return;
    sessionStorage.setItem('meteors_updated', '1');
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(r => { try { r.update(); } catch (e) { } })
      .catch(() => { });
    // فحص النسخة: نقرأ app.js من الخادم ونقارن البصمة — إذا تغيّرت نعيد التحميل مرة واحدة
    setTimeout(() => {
      fetch('app.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => {
        if (!t || t.indexOf("const BUILD = '" + BUILD + "'") >= 0) return;
        if (sessionStorage.getItem('meteors_updated')) return;
        sessionStorage.setItem('meteors_updated', '1');
        location.reload();
      }).catch(() => { });
    }, 1200);
  });
}

const themeBtn = $('#themeBtn');
if (localStorage.getItem('meteors_theme') === 'light') { document.body.classList.add('light'); themeBtn.textContent = 'نهاري'; }
themeBtn.addEventListener('click', () => {
  document.body.classList.toggle('light');
  const light = document.body.classList.contains('light');
  themeBtn.textContent = light ? 'نهاري' : 'ليلي';
  localStorage.setItem('meteors_theme', light ? 'light' : 'dark');
});


/* ===== Firebase — مشروع meteors-express =====
   يعمل الملف نفسه على الجهاز (تجريبي) عند انقطاع الشبكة أو غياب الإعداد،
   ويعمل على Firestore وEmail/Password إذا كان الإعداد موجودًا. */
const FB_CFG = {
  apiKey: 'AIzaSyBDX-k7Jjw9hgyIfC-b2xq_AvUeRPsgDOY',
  authDomain: 'meteors-express.firebaseapp.com',
  projectId: 'meteors-express',
  storageBucket: 'meteors-express.firebasestorage.app',
  messagingSenderId: '748866861998',
  appId: '1:748866861998:web:7922604567ef68add1e63f',
  measurementId: 'G-L57E98HTDS'
};
let FBX = (function () {
  try {
    if (typeof firebase === 'undefined' || !firebase.initializeApp) return null;
    if (typeof firebase.auth !== 'function' || typeof firebase.firestore !== 'function') return null;
    const app = (firebase.apps && firebase.apps.length) ? firebase.app() : firebase.initializeApp(FB_CFG);
    const fdb = firebase.firestore();
    // كاش على الجهاز: الفتحة الثانية تقرأ من الكاش، والقراءات المدفوعة تكون التغييرات فقط
    try { fdb.enablePersistence({ synchronizeTabs: true }).catch(function () { }); } catch (e) { }
    return { app: app, auth: firebase.auth(), db: fdb, user: null, snap: null, busy: false, again: false, more: null, count: null, done: 0 };
  } catch (e) { return null; }
})();
// ?demo=1 أو meteors_offline=1 = نسخة تجريبية على الجهاز بالرغم من وجود Firebase
const FB_DEMO = /(\?|&)demo=1/.test(location.search) || localStorage.getItem('meteors_offline') === '1';
if (FB_DEMO) FBX = null;

// أدوار Firestore ← أدوار الشاشة، وصلاحيات كل دور
const FB_APP_ROLE = { owner: 'manager', manager: 'manager', accountant: 'staff', warehouse: 'staff', courier: 'courier', sales: 'sales', cs: 'cs', merchant: 'merchant' };
const FB_ROLE_LABEL = { manager: 'مدير', accountant: 'محاسب', warehouse: 'موظف مخزن', courier: 'مندوب', sales: 'مندوب مبيعات', cs: 'خدمة العملاء', merchant: 'تاجر' };
const FB_PERMS = {
  accountant: ['orders.view', 'report.view', 'money.recon', 'history.view', 'audit.view'],
  warehouse: ['orders.view', 'orders.create', 'orders.edit', 'orders.state', 'orders.assign', 'orders.batch', 'returns.handle', 'orders.note', 'orders.follow', 'report.view'],
  courier: [],
  merchant: MPERMS_DEFAULT.slice(),
  sales: ['orders.note', 'orders.follow', 'report.view'],
  cs: ['orders.note', 'orders.follow', 'follow.resolve']
};
const FB_COLLS = ['users', 'directory', 'orders', 'pickups', 'edits', 'notifs', 'audit', 'priceLists', 'branches'];

// المعرّف: رقم موبايل (أرقام فقط) أو اسم مستخدم (حروف صغيرة) أو بريد إلكتروني كما هو
// ===== أرقام الهاتف المصرية: 11 رقمًا وتبدأ بـ 01 =====
const EG_MOBILE = /^01[0-9]{9}$/;
const PHONE_MSG = 'رقم الهاتف يجب أن يكون 11 رقمًا ويبدأ بـ 01. راجع الرقم وحاول مرة أخرى.';
// توحيد الشكل: نشيل المسافات والشرطات، ونحوّل +20 أو 0020 إلى 0
function normPhone(v) {
  let s = String(v == null ? '' : v).replace(/[^0-9+]/g, '');
  if (s.indexOf('+20') === 0) s = '0' + s.slice(3);
  else if (s.indexOf('0020') === 0) s = '0' + s.slice(4);
  else if (s.indexOf('20') === 0 && s.length === 12) s = '0' + s.slice(2);
  return s.replace(/[^0-9]/g, '');
}
function phoneOk(v) { return EG_MOBILE.test(normPhone(v)); }
function phoneWarn(v) { return String(v || '').trim() && !phoneOk(v) ? ' <i class="sub2 bad2">رقم غير صحيح</i>' : ''; }
function normIdent(v) {
  let s = String(v == null ? '' : v).trim().toLowerCase();
  if (!s) return '';
  if (/^[+0-9\s()\-]+$/.test(s)) {
    s = s.replace(/[\s()\-]/g, '');
    if (s.indexOf('00') === 0) s = s.slice(2);
    s = s.replace(/^\+/, '');
    // ‎+201011112222 و201011112222 و01011112222 معرّف واحد
    if (s.length === 12 && s.indexOf('20') === 0) s = '0' + s.slice(2);
    return s;
  }
  return s;
}
function demoFind(ident, pass) {
  const k = normIdent(ident);
  if (!k) return null;
  const u = db.users.find(x => x.on && (
    normIdent(x.user) === k || normIdent(x.email) === k || (x.phone && normIdent(x.phone) === k)
  ));
  if (!u || String(u.pass || '') !== String(pass || '')) return null;
  return u;
}
function identConflict(phone, username, exceptId) {
  // يُقارن رقم الهاتف بشكل موحّد (+20 / 0020 / 0) حتى لا يتكرر الرقم نفسه بصيغتين
  const pk = phone ? normPhone(phone) : '';
  const uk = username ? String(username).trim().toLowerCase() : '';
  const hit = db.users.find(u => u.id !== exceptId && (
    (pk && u.phone && normPhone(u.phone) === pk) ||
    (uk && String(u.username || '').toLowerCase() === uk) ||
    (uk && String(u.user || '').toLowerCase() === uk)
  ));
  if (!hit) return '';
  return (pk && hit.phone && normPhone(hit.phone) === pk) ? 'phone' : 'username';
}
function fbIdentTaken(key) {
  return FBX.db.collection('identifiers').doc(key).get().then(d => d.exists).catch(() => false);
}
async function fbSignIn(ident, pass) {
  const raw = String(ident || '').trim();
  if (!raw) throw { code: 'app/empty' };
  let email = raw;
  if (raw.indexOf('@') < 0) {
    const key = normIdent(raw);
    // توافق مع الحسابات القديمة التي حُفظ معرّفها بالصيغة الدولية قبل توحيد الشكل
    const keys = [key];
    if (/^0[0-9]{10}$/.test(key)) keys.push('2' + key);
    let d = null;
    for (let i = 0; i < keys.length; i++) {
      d = await FBX.db.collection('identifiers').doc(keys[i]).get();
      if (d.exists) break;
    }
    if (!d || !d.exists) throw { code: 'auth/invalid-credential' };
    email = String((d.data() || {}).email || '');
    if (!email) throw { code: 'auth/invalid-credential' };
  }
  return FBX.auth.signInWithEmailAndPassword(email, pass);
}
function fbSetSync(txt, warn) {
  const b = $('#demoBadge');
  if (!b) return;
  b.textContent = txt;
  b.classList.toggle('demo-chip', !!warn);
}
function fbErrMsg(e) {
  const c = (e && e.code) || '';
  if (c === 'auth/operation-not-allowed' || c === 'auth/configuration-not-found') return 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور غير مُفعَّل بعد في Firebase (Authentication ← Sign-in method ← Email/Password).';
  if (c === 'auth/invalid-api-key' || c === 'auth/api-key-not-valid') return 'مفتاح المشروع غير مقبول. راجع إعداد Firebase.';
  if (c === 'auth/unauthorized-domain') return 'هذا النطاق غير مضاف في Firebase → Authentication → Settings → Authorized domains.';
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found') return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (c === 'auth/too-many-requests') return 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.';
  if (c === 'auth/network-request-failed') return 'لا يوجد اتصال بالإنترنت. حاول مرة أخرى.';
  return 'تعذّر الدخول. حاول مرة أخرى.';
}
function uidOf(id) {
  const n = Number(id);
  const u = (db.users || []).find(x => x.id === n);
  if (u && u.uid) return u.uid;
  const d = (db.dir || {})[String(n)];
  return d ? d.uid : null;
}
// الشكل الذي يُكتب في Firestore (بدون كلمات مرور، وبمعرّفات المالك والمندوب للمطابقة)
function fbDoc(c, x) {
  const d = JSON.parse(JSON.stringify(x));
  delete d.fbId; delete d.uid; delete d.pass;
  if (c === 'users') { d.role = x.fbRole || 'warehouse'; delete d.perms; if (x.perms) d.perms = x.perms; }
  // كل الربط برقم السجل (merchantId/courierId) لا بالـ UID، حتى لو أُعيد إنشاء الحساب
  // البيانات تفضل مربوطة بنفس التاجر/المندوب
  return d;
}
function fbSettings() { return Object.assign({}, db.settings || {}, { seq: db.seq, numStart: numStart() }); }
// دليل الأسماء: الاسم والدور فقط، يقرأه جميع المستخدمين (التاجر والمندوب لا يقرآن ملفات بعضهما)
function fbDirRows() {
  return (db.users || []).filter(u => u.uid).map(u => ({ id: u.id, name: u.name, role: u.fbRole || 'warehouse', uid: u.uid }));
}
const FB_BACKOFFICE = { owner: 1, manager: 1, accountant: 1, warehouse: 1, sales: 1, cs: 1 };
function fbKey(c, x) { return c === 'users' ? (x.uid || String(x.id)) : String(x.id); }
function fbSnapshot() {
  const s = { settings: JSON.stringify(fbSettings()) };
  FB_COLLS.forEach(c => {
    s[c] = {};
    const rows = c === 'directory' ? fbDirRows() : (db[c] || []);
    rows.forEach(x => { s[c][fbKey(c, x)] = JSON.stringify(c === 'directory' ? x : fbDoc(c, x)); });
  });
  return s;
}
function fbQueue() {
  if (!FB_ONLINE) return;
  clearTimeout(FBX.t);
  FBX.t = setTimeout(() => { fbFlush(); }, 700);
}
async function fbFlush() {
  if (!FB_ONLINE || !FBX.snap) return;
  if (FBX.busy) { FBX.again = true; return; }
  FBX.busy = true;
  const f = FBX.db, snap = fbSnapshot(), bad = [];
  const jobs = FB_COLLS.map(c => {
    const cur = snap[c] || {}, old = FBX.snap[c] || {}, ops = [];
    if (c === 'directory' && !FB_BACKOFFICE[me.fbRole]) return { c: c, ops: ops };
    const rows = c === 'directory' ? fbDirRows() : (db[c] || []);
    rows.forEach(x => {
      const id = fbKey(c, x);
      if (cur[id] !== old[id]) ops.push({ id: id, data: JSON.parse(cur[id]) });
    });
    if (c !== 'directory') Object.keys(old).forEach(id => { if (!cur[id]) ops.push({ id: id, del: 1 }); });
    return { c: c, ops: ops };
  });
  if (snap.settings !== FBX.snap.settings) jobs.push({ c: 'settings', ops: [{ id: 'main', data: fbSettings() }] });
  for (const job of jobs) {
    for (let i = 0; i < job.ops.length; i += 20) {
      const batch = f.batch();
      job.ops.slice(i, i + 20).forEach(op => {
        const ref = job.c === 'settings' ? f.doc('settings/main') : f.collection(job.c).doc(op.id);
        if (op.del) batch.delete(ref); else batch.set(ref, op.data, { merge: false });
      });
      try { await batch.commit(); }
      catch (e) { bad.push(job.c + ': ' + ((e && (e.code || e.message)) || e)); console.warn('fb push ' + job.c, (e && (e.code || e.message)) || e); }
    }
  }
  FBX.snap = snap;
  fbSetSync(bad.length ? 'غير متزامن' : 'متصل', !!bad.length);
  FBX.busy = false;
  if (FBX.again) { FBX.again = false; fbQueue(); }
}
// قراءة الشحنات على صفحات من الخادم — من الأحدث للأقدم، و«اعرض المزيد» يكمل من الموضع نفسه
const FB_ORDER_PAGE = 500;
function fbOrdersQuery(after) {
  let q = FBX.db.collection('orders').orderBy('num', 'desc').limit(FB_ORDER_PAGE);
  if (after) q = q.startAfter(after);
  return q;
}
async function fbOrdersPage(after) {
  const s = await fbOrdersQuery(after).get();
  const docs = s.docs.map(d => { const o = d.data() || {}; o.fbId = d.id; return o; });
  return { docs: docs, last: s.docs.length ? s.docs[s.docs.length - 1] : null, more: s.docs.length >= FB_ORDER_PAGE };
}
async function fbOrdersCount() {
  try {
    const q = FBX.db.collection('orders');
    if (typeof q.count !== 'function') return null;
    const a = await q.count().get();
    return a && a.data ? Number(a.data().count) || 0 : null;
  } catch (e) { return null; }
}
// ضم صفحة جديدة إلى الذاكرة دون تكرار، وترتيب الأحدث أولاً
function appendOrders(rows) {
  const have = {};
  db.orders.forEach(o => { have[String(o.id)] = 1; });
  const add = (rows || []).map(x => Object.assign({}, x, { id: Number(x.id) || x.id })).filter(x => !have[String(x.id)]);
  if (!add.length) return 0;
  add.forEach(o => { have[String(o.id)] = 1; });
  db.orders = db.orders.concat(add).sort((a, b) => (Number(b.num) || 0) - (Number(a.num) || 0));
  // الصفحات المقروءة لا تُكتب على السيرفر مرة أخرى
  if (FBX && FBX.snap && FBX.snap.orders) add.forEach(o => { FBX.snap.orders[String(o.id)] = JSON.stringify(fbDoc('orders', o)); });
  if (FBX) FBX.done = db.orders.length;
  return add.length;
}
function loadChip() {
  const b = $('#loadChip');
  if (!b) return;
  const on = FB_ONLINE && (FBX.more || (FBX.count && db.orders.length < FBX.count));
  b.hidden = !on;
  if (!on) return;
  b.textContent = FBX.moreErr
    ? 'انقطع الاتصال — بقية الطلبات ستُقرأ عند عودة الاتصال'
    : 'جارٍ قراءة الطلبات ' + db.orders.length + (FBX.count ? ' من ' + FBX.count : '');
}
async function fbLoadRest() {
  if (!FB_ONLINE || !FBX || FBX.loading) return;
  FBX.loading = true;
  FBX.moreErr = false;
  let guard = 0;
  try {
    while (FBX.more && FB_ONLINE && guard++ < 400) {
      let page;
      try { page = await fbOrdersPage(FBX.more); }
      catch (e) {
        // النت قطع في نص القراءة: بنحتفظ بمكاننا ونكمل أول ما يرجع
        console.warn('orders page', (e && (e.code || e.message)) || e);
        FBX.moreErr = true;
        break;
      }
      FBX.more = page.more ? page.last : null;
      const n = appendOrders(page.docs);
      if (n) { save(); render(); }
      loadChip();
      if (!page.more) break;
      await new Promise(r => setTimeout(r, 30));
    }
  } finally {
    FBX.loading = false;
    loadChip();
  }
}
window.addEventListener('online', () => {
  if (FB_ONLINE && FBX && FBX.more) fbLoadRest();
});
async function fbLoadAll() {
  const f = FBX.db, uid = FBX.user.uid, role = me.fbRole;
  const grab = async (name) => {
    if (name === 'users' && !FB_BACKOFFICE[role]) {
      const d = await f.doc('users/' + uid).get();
      return d.exists ? [Object.assign({}, d.data(), { fbId: d.id })] : [];
    }
    let ref = f.collection(name);
    if (name === 'orders' && FB_BACKOFFICE[role]) {
      const page = await fbOrdersPage(null);
      FBX.more = page.more ? page.last : null;
      return page.docs;
    }
    if (name === 'orders' || name === 'pickups') {
      if (role === 'merchant') ref = ref.where('merchantId', '==', Number(me.id));
      else if (role === 'courier') ref = ref.where('courierId', '==', Number(me.id));
    }
    if (name === 'edits' && role === 'merchant') ref = ref.where('merchantId', '==', Number(me.id));
    if (name === 'notifs' && (role === 'merchant' || role === 'courier')) ref = ref.where('uids', 'array-contains', Number(me.id));
    const s = await ref.get();
    return s.docs.map(d => { const o = d.data() || {}; o.fbId = d.id; return o; });
  };
  const data = {};
  for (const n of FB_COLLS) {
    try { data[n] = await grab(n); }
    catch (e) { data[n] = null; console.warn('fb read ' + n, (e && (e.code || e.message)) || e); }
  }
  if (data.users === null) throw new Error('users-unreadable');
  if (FB_BACKOFFICE[role]) { try { FBX.count = await fbOrdersCount(); } catch (e) { FBX.count = null; } }
  let st = null;
  try { const d = await f.doc('settings/main').get(); st = d.exists ? d.data() : null; } catch (e) { st = null; }

  const users = (data.users || []).map((u, i) => {
    const fbRole = u.role || 'warehouse';
    return Object.assign({}, u, {
      id: Number(u.id) || (i + 1), uid: u.fbId, fbRole: fbRole, email: u.email || '',
      name: String(u.name || '').trim(),
      phone: u.phone || '', username: u.username || '', emailInternal: !!u.emailInternal,
      role: FB_APP_ROLE[fbRole] || 'staff',
      perms: Array.isArray(u.perms) ? u.perms : (FB_PERMS[fbRole] || []),
      createdBy: Number(u.createdBy) || 0,
      on: u.on !== false
    });
  });
  const dir = {};
  (data.directory || []).forEach(d => { dir[String(d.id)] = { name: d.name, role: d.role, uid: d.uid || d.fbId }; });
  users.forEach(u => { dir[String(u.id)] = { name: u.name, role: u.fbRole, uid: u.uid }; });

  const plain = k => (data[k] || []).map(x => Object.assign({}, x, { id: Number(x.id) || x.id }));
  db = {
    users: users, dir: dir,
    orders: plain('orders'), pickups: plain('pickups'), edits: plain('edits'),
    notifs: plain('notifs'), audit: plain('audit'),
    priceLists: plain('priceLists'), branches: plain('branches'),
    settings: Object.assign({
      company: 'METEORS EXPRESS', numStart: 130, currency: 'ج.م', maxAttempts: 3,
      requireRemit: 1, branchScope: 0, cashLimit: 3000,
      attemptReasons: ATT_DEFAULT.slice(), returnReasons: RET_DEFAULT.slice()
    }, st || {})
  };
  if (!db.branches.length) db.branches = [{ id: 1, name: 'الجيزة', main: true }];
  // العدّاد مشترك: قوائم الأسعار والفروع تأخذ أرقامها منه أيضًا، فلا يصح أن يعود للوراء بعد إعادة التحميل
  const ids = [].concat(db.users.map(x => x.id), db.orders.map(x => x.id), db.pickups.map(x => x.id), db.notifs.map(x => x.id),
    db.priceLists.map(x => x.id), db.branches.map(x => x.id));
  db.seq = Math.max.apply(null, [Number((st || {}).seq) || 0].concat(ids.filter(x => typeof x === 'number' && isFinite(x)))) + 1;
  db.wbPaper = db.settings.wbPaper || 'a4'; db.wbPer = db.settings.wbPer || 1;
  save();
  FBX.snap = fbSnapshot();
}
async function fbSession(u) {
  FBX.user = u;
  fbBusy = true;
  // قراءة سجل المستخدم: خطأ الشبكة يُعاد، ولا يعني أبدًا أن الحساب غير مسجل
  let snap = null, lastErr = null;
  for (let i = 0; i < 5; i++) {
    try { snap = await FBX.db.doc('users/' + u.uid).get(); lastErr = null; break; }
    catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 700 * (i + 1))); }
  }
  if (lastErr) {
    fbBusy = false; fbRetry = u; FB_ONLINE = false; me = null;
    console.warn('fb user doc', (lastErr && (lastErr.code || lastErr.message)) || lastErr);
    render(); return;
  }
  if (!snap || !snap.exists) { fbBusy = false; await FBX.auth.signOut(); $('#loginErr').textContent = 'هذا الحساب غير مسجل في الشركة. تواصل مع المدير.'; render(); return; }
  const d = snap.data() || {};
  if (d.on === false) { fbBusy = false; await FBX.auth.signOut(); $('#loginErr').textContent = 'الحساب موقوف.'; render(); return; }
  FB_ONLINE = true;
  const fbRole = d.role || 'warehouse';
  me = Object.assign({}, d, {
    uid: u.uid, fbRole: fbRole, id: Number(d.id) || 0,
    role: FB_APP_ROLE[fbRole] || 'staff',
    perms: Array.isArray(d.perms) ? d.perms : (FB_PERMS[fbRole] || []),
    on: true, name: d.name || u.email
  });
  // تحميل بقية البيانات: نُعيد المحاولة عند انقطاع مؤقت بدل الرجوع لشاشة الدخول
  let loadErr = null;
  for (let i = 0; i < 3; i++) {
    try { await fbLoadAll(); loadErr = null; break; }
    catch (e) { loadErr = e; await new Promise(r => setTimeout(r, 900 * (i + 1))); }
  }
  if (loadErr) {
    fbBusy = false; fbRetry = u; FB_ONLINE = false; me = null;
    console.warn('fb load', (loadErr && (loadErr.code || loadErr.message)) || loadErr);
    render(); return;
  }
  me = db.users.find(x => x.uid === u.uid) || me;
  fbSetSync('متصل', false);
  if (FBX.watch) { try { FBX.watch(); } catch (e) { } }
  FBX.watch = FBX.db.doc('users/' + u.uid).onSnapshot(s => {
    // نسخة الكاش ليست دليلًا على حذف الحساب: لا نخرج إلا بتأكيد من الخادم
    if (s.metadata && s.metadata.fromCache) return;
    if (!s.exists) { FBX.auth.signOut(); $('#loginErr').textContent = 'هذا الحساب غير مسجل في الشركة. تواصل مع المدير.'; return; }
    if ((s.data() || {}).on === false) { FBX.auth.signOut(); $('#loginErr').textContent = 'الحساب موقوف.'; }
  }, () => { });
  fbBusy = false; fbRetry = null;
  const bp = brandParts();
  document.title = bp.big + ' ' + bp.small;
  db.view = ''; clearSearch(); render();
  loadChip();
  fbLoadRest();
}
function fbUserErr(e) {
  const c = (e && e.code) || '';
  if (c === 'auth/email-already-in-use') return 'هذا البريد الإلكتروني مسجل بالفعل في Firebase.';
  if (c === 'auth/invalid-email') return 'البريد الإلكتروني غير صحيح.';
  if (c === 'auth/weak-password') return 'كلمة المرور يجب ألا تقل عن ٦ أحرف.';
  if (c === 'permission-denied') return 'غير مسموح بكتابة المستخدم في Firestore. راجع القواعد.';
  if (c === 'auth/user-not-found') return 'لا يوجد حساب بهذا البريد الإلكتروني.';
  return 'لم تتم العملية. حاول مرة أخرى.';
}
// إنشاء الحساب على نسخة فايربيس منفصلة، حتى تبقى جلسة المالك كما هي
async function fbCreateUser(d) {
  const sec = firebase.initializeApp(FB_CFG, 'creator-' + Date.now());
  let newUid = '';
  try {
    const cred = await sec.auth().createUserWithEmailAndPassword(d.email, d.pass);
    newUid = cred.user.uid;
    await sec.auth().signOut();
  } finally { try { await sec.delete(); } catch (e) { } }
  if (!newUid) throw new Error('no-uid');
  await FBX.db.collection('users').doc(newUid).set({
    id: d.id, name: d.name, email: d.email, emailInternal: !!d.emailInternal,
    phone: d.phone || '', username: d.username || '',
    role: d.fbRole, on: d.on !== false, branch: d.branch || 1, perms: d.perms || [],
    createdBy: Number(d.createdBy) || 0
  }, { merge: false });
  await FBX.db.collection('directory').doc(String(d.id)).set({ id: d.id, name: d.name, role: d.fbRole, uid: newUid }, { merge: false });
  const keys = [];
  if (d.phone) keys.push(normIdent(d.phone));
  if (d.username) keys.push(String(d.username).trim().toLowerCase());
  for (const k of keys) {
    if (!k) continue;
    await FBX.db.collection('identifiers').doc(k).set({ email: d.email, uid: newUid, id: d.id }, { merge: false });
  }
  return newUid;
}
async function fbResetPw(email) {
  const sec = firebase.initializeApp(FB_CFG, 'reset-' + Date.now());
  try { await sec.auth().sendPasswordResetEmail(email); }
  finally { try { await sec.delete(); } catch (e) { } }
}
// شريط ثابت لا يمكن إخفاؤه: تنبيه أن التطبيق يعمل على نسخة محلية
function localBanner() {
  if (document.getElementById('localBanner')) return;
  const d = document.createElement('div');
  d.id = 'localBanner';
  d.setAttribute('role', 'alert');
  d.textContent = 'نسخة محلية على هذا الجهاز: البيانات لا تُحفظ على الشركة، وأي تعديل سيُستبدل عند أول اتصال بالإنترنت.';
  d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#B3261E;color:#fff;' +
    'font:700 13px/1.5 system-ui,"Segoe UI",Tahoma,sans-serif;text-align:center;padding:8px 14px;direction:rtl';
  document.body.appendChild(d);
  document.body.style.paddingTop = (d.offsetHeight + 8) + 'px';
}
function fbStart() {
  if (!FBX) {
    localBanner();
    // وضع العرض (?demo=1): الدخول بحساب مما يلي — غير ظاهر وغير متاح بدون الرابط
    const n0 = $('#loginNote');
    if (n0) n0.textContent = 'اختر حسابًا من القائمة أدناه.';
    const dl = $('#demoLogin');
    if (dl) dl.hidden = false;
    return;
  }
  $('#demoLogin').hidden = true;
  $('#loginNote').textContent = 'ادخل بالبريد الإلكتروني أو رقم الهاتف أو اسم المستخدم.';
  // الجلسة تبقى بعد إعادة تحميل الصفحة: نحفظها محليًا بشكل صريح قبل متابعة حالة الدخول
  Promise.resolve().then(() => FBX.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)).catch(err => {
    FBX.persist = 'memory';
    console.warn('auth persistence', (err && (err.code || err.message)) || err);
  }).then(() => {
    FBX.auth.onAuthStateChanged(async u => {
      fbAuthDone = true;
      if (!u) { FBX.user = null; FB_ONLINE = false; me = null; fbRetry = null; render(); return; }
      $('#loginErr').textContent = '';
      try { await fbSession(u); }
      catch (err) {
        // خطأ غير متوقع بعد استعادة الجلسة: نُبقي الدخول ونعرض إعادة المحاولة بدل شاشة الدخول
        FB_ONLINE = false; me = null; fbBusy = false; fbRetry = u;
        console.warn('fb session', (err && (err.code || err.message)) || err);
        render();
      }
    });
  });
}

fbStart();
$('#fbLogin').addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const ident = String(fd.get('ident') || '').trim();
  const pass = String(fd.get('password') || '');
  $('#loginErr').textContent = '';
  if (!ident || !pass) { $('#loginErr').textContent = 'اكتب بيانات الدخول.'; return; }
  if (!FBX) {
    const u = demoFind(ident, pass);
    if (!u) { $('#loginErr').textContent = 'البيانات غير صحيحة. حاول مرة أخرى.'; return; }
    me = u; db.view = ''; clearSearch(); sessionStorage.setItem(SKEY, u.id); render();
    return;
  }
  fbSignIn(ident, pass).catch(() => {
    $('#loginErr').textContent = 'البريد الإلكتروني أو رقم الهاتف أو اسم المستخدم، أو كلمة المرور، غير صحيحة.';
  });
});
if (!FBX) restore();
render();