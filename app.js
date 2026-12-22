const KEY = 'meteors_v3';
// بصمة النسخة: إذا كان الملف على السيرفر مختلفًا عن الملف العامل، يحدّث البرنامج نفسه مرة واحدة
const BUILD = '2026-12-21.40';

const SKEY = 'meteors_uid';
const STATES = ['مرفوع', 'في المخزن', 'قيد التوصيل', 'تم التسليم', 'قيد المرتجع', 'مرتجع', 'فقدت'];
const ROLE = { manager: 'مدير الشركة', staff: 'موظف', courier: 'مندوب', sales: 'مندوب مبيعات', cs: 'خدمة العملاء', merchant: 'تاجر' };
const G_SHIP = 'الشحنات';
const G_MONEY = 'المالية';
const G_REP = 'التقارير';
const G_ADM = 'الإدارة';
const PERMS = [
  ['orders.view', 'يرى الشحنات', G_SHIP],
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
  ['settings.manage', 'إعدادات النظام', G_ADM]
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
  // المالك: أي حساب ما عدا حسابه هو
  if (iAmOwner()) return !isOwnerUser(u) && u.id !== me.id;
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
  if (iAmOwner()) return true;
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
// أسباب محفوظة بالعامية في إعدادات قديمة: تُستبدل بالفصحى، والسجلات القديمة تبقى كما هي
const REASON_FIX = {
  'العميل مش موجود': 'العميل غير موجود',
  'مفيش رد على التليفون': 'لا يوجد رد على الهاتف',
  'مفيش رد على التليفون ': 'لا يوجد رد على الهاتف',
  'العنوان غلط': 'العنوان غير صحيح',
  'الطلب اتلغى': 'الطلب أُلغي',
  'العميل رفض': 'رفض الاستلام',
  'العميل مش بيرد': 'لا يوجد رد على الهاتف'
};
function fixReasons(list) {
  if (!Array.isArray(list)) return list;
  return list.map(function (x) { const k = String(x || '').trim(); return REASON_FIX[k] || x; });
}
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
  'في المخزن': ['قيد التوصيل', 'فقدت'],
  'قيد التوصيل': ['تم التسليم', 'قيد المرتجع', 'فقدت'],
  'قيد المرتجع': ['مرتجع'],
  'تم التسليم': [],
  'مرتجع': [],
  'فقدت': []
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
  // العمولة بالنسبة تُحسب بالقرش: التقريب لكل شحنة إلى جنيه كامل كان يجعل 2.5% من 100 = 3 جنيهات
  return c.mode === 'percent' ? Math.round((Number(cod) || 0) * v) / 100 : v;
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
  return (db.commLedger || []).filter(e => e.courierId === cid && !e.settled && !e.void).reduce((a, e) => a + (e.amount || 0), 0);
}
// نطاق الفرع: عند تفعيل «الموظف يرى شحنات فرعه فقط» تُقفل الأرقام والكشوف على فرعه أيضًا
// الأدوار التي تقرأ سجلات المال (مدفوعات، عهود، عمولات، سجل حركات)
function moneyRead() { return !!me && ['owner', 'manager', 'accountant'].indexOf(me.fbRole) >= 0; }
function branchScoped() { return !!me && me.role === 'staff' && !!(db.settings && db.settings.branchScope); }
function inBranch(x) { return !branchScoped() || (!!x && x.branchId === me.branch); }
// نطاق البيانات: كل دور يرى ما يملكه أو يُسند إليه فقط
function roleOrders() {
  const all = db.orders || [];
  if (!me) return all;
  if (me.role === 'merchant') return all.filter(x => Number(x.merchantId) === Number(me.id));
  if (me.role === 'courier') return all.filter(x => Number(x.courierId) === Number(me.id));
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
  // نطاق الفرع يُطبَّق على كل شاشات المدير/الموظف المقيّد بفرع، ومنها الرئيسية،
  // وإلا عدّت الرئيسية شحنات فروع أخرى بينما المطابقة تعدّ فرعه وحده
  const scoped = ['acc', 'money', 'reports', 'report', 'dash', 'sdash', 'cdash', 'csdash'].indexOf(view) >= 0;
  if (me && (me.role === 'manager' || me.role === 'staff')) {
    return (scoped && branchScoped()) ? db.orders.filter(inBranch) : db.orders;
  }
  return COMPANY_VIEWS.indexOf(view) >= 0 ? db.orders : myOrders();
}
function scopedList(list) { return branchScoped() ? (list || []).filter(inBranch) : (list || []); }
// الشحنة ما زالت مع المندوب: لم تُقفل في عهدة أحد، ولم يُستلم تحصيلها
function openFor(cid, x) {
  return Number(x.courierId) === Number(cid) && !x.holder &&
    (x.state === 'قيد التوصيل' || x.state === 'قيد المرتجع' || (x.state === 'تم التسليم' && !x.cash));
}
// الشحنة ما زالت مع المندوب ولم تُقفل في عهدة أحد (تُستخدم في شاشتي العهد وحسابات المندوبين)
function openFor2(cid) {
  return db.orders.filter(x => Number(x.courierId) === Number(cid) && !x.holder &&
    (x.state === 'قيد التوصيل' || x.state === 'قيد المرتجع' || (x.state === 'تم التسليم' && !x.cash)));
}
function courierOpen(cid) {
  return scopedList(db.orders.filter(x => openFor(cid, x)));
}
// المبلغ الذي حصّله المندوب فعلًا: قد يقل عن المطلوب عند التسليم الجزئي
function collOf(x) { return (x && x.state === 'تم التسليم') ? (x.collected == null ? (x.cod || 0) : (Number(x.collected) || 0)) : 0; }
function shortOf(x) { return (x && x.state === 'تم التسليم' && x.collected != null) ? Math.max(0, (x.cod || 0) - collOf(x)) : 0; }
function cashOf(list) { return list.filter(x => x.state === 'تم التسليم' && !x.cash).reduce((a, x) => a + collOf(x), 0); }
// مبلغ العهدة كما هو محمول فعلًا: كل ما في يد الموظف، مُستلَمًا كان أو بانتظار الاستلام
function custodyAmount(list) { return (list || []).reduce((a, x) => a + collOf(x), 0); }
function custodyPending(list) { return (list || []).some(x => x.state === 'تم التسليم' && !x.cash); }
function retsOf(list) { return list.filter(x => x.state === 'قيد المرتجع'); }
function holdersWithCustody(list) {
  const src = list || myOrders(), ids = [];
  src.forEach(x => { if (x.holder && ids.indexOf(x.holder) < 0) ids.push(x.holder); });
  return ids.map(id => ({ id: id, u: db.users.find(u => u.id === id) || { name: '—' }, list: src.filter(x => x.holder === id) }));
}
// العدّ العربي: واحد بلا رقم، اثنان بصيغة المثنى، 3 إلى 10 جمع، 11 وأكثر مفرد
function cnt(n, one, two, many) {
  n = Number(n) || 0;
  if (n === 0) return 'لا ' + many;
  if (n === 1) return one;
  if (n === 2) return two;
  return n + ' ' + (n >= 3 && n <= 10 ? many : one);
}
// التاريخ يُقرأ ويُكتب يوم/شهر/سنة
function dmy(iso) {
  const p = String(iso || '').split('-');
  return p.length === 3 && p[0] ? p[2] + '/' + p[1] + '/' + p[0] : '';
}
function parseDmy(v) {
  const str = String(v || '').trim();
  const iso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const m = iso ? [iso[0], iso[3], iso[2], iso[1]] : str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1) return null;
  return y + '-' + (mo < 10 ? '0' + mo : mo) + '-' + (d < 10 ? '0' + d : d);
}
function dateField(id, iso) {
  return '<input class="dmy" id="' + id + '" type="text" inputmode="numeric" autocomplete="off" dir="ltr" placeholder="يوم/شهر/سنة" value="' + dmy(iso) + '">';
}
function setD(key, el) {
  const raw = String(el.value || '').trim();
  if (!raw) { db[key] = ''; render(); return; }
  const iso = parseDmy(raw);
  if (!iso) { alert('اكتب التاريخ يوم/شهر/سنة، مثال: 15/12/2026'); render(); return; }
  db[key] = iso; render();
}
// بعد «عن» و«من» و«ناقص»: طلب واحد، طلبين، 3 طلبات، 11 طلبًا
function cntOb(n, one, two, many, many11) {
  n = Number(n) || 0;
  if (n === 0) return 'لا ' + many;
  if (n === 1) return one;
  if (n === 2) return two;
  return n + ' ' + (n >= 3 && n <= 10 ? many : (many11 || one));
}
function daysSince(ts) {
  const t = new Date(String(ts || '').replace(' ', 'T'));
  if (isNaN(t.getTime())) return 0;
  return Math.floor((Date.now() - t.getTime()) / 86400000);
}
const code = o => 'SH' + String(o.num || 0).padStart(5, '0');
function numStart() { return Math.max(1, Number((db.settings && db.settings.numStart) || 1) || 1); }
function nextNum() {
  // الترقيم يبدأ من numStart كل سنة: أعلى رقم في سنة الشحنة نفسها فقط
  const y = yearNow();
  const same = (db.orders || []).filter(x => orderYear(x) === y);
  return Math.max(numStart() - 1, same.reduce((a, x) => Math.max(a, x.num || 0), 0)) + 1;
}
// ترقيم الطلبات: على الجهاز كما هو، وعلى Firestore بمعاملة واحدة حتى لا يتعارض مستخدمان
function numsLocal(n) { const out = []; for (let i = 0; i < n; i++) out.push(nextNum() + i); return out; }
function companyId() { return String((db.settings && db.settings.companyId) || 'main'); }
// ترقيم وحفظ الطلب في معاملة واحدة: لا يصرف رقم دون طلب ولا العكس.
// العدّاد لكل شركة، والريتري على تعارض التزامن متعامل هنا.
// الدفعة الواحدة لا تتجاوز 100 طلب، حتى يقبلها Firestore وحدود القواعد معًا
const FB_BATCH_MAX = 100;
async function fbCreateOrders(drafts) {
  const out = [];
  for (let i = 0; i < drafts.length; i += FB_BATCH_MAX) {
    const part = await fbCreateChunk(drafts.slice(i, i + FB_BATCH_MAX));
    out.push.apply(out, part);
  }
  return out;
}
function fbCreateChunk(drafts) {
  const cref = FBX.db.doc('counters/' + companyId());
  // المكتب يقرأ الشحنة، فيتأكد قبل الكتابة أن رقم المستند غير مستخدم عند جهاز آخر.
  // التاجر لا يقرأ إلا شحناته، فترفض القواعد الكتابة فوق شحنة موجودة، ويظهر الرفض بدل أن يُفقد سجل بصمت
  const canPeek = !!(me && FB_BACKOFFICE[me.fbRole]);
  const run = tries => FBX.db.runTransaction(tx => {
    const peek = canPeek ? Promise.all(drafts.map(dr => tx.get(FBX.db.collection('orders').doc(String(dr.id))))) : Promise.resolve([]);
    return Promise.all([tx.get(cref), peek]).then(pair => {
      const d = pair[0], snaps = pair[1] || [];
      if (snaps.some(sn => sn && sn.exists)) {
        const taken = new Error('order id already used');
        taken.code = 'id-taken';
        throw taken;
      }
      const cd = d.exists ? (d.data() || {}) : {};
      // سنة العدّاد هي الحكم: جهاز بساعة متأخرة لا يصرف أرقام سنة مضت بعد أن صرف غيره أرقام السنة الجديدة
      const cy = Number(cd.year) || 0;
      const y = Math.max(yearNow(), cy);
      const sameYear = cy === y;
      const yLast = sameYear ? (Number(cd.yLast) || 0) : (cy ? 0 : (Number(cd.last) || 0));
      const base = Math.max(yLast, numStart() - 1);
      const nums = drafts.map((_, i) => base + i + 1);
      // last يبقى تصاعديًا لأن القواعد ترفض إنقاصه؛ الرقم الفعلي يأتي من yLast داخل السنة
      tx.set(cref, { last: Math.max(Number(cd.last) || 0, base + drafts.length), year: y, yLast: base + drafts.length }, { merge: true });
      drafts.forEach((dr, i) => {
        const full = Object.assign({}, dr, { num: nums[i], y: y });
        dr.y = y;
        tx.set(FBX.db.collection('orders').doc(String(dr.id)), fbDoc('orders', full), { merge: false });
      });
      return nums;
    });
  }, { maxAttempts: 12 }).catch(e => {
    const c = (e && e.code) || '';
    // رقم المستند مستخدم على جهاز آخر: يُؤخذ معرّف آخر بدل الكتابة فوق شحنة قائمة
    if (tries > 0 && c === 'id-taken') {
      drafts.forEach(dr => { dr.id = uid(); });
      return run(tries - 1);
    }
    if (tries > 0 && (c === 'aborted' || c === 'failed-precondition' || c === 'unavailable')) {
      return new Promise(r => setTimeout(r, 150 + Math.random() * 200)).then(() => run(tries - 1));
    }
    throw e;
  });
  return run(2);
}
// تعديل التاجر على شحنته المرفوعة: كتابة مباشرة، ولا تُعرض القيمة الجديدة إلا بعد تأكيد الخادم
function fbSaveOrderEdit(x, fields, histText) {
  const next = Object.assign({}, x, { v: (Number(x.v) || 0) + 1 });
  // حركة واحدة تُضاف إلى تاريخ الشحنة نفسها (القاعدة v16 تسمح بها للتاجر على شحنته المرفوعة فقط)
  if (histText) next.hist = (x.hist || []).concat([{ ts: now(), by: me.name, text: String(histText) }]);
  fields.forEach(function (fd) {
    if (fd.key === 'cod' || fd.key === 'fee') next[fd.key] = Number(fd.to) || 0;
    else if (fd.key === 'desc') next.desc = String(fd.to);
    else next.cust = Object.assign({}, next.cust || {}, (function (o) { o[fd.key] = String(fd.to); return o; })({}));
  });
  const apply = function () {
    const i = (db.orders || []).findIndex(v => String(v.id) === String(x.id));
    if (i >= 0) db.orders[i] = next;
    if (FBX && FBX.snap && FBX.snap.orders) FBX.snap.orders[String(x.id)] = JSON.stringify(fbDoc('orders', next));
    return next;
  };
  if (!FB_ONLINE || !FBX) return Promise.resolve(apply());
  return FBX.db.collection('orders').doc(String(x.id)).set(fbDoc('orders', next), { merge: false }).then(apply);
}
function withNums(n, cb) {
  if (!FB_ONLINE || !FBX) { cb(numsLocal(n)); return; }
  numsRemote(n).then(cb).catch(e => {
    console.warn('numbers', (e && (e.code || e.message)) || e);
    alert('تعذّر إصدار رقم بوليصة جديد الآن. تأكد من عمل الإنترنت وأعد المحاولة، وإن استمرت المشكلة تواصل مع الدعم.');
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
// توحيد البحث العربي: الهمزات والتاء المربوطة والياء والتشكيل والتطويل لا تفرّق النتيجة
function arNorm(v) {
  return String(v === null || v === undefined ? '' : v).toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647');
}
function now() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
// سنة الشحنة: تُكتب مع الشحنة، وتُستنتج من تاريخ أول حركة للسجلات القديمة
function yearNow() { return Number(String(now()).slice(0, 4)) || 0; }
function orderYear(o) {
  const y = Number(o && o.y);
  if (y) return y;
  const t = (o && o.hist && o.hist[0] && o.hist[0].ts) || (o && o.ts) || '';
  return Number(String(t).slice(0, 4)) || 0;
}
// شارة السنة تظهر فقط على شحنة ليست من السنة الحالية، فلا يتشابه SH00130 من سنة بأخرى
function yearTag(o) {
  const y = orderYear(o);
  return (y && y !== yearNow()) ? ' <span class="mchip">' + y + '</span>' : '';
}

let FB_ONLINE = false;   // true بعد الدخول على Firebase
let db = JSON.parse(localStorage.getItem(KEY) || 'null');
if (!db || !db.users) { db = seed(); save(); }
let me = null;
let fbAuthDone = false, fbBusy = false, fbRetry = null;   // حالة استعادة الجلسة عند فتح الصفحة

// ترقية قاعدة البيانات القديمة: القوائم التشغيلية وصلاحيات التاجر
// هل هذه نسخة تجريبية بلا فايربيس؟ عليها وحدها تُضاف بيانات العرض
function demoBuild() { return !FB_ONLINE; }
// قوائم التجار والمندوبين والموظفين في نسخة متصلة: حسابات المستخدمين الحقيقية وحدها،
// فلا يظهر اسم تجريبي أو صف محلي في أي قائمة تُختار منها
function liveUsers() {
  const list = db.users || [];
  if (demoBuild()) return list;
  // في النسخة المتصلة: ما قرأه الخادم فعلًا، وما أُنشئ الآن من شاشة المستخدمين — لا صف تجريبي ولا محلي
  const known = (FBX && FBX.uids) || null;
  return list.filter(function (u) {
    if (u.demo) return false;
    if (!u.uid) return false;
    if (!known) return true;
    return known.indexOf(String(u.id)) >= 0;
  });
}
function migrate() {
  let ch = false;
  db.settings = db.settings || {};
  db.pays = db.pays || []; db.custodies = db.custodies || []; db.commLedger = db.commLedger || [];
  (db.audit || []).forEach(a => { if (!a.id) { a.id = uid(); ch = true; } });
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
  if (demoBuild() && !db.users.some(u => u.role === 'sales')) {
    db.users.push({ id: 6, name: 'أحمد سمير', user: 'ahmed', email: 'ahmed@meteors.local', pass: '1234', role: 'sales', branch: 1, on: true, phone: '01200000006', demo: 1, comm: { mode: 'percent', value: 2 } });
    db.users.push({ id: 7, name: 'سارة فؤاد', user: 'sara', email: 'sara@meteors.local', pass: '1234', role: 'sales', branch: 1, on: true, phone: '01200000007', demo: 1, comm: { mode: 'fixed', value: 3 } });
    ch = true;
  }
  // خدمة العملاء على قاعدة قديمة
  if (demoBuild() && !db.users.some(u => u.role === 'cs')) {
    const nid = Math.max.apply(null, db.users.map(u => u.id).concat([0])) + 1;
    db.users.push({ id: nid, name: 'منى عادل', user: 'mona', email: 'mona@meteors.local', pass: '1234', role: 'cs', branch: 1, on: true, phone: '01200000010', demo: 1 });
    ch = true;
  }
  const firstSales = liveUsers().filter(u => u.role === 'sales')[0];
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
function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  if (FB_ONLINE && typeof fbQueue === 'function') { try { FBX.unsaved = true; } catch (e) { } fbQueue(); }
}
// هل ما على الشاشة لم يؤكده الخادم بعد؟
function unsentNow() {
  if (!FB_ONLINE) return true;
  if (FBX && FBX.unsaved) return true;
  if (FBX && FBX.busy) return true;
  try { return outboxCount() > 0; } catch (e) { return false; }
}
function uid() { return db.seq++; }
// معرّف مستند لا يتكرّر: وقت بالمللي ثانية وجزء عشوائي، بلا اعتماد على عدّاد مشترك قد يكون قديمًا.
// يُستخدم حيث لا يحمل المعرّف رقمًا يعنيه للناس (الإشعارات، سطر السجل، طلبات الاستلام والتعديل، سجل العمولات)
function uidDoc() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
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
// بيانات التاجر كما تظهر للمندوب: من السجل إن كان محمّلًا، وإلا من دليل الأسماء
function merInfo(id, o) {
  const u = db.users.find(x => x.id === Number(id)) || {};
  const d = (db.dir || {})[String(id)] || {};
  const pick = (a, b) => String(a || b || '').trim();
  // بيانات التاجر المكتوبة على الشحنة نفسها هي المصدر الأول: المندوب لا يقرأ ملفات التجار
  const onOrder = o ? { name: String(o.merchantName || '').trim(), phone: String(o.merchantPhone || '').trim() } : { name: '', phone: '' };
  return { name: onOrder.name || pick(u.name, d.name) || '—', phone: onOrder.phone || pick(u.phone, d.phone),
    gov: pick(u.gov, d.gov), addr: pick(u.addr, d.addr) };
}
// اسم التاجر كما يظهر على أي شاشة: من الشحنة، ثم من الدليل (للمكتب)
function merLabel(o) {
  const n = String((o && o.merchantName) || '').trim();
  return n || userName(o && o.merchantId);
}
// المندوب يرى اسم التاجر وهاتفه فقط، من شحناته المحمّلة
function dirFromOrders() {
  db.dir = db.dir || {};
  (db.orders || []).forEach(o => {
    if (!o || !o.merchantId) return;
    const n = String(o.merchantName || '').trim(), ph = String(o.merchantPhone || '').trim();
    if (!n && !ph) return;
    const k = String(o.merchantId), cur = db.dir[k] || {};
    if (!cur.name && n) db.dir[k] = Object.assign({}, cur, { name: n, phone: cur.phone || ph });
    else if (!cur.phone && ph) db.dir[k] = Object.assign({}, cur, { phone: ph });
  });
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

// سجل مدفوعات التجار: كل دفعة أو تسوية لها رقم، ويبقى أثرها بعد التراجع
// طرق استلام النقد من المندوب، وتُسجَّل مع كل إقفال عهدة
const PAY_METHODS = ['نقدي', 'فودافون كاش', 'إنستاباي', 'تحويل بنكي'];
// كلمة مرور عشوائية قوية لحساب واحد: لا كلمة مشتركة بين الحسابات
function randPass() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const n = 14, buf = new Uint32Array(n);
  try { (window.crypto || window.msCrypto).getRandomValues(buf); }
  catch (e) { for (let i = 0; i < n; i++) buf[i] = Math.floor(Math.random() * 1e9); }
  let out = '';
  for (let i = 0; i < n; i++) out += A[buf[i] % A.length];
  return out;
}
function methodOf(el) {
  const v = String((el && el.value) || '').trim();
  return PAY_METHODS.indexOf(v) >= 0 ? v : PAY_METHODS[0];
}
// كم دخل للشركة من المندوبين بكل طريقة، بدون الحركات المتراجع عنها
function cashByMethod() {
  const out = {};
  (db.custodies || []).forEach(c => {
    if (c.reversed || (c.type !== 'close' && c.type !== 'commission')) return;
    const m = PAY_METHODS.indexOf(c.method) >= 0 ? c.method : PAY_METHODS[0];
    out[m] = (out[m] || 0) + (Number(c.cash) || 0);
  });
  return out;
}
// إقفال اليوم: رقم اليوم يُقفل، فلا تتغير مبالغه بعد ذلك
function dayCloseRec(date) {
  return (db.custodies || []).find(c => c.type === 'dayclose' && c.date === date && !c.reversed) || null;
}
function closedDay(date) { return !!dayCloseRec(date); }
// سجل الإقفال المتراجع يبقى مالكًا ليومه: القواعد لا تسمح بإعادته إلى «غير مُغلق»،
// فإقفال اليوم مرة ثانية لا يمكن أن ينجح، ومن حق المكتب أن يرى ذلك قبل أن يضغط
function dayCloseAny(date) { return (db.custodies || []).find(c => c.type === 'dayclose' && c.date === date) || null; }
function noEditClosedDay() {
  const d = now().slice(0, 10);
  if (!closedDay(d)) return false;
  const canOpen = can('money.recon') || can('payout.batch');
  alert('اليوم ' + d + ' مُغلق، فلا يمكن تغيير مبالغه بعد الإقفال.\n\n' + (canOpen
    ? 'لو الإقفال خطأ، افتح «إقفال اليوم» واضغط «تراجع عن الإقفال» ثم نفّذ الحركة.'
    : 'لا تملك فتح يوم مُغلق. تواصل مع المحاسب ليفتحه، ثم أعد المحاولة.'));
  return true;
}
// أرقام اليوم: ما سُلّم، وما استُلم من المندوبين بكل طريقة، وما دُفع للتجار والعمولات
function dayStats(date) {
  const o = myOrders();
  const inD = t => String(t || '').slice(0, 10) === date;
  const delivered = o.filter(x => x.state === 'تم التسليم' && inD(lastTs(x, 'تم التسليم')));
  const collected = delivered.reduce((a, x) => a + collOf(x), 0);
  const closes = (db.custodies || []).filter(c => c.type === 'close' && !c.reversed && inD(c.ts));
  const bm = {};
  closes.forEach(c => {
    const m = PAY_METHODS.indexOf(c.method) >= 0 ? c.method : PAY_METHODS[0];
    bm[m] = (bm[m] || 0) + (Number(c.cash) || 0);
  });
  const received = closes.reduce((a, c) => a + (Number(c.cash) || 0), 0);
  const pays = (db.pays || []).filter(p => inD(p.ts));
  const isCash = p => (PAY_METHODS.indexOf(p.method) >= 0 ? p.method : PAY_METHODS[0]) === PAY_METHODS[0];
  // تحصيل الدين من التاجر دخلٌ للشركة لا دفعٌ منها: يُفصل تمامًا عن مدفوعات التجار
  const isColl = p => p.kind === 'collect' || p.kind === 'collect-rev';
  const outs = pays.filter(p => !isColl(p)), ins = pays.filter(isColl);
  const paidM = outs.filter(p => p.kind !== 'rev').reduce((a, p) => a + (Number(p.total) || 0), 0) -
    outs.filter(p => p.kind === 'rev').reduce((a, p) => a + (Number(p.total) || 0), 0);
  const paidCash = outs.filter(p => p.kind !== 'rev' && isCash(p)).reduce((a, p) => a + (Number(p.total) || 0), 0) -
    outs.filter(p => p.kind === 'rev' && isCash(p)).reduce((a, p) => a + (Number(p.total) || 0), 0);
  const collectedM = ins.filter(p => p.kind === 'collect').reduce((a, p) => a + (Number(p.total) || 0), 0) -
    ins.filter(p => p.kind === 'collect-rev').reduce((a, p) => a + (Number(p.total) || 0), 0);
  const collectedCash = ins.filter(p => p.kind === 'collect' && isCash(p)).reduce((a, p) => a + (Number(p.total) || 0), 0) -
    ins.filter(p => p.kind === 'collect-rev' && isCash(p)).reduce((a, p) => a + (Number(p.total) || 0), 0);
  const commAll = (db.custodies || []).filter(c => c.type === 'commission' && !c.reversed && inD(c.ts));
  // عمولة خُصمت للمندوب عند إقفال عهدة (استلمها من التحصيل) تُحسب مصروفة، وتُخصم من المتوقع في الدرج
  const commTaken = closes.filter(c => c.taken).reduce((a, c) => a + (Number(c.commission) || 0), 0);
  const commTakenCash = closes.filter(c => c.taken && (PAY_METHODS.indexOf(c.method) >= 0 ? c.method : PAY_METHODS[0]) === PAY_METHODS[0]).reduce((a, c) => a + (Number(c.commission) || 0), 0);
  const comm = commAll.reduce((a, c) => a + (Number(c.cash) || 0), 0) + commTaken;
  const commCash = commAll.filter(c => (PAY_METHODS.indexOf(c.method) >= 0 ? c.method : PAY_METHODS[0]) === PAY_METHODS[0]).reduce((a, c) => a + (Number(c.cash) || 0), 0) + commTakenCash;
  const expected = (bm[PAY_METHODS[0]] || 0) + collectedCash - paidCash - commCash;
  return { date: date, delivered: delivered.length, collected: collected, bm: bm, received: received,
    paidM: paidM, paidCash: paidCash, collectedM: collectedM, collectedCash: collectedCash,
    comm: comm, commCash: commCash, expected: expected, rec: dayCloseRec(date) };
}
// أعمار المبالغ: كم صار عليها من يوم الاستحقاق
const AGE_BUCKETS = [[0, 7, '0-7'], [8, 14, '8-14'], [15, 30, '15-30'], [31, 99999, '31+']];
function ageDays(ts) {
  const d = String(ts || '').slice(0, 10);
  if (!d) return 0;
  const a = new Date(d + 'T00:00:00'), b = new Date(now().slice(0, 10) + 'T00:00:00');
  const n = Math.floor((b - a) / 86400000);
  return isNaN(n) || n < 0 ? 0 : n;
}
function ageRows(list, tsFn, valFn) {
  const out = AGE_BUCKETS.map(() => ({ n: 0, v: 0 }));
  (list || []).forEach(x => {
    const d = ageDays(tsFn(x));
    const i = AGE_BUCKETS.findIndex(b => d >= b[0] && d <= b[1]);
    const k = i < 0 ? AGE_BUCKETS.length - 1 : i;
    out[k].n++; out[k].v += Number(valFn(x)) || 0;
  });
  return out;
}
function creditOf(u) { return Number(u && u.credit) || 0; }
function exposureOf(mid) {
  const list = db.orders.filter(x => x.merchantId === mid);
  const due = list.filter(x => dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0);
  const open = list.filter(x => ['مرفوع', 'في المخزن', 'قيد التوصيل', 'قيد المرتجع'].indexOf(x.state) >= 0)
    .reduce((a, x) => a + (Number(x.cod) || 0), 0);
  return { due: due, open: open, total: due + open };
}
// طريقة دفع مستحقات التاجر: نقدي من الدرج أو تحويل، والدرج يُحسب على النقدي فقط
function payMethod() {
  return methodOf(document.querySelector('#payMethod'));
}
// أعلى رقم إيصال معروف على الشاشة (أرضية الترقيم)
function topPayNo() {
  const ns = (db.pays || []).map(p => Number(String(p.no || '').replace(/[^0-9]/g, '')) || 0);
  return ns.length ? Math.max.apply(null, ns) : 0;
}
function topCustodyNo() {
  const ns = (db.custodies || []).map(c => Number(c.no) || 0);
  return ns.length ? Math.max.apply(null, ns) : 0;
}
function nextPayNo() {
  const ns = (db.pays || []).map(p => Number(String(p.no || '').replace(/[^0-9]/g, '')) || 0);
  return 'P-' + String(Math.max(1000, ns.length ? Math.max.apply(null, ns) : 0) + 1);
}
// صف الإيصال الذي يُكتب داخل المعاملة، ومعرّفه = رقمه
function payMaker(merchantId, kind, orderIds, total, method) {
  return function (no) {
    const pno = 'P-' + no;
    return { id: uidDoc(), no: pno, ts: now(), by: me.name, byId: me.id, merchantId: merchantId, kind: kind,
      orders: orderIds.slice(), count: orderIds.length, total: total, method: method || PAY_METHODS[0], reversed: 0 };
  };
}
function payRecord(merchantId, kind, orderIds, total, method, no) {
  db.pays = db.pays || [];
  const pno = no || nextPayNo();
  const rec = { id: uidDoc(), no: pno, ts: now(), by: me.name, byId: me.id, merchantId: merchantId, kind: kind,
    orders: orderIds.slice(), count: orderIds.length, total: total, method: method || PAY_METHODS[0], reversed: 0 };
  db.pays.unshift(rec);
  return rec;
}
// حجز ذرّي لمجموعة شحنات: لا ينجح إلا مرة واحدة مهما تزامن الأجهزة.
// guard(cur) ترجع نصًا للرفض أو null للقبول، وpatch(cur) ترجع الحقول الجديدة.
function claimOrders(ids, guard, patch, mint, floor, payMake, custMake) {
  opBegin();
  let pr;
  try { pr = claimOrdersRaw(ids, guard, patch, mint, floor, payMake, custMake); }
  catch (e) { opEnd(); throw e; }
  return Promise.resolve(pr).then(r => { opEnd(); return r; }, e => { opEnd(); throw e; });
}
function claimOrdersRaw(ids, guard, patch, mint, floor, payMake, custMake) {
  // بلا شبكة: نطبّق التغيير محليًا ويُرسل مع أول اتصال كباقي التعديلات
  const applyLocal = function () {
    ids.forEach(id => {
      const i = (db.orders || []).findIndex(x => String(x.id) === String(id));
      if (i < 0) return;
      const cur = db.orders[i];
      db.orders[i] = Object.assign({}, cur, patch(cur), { v: (Number(cur.v) || 0) + 1 });
    });
    save();
  };
  if (!ids.length) return Promise.resolve({ ok: true, local: true });
  if (!FB_ONLINE || !FBX) { applyLocal(); return Promise.resolve({ ok: true, local: true }); }
  const refs = ids.map(id => FBX.db.collection('orders').doc(String(id)));
  // الرقم التسلسلي (إيصال/عهدة) يُصرف من العدّاد المشترك داخل نفس المعاملة، فلا يتكرر بين جهازين
  const cref = FBX.db.doc('counters/' + companyId());
  return FBX.db.runTransaction(tx => Promise.all([cref].concat(refs).map(r => tx.get(r))).then(all => {
    const csnap = all[0], snaps = all.slice(1);
    for (let i = 0; i < snaps.length; i++) {
      const cur = snaps[i].exists ? (snaps[i].data() || {}) : null;
      const why = !cur ? 'deleted' : guard(cur);
      if (why) return { ok: false, why: why };
    }
    let no = 0;
    if (mint) {
      const cd = csnap.exists ? (csnap.data() || {}) : {};
      // الأرضية: أعلى رقم ظاهر على الشاشة، فلا يُصرف رقم موجود حتى لو ضاع مستند العدّاد
      no = Math.max(1000, Number(cd[mint]) || 0, Number(floor) || 0) + 1;
    }
    // كل القراءات قبل أي كتابة: شرط معاملات Firestore
    const payRow = (payMake && no) ? Object.assign({}, payMake(no), { v: 1 }) : null;
    const custRow = (custMake && no) ? Object.assign({}, custMake(no), { v: 1 }) : null;
    const pref = payRow ? FBX.db.collection('pays').doc(String(payRow.id)) : null;
    const cref2 = custRow ? FBX.db.collection('custodies').doc(String(custRow.id)) : null;
    // من لا يقرأ المال لا يستطيع قراءة مستند الإيصال أو العهدة قبل إنشائه (قواعد Firestore ترفض قراءة مستند غير موجود له)،
    // والرقم يصرفه العدّاد داخل هذه المعاملة وحدها، فلا حاجة إلى قراءة استباقية هنا
    const canPeek = !!(me && ['owner', 'manager', 'accountant'].indexOf(me.fbRole) >= 0);
    const extraReads = [];
    if (pref && canPeek) extraReads.push(tx.get(pref));
    if (cref2 && canPeek) extraReads.push(tx.get(cref2));
    return Promise.all(extraReads).then(ex => {
      let at = 0;
      // الإيصال معرّفه رقمه، فوجوده مسبقًا يعني أن الرقم مستخدم.
      // العهدة معرّفها مستقل عن رقمها، فالرقم يصرفه العدّاد داخل هذه المعاملة وحدها
      if (pref && canPeek) { const sp = ex[at++]; if (sp && sp.exists) return { ok: false, why: 'paid' }; }
      if (cref2 && canPeek) { const sc = ex[at++]; if (sc && sc.exists) return { ok: false, why: 'custody' }; }
      if (mint) {
        const cd = csnap.exists ? (csnap.data() || {}) : {};
        const bump = {}; bump[mint] = no;
        if (!csnap.exists) bump.last = Number(cd.last) || 0;
        tx.set(cref, bump, { merge: true });
      }
      const out = [];
      snaps.forEach((sn, i) => {
        const cur = sn.data() || {};
        const next = Object.assign({}, cur, patch(cur), { v: (Number(cur.v) || 0) + 1 });
        tx.set(refs[i], next, { merge: false });
        out.push({ id: String(ids[i]), data: next });
      });
      if (payRow) tx.set(pref, payRow, { merge: false });
      if (custRow) tx.set(cref2, custRow, { merge: false });
      const res = { ok: true, rows: out, no: no };
      if (payRow) res.pay = payRow;
      if (custRow) res.cust = custRow;
      return res;
    });
  }), { maxAttempts: 8 }).then(r => {
    if (r && r.ok && r.rows) {
      r.rows.forEach(row => {
        const i = (db.orders || []).findIndex(x => String(x.id) === row.id);
        if (i >= 0) db.orders[i] = Object.assign({}, db.orders[i], row.data);
        applyOutbox({ c: 'orders', id: row.id }, row.data);
      });
    }
    if (r && r.ok && r.cust) {
      db.custodies = db.custodies || [];
      if (!db.custodies.some(x => String(x.id) === String(r.cust.id))) db.custodies.unshift(r.cust);
      if (FBX.snap && FBX.snap.custodies) { FBX.snap.custodies[String(r.cust.id)] = JSON.stringify(r.cust); FBX.ver['custodies/' + r.cust.id] = 1; }
      save();
    }
    if (r && r.ok && r.pay) {
      // الإيصال كُتب على السيرفر داخل المعاملة: نضيفه محليًا ونحدّث البصمة حتى لا يُرسل مرتين
      db.pays = db.pays || [];
      if (!db.pays.some(x => String(x.id) === String(r.pay.id))) db.pays.unshift(r.pay);
      if (FBX.snap && FBX.snap.pays) { FBX.snap.pays[String(r.pay.id)] = JSON.stringify(r.pay); FBX.ver['pays/' + r.pay.id] = Number(r.pay.v) || 1; }
      save();
    }
    return r;
  }).catch(e => ({ ok: false, why: (e && (e.code || e.message)) || 'error' }));
}
// حجز ذرّي لمجموعة شحنات: لا ينجح إلا مرة واحدة مهما تزامن الأجهزة.
// guard(cur) ترجع سبب الرفض أو null، وpatch(cur) ترجع الحقول الجديدة.
function payNet(x) {
  if (!x) return 0;
  if (x.state === 'فقدت') return Number((x.lost || {}).amount) || 0;
  // قبل التسليم لا تحصيل ولا صافي: لا نعرض رقمًا سالبًا
  if (x.state !== 'تم التسليم') return 0;
  return collOf(x) - (x.fee || 0);
}
// مستحق على الشركة لهذا التاجر: شحنة مسلَّمة، أو تعويض شحنة مفقودة بمبلغ
// جملة بوابة الدفع: تذكر خطوات من يقرأ الشاشة وحده، لا خطوات دور آخر
function remitHint() {
  if (can('custody.close')) return 'يُتاح الدفع بعد استلام الشركة التحصيل: اقفل عهدة المندوب من «العهد والتحصيل»، ثم ادفع.';
  if (can('custody.receive') || can('cash.confirm')) return 'يُتاح الدفع بعد استلام التحصيل: افتح «العهد والتحصيل» واستلم العهدة، ثم ادفع.';
  return 'يُتاح الدفع بعد أن يستلم المحاسب أو المدير تحصيل المندوب من «العهد والتحصيل».';
}
function dueOrder(x) {
  return (x.state === 'تم التسليم') || (x.state === 'فقدت' && Number((x.lost || {}).amount) > 0);
}
function notify(roles, text, uids) {
  db.notifs.unshift({ id: uidDoc(), ts: now(), text: text, roles: roles, uids: (uids && uids.length ? uids : null), read: false });
  if (db.notifs.length > 60) db.notifs.length = 60;
}
function myNotifs() {
  return db.notifs.filter(n => n.roles.indexOf(me.role) >= 0 &&
    (!n.uids || me.role === 'manager' || me.role === 'staff' || n.uids.indexOf(me.id) >= 0));
}
function unread() { return myNotifs().filter(n => !n.read).length; }

// قفل الشاشة بعد مدة خمول: لا تُفقد أي بيانات، ويُطلب من المستخدم تأكيد نفسه
let lockTimer = null, isLocked = false;
function lockMins() { const v = Number(db && db.settings && db.settings.lockMin); return isNaN(v) ? 15 : v; }
function resetLock() {
  if (lockTimer) { clearTimeout(lockTimer); lockTimer = null; }
  if (!me || isLocked) return;
  const m = lockMins();
  if (!(m > 0)) return;
  lockTimer = setTimeout(lockNow, Math.round(m * 60000));
}
function lockNow() {
  if (!me || isLocked) return;
  // حساب لا يُعرف له بريد دخول لا يمكن فتح قفله بكلمة المرور، فقفله يقفل صاحبه خارج نظامه
  if (FBX && FBX.lockChecked && !FBX.lockEmail) return;
  isLocked = true;
  if (lockTimer) { clearTimeout(lockTimer); lockTimer = null; }
  let box = document.getElementById('lockBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'lockBox';
    box.style.cssText = 'position:fixed;inset:0;background:#0f1b2d;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px';
    box.innerHTML = '<div style="background:#16243a;color:#fff;border-radius:14px;padding:22px;max-width:360px;width:100%">' +
      '<h2 style="margin:0 0 6px">الشاشة مقفلة</h2>' +
      '<p style="margin:0 0 14px;opacity:.8">قُفلت بعد مدة خمول. اكتب كلمة المرور لتكمل من حيث توقفت.</p>' +
      '<form id="lockForm"><input name="lpass" type="password" placeholder="كلمة المرور" required ' +
      'style="width:100%;padding:10px;border-radius:10px;border:1px solid #2b3d59;background:#0f1b2d;color:#fff;margin-bottom:10px">' +
      '<button class="main-btn" type="submit" style="width:100%">فتح</button></form>' +
      '<p id="lockErr" style="color:#ff9d9d;margin:10px 0 0"></p>' +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
      '<button id="lockSwitch" type="button" style="flex:1;background:transparent;color:#cfe0ff;border:1px solid #2b3d59;border-radius:10px;padding:9px;cursor:pointer;font:inherit">دخول بحساب آخر</button>' +
      '<button id="lockOut" type="button" style="flex:1;background:transparent;color:#cfe0ff;border:1px solid #2b3d59;border-radius:10px;padding:9px;cursor:pointer;font:inherit">خروج</button>' +
      '</div></div>';
    document.body.appendChild(box);
  }
  const inp = document.querySelector('#lockForm [name="lpass"]');
  if (inp) { inp.value = ''; setTimeout(function () { inp.focus(); }, 50); }
  // مخرج صريح من القفل: من لا يستطيع فتحه يعود إلى شاشة الدخول بدل أن يبقى محبوسًا
  const outBtn = document.getElementById('lockOut');
  if (outBtn) outBtn.onclick = function () { signOutNow(); };
  const swBtn = document.getElementById('lockSwitch');
  if (swBtn) swBtn.onclick = function () { signOutNow(); };
}
function unlockNow() {
  isLocked = false;
  const box = document.getElementById('lockBox');
  if (box) box.remove();
  resetLock();
}
// بريد حساب الدخول الحقيقي: من معرّفات الدخول (رقم أو اسم مستخدم) أو البريد المسجّل
async function authEmailOf(u) {
  // جلسة الجهاز نفسها تعرف بريد الدخول الحقيقي، فهو الأولى بالثقة من أي حقل محفوظ
  try { if (FBX && FBX.auth && FBX.auth.currentUser && FBX.auth.currentUser.email) return String(FBX.auth.currentUser.email); } catch (e) { }
  const keys = [];
  if (u && u.phone) keys.push(normPhone(u.phone));
  if (u && (u.username || u.user)) keys.push(String(u.username || u.user).trim().toLowerCase());
  if (u && u.email) keys.push(String(u.email));
  if (me && me.email) keys.push(String(me.email));
  for (const key of keys) {
    if (!key) continue;
    if (key.indexOf('@') >= 0) return key;
    try {
      const d = await FBX.db.collection('identifiers').doc(normIdent(key)).get();
      const em = d && d.exists ? String((d.data() || {}).email || '') : '';
      if (em) return em;
    } catch (e) { }
  }
  return '';
}
async function tryUnlock(pass) {
  if (FB_ONLINE && FBX && FBX.auth) {
    const u = (db.users || []).find(v => v.id === me.id) || {};
    const email = await authEmailOf(u);
    // لا بريد دخول لهذا الحساب: كلمة المرور ليست خاطئة، بل لا يمكن التحقق منها هنا
    if (!email) return { ok: false, why: 'no-email' };
    try {
      await FBX.auth.signInWithEmailAndPassword(email, pass);
      return { ok: true };
    } catch (e) {
      const c = (e && e.code) || '';
      if (c === 'auth/wrong-password' || c === 'auth/invalid-credential' || c === 'auth/invalid-login-credentials') return { ok: false, why: 'bad-pass' };
      if (c === 'auth/too-many-requests') return { ok: false, why: 'too-many' };
      return { ok: false, why: 'failed' };
    }
  }
  const u = (db.users || []).find(v => v.id === me.id) || {};
  return String(u.pass || '') === String(pass || '') ? { ok: true } : { ok: false, why: 'bad-pass' };
}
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
  if (can('money.recon') || can('payout.batch')) put('dayclose', 'إقفال اليوم');
  if (can('money.recon') || can('payout.pay') || can('comm.pay') || can('custody.close')) put('ledger', 'سجل الحركات المالية');
  if (can('report.view')) { put('report', 'التقرير اليومي'); put('reports', 'تقارير للطباعة'); }
  if (can('report.view') || can('money.recon')) put('aging', 'أعمار المبالغ');
  if (can('prices.manage') && canFee()) put('prices', 'قوائم الأسعار');
  if (can('users.manage')) { put('maccounts', 'حسابات التجار'); put('caccounts', 'حسابات المندوبين'); }
  if (strict ? (can('custody.close') || can('custody.receive')) : (can('users.manage') || can('custody.close') || can('custody.receive'))) put('cashboard', 'العهد والتحصيل');
  if (can('branches.manage')) put('brs', 'الفروع');
  if (canManageUsers()) put('users', 'المستخدمين');
  if (can('audit.view')) put('audit', 'سجل الحركة');
  if (can('settings.manage')) { put('notifs', 'الإشعارات'); put('settings', 'إعدادات النظام'); }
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

// حالة الحفظ المعلّقة: تُخزَّن خارج الشاشة، فإعادة الرسم لا تفتح الزر
// ولا تمسح دليل الانتظار، ويُقرأ منها الخط الظاهر تحت النموذج
const PEND = {};
function pendSet(k, txt) { PEND[k] = { since: Date.now(), txt: txt || 'جارٍ الحفظ…' }; }
function pendClear(k) { delete PEND[k]; }
function pendAny() { return Object.keys(PEND).length > 0; }
function applyPend() {
  const f = document.querySelector('#f');
  const p = PEND['f'];
  if (!f) return;
  const btn = f.querySelector('button[type="submit"]');
  let line = document.getElementById('saveLine');
  if (!line) {
    line = document.createElement('p');
    line.id = 'saveLine';
    line.style.cssText = 'grid-column:1/-1;margin:8px 0 0;padding:10px 12px;border-radius:8px;background:#1c5c3a;color:#fff;font-weight:600';
    f.appendChild(line);
  }
  if (p && p.unknown) {
    if (btn) { btn.disabled = true; btn.textContent = 'بانتظار التأكيد'; btn.__guard = 1; }
    line.style.background = '#7a1d1d';
    line.hidden = false;
    line.textContent = 'لم يصل تأكيد الحفظ. قد تكون الشحنة حُفظت. تحقق من قائمة الشحنات قبل أي محاولة أخرى. ';
    const cb = document.createElement('button'); cb.type = 'button'; cb.id = 'pendCheck'; cb.className = 'mini'; cb.textContent = 'راجع الشحنات';
    cb.style.cssText = 'margin:0 6px;padding:6px 12px;border-radius:6px;border:0;cursor:pointer;font:inherit';
    cb.onclick = function () {
      const k = (menuFor(me).filter(function (m) { return m[1].indexOf('شحن') >= 0; })[0] || [db.view])[0];
      db.view = k; render();
    };
    const nb = document.createElement('button'); nb.type = 'button'; nb.id = 'pendNew'; nb.className = 'mini'; nb.textContent = 'فتح نموذج جديد';
    nb.style.cssText = 'padding:6px 12px;border-radius:6px;border:0;cursor:pointer;font:inherit';
    nb.onclick = function () {
      // إقرار صريح بأن المحاولة السابقة قد تكون وصلت: يُفتح النموذج فارغًا
      PEND['f'] = null; delete PEND['f'];
      const ff = document.querySelector('#f'); if (ff) ff.__busy = 0;
      render();
    };
    line.appendChild(cb); line.appendChild(nb);
    return;
  }
  if (p) {
    if (btn) { btn.disabled = true; btn.textContent = p.txt; btn.__guard = 1; }
    const secs = Math.round((Date.now() - p.since) / 1000);
    line.hidden = false;
    line.textContent = 'جارٍ الحفظ… لم يصل التأكيد بعد (' + secs + ' ثانية). لا تغلق الصفحة.';
    clearTimeout(applyPend.t);
    applyPend.t = setTimeout(function () { if (PEND['f']) applyPend(); }, 1000);
  } else {
    // بعد الحفظ يُعاد الزر كما كان: النموذج أُعيد رسمه، فالزر الجديد هو الذي يُفتح
    if (btn) {
      const label = btn.getAttribute('data-label') || 'حفظ البوليصة';
      if (btn.disabled) btn.disabled = false;
      if (btn.textContent !== label) btn.textContent = label;
      btn.__guard = 0;
    }
    line.hidden = true;
  }
}
// ما لم يؤكده الخادم: لا يُعرض شيء ما دام الحفظ جاريًا، ولا يُعرض إلا ما فشل فعلًا
const OUTBOX_LABEL = { orders: 'شحنة', notifs: 'إشعار', audit: 'سطر سجل', custodies: 'عهدة', pays: 'إيصال دفع', pickups: 'طلب استلام', edits: 'طلب تعديل', users: 'حساب', directory: 'دليل', settings: 'إعدادات', priceLists: 'قائمة أسعار', branches: 'فرع', commLedger: 'سطر عمولات' };
const FIELD_AR = { cod: 'مبلغ التحصيل', fee: 'سعر الشحن', state: 'الحالة', cust: 'بيانات العميل', courierId: 'المندوب', desc: 'الوصف', paid: 'المبلغ المدفوع', cash: 'النقد', merchantId: 'التاجر', branchId: 'الفرع', attempts: 'المحاولات', reason: 'سبب الإرجاع', moveTo: 'النقل' };
// سبب عدم الحفظ كما يُقال للمستخدم بالعربية
function outboxWhyText(w) {
  if (w === 'perm') return 'رفض الخادم (صلاحية أو حالة السجل)';
  if (w === 'net') return 'انقطاع الاتصال بالخادم';
  if (w === 'tries') return 'تعذّر الحفظ بعد عدة محاولات';
  if (w === 'nostore') return 'لم يصل تأكيد الحفظ من الخادم';
  return 'رفض من الخادم';
}
function outboxWhyOf(err) {
  const c = String((err && (err.code || err.message)) || '');
  if (/permission-denied|unauthenticated|unauthorized/.test(c)) return 'perm';
  if (/offline|unavailable|network|timeout|deadline|internal|aborted/.test(c)) return 'net';
  return 'srv';
}
// وصف البند كما يراه المستخدم: نوعه ورقمه وما تغيّر فيه
function outboxWhat(op) {
  const d = op.data || {}, b = op.base || null;
  const label = OUTBOX_LABEL[op.c] || op.c;
  let ref = '';
  if (op.c === 'orders' && d.num) ref = ' SH' + String(d.num).padStart(5, '0');
  else if (op.c === 'pays' && d.no) ref = ' ' + d.no;
  else if (op.c === 'custodies' && d.no) ref = ' رقم ' + d.no;
  else if (op.c === 'users' && d.name) ref = ' «' + d.name + '»';
  const head = label + ref;
  if (op.del) return head + ' — حذف';
  if (!b) return head + ' — إضافة';
  const ch = [];
  Object.keys(d).forEach(function (k) {
    if (k === 'v' || k === 'at' || k === 'hist') return;
    if (JSON.stringify(d[k]) !== JSON.stringify(b[k])) ch.push(FIELD_AR[k] || 'بيانات السجل');
  });
  return head + ' — تعديل' + (ch.length ? ' ' + ch.slice(0, 3).join(' و') : '');
}
function outboxFailed() {
  try { return outboxRead().filter(function (op) { return !!op.f; }); } catch (e) { return []; }
}
// تُعلَّم البنود فاشلة فقط بعد استنفاد المحاولات أو رفض الخادم، لا أثناء الانتظار
function outboxFail(keys, why) {
  if (!keys || !keys.length) return;
  const set = {};
  keys.forEach(function (k) { set[k] = 1; });
  const list = outboxRead();
  list.forEach(function (op) {
    if (set[op.c + '/' + op.id]) { op.f = 1; op.why = why; op.ft = new Date().toISOString(); }
  });
  outboxWrite(list);
}
// محاولة فاشلة تُحسب على البند نفسه: خمس محاولات فاشلة = فشل حقيقي تُعرض به الرسالة
function outboxAttempt(key, why) {
  const list = outboxRead();
  let hit = null;
  list.forEach(function (op) {
    if (op.c + '/' + op.id === key) { op.n = (Number(op.n) || 0) + 1; op.why = why; hit = op; }
  });
  if (!hit) return 0;
  if (hit.n >= 5) { hit.f = 1; hit.ft = new Date().toISOString(); }
  outboxWrite(list);
  return hit.n;
}
// رفع علامة الفشل: تلقائيًا تُبقى عدّة المحاولات، وبضغطة المستخدم تبدأ المحاولات من جديد
function outboxUnfail(keys, reset) {
  const set = {};
  (keys || []).forEach(function (k) { set[k] = 1; });
  const list = outboxRead();
  let ch = 0;
  list.forEach(function (op) {
    if (keys && !set[op.c + '/' + op.id]) return;
    if (op.f || op.ft) { delete op.f; delete op.ft; ch++; }
    if (reset) { delete op.why; delete op.n; ch++; }
  });
  if (ch) outboxWrite(list);
}
// فشل معلن من جلسة سابقة: تُرفع علامته عند الفتح وتُعاد المحاولة بهدوء،
// فإن فشلت مرة أخرى عادت الرسالة خلال ثوانٍ (لا تظهر وتختفي قبل أن تُقرأ)
function outboxDemote() {
  const list = outboxRead();
  let ch = 0;
  list.forEach(function (op) {
    if (!op.f) return;
    delete op.f; delete op.ft;
    op.n = Math.max(Number(op.n) || 0, 4);
    ch++;
  });
  if (ch) outboxWrite(list);
}
// كل ما في قائمة الإرسال يُحاول مع كل إرسال، حتى لو لم يعد ظاهرًا على الشاشة
function outboxMergeOps(ops) {
  const list = outboxRead(), seen = {};
  ops.forEach(function (o) { seen[o.c + '/' + o.id] = 1; });
  list.forEach(function (o) {
    const key = o.c + '/' + o.id;
    if (seen[key]) return;
    if (o.f) return;                                     // فشل معلن: ينتظر ضغط «أعد الإرسال الآن»
    if (FBX && FBX.hold && FBX.hold[key]) return;
    ops.push({ c: o.c, id: o.id, u: o.u, base: o.base, ver: o.ver, data: o.data, del: o.del });
  });
  return ops;
}
function unsavedDetails() {
  const list = outboxFailed();
  if (!list.length) return;
  const back = document.createElement('div');
  back.id = 'unsavedDetails';
  back.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:130;display:flex;align-items:center;justify-content:center;padding:18px';
  const box = document.createElement('div');
  box.style.cssText = 'background:#12293d;color:#fff;border-radius:14px;padding:18px;max-width:min(94vw,640px);width:100%;max-height:80vh;overflow:auto;box-shadow:0 12px 40px #0008;direction:rtl;text-align:right';
  const h = document.createElement('div');
  h.textContent = 'التغييرات التي لم تُحفظ (' + list.length + ')';
  h.style.cssText = 'font-size:17px;font-weight:700;margin-bottom:10px';
  box.appendChild(h);
  list.forEach(function (op, i) {
    const r = document.createElement('div');
    let when = '';
    try { when = op.ft ? new Date(op.ft).toLocaleString('ar-EG') : ''; } catch (e) { when = ''; }
    r.textContent = (i + 1) + '. ' + outboxWhat(op) + ' — ' + outboxWhyText(op.why || 'srv') + (when ? ' · ' + when : '');
    r.style.cssText = 'font-size:14px;line-height:1.9;padding:9px 11px;border-radius:8px;background:#ffffff14;margin-bottom:8px';
    box.appendChild(r);
  });
  const note = document.createElement('div');
  note.textContent = 'هذه التغييرات محفوظة على هذا الجهاز ولم تُثبت على الخادم. اضغط «أعد الإرسال الآن» بعد عودة الاتصال. لا تُغلق الصفحة قبل أن تختفي هذه الرسالة.';
  note.style.cssText = 'font-size:13px;line-height:1.9;opacity:.9;margin:6px 0 14px';
  box.appendChild(note);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;justify-content:flex-start;flex-wrap:wrap';
  const b1 = document.createElement('button');
  b1.type = 'button'; b1.textContent = 'أعد الإرسال الآن';
  b1.style.cssText = 'background:#fff;color:#5c3d00;border:0;border-radius:9px;padding:9px 18px;font:inherit;font-weight:700;cursor:pointer';
  b1.onclick = function () { back.remove(); try { FBX.retryN = 0; outboxUnfail(null, true); unsavedBanner(); fbFlush(); } catch (e) { } };
  const b2 = document.createElement('button');
  b2.type = 'button'; b2.textContent = 'إغلاق';
  b2.style.cssText = 'background:transparent;color:#fff;border:1px solid #ffffff55;border-radius:9px;padding:9px 18px;font:inherit;cursor:pointer';
  b2.onclick = function () { back.remove(); };
  row.appendChild(b1); row.appendChild(b2);
  box.appendChild(row);
  back.appendChild(box);
  document.body.appendChild(back);
}
function unsavedBanner() {
  let el = document.getElementById('unsavedBar');
  // قبل انتهاء أول تحميل لا يُعرض شيء: قد يكون الفشل قديمًا وقد ينجح الإرسال الآن
  if (!FBX || !FBX.ready) { if (el) el.remove(); return; }
  const list = outboxFailed();
  if (!list.length) {
    if (el) el.remove();
    try { document.body.style.paddingBottom = ''; } catch (e) { }
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'unsavedBar';
    // أسفل الشاشة: لا يغطي شريط التنقل ولا أزرار أعلى الشاشة
    el.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:125;background:#8a5a00;color:#fff;padding:10px 14px;font-size:14px;font-weight:600;' +
      'display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;direction:rtl;box-shadow:0 -4px 16px #0004';
    document.body.appendChild(el);
    try { document.body.style.paddingBottom = '78px'; } catch (e) { }
  }
  const n = list.length;
  const why = {};
  list.forEach(function (op) { const w = op.why || 'srv'; why[w] = 1; });
  const whyTxt = Object.keys(why).map(function (w) { return outboxWhyText(w); }).join('، ');
  const items = list.map(function (op) { return outboxWhat(op); });
  el.innerHTML = '';
  const sp = document.createElement('span');
  sp.textContent = 'لم يُحفظ ' + cnt(n, 'تغيير واحد', 'تغييران', 'تغييرات') + ' — السبب: ' + whyTxt + '. البنود: ' +
    items.slice(0, 3).join('، ') + (items.length > 3 ? ' و' + (items.length - 3) + ' غيرها' : '') +
    '. الأرقام المعروضة لا تشمل هذه التغييرات.';
  sp.style.cssText = 'flex:1;min-width:200px';
  const b1 = document.createElement('button');
  b1.type = 'button'; b1.textContent = 'أعد الإرسال الآن';
  b1.style.cssText = 'flex:none;background:#fff;color:#5c3d00;border:0;border-radius:8px;padding:7px 14px;font:inherit;font-weight:700;cursor:pointer';
  b1.onclick = function () {
    b1.disabled = true; b1.textContent = 'جارٍ الإرسال…';
    // تُخفى الرسالة أثناء المحاولة، فإن فشلت عادت بالسبب الجديد
    try { FBX.retryN = 0; outboxUnfail(null, true); unsavedBanner(); fbFlush(); } catch (e) { }
  };
  const b2 = document.createElement('button');
  b2.type = 'button'; b2.textContent = 'تفاصيل';
  b2.style.cssText = 'flex:none;background:transparent;color:#fff;border:1px solid #fff8;border-radius:8px;padding:7px 14px;font:inherit;cursor:pointer';
  b2.onclick = function () { try { unsavedDetails(); } catch (e) { } };
  el.appendChild(sp); el.appendChild(b1); el.appendChild(b2);
}
// بعد تحميل كامل: ما في قائمة الإرسال وصار الخادم يطابقه فعليًا يُزال بصمت
// (تأكيد ضاع قبل إغلاق الصفحة). وما لا يطابقه يبقى حتى يُحاول إرساله من جديد
function outboxDropStale() {
  try {
    const list = outboxRead();
    if (!list.length || !FBX || !FBX.snap) return 0;
    const keep = list.filter(function (op) {
      const key = op.c + '/' + op.id;
      if (FBX.hold && FBX.hold[key]) return true;
      if (op.c === 'settings') return true;
      const row = FBX.snap[op.c] && FBX.snap[op.c][op.id];
      if (op.del) return !!row;
      if (!row) return true;
      try { return !fbSameRow(op.data || {}, JSON.parse(row)); } catch (e) { return true; }
    });
    outboxWrite(keep);
    return list.length - keep.length;
  } catch (e) { return 0; }
}
// فحص بدء العمل: ما ينقص هذا الحساب ليعمل من أول يوم، ومن يضيفه
function onboardNote() {
  if (!me) return '';
  const miss = [];
  if (me.fbRole === 'merchant' || me.role === 'merchant') {
    if (!Number(me.priceList)) miss.push('قائمة أسعارك غير مربوطة. يربطها المدير من «قوائم الأسعار».');
  }
  if (me.fbRole === 'courier' || me.role === 'courier') {
    if (!(Number(commCfg(me).value) > 0)) miss.push('عمولتك غير محددة. يحددها المدير من «حسابات المندوبين».');
    if (!(courierMax(me) > 0)) miss.push('حد التحصيل الخاص بك غير محدد. يحدده المدير من «حسابات المندوبين».');
  }
  if (me.role === 'staff' && !Number(me.branch)) miss.push('فرعك غير محدد. يحدده المدير من شاشة المستخدمين.');
  if (!miss.length) return '';
  return '<div class="alert warn" id="onboardNote" style="border-inline-start:4px solid #8a5a00"><b>قبل أن تبدأ:</b><ul style="margin:6px 0 0;padding-inline-start:18px">' +
    miss.map(function (m) { return '<li>' + m + '</li>'; }).join('') + '</ul></div>';
}
/* ما يكتبه المستخدم في النموذج لا يضيع عند إعادة رسم الشاشة.
   وصول بيانات من جهاز آخر — أو أي تحديث — كان يفرّغ الحقول التي يكتب فيها التاجر أو الموظف.
   تُحفظ القيم ثم تُعاد كما هي، ويبقى المؤشر في موضعه. لا تُحفظ كلمة المرور ولا سعر الشحن المحسوب. */
let formKeep = null, formDrop = false;
function formCapture() {
  const f = document.querySelector('#f') || document.querySelector('#ef');
  if (!f) return null;
  const vals = {}; let any = false;
  [].slice.call(f.querySelectorAll('input,select,textarea')).forEach(function (el) {
    const n = el.name;
    if (!n || el.type === 'password' || el.type === 'file' || el.type === 'checkbox' || el.type === 'radio') return;
    if (n === 'fee') return;   // سعر الشحن يُحسب من قائمة الأسعار، فلا يُعاد بقيمة قديمة
    vals[n] = el.value;
    if (String(el.value || '').trim()) any = true;
  });
  if (!any) return null;
  const a = document.activeElement;
  return { id: f.id, vals: vals, focus: (a && a.name && f.contains(a)) ? a.name : '',
    sel: (a && a.selectionStart != null) ? [a.selectionStart, a.selectionEnd] : null };
}
function formRestore(k) {
  if (!k) return;
  const f = document.getElementById(k.id);
  if (!f) return;
  Object.keys(k.vals).forEach(function (n) {
    const el = f.querySelector('[name="' + n + '"]');
    if (!el || el.type === 'file' || el.type === 'checkbox') return;
    if (String(el.value) === String(k.vals[n])) return;
    el.value = k.vals[n];
  });
  if (k.focus) {
    const a = f.querySelector('[name="' + k.focus + '"]');
    if (a) { try { a.focus(); if (k.sel && a.setSelectionRange) a.setSelectionRange(k.sel[0], k.sel[1]); } catch (e) { } }
  }
}
function render() {
  // بعد الخروج تُمسح البيانات، فلا يُرسم شيء عليها
  if (!db) return;
  try { if (me && db.view) localStorage.setItem('meteors_view', db.view); } catch (e) { }
  if (!me) {
    formKeep = null;
    const wait = !!(FBX && (!fbAuthDone || fbBusy));
    $('#login').hidden = false; $('#app').hidden = true;
    // نموذج الدخول يظهر فورًا على جهاز لا جلسة سابقة له؛ وعلى جهاز معروف ننتظر الجلسة القائمة
    let known = '';
    try { known = localStorage.getItem('meteors_last_uid') || ''; } catch (e) { known = ''; }
    if ($('#fbLogin')) $('#fbLogin').hidden = !!fbRetry || (wait && !!known);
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
  formKeep = formDrop ? null : formCapture(); formDrop = false;
  page();
  labelTables();
  try { applyPend(); } catch (e) { }
  try { formRestore(formKeep); } catch (e) { }
  try { unsavedBanner(); } catch (e) { }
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
        ['تحصيل متحصل', money(mdel.reduce((a, x) => a + collOf(x), 0))]];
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
    const due = mine.filter(x => dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0);
    it = [['شحناتي', mine.length],
      ['قيد التوصيل', mine.filter(x => x.state === 'قيد التوصيل').length],
      ['تم التسليم', mine.filter(x => x.state === 'تم التسليم').length],
      ['مرتجع', mine.filter(x => x.state === 'مرتجع' || x.state === 'قيد المرتجع').length]];
    if (canFee()) it.push(['الباقي لك', money(due)]);
  } else if (me.role === 'courier') {
    const mine = o.filter(x => Number(x.courierId) === Number(me.id) && !x.holder);
    const due = mine.filter(x => x.state === 'تم التسليم' && !x.cash).reduce((a, x) => a + collOf(x), 0);
    const ret = mine.filter(x => x.state === 'قيد المرتجع');
    it = [['شحناتي', mine.length], ['المطلوب تحصيله', money(due)],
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
  if (!list.length) {
    // بحث بلا نتيجة ليس شركة بلا شحنات: الرسالة تقول ما حدث فعلًا وتقترح المخرج
    const q = String(searchQ || '').trim();
    if (q) return '<p class="empty">لا توجد شحنة مطابقة لبحثك «' + esc(q) + '». امسح البحث أو جرّب رقم بوليصة أو اسمًا أو رقم هاتف آخر.</p>';
    return '<p class="empty">لا توجد شحنات بعد. ابدأ برفع بوليصة من «شحنة جديدة»، أو ارفع ملفًا من «استيراد».</p>';
  }
  const cap = Number(db.limitN) || 60;
  const shown = list.length > cap ? list.slice(0, cap) : list;
  const head = '<tr>' + (pick ? '<th class="pickcol">تحديد</th>' : '') + '<th>البوليصة</th><th>التاجر</th><th>المستلم</th><th>المحافظة</th><th>التحصيل</th><th>الحالة</th><th>المندوب</th><th>آخر حركة</th><th></th></tr>';
  const body = shown.map(o =>
    '<tr>' + (pick ? '<td class="pickcell"><input type="checkbox" class="pick" data-pickgrp="ship" data-wpick="' + o.id + '"' + (picked('ship', o.id) ? ' checked' : '') + '></td>' : '') + '<td class="mono">' + code(o) + yearTag(o) + (searchQ ? '<span class="mchip">' + matchField(o, searchQ) + '</span>' : '') + '</td><td>' + userName(o.merchantId) + '</td><td>' + o.cust.name + '</td><td>' + o.cust.gov + '</td><td>' + money(o.cod) + '</td>' +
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
  return s.indexOf('تم استلام التحصيل') === 0 || s.indexOf('تم استلام مبلغ التحصيل') === 0 || s.indexOf('عهدة حُوّلت') === 0;
}
function lastTs(o, prefix) {
  const h = o.hist.filter(x => String(x.text || '').indexOf(prefix) === 0);
  return h.length ? h[h.length - 1].ts : '';
}
function netCol(o) {
  if (!o) return 0;
  if (o.state === 'تم التسليم' || o.state === 'فقدت') return payNet(o);
  return 0;
}
function csvText(list) {
  const fv = canFee();
  const head = ['البوليصة', 'الحالة', 'التاجر', 'العميل', 'الهاتف', 'المحافظة', 'العنوان', 'المبلغ المطلوب'];
  if (fv) head.push('سعر الشحن', 'صافي التاجر');
  head.push('المندوب', 'الفرع', 'تاريخ الرفع', 'تاريخ التسليم', 'تم التحصيل', 'مستحقات دُفعت', 'محاولات', 'العهدة مع');
  const rows = [head];
  (list || db.orders).forEach(o => {
    const r = [code(o), o.state, userName(o.merchantId), o.cust.name, o.cust.phone + (o.cust.phone2 ? ' / ' + o.cust.phone2 : ''), o.cust.gov, addrRest(o.cust), o.cod || 0];
    if (fv) r.push(o.fee || 0, netCol(o));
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
    if (fv) r.push(o.fee || 0, netCol(o));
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
// نسخة احتياطية كاملة: كل البيانات، مع الكشوف والعهود وإيصالات الدفع كما هي
const BACKUP_COLLS = ['users', 'directory', 'orders', 'pickups', 'edits', 'notifs', 'audit', 'priceLists',
  'branches', 'pays', 'custodies', 'commLedger', 'settings', 'counters'];
function backupPayload() {
  const data = {};
  BACKUP_COLLS.forEach(k => { data[k] = db[k] === undefined || db[k] === null ? null : db[k]; });
  data.meta = { build: BUILD, seq: db.seq, terms: db.terms, retFee: (db.settings || {}).retFee };
  const counts = {};
  BACKUP_COLLS.forEach(k => { counts[k] = Array.isArray(db[k]) ? db[k].length : (db[k] ? 1 : 0); });
  const statements = liveUsers().filter(u => u.role === 'merchant').map(u => {
    const mo = db.orders.filter(x => x.merchantId === u.id);
    return { merchantId: u.id, name: u.name,
      delivered: mo.filter(x => x.state === 'تم التسليم').length,
      due: mo.filter(x => dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0),
      paid: (db.pays || []).filter(p => p.merchantId === u.id && p.kind !== 'rev')
        .reduce((a, p) => a + (p.reversed ? 0 : (Number(p.total) || 0)), 0) };
  });
  return { app: 'meteors-express', kind: 'backup', build: BUILD, ts: now(), by: me.name,
    counts: counts, data: data, statements: statements, pays: db.pays || [], custodies: db.custodies || [] };
}
function downloadJson(name, obj) {
  try {
    const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    if (a.remove) a.remove();
    return true;
  } catch (err) { alert('التنزيل غير متاح هنا. افتح الملف في متصفح.'); return false; }
}
function doBackup() {
  const p = backupPayload();
  if (!downloadJson('meteors-backup-' + now().slice(0, 10) + '.json', p)) return;
  logAct('نزّل نسخة احتياطية كاملة — ' + cnt(p.counts.orders, 'شحنة واحدة', 'شحنتان', 'شحنات'));
  render();
}
async function restoreBackup(text) {
  let p = null;
  try { p = JSON.parse(String(text || '').replace(/^\ufeff/, '')); } catch (e) { p = null; }
  if (!p || p.app !== 'meteors-express' || !p.data || !p.data.orders) {
    alert('هذا الملف ليس نسخة احتياطية من النظام. اختر الملف الذي نزّلته من «تنزيل نسخة كاملة».');
    return;
  }
  const n = Array.isArray(p.data.orders) ? p.data.orders.length : 0;
  if (!(await uiConfirm('استعادة نسخة بتاريخ ' + (p.ts || '—') + '؟\n\nالنسخة بها ' + cnt(n, 'شحنة واحدة', 'شحنتان', 'شحنات') + '، وستستبدل كل البيانات الحالية.\n\nلو البيانات الحالية مهمة، نزّل نسخة منها أولًا.'))) return;
  BACKUP_COLLS.forEach(k => {
    const v = p.data[k];
    if (v === undefined || v === null) return;
    db[k] = v;
  });
  if (p.data.meta && typeof p.data.meta.seq === 'number') db.seq = p.data.meta.seq;
  const uid2 = me && me.uid;
  const again = (db.users || []).find(u => u.uid && u.uid === uid2);
  if (again) me = Object.assign({}, me, again);
  save();
  logAct('استعادة نسخة احتياطية بتاريخ ' + (p.ts || ''));
  alert('تم استرجاع النسخة. راجع الشحنات والأرصدة قبل الاستمرار.');
  render();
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
  if (missing.length) return { items: [], bad: 0, skipped: 0, error: 'الملف ناقص أعمدة: ' + missing.join('، ') + '. إن كان الملف محفوظًا من إكسل فاحفظه بصيغة «CSV UTF-8» ثم ارفعه.' };
  const items = [];
  let skipped = 0;
  rows.slice(1).forEach((r, i) => {
    if (impExampleRow(r)) { skipped++; return; }
    const g = c => (idx[c] >= 0 ? String(r[idx[c]] === undefined || r[idx[c]] === null ? '' : r[idx[c]]).trim() : '');
    const merchantName = g('التاجر');
    const name = g('اسم العميل'), phone = g('هاتف العميل'), phone2 = g('هاتف 2'), gov = g('المحافظة'), area = g('المنطقة'), addr = g('العنوان');
    const mu = db.users.find(u => u.role === 'merchant' && (u.name === merchantName || u.user === merchantName || String(u.id) === String(merchantName).trim()));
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
    if (String(g('المبلغ المطلوب')).trim() === '' || !(cod >= 0)) errs.push('المبلغ المطلوب يجب أن يكون رقمًا (الصفر مسموح)');
    const listFee = mu ? feeFor(mu.id, gov) : 0;
    const hasList = !!(mu && Number(mu.priceList) > 0);
    if (hasList && !(listFee > 0)) errs.push('المحافظة «' + gov + '» ليست في قائمة أسعار التاجر');
    else if (!(fee > 0) && listFee > 0) fee = listFee;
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
  const from = String(db.stmtFrom || ''), to = String(db.stmtTo || '');
  const inR = t => { const d = String(t || '').slice(0, 10); if (!d) return false; if (from && d < from) return false; if (to && d > to) return false; return true; };
  const all = myOrders().filter(x => x.merchantId === id);
  const done = all.filter(x => x.state === 'تم التسليم' && inR(lastTs(x, 'تم التسليم')));
  const losts = all.filter(x => x.state === 'فقدت' && Number((x.lost || {}).amount) > 0 && inR((x.lost || {}).ts));
  const lostSum = losts.reduce((a, x) => a + Number((x.lost || {}).amount || 0), 0);

  const rets = all.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') &&
    inR(lastTs(x, 'مرتجع') || lastTs(x, 'قيد المرتجع')));
  const retFees = rets.reduce((a, x) => a + (Number(x.retFee) || 0), 0);
  const gross = done.reduce((a, x) => a + collOf(x), 0);
  const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
  const paysIn = (db.pays || []).filter(p => p.merchantId === id && inR(p.ts));
  // مدفوعات الشركة للتاجر (بلا حركات التحصيل من التاجر)
  const outRows = paysIn.filter(p => p.kind !== 'collect' && p.kind !== 'collect-rev');
  const paid = outRows.filter(p => p.kind !== 'rev').reduce((a, p) => a + (Number(p.total) || 0), 0) -
    outRows.filter(p => p.kind === 'rev').reduce((a, p) => a + (Number(p.total) || 0), 0);
  // ما حصّلته الشركة من التاجر على دين الشحن
  const collRows = paysIn.filter(p => p.kind === 'collect' || p.kind === 'collect-rev');
  const collected = collRows.filter(p => p.kind === 'collect').reduce((a, p) => a + (Number(p.total) || 0), 0) -
    collRows.filter(p => p.kind === 'collect-rev').reduce((a, p) => a + (Number(p.total) || 0), 0);
  const dueNow = all.filter(x => dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0);
  const shortSum = done.reduce((a, x) => a + shortOf(x), 0);
  // المحصَّل من التاجر يزيد الرصيد نحو الصفر لأنه يقلّل دينه
  const bal = gross - fees - retFees + lostSum - paid + collected;
  const owed = Math.max(0, -bal);
  // سبب السلبية: دفعٌ زائد منّا، أم شحنٌ لم يُحصَّل من العميل
  const overPaid = paid > gross + lostSum + collected;
  const balLabel = bal >= 0 ? 'رصيد الفترة'
    : overPaid ? 'رصيد الفترة (دفعنا لك أكثر من مستحقاتك — الباقي عليك ردّه)'
      : 'رصيد الفترة (عليك للشركة مقابل شحن غير محصَّل)';
  const fv = canFee();
  const rows = done.map(x => fv ? [code(x), x.cust.name + (shortOf(x) > 0 ? ' (نقص تحصيل)' : ''), money(x.cod), money(collOf(x)), money(x.fee), money(payNet(x))]
    : [code(x), x.cust.name + (shortOf(x) > 0 ? ' (نقص تحصيل)' : ''), money(collOf(x))]);
  rets.forEach(x => rows.push(fv ? [code(x), x.cust.name + ' (مرتجع)', '—', '—', '—', '—'] : [code(x), x.cust.name + ' (مرتجع)', '—']));
  losts.forEach(x => rows.push(fv ? [code(x), x.cust.name + ' (مفقودة)', '—', '—', '—', money(Number(x.lost.amount))] : [code(x), x.cust.name + ' (مفقودة)', money(Number(x.lost.amount))]));
  $('#printArea').innerHTML = wbBox('كشف حساب تاجر', [['التاجر', u.name || '—'], ['الهاتف', u.phone || '—'],
    ['من', from || 'البداية'], ['لـ', to || 'اليوم'], ['الشحنات المسلمة', String(done.length)], ['المرتجعات', String(rets.length)]],
    rows, (function () {
      const sum = [['إجمالي التحصيل', money(gross)]];
      if (shortSum > 0) sum.push(['منه نقص تحصيل لم يُحصَّل', money(shortSum)]);
      if (fv) sum.push(['سعر الشحن', money(fees)]);
      sum.push(['شحن المرتجعات', money(retFees)], ['تعويض شحنات مفقودة', money(lostSum)], ['المدفوع لك في الفترة', money(paid)]);
      if (collected) sum.push(['المحصَّل منك في الفترة', money(collected)]);
      if (fv) sum.push([balLabel, money(bal)]);
      else if (!owed) sum.push([balLabel, money(gross - retFees + lostSum - paid + collected)]);
      if (owed) sum.push(['المستحق عليك للشركة' + (fv ? '' : ' (شحن غير محصَّل)'), money(owed)]);
      sum.push(['المستحق الآن (كل الفترات)', money(dueNow + collected)]);
      return sum;
    })(),
    fv ? ['البوليصة', 'العميل', 'المطلوب', 'المحصَّل', 'الشحن', 'الصافي'] : ['البوليصة', 'العميل', 'المحصَّل']);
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
  const m = merInfo(o.merchantId, o);
  const custNo = (o.cust.code ? o.cust.code + ' · ' : '') + (o.cust.phone || '') +
    (o.cust.phone2 ? '<br>' + o.cust.phone2 : '');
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
        wbF('اسم الراسل', merLabel(o)) +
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
  if (me.role === 'courier') return Number(o.courierId) === Number(me.id);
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
  const couriers = liveUsers().filter(u => u.role === 'courier');
  const holders = holdersWithCustody();
  const courierCash = couriers.reduce((a, u) => a + cashOf(courierOpen(u.id)), 0);
  const holderCash = holders.reduce((a, hd) => a + cashOf(hd.list), 0);
  const remitOn = !!(db.settings && db.settings.requireRemit);
  const unpaid = myOrders().filter(x => dueOrder(x) && !x.paid);
  const dueReady = unpaid.filter(x => x.cash || !remitOn).reduce((a, x) => a + payNet(x), 0);
  const duePending = unpaid.filter(x => !x.cash && remitOn).reduce((a, x) => a + payNet(x), 0);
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
    (function () { const bm = cashByMethod(); const ks = Object.keys(bm);
      return ks.map(k => '<div class="row"><span>مستلم ' + k + '</span><span>' + money(bm[k]) + '</span></div>').join('') +
        (ks.length ? '<div class="row big2"><span>إجمالي المستلم من المندوبين</span><span>' + money(ks.reduce((a, k) => a + bm[k], 0)) + '</span></div>' : ''); })() +
    '<p class="wbfoot">' + wbCompany() + ' · اطبع في ' + now() + '</p></div>';
  window.print();
}
// إيصال الدفع: يبقى في السجل، ويُطبع منه نسخة في أي وقت
function printPayReceipt(pid) {
  const r = (db.pays || []).find(v => String(v.id) === String(pid));
  if (!r) return;
  const u = db.users.find(x => x.id === r.merchantId) || {};
  const rows = (r.orders || []).map(id => db.orders.find(x => x.id === id)).filter(Boolean);
  const isColl = r.kind === 'collect' || r.kind === 'collect-rev';
  const kind = r.kind === 'batch' ? 'تسوية دفعة واحدة' : r.kind === 'rev' ? 'تراجع عن دفع' : r.kind === 'collect' ? 'تحصيل من التاجر' : r.kind === 'collect-rev' ? 'تراجع عن تحصيل' : 'دفع شحنة';
  const lines = [['رقم الإيصال', r.no || '—'], ['التاجر', u.name || '—'], ['الهاتف', u.phone || '—'],
    ['النوع', kind], ['الطريقة', r.method || PAY_METHODS[0]], ['التاريخ', r.ts], ['نفّذها', r.by], ['عدد الشحنات', String(r.count || 0)]];
  if (r.reversed) lines.push(['الحالة', 'تراجع عنها في ' + (r.revTs || '—')]);
  const cols = canFee() ? ['البوليصة', 'العميل', 'المحصَّل', 'الشحن', 'الصافي'] : ['البوليصة', 'العميل', 'المحصَّل'];
  const body = rows.map(x => canFee() ? [code(x), x.cust.name, money(collOf(x)), money(x.fee), money(payNet(x))]
    : [code(x), x.cust.name, money(collOf(x))]);
  $('#printArea').innerHTML = wbBox(isColl ? 'إيصال تحصيل من تاجر' : 'إيصال دفع تاجر', lines, body,
    [[isColl ? 'الإجمالي المحصَّل من التاجر' : 'الإجمالي المدفوع', money(r.total)]], cols);
  window.print();
}
function printSettle() {
  const ls = db.lastSettle;
  if (!ls) return;
  printPayReceipt(ls.payId);
}
// ورقة إقفال اليوم: نفس أرقام الشاشة، مع المعدود والفرق
function printDay(date) {
  const d = dayStats(date);
  const rec = d.rec;
  const lines = [['اليوم', date], ['من نفّذها', me.name],
    ['شحنات سُلّمت', String(d.delivered)], ['تحصيل الشحنات المسلَّمة', money(d.collected)],
    ['استُلم من المندوبين', money(d.received)],
    ['دفعنا للتجار', money(d.paidM)], ['عمولات مصروفة', money(d.comm)],
    ['المتوقع في الدرج (نقدي)', money(d.expected)]];
  const last = rec || (db.custodies || []).find(c => c.type === 'dayclose' && c.date === date) || null;
  if (last) { lines.push(['المعدود', money(last.cash)]); lines.push(['الفرق', money(Number(last.diff) || 0)]); }
  const rows = Object.keys(d.bm).map(k => [k, money(d.bm[k])]);
  $('#printArea').innerHTML = wbBox('ورقة إقفال يوم', lines, rows,
    rec ? [['حالة اليوم', 'مُغلق في ' + rec.ts]] : (last ? [['حالة اليوم', 'كان مُغلقًا ثم تُرجع عنه في ' + (last.revTs || '')]] : [['حالة اليوم', 'غير مُغلق']]),
    ['طريقة الاستلام', 'المبلغ']);
  window.print();
}
// مانيفست تحويل بين الفروع: ما خرج من فرع وما يجب أن يصل للفرع الآخر
function printManifest(toBranch) {
  const list = db.orders.filter(x => x.moveTo === toBranch);
  if (!list.length) return;
  const froms = [];
  list.forEach(x => { const n = brName(x.branchId); if (froms.indexOf(n) < 0) froms.push(n); });
  const total = list.reduce((a, x) => a + (Number(x.cod) || 0), 0);
  const lines = [['إلى فرع', brName(toBranch)], ['من فرع', froms.join(' · ')],
    ['عدد الشحنات', String(list.length)], ['إجمالي التحصيل المطلوب', money(total)],
    ['أرسلها', me.name], ['التاريخ', now()]];
  const rows = list.map((x, i) => [String(i + 1), code(x), x.cust.name, x.cust.gov || '—', money(x.cod)]);
  $('#printArea').innerHTML = wbBox('مانيفست تحويل بين الفروع', lines, rows,
    [['إجمالي الشحنات', String(list.length)], ['إجمالي التحصيل', money(total)]],
    ['م', 'البوليصة', 'العميل', 'المحافظة', 'التحصيل']);
  window.print();
}
// ورقة أعمار المبالغ: مستحقات التجار، نقد المندوبين، والمرتجعات
function printAging() {
  const o = myOrders();
  const due = o.filter(x => dueOrder(x) && !x.paid);
  const cash = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
  const rets = o.filter(x => x.state === 'مرتجع' && !x.toMerchant);
  const a1 = ageRows(due, x => x.state === 'فقدت' ? (x.lost || {}).ts : lastTs(x, 'تم التسليم'), payNet);
  const a2 = ageRows(cash, x => lastTs(x, 'تم التسليم'), collOf);
  const a3 = ageRows(rets, x => lastTs(x, 'مرتجع'), x => Number(x.cod) || 0);
  const line = (label, a) => [label, a.map(b => money(b.v)).join(' · ')];
  $('#printArea').innerHTML = wbBox('ورقة أعمار المبالغ', [['التاريخ', now()], ['من نفّذها', me.name]],
    [line('مستحقات التجار', a1), line('نقد مع المندوبين', a2), line('مرتجعات لم تُسلَّم', a3)],
    [['إجمالي المستحق للتجار', money(a1.reduce((s2, b) => s2 + b.v, 0))],
      ['إجمالي النقد مع المندوبين', money(a2.reduce((s2, b) => s2 + b.v, 0))],
      ['إجمالي المرتجعات', money(a3.reduce((s2, b) => s2 + b.v, 0))]],
    ['البند', '0-7 يوم · 8-14 · 15-30 · 31+']);
  window.print();
}
// بحث بالبوليصة أو رقمها أو رقمها الداخلي، ثم فتحها
function findByCode(txt) {
  const q = String(txt || '').trim().toLowerCase();
  if (!q) return null;
  const list = myOrders();
  return list.find(x => code(x).toLowerCase() === q) ||
    list.find(x => String(x.num) === q) ||
    list.find(x => String(x.id) === q) || null;
}
function openByCode(txt) {
  const x = findByCode(txt);
  if (!x) { alert('لا توجد شحنة بهذا الرقم في نطاقك: ' + String(txt || '').trim()); return false; }
  db.orderId = x.id; db.view = 'order'; closeScan(); render(); return true;
}
let scanStream = null, scanTimer = null;
function closeScan() {
  const b = document.getElementById('scanBox');
  if (b) b.remove();
  if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
  if (scanStream) { scanStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } }); scanStream = null; }
}
function openScan() {
  closeScan();
  const box = document.createElement('div');
  box.id = 'scanBox';
  box.style.cssText = 'position:fixed;inset:0;background:rgba(6,14,26,.92);z-index:99998;display:flex;align-items:center;justify-content:center;padding:18px';
  box.innerHTML = '<div style="background:#16243a;color:#fff;border-radius:14px;padding:20px;max-width:420px;width:100%">' +
    '<h2 style="margin:0 0 6px">مسح باركود الشحنة</h2>' +
    '<p style="margin:0 0 12px;opacity:.85">وجّه الكاميرا على الباركود، أو اكتب رقم البوليصة تحت.</p>' +
    '<form id="scanForm"><input name="scode" placeholder="SH00140 أو رقم البوليصة" autocomplete="off" ' +
    'style="width:100%;padding:10px;border-radius:10px;border:1px solid #2b3d59;background:#0f1b2d;color:#fff;margin-bottom:10px">' +
    '<div class="row" style="display:flex;gap:8px"><button class="main-btn" type="submit" style="flex:1">فتح الشحنة</button>' +
    '<button class="mini" type="button" data-scanstart="1">تشغيل الكاميرا</button>' +
    '<button class="mini" type="button" data-scanclose="1">إغلاق</button></div></form>' +
    '<video id="scanVideo" playsinline muted style="width:100%;margin-top:12px;border-radius:10px;background:#000;display:none"></video>' +
    '<p id="scanNote" style="margin:10px 0 0;opacity:.8"></p></div>';
  document.body.appendChild(box);
  const i = box.querySelector('[name="scode"]');
  if (i) i.focus();
}
async function startScanCamera() {
  const v = document.getElementById('scanVideo');
  const note = document.getElementById('scanNote');
  if (!v || !note) return;
  if (!('BarcodeDetector' in window)) {
    note.textContent = 'المتصفح لا يدعم المسح بالكاميرا. اكتب رقم البوليصة في الخانة أعلاه.';
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    note.textContent = 'لا توجد كاميرا متاحة على هذا الجهاز. اكتب رقم البوليصة في الخانة أعلاه.';
    return;
  }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  } catch (e) {
    note.textContent = 'لم نتمكن من تشغيل الكاميرا. اكتب رقم البوليصة في الخانة أعلاه.';
    return;
  }
  v.srcObject = scanStream; v.style.display = 'block';
  try { await v.play(); } catch (e) { }
  note.textContent = 'جاري المسح...';
  let det = null;
  try { det = new window.BarcodeDetector({ formats: ['code_128', 'code_39', 'ean_13', 'qr_code'] }); } catch (e) { det = null; }
  if (!det) {
    note.textContent = 'المتصفح لا يدعم قراءة الباركود. اكتب رقم البوليصة في الخانة أعلاه.';
    return;
  }
  scanTimer = setInterval(async function () {
    try {
      const hits = await det.detect(v);
      if (hits && hits.length && hits[0].rawValue) {
        const val = String(hits[0].rawValue);
        if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
        note.textContent = 'تم قراءة: ' + val;
        openByCode(val);
      }
    } catch (e) { }
  }, 700);
}
function printCustody(id) {
  const u = db.users.find(x => x.id === id) || {};
  const list = myOrders().filter(x => x.holder === id);
  const rows = list.map(x => [code(x), x.cust.name, x.state, money(x.state === 'تم التسليم' && !x.cash ? collOf(x) : 0)]);
  $('#printArea').innerHTML = wbBox('كشف عهدة موظف', [['الموظف', u.name || '—'], ['عدد الشحنات', String(list.length)]],
    rows, [['إجمالي التحصيل', money(cashOf(list))]], ['البوليصة', 'العميل', 'الحالة', 'تحصيل']);
  window.print();
}
function printCourierSettlement(id) {
  const u = db.users.find(x => x.id === id) || {};
  const mine = myOrders().filter(x => x.courierId === id && x.state === 'تم التسليم');
  const held = mine.filter(x => !x.cash), done = mine.filter(x => x.cash);
  const rows = held.map(x => [code(x), x.cust.name, money(x.cod), money(collOf(x)), money(commFor(u, x.cod)), 'معه'])
    .concat(done.map(x => [code(x), x.cust.name, money(x.cod), money(collOf(x)), money(commFor(u, x.cod)), 'استُلم']));
  const shortSum = held.concat(done).reduce((a, x) => a + shortOf(x), 0);
  const tail = [['معه الآن', money(held.reduce((a, x) => a + collOf(x), 0))],
    ['عمولته على ما في يده', money(commOf(held, u))],
    ['يسلّم للشركة', money(held.reduce((a, x) => a + collOf(x), 0) - commOf(held, u))],
    ['استُلم للشركة', money(done.reduce((a, x) => a + collOf(x), 0))],
    ['عمولة مستحقة له', money(courierOwed(id))]];
  if (shortSum > 0) tail.push(['نقص تحصيل لم يُحصَّل من العملاء', money(shortSum)]);
  $('#printArea').innerHTML = wbBox('كشف تحصيل مندوب', [['المندوب', u.name || '—'], ['مسلم', String(mine.length)]],
    rows, tail, ['البوليصة', 'العميل', 'المطلوب', 'المحصَّل', 'العمولة', 'المبلغ']);
  window.print();
}

// الصلاحيات من مصدر واحد: FB_PERMS بحسب دور فايربيس، وهو نفسه الذي تفحصه can()
function permsOf(u) {
  if (!u) return [];
  if (Array.isArray(u.perms) && u.perms.length) return u.perms;
  if (u.role === 'merchant' || u.fbRole === 'merchant') return MPERMS_DEFAULT.slice();
  const byFb = FB_PERMS[u.fbRole || ''];
  if (byFb && byFb.length) return byFb.slice();
  if (u.role === 'manager') return ROLE_PERMS.manager.slice();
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
function salesPeople() { return liveUsers().filter(u => u.role === 'sales'); }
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
  const couriers = liveUsers().filter(u => u.role === 'courier');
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
    perMerchant: liveUsers().filter(u => u.role === 'merchant').map(u => {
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
    '<table class="wbt"><tr><th>المندوب</th><th>مسلّم الشهر</th><th>مرتجع</th><th>محاولات</th><th>معه الآن</th><th>عمولة ما في يده</th></tr>' + courierRows + '</table>' +
    '<p class="wbfoot">' + wbCompany() + ' · اطبع في ' + now() + '</p></div>';
  window.print();
}
function alertDefs() {
  const o = db.orders;
  const out = [];
  const held = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
  liveUsers().filter(u => u.role === 'courier').forEach(u => {
    const sum = held.filter(x => x.courierId === u.id).reduce((a, x) => a + collOf(x), 0);
    if (sum > 0 && !u.on) out.push({ key: 'closedcourier:' + u.id, level: 'warn', go: 'cashboard', goText: 'اعرض العهد', text: 'مبالغ مع مندوب موقوف: ' + u.name + ' معه ' + money(sum) });
    else if (sum > 0 && sum > courierMax(u)) out.push({ key: 'overlimit:' + u.id, level: 'warn', go: 'cashboard', goText: 'اعرض العهد', text: 'المندوب ' + u.name + ' معه ' + money(sum) + '، فوق حده الأقصى ' + money(courierMax(u)) });

  });
  const noCourier = o.filter(x => x.state === 'قيد التوصيل' && !x.courierId);
  if (noCourier.length) out.push({ key: 'nocourier', level: 'warn', go: 'ship', goFilter: 'قيد التوصيل', goText: 'اعرض الشحنات', text: 'قيد التوصيل بلا مندوب: ' + cnt(noCourier.length, 'شحنة واحدة', 'شحنتان', 'شحنات') });
  const retWait = o.filter(x => x.state === 'قيد المرتجع');
  if (retWait.length) out.push({ key: 'retwait', level: 'info', go: 'ret', goText: 'اعرض المرتجعات', text: 'بانتظار استلام المخزن: ' + cnt(retWait.length, 'مرتجع واحد', 'مرتجعان', 'مرتجعات') });
  const retHold = o.filter(x => x.state === 'مرتجع' && !x.toMerchant);
  if (retHold.length) out.push({ key: 'rethold', level: 'info', go: 'ret', goText: 'اعرض المرتجعات', text: 'في المخزن بانتظار الإرجاع إلى التاجر: ' + cnt(retHold.length, 'مرتجع واحد', 'مرتجعان', 'مرتجعات') });
  const slow = o.filter(x => x.state === 'قيد التوصيل' && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 3);
  if (slow.length) out.push({ key: 'slow', level: 'warn', go: 'ship', goFilter: 'قيد التوصيل', goText: 'اعرض الشحنات', text: 'قيد التوصيل منذ 3 أيام أو أكثر: ' + cnt(slow.length, 'شحنة واحدة', 'شحنتان', 'شحنات') });
  const stuck = o.filter(x => (x.state === 'مرفوع' || x.state === 'في المخزن') && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 2);
  if (stuck.length) out.push({ key: 'stuck', level: 'warn', go: 'ship', goFilter: 'مرفوع', goText: 'اعرض الشحنات', text: 'متوقفة دون حركة أكثر من يومين: ' + cnt(stuck.length, 'شحنة واحدة', 'شحنتان', 'شحنات') });
  const dueList = liveUsers().filter(u => u.role === 'merchant').map(u => ({
    u: u,
    due: o.filter(x => x.merchantId === u.id && dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0)
  })).filter(r => r.due > 0);
  if (dueList.length) out.push({ key: 'dues', level: 'info', go: 'maccounts', goText: 'اعرض الحسابات', text: 'مستحقات تجار غير مدفوعة: ' + cnt(dueList.length, 'تاجر واحد', 'تاجران', 'تجار') + (canFee() ? '، إجمالي ' + money(dueList.reduce((a, r) => a + r.due, 0)) : '') });
  const owedTotal = liveUsers().filter(u => u.role === 'courier').reduce((a, u) => a + courierOwed(u.id), 0);
  if (owedTotal > 0) out.push({ key: 'commowed', level: 'info', go: 'cashboard', goText: 'اعرض العهد', text: 'عمولات مستحقة للمندوبين: ' + money(owedTotal) });
  const pendEdits = pendingEdits();
  if (pendEdits.length) out.push({ key: 'edits', level: 'warn', go: 'edits', goText: 'اعرض الطلبات', need: 'edits.approve', text: 'طلبات تعديل بانتظار الموافقة: ' + cnt(pendEdits.length, 'طلب واحد', 'طلبان', 'طلبات') });
  const openComp = o.filter(x => (x.notes || []).some(nt => nt.type === 'شكوى' && !nt.done)).length;
  if (openComp) out.push({ key: 'comp', level: 'warn', go: 'follow', goFilter: 'comp', goText: 'اعرض الشكاوى', need: 'orders.follow', text: 'شكاوى مفتوحة على شحنات: ' + cnt(openComp, 'شكوى واحدة', 'شكوتان', 'شكاوى') });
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
    if (!ex) db.notifs.unshift({ id: uidDoc(), ts: now(), text: d.text, roles: ['manager'], read: false, key: k, level: d.level });
    else if (ex.text !== d.text) { ex.text = d.text; ex.read = false; ex.ts = now(); ex.level = d.level; }
  });
  if (db.notifs.length > 120) db.notifs.length = 120;
}
function notifListHtml() {
  const list = myNotifs();
  if (!list.length) return '<p class="empty">لا توجد إشعارات. تصل هنا كل حركة على شحناتك ومدفوعاتك.</p>';
  const defs = (typeof alertDefs === 'function' && me && me.role === 'manager') ? alertDefs() : [];
  const goOf = key => defs.filter(d => 'alert:' + d.key === key)[0] || null;
  return '<div class="filters" style="padding:0 0 8px"><button class="mini" data-nreadall="1">تحديد الكل كمقروء</button></div>' +
    list.map(n => {
      // التنبيه الذي ما زال صحيحًا يحمل زرًّا ينقل إلى شاشته، فلا يبقى نصًّا بلا مخرج
      const d = n.key ? goOf(n.key) : null;
      const go = (d && d.go && (!d.need || can(d.need)))
        ? '<button class="mini" data-go="' + d.go + '"' + (d.goFilter ? ' data-ff="' + d.goFilter + '"' : '') + '>' + (d.goText || 'اعرض') + '</button>' : '';
      return '<div class="notif ' + (n.read ? '' : 'new') + ' ' + (n.level || '') + '"><b>' + maskFeeText(n.text) + '</b><span>' + n.ts + '</span>' + go +
        (n.read ? '' : '<button class="mini" data-nread="' + n.id + '">تم</button>') + '</div>';
    }).join('');
}
function refreshBell() {
  const el = document.querySelector('#notifList');
  if (el) el.innerHTML = notifListHtml();
  const bell = document.querySelector('#bellBtn');
  if (bell) bell.classList.toggle('has', unread() > 0);
}
function logAct(text) {
  db.audit = db.audit || [];
  const atNow = (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue)
    ? firebase.firestore.FieldValue.serverTimestamp() : null;
  db.audit.unshift({ id: uidDoc(), at: atNow, ts: now(), by: me.name, rk: (me && me.fbRole) || 'warehouse', role: ROLE[me.role], text: text });
  // السطر يُرسل بنفسه: قد يُكتب بعد انتهاء إرسال الحركة، فلا حركة تُقلعه
  if (FB_ONLINE && FBX) { try { fbQueue(); } catch (e) { } }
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
    if (o.state === 'قيد التوصيل' && d >= 3) why.push({ k: 'late', t: 'قيد التوصيل من ' + cntOb(d, 'يوم واحد', 'يومين', 'أيام', 'يومًا') });
    if ((o.state === 'مرفوع' || o.state === 'في المخزن') && d >= 2) why.push({ k: 'stuck', t: 'متوقفة ' + cntOb(d, 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا') + ' دون حركة' });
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
  logSaved('orders/' + o.id, 'قفل طلب متابعة على ' + code(o) + (note ? ': ' + note : ''));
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

// نموذج التسليم: المبلغ الذي حصّله المندوب فعلًا، وقد يقل عن المطلوب
function deliverForm(x) {
  return '<form class="form" id="dlv' + x.id + '"><input type="hidden" name="oid" value="' + x.id + '">' +
    '<label>المطلوب من العميل<input value="' + money(x.cod) + '" disabled></label>' +
    '<label>المبلغ المحصَّل<input name="damt" type="number" min="0" step="1" value="' + (Number(x.cod) || 0) + '" required></label>' +
    '<label class="wide">سبب النقص (لو حصّلت أقل من المطلوب)<input name="dnote" placeholder="مثال: العميل دفع جزء ووعد بالباقي"></label>' +
    '<button class="main-btn" type="submit">تأكيد التسليم</button>' +
    '<button class="mini" type="button" data-delcancel="1">إلغاء</button></form>';
}
function detail(o) {
  const m = merInfo(o.merchantId, o);let h = '<div class="head"><h2>شحنة ' + code(o) + yearTag(o) + '</h2><p><button class="mini" data-go="' + (me.role === 'merchant' ? 'mdash' : me.role === 'courier' ? 'cdash' : me.role === 'cs' ? 'csdash' : 'ship') + '">رجوع</button> <button class="mini" data-print="' + o.id + '">طباعة البوليصة</button></p></div>';
  if (db.edit === o.id && canEditOrder(o)) return h + editForm(o) + histBox(o);
  if (o.state === 'فقدت' && o.lost) {
    h += '<div class="alert warn">شحنة مفقودة: ' + esc(o.lost.reason) + ' — سُجّلت بواسطة ' + esc(o.lost.by) + ' في ' + esc(String(o.lost.ts || '').slice(0, 16)) +
      (Number(o.lost.amount) > 0 ? ' · تعويض التاجر ' + money(Number(o.lost.amount)) + (o.paid ? ' (دُفع)' : ' (لم يُدفع)') : ' · بدون تعويض') + '</div>';
  }
  if (o.state === 'مرتجع' && Number(o.retFee) > 0) {
    h += '<div class="alert info">شحن مرتجع على التاجر: ' + money(Number(o.retFee)) + '</div>';
  }
  if (o.state === 'تم التسليم' && shortOf(o) > 0) {
    h += '<div class="alert warn">تحصيل ناقص: حصّل المندوب ' + money(collOf(o)) + ' من ' + money(o.cod) +
      ' · النقص ' + money(shortOf(o)) + (o.shortNote ? ' — ' + esc(o.shortNote) : '') + '</div>';
  }
  if (db.delFor === o.id && o.state === 'قيد التوصيل' && me.role === 'courier' && o.courierId === me.id) {
    h += '<div class="head" style="margin-top:10px"><h2>تأكيد التسليم</h2><p>اكتب المبلغ الذي حصّلته فعلًا من العميل</p></div>' + deliverForm(o);
  }
  if (db.lostFor === o.id) {
    h += '<div class="head" style="margin-top:10px"><h2>تسجيل شحنة مفقودة</h2><p>تخرج من عهدة المندوب ومن تحصيله، ويُسجَّل تعويض التاجر إن وُجد</p></div>' +
      '<form class="form" id="lost' + o.id + '"><input type="hidden" name="oid" value="' + o.id + '">' +
      '<label class="wide">سبب الفقد<input name="lreason" required placeholder="مثال: ضاعت مع المندوب / تلفت في المخزن"></label>' +
      '<label>تعويض التاجر<input name="lamount" type="number" min="0" value="0" placeholder="0 إذا لا يوجد تعويض"></label>' +
      '<button class="main-btn" type="submit">تسجيل الفقد</button>' +
      '<button class="mini" type="button" data-lostcancel="1">إلغاء</button></form>';
  }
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
    (o.state === 'تم التسليم' ? kv('المحصَّل فعلًا', money(collOf(o))) + (shortOf(o) > 0 ? kv('نقص التحصيل', money(shortOf(o))) : '') : '') +
    (canFee() ? kv('سعر الشحن', money(o.fee)) + kv(o.state === 'فقدت' ? 'تعويض التاجر' : 'صافي التاجر', money(payNet(o))) : '') +
    (isMer ? kv('أموالك', payState)
      : kv('تحصيل المندوب', o.cash ? 'استُلم من المندوب' : (o.state === 'تم التسليم' ? 'مع المندوب' : '—')) +
        kv('مستحقات التاجر', o.paid ? 'دُفعت' : (o.state === 'تم التسليم' ? 'مستحقة' : '—'))) +
    (isMer ? '' : kv('الفرع', brName(o.branchId) + (o.moveTo ? ' → ' + brName(o.moveTo) : ''))) +
    (o.courierId ? (userName(o.courierId) !== '—' ? kv('المندوب', userName(o.courierId)) : '') : kv('المندوب', 'بدون مندوب')) +
    kv('اسم العميل', o.cust.name) +
    kv('هاتف العميل', '<a class="phonelink" href="tel:' + String(o.cust.phone || '').replace(/[^0-9+]/g, '') + '">' + o.cust.phone + '</a>' + phoneWarn(o.cust.phone)) +
    kv('هاتف ٢', o.cust.phone2 ? '<a class="phonelink" href="tel:' + String(o.cust.phone2).replace(/[^0-9+]/g, '') + '">' + o.cust.phone2 + '</a>' : '—') +
    kv('محافظة العميل', o.cust.gov) +
    (o.cust.area ? kv('منطقة العميل', o.cust.area) : '') +
    kv('عنوان العميل', (o.cust.addr || '') + ' <a class="maplink" target="_blank" rel="noopener" href="https://maps.google.com/?q=' +
      encodeURIComponent(addrFull(o.cust)) + '">الخريطة</a>') +
    ((db.drafts || {})[String(o.id)] ? '<div class="filters"><span class="chip s-2">تعديلك الأخير لم يُحفظ — النسخة المحفوظة معروضة</span>' +
      '<button class="mini" data-restoredraft="' + o.id + '">استعادة ما كتبته</button></div>' : '') +
    (isMer ? '' : me.role === 'courier'
      ? kv('التاجر', m.name || '—') + kv('هاتف التاجر', m.phone || '—')
      : kv('التاجر', m.name || '—') + kv('هاتف التاجر', m.phone || '—') +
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
    if (can('orders.state') && NEXT[o.state].indexOf('فقدت') >= 0) {
      acts += '<button class="mini" data-lostopen="' + o.id + '">تسجيل شحنة مفقودة</button>';
    }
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
    : '<label>التاجر<select name="merchantId">' + liveUsers().filter(u => u.role === 'merchant').map(u => '<option value="' + u.id + '">' + u.name + '</option>').join('') + '</select></label>' +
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
    (merchantLocked && !canFee() ? '<p class="hint" id="feeNote">سعر الشحن يُحدَّد من قائمة أسعار الشركة حسب المحافظة.</p>' : '') +
    '<button class="main-btn" type="submit" data-label="حفظ البوليصة">حفظ البوليصة</button>' +
    '<div class="alert warn" id="orderErr" hidden style="grid-column:1/-1"></div></form>';
}

function page() {
  searchQ = '';
  // شاشات المال والتقارير تتبع نطاق فرع الموظف، مثل شاشة الشحنات
  const o = viewOrders(db.view);
  let h = '';
  switch (db.view) {
    case 'dash':
      h = onboardNote();
      const dq = String(db.q || '').trim().toLowerCase();
      let dlist = o.slice(-6).reverse();
      if (dq) dlist = o.filter(x => codeHit(x, dq) || (x.cust.name + ' ' + x.cust.phone + ' ' + userName(x.merchantId)).toLowerCase().indexOf(dq) >= 0);
      searchQ = dq;
      h = '<div class="head"><h2>الرئيسية</h2><p>أحدث الشحنات التي دخلت الشركة</p></div>' +
        '<div class="searchbar"><input id="q" placeholder="بحث بالبوليصة أو اسم العميل أو الهاتف" value="' + (db.q || '') + '"></div>' + table(dlist);
      break;
    case 'sdash': {
      h = onboardNote();
      const ms = myMerchants();
      const ids = ms.map(m => m.id);
      const mine = o.filter(x => ids.indexOf(x.merchantId) >= 0);
      const month = now().slice(0, 7);
      h = '<div class="head"><h2>تجاري</h2><p>' + (ms.length ? cnt(ms.length, 'تاجر', 'تاجرين', 'تجار') + ' في عهدتك' : 'شاشة تجارك') + '</p></div>' +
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
          }).join('') : '<p class="empty">لا يوجد تجار مرتبطون بك بعد. يضيفهم المدير من شاشة المستخدمين.</p>');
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
      if (q) list = list.filter(x => codeHit(x, q) || arNorm(x.cust.name + ' ' + x.cust.phone + ' ' + addrFull(x.cust) + ' ' + userName(x.merchantId)).indexOf(arNorm(q)) >= 0);
      searchQ = q;
      const scoped = me.role === 'staff' && db.settings && db.settings.branchScope;
      h = '<div class="head"><h2>الشحنات</h2><p>' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + (scoped ? ' — فرعك فقط (' + brName(me.branch) + ')' : '') + '</p>' +
        '<p><button class="mini" data-scanopen="1">مسح باركود</button></p></div>' +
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
            (function () {
              const ready = im.items.length - bad;
              if (!ready) return '<span class="chip s-2">لا سطر جاهز في الملف — صحّحه ثم ارفعه مرة أخرى</span>';
              return '<button class="main-btn" data-doimport="1">استورد ' + ready + ' بوليصة' + (bad ? ' (يُتجاهل ' + bad + ' بها مشاكل)' : '') + '</button>' +
                (bad ? ' <span class="chip s-2">' + bad + ' سطر به مشاكل لن يُستورد</span>' : '');
            })() + '</div>';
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
      const collected = done.reduce((a, x) => a + collOf(x), 0);
      const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
      const commTaken = done.filter(x => x.cash && x.commTaken).reduce((a, x) => a + (x.comm || 0), 0);
      const commPaid = (db.custodies || []).filter(c => c.type === 'commission' && String(c.ts || '').slice(0, 10) >= from && String(c.ts || '').slice(0, 10) <= to).reduce((a, c) => a + (c.cash || 0), 0);
      const paidOut = done.filter(x => x.paid).reduce((a, x) => a + payNet(x), 0);
      const rets = o.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && returnedIn(x));
      h = '<div class="head"><h2>تقارير للطباعة</h2><p>كشف تاجر، كشف مندوب وقت الإقفال، وتقرير التحصيل والعهد لفترة</p></div>' +
        '<div class="filters dfilters"><label>من ' + dateField('rfrom', from) + '</label><label>لـ ' + dateField('rto', to) + '</label>' +
        '<button class="mini" data-rperiod="1">طباعة تقرير الفترة</button></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:14px 0">' +
        '<div class="stat"><b>' + period.length + '</b><span>بوالص في الفترة</span></div>' +
        '<div class="stat"><b>' + done.length + '</b><span>تسليمات</span></div>' +
        '<div class="stat"><b>' + money(collected) + '</b><span>التحصيل من المناديب</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(fees) + '</b><span>شحن الشركة</span></div>' : '') +
        (moneyRead() ? '<div class="stat"><b>' + money(commTaken + commPaid) + '</b><span>عمولات المندوبين</span></div>' : '') +
        (canFee() ? '<div class="stat"><b>' + money(paidOut) + '</b><span>دُفع للتجار</span></div>' : '') +
        (canFee() ? '<div class="stat"><b>' + money(companyNetOf(done)) + '</b><span>صافي الشركة من المسلّم</span></div>' : '') +
        '<div class="stat"><b>' + rets.length + '</b><span>مرتجعات</span></div></div>' +
        '<div class="head" style="margin-top:6px"><h2>كشوف جاهزة للطباعة</h2><p>PDF من زر الطباعة في المتصفح</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th>' + (canFee() ? '<th>الباقي له</th>' : '') + '<th></th></tr>' +
        liveUsers().filter(u => u.role === 'merchant').map(u => '<tr><td>' + u.name + '</td>' + (canFee() ? '<td>' + money(o.filter(x => x.merchantId === u.id && dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0)) + '</td>' : '') + '<td><button class="mini" data-printstmt="' + u.id + '">كشف التاجر</button></td></tr>').join('') + '</table></div>' +
        '<div class="tablewrap" style="margin-top:10px"><table class="tb"><tr><th>المندوب</th><th>معه الآن</th><th>مستحق له</th><th></th></tr>' +
        liveUsers().filter(u => u.role === 'courier').map(u => '<tr><td>' + u.name + '</td><td>' + money(cashOf(courierOpen(u.id))) + '</td><td>' + money(courierOwed(u.id)) + '</td><td>' + (canPrintCourier(u.id) ? '<button class="mini" data-printcourier="' + u.id + '">كشف المندوب</button>' : '') + '</td></tr>').join('') + '</table></div>';
      break;
    }
    case 'ret': {
      const list = o.filter(x => x.state === 'مرتجع' || x.state === 'قيد المرتجع');
      h = '<div class="head"><h2>المرتجعات</h2><p>يبقى المرتجع في عهدة المندوب حتى وصوله إلى مخزن المرتجعات</p></div>' +
        (list.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>العميل</th><th>السبب</th><th>المندوب</th><th>الحالة</th><th></th></tr>' +
          list.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + x.cust.name + '</td><td>' + (x.reason || '—') + '</td><td>' + (x.courierId ? userName(x.courierId) : '—') + '</td><td>' + x.state + '</td><td>' +
            (x.state === 'قيد المرتجع' ? (can('returns.handle') ? '<button class="mini" data-recvret="' + x.id + '">استلام في المخزن</button>' : '<span class="chip s-2">بانتظار المخزن</span>')
              : (x.toMerchant ? '<span class="chip s-5">أُعيد إلى التاجر</span>'
                : x.retCourier ? '<span class="chip s-4">مع ' + userName(x.retCourier) + ' للتسليم للتاجر</span>' +
                  (can('returns.handle') ? '<button class="mini" data-retcancel="' + x.id + '">إلغاء الإسناد</button>' : '')
                : (can('returns.handle')
                  ? '<select class="sel" data-retpick="' + x.id + '">' + db.users.filter(u => u.role === 'courier' && u.on).map(u => '<option value="' + u.id + '">' + u.name + '</option>').join('') + '</select>' +
                    '<button class="mini" data-retassign="' + x.id + '">تسليم للتاجر مع مندوب</button>'
                  : '<span class="chip s-2">في المخزن</span>'))) + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مرتجعات. يظهر هنا كل شحنة يرفضها العميل أو يتعذّر تسليمها، حتى تُسلَّم للتاجر.</p>');
      break;
    }
    case 'csdash': {
      h = onboardNote();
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
            '<p>الموضع الحالي <b>' + stageOf(x) + '</b>' +
              (x.courierId ? (userName(x.courierId) !== '—' ? ' · المندوب ' + userName(x.courierId) : '') : ' · بدون مندوب') +
              ' · آخر حركة <span class="tsl">' + lastMove(x) + '</span></p>' +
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
        '<td class="pickcell"><input type="checkbox" class="pick" data-pickgrp="' + grp + '" data-pick="' + x.id + '"' + (picked(grp, x.id) ? ' checked' : '') + '></td>' +
        '<td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + x.cust.name + '</td>' +
        '<td>' + x.cust.gov + '</td><td>' + money(x.cod) + '</td><td class="mono">' + lastMove(x) + '</td></tr>';
      const head = '<tr><th class="pickcol">تحديد</th><th>البوليصة</th><th>التاجر</th><th>العميل</th><th>المحافظة</th><th>تحصيل</th><th>آخر حركة</th></tr>';
      const printBtns = '<button class="mini" data-wblast="recv"' + ((db.lastRecv || []).length ? '' : ' hidden') + '>طباعة بوليصات آخر استلام (' + (db.lastRecv || []).length + ')</button>' +
        '<button class="mini" data-wblast="send"' + ((db.lastSend || []).length ? '' : ' hidden') + '>طباعة بوليصات آخر تسليم (' + (db.lastSend || []).length + ')</button>';
      h = '<div class="head"><h2>استلام وتوزيع</h2><p>استلم شحنات التجار دفعة واحدة، وسلّم دفعة للمندوب، واطبع الدفعة كلها مرة واحدة</p></div>' +
        wbBar(printBtns) +
        '<div class="head" style="margin-top:6px"><h2>بانتظار استلام من التجار</h2><p>' + cnt(toRecv.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' ما زالت مرفوعة</p></div>' +
        (toRecv.length ? '<div class="tablewrap"><table class="tb">' + head + toRecv.map(x => row(x, 'recv')).join('') + '</table></div>'
          : '<p class="empty">لا توجد شحنات في انتظار الاستلام.</p>') +
        '<div class="filters" style="margin-top:10px"><span class="chip s-1">المحدد: <b id="pickCount" data-countgrp="recv">0</b></span>' +
        '<button class="mini" data-selall="recv">تحديد الكل</button>' +
        '<button class="mini" data-selnone="recv">إلغاء التحديد</button>' +
        (toRecv.length ? '<button class="main-btn" style="width:auto;padding:8px 16px" data-recvall="1">استلم المحدد</button>' : '') + '</div>' +
        '<div class="head" style="margin-top:20px"><h2>في المخزن وجاهزة للمندوب</h2><p>' + cnt(toSend.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' جاهزة</p></div>' +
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
      const couriers = liveUsers().filter(u => u.role === 'courier');
      const holders = holdersWithCustody(o);
      const courierCash = couriers.reduce((a, u) => a + cashOf(courierOpen(u.id)), 0);
      const holderCash = holders.reduce((a, hd) => a + cashOf(hd.list), 0);
      const doneAll = o.filter(x => x.state === 'تم التسليم');
      const remitOn = !!(db.settings && db.settings.requireRemit);
      const dueAll = doneAll.filter(x => !x.paid && (!remitOn || x.cash)).reduce((a, x) => a + payNet(x), 0);
      const pendingAll = doneAll.filter(x => !x.paid && remitOn && !x.cash).reduce((a, x) => a + payNet(x), 0);
      const commOwed = couriers.reduce((a, u) => a + courierOwed(u.id), 0);
      const today = now().slice(0, 10);
      const cashInSum = o.filter(x => x.hist.some(hh => dayOf(hh.ts) === today && cashInHit(hh.text))).reduce((a, x) => a + collOf(x), 0);
      const paysToday = (db.pays || []).filter(p => dayOf(p.ts) === today);
      const paidTodaySum = paysToday.filter(p => p.kind !== 'rev').reduce((a, p) => a + (Number(p.total) || 0), 0) -
        paysToday.filter(p => p.kind === 'rev').reduce((a, p) => a + (Number(p.total) || 0), 0);
      const commPaidToday = (db.custodies || []).filter(c => c.type === 'commission' && String(c.ts || '').slice(0, 10) === today).reduce((a, c) => a + (c.cash || 0), 0);
      const collected = doneAll.reduce((a, x) => a + collOf(x), 0);
      const fees = doneAll.reduce((a, x) => a + (x.fee || 0), 0);
      const commTaken = doneAll.filter(x => x.cash && x.commTaken).reduce((a, x) => a + (x.comm || 0), 0);
      const payableOf = mid => o.filter(x => x.merchantId === mid && dueOrder(x) && !x.paid && (x.state !== 'تم التسليم' || !(db.settings && db.settings.requireRemit) || x.cash));
      const dueOf = mid => payableOf(mid).reduce((a, x) => a + payNet(x), 0);
      const merchants = liveUsers().filter(u => u.role === 'merchant');
      const withDue = merchants.filter(u => dueOf(u.id) > 0);
      // ما حُصِّل من التاجر على دين الشحن يقلّل ما عليه
      const collectedOf = mid => (db.pays || []).filter(p => p.merchantId === mid && (p.kind === 'collect' || p.kind === 'collect-rev'))
        .reduce((a, p) => a + (p.kind === 'collect' ? (Number(p.total) || 0) : -(Number(p.total) || 0)), 0);
      const netDueOf = mid => dueOf(mid) + collectedOf(mid);
      const withDebt = merchants.filter(u => netDueOf(u.id) < -0.004);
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
          '<div class="stat"><b>' + money(commOwed) + '</b><span>عمولات مستحقة للصرف</span></div>' +
          '<div class="stat"><b>' + money(cashInSum) + '</b><span>تحصيل تم تأكيده اليوم</span></div>' +
          (canFee() ? '<div class="stat"><b>' + money(paidTodaySum) + '</b><span>دُفع للتجار اليوم</span></div>' : '') +
          '<div class="stat"><b>' + money(commPaidToday) + '</b><span>عمولات صُرفت اليوم</span></div>' +
          (canFee() ? '<div class="stat"><b>' + money(companyNetOf(doneAll)) + '</b><span>صافي الشركة من المسلّم</span></div>' : '') + '</div>' +
          '<div class="head" style="margin-top:14px"><h2>التحصيل حسب طريقة الاستلام</h2><p>ما دخل للشركة من المندوبين، مقسّمًا على النقدي والمحافظ والبنك</p></div>' +
          (function () { const bm = cashByMethod(); const ks = Object.keys(bm);
            return ks.length ? '<div class="tablewrap"><table class="tb"><tr><th>الطريقة</th><th>المبلغ</th></tr>' +
              ks.map(k => '<tr><td>' + k + '</td><td>' + money(bm[k]) + '</td></tr>').join('') +
              '<tr><td><b>الإجمالي</b></td><td><b>' + money(ks.reduce((a, k) => a + bm[k], 0)) + '</b></td></tr></table></div>'
              : '<p class="empty">لم يُستلم تحصيل من مندوب بعد.</p>'; })() +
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
            const paid = dd.filter(x => x.paid).reduce((a, x) => a + payNet(x), 0);
            return '<tr><td>' + u.name + '</td><td>' + dd.length + '</td>' +
              (canFee() ? '<td>' + money(paid) + '</td>' +
              '<td>' + money(dd.filter(x => !x.paid).reduce((a, x) => a + payNet(x), 0)) + '</td>' : '') +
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
              '<label>الطريقة <select class="sel" id="payMethod">' + PAY_METHODS.map(m => '<option>' + m + '</option>').join('') + '</select></label>' +
              '<button class="main-btn" style="width:auto;padding:9px 18px" data-settlemerchant="1">ادفع المستحق كله' + (canFee() ? ' (' + money(pickTotal) + ')' : '') + '</button></div>' +
              '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th>التحصيل استلم</th></tr>' +
              pickList.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + money(collOf(x)) + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td><td>' + money(payNet(x)) + '</td>' : '') + '<td>' + (x.cash ? 'نعم' : '—') + '</td></tr>').join('') +
              '</table></div>'
            : '<p class="empty">لا توجد مستحقات جاهزة للدفع لأي تاجر الآن.</p>') +
          (withDebt.length
            ? '<div class="head" style="margin-top:20px"><h2>تحصيل من تاجر مدين</h2><p>تاجر عليه شحن لم يُحصَّل من العميل — سجّل ما استلمته منه، ويُخصم من دينه ويظهر داخل الدرج</p></div>' +
              '<div class="filters"><label>التاجر <select class="sel" id="collectMerchant">' +
              withDebt.map(u => '<option value="' + u.id + '">' + u.name + ' — عليه ' + money(-netDueOf(u.id)) + '</option>').join('') +
              '</select></label>' +
              '<label>المبلغ المحصَّل<input id="collectAmount" type="number" min="0.01" step="0.01" value="' + Math.ceil(-netDueOf(withDebt[0].id)) + '"></label>' +
              '<label>الطريقة <select class="sel" id="collectMethod">' + PAY_METHODS.map(m => '<option>' + m + '</option>').join('') + '</select></label>' +
              '<button class="main-btn" style="width:auto;padding:9px 18px" data-collectdebt="1">تحصيل</button></div>'
            : '') +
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
        (pend.length ? pend.map(card).join('') : '<p class="empty">لا توجد طلبات تعديل في الانتظار. يظهر هنا أي تعديل يطلبه تاجر على شحنة خرجت من حالة «مرفوع».</p>') +
        '<div class="head" style="margin-top:18px"><h2>آخر القرارات</h2><p>ما تمت الموافقة عليه وما رُفض، ومن قرره ومتى</p></div>' +
        (done.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>الطلب</th><th>القرار</th><th>من قرر</th><th>الوقت</th></tr>' +
          done.map(e => '<tr><td class="mono">' + code({ num: (db.orders.find(v => v.id === e.orderId) || {}).num || 0 }) + '</td><td>' + userName(e.merchantId) + '</td>' +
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
      const pst = db.pfilter || 'all';
      const pfrom = String(db.pfrom || ''), pto = String(db.pto || '');
      const pIn = t => {
        const d = String(t || '').slice(0, 10);
        if (!d) return false;
        if (pfrom && d < pfrom) return false;
        if (pto && d > pto) return false;
        return true;
      };
      const pLabel = v => v === 'new' ? 'جديد' : v === 'assigned' ? 'مع مندوب' : v === 'done' ? 'تم' : v === 'canceled' ? 'ملغي' : 'جديد';
      const pAll = (db.pickups || []).slice().sort((a, b) => String(b.ts || '').localeCompare(String(a.ts || '')));
      const pList = pAll.filter(x => (pst === 'all' || (x.status || 'new') === pst) && pIn(x.ts));
      const pCount = k => pAll.filter(x => (x.status || 'new') === k).length;
      h = '<div class="head"><h2>طلبات الاستلام</h2><p>يطلب التاجر استلامًا، وأنتم تحوّلونه إلى مندوب أو تلغونه</p></div>' +
        '<div class="filters">' +
        [['all', 'الكل'], ['new', 'جديد'], ['assigned', 'مع مندوب'], ['done', 'تم'], ['canceled', 'ملغي']].map(f =>
          '<button class="fbtn ' + (pst === f[0] ? 'on' : '') + '" data-pfilter="' + f[0] + '">' + (pst === f[0] ? '✓ ' : '') + f[1] +
          (f[0] === 'all' ? ' (' + pAll.length + ')' : ' (' + pCount(f[0]) + ')') + '</button>').join('') + '</div>' +
        '<div class="filters dfilters"><label>من ' + dateField('pfrom', pfrom) + '</label>' +
        '<label>لـ ' + dateField('pto', pto) + '</label></div>' +
        (pList.length ? '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>ملاحظة</th><th>الوقت</th><th>الحالة</th><th>المندوب</th><th></th></tr>' +
          pList.map(p => '<tr><td>' + userName(p.merchantId) + '</td><td>' + esc(p.note || '') + '</td><td class="mono">' + p.ts + '</td>' +
            '<td>' + pLabel(p.status || 'new') + (p.canceled ? ' <span class="tsl">' + esc(p.canceled.by || '') + ' · ' + String(p.canceled.ts || '').slice(0, 16) + '</span>' : '') + '</td>' +
            '<td>' + (p.courierId ? userName(p.courierId) : '—') + '</td><td>' +
            ((p.status || 'new') === 'new' ? '<select class="sel" data-pc="' + p.id + '">' + liveUsers().filter(u => u.role === 'courier' && u.on).map(u => '<option value="' + u.id + '">' + u.name + '</option>').join('') + '</select>' +
              '<button class="mini" data-assign="' + p.id + '">تحويل لمندوب</button>' : '') +
            (can('orders.assign') && ((p.status || 'new') === 'new' || p.status === 'assigned') ? '<button class="mini" data-pcancel="' + p.id + '">إلغاء الطلب</button>' : '') +
            '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">' + (pAll.length ? 'لا توجد طلبات مطابقة للفلتر.' : 'لا توجد طلبات استلام. يطلبها التاجر عندما يريد من المندوب أن يمرّ عليه.') + '</p>');
      break;
    }
    case 'branch': {
      const list = (me.role === 'manager') ? o : o.filter(x => x.branchId === me.branch || x.moveTo === me.branch);
      const tos = [];
      db.orders.forEach(x => { if (x.moveTo && tos.indexOf(x.moveTo) < 0) tos.push(x.moveTo); });
      h = '<div class="head"><h2>تحويل بين الفروع</h2><p>ينتقل الطلب من فرع إلى فرع، والفرع المستلم هو من يؤكد</p></div>' +
        (me.role === 'manager' ? '<div class="filters"><button class="fbtn" data-addbranch="1">+ إضافة فرع</button></div>' : '') +
        (tos.length ? '<div class="head" style="margin-top:6px"><h2>مانيفست التحويل</h2><p>ما في الطريق لكل فرع، ويُطبع ورقة يتسلّمها السائق</p></div>' +
          tos.map(b => {
            const l2 = db.orders.filter(x => x.moveTo === b);
            return '<div class="card"><h3>إلى ' + brName(b) + '</h3>' +
              '<p>' + cnt(l2.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + ' · تحصيل ' + money(l2.reduce((a, x) => a + (Number(x.cod) || 0), 0)) + '</p>' +
              '<div class="filters"><button class="mini" data-manifest="' + b + '">طباعة المانيفست</button></div>' +
              '<form class="form" id="rcv' + b + '"><input type="hidden" name="rbranch" value="' + b + '">' +
              '<label>عدد الشحنات التي وصلت<input name="rcount" type="number" min="0" max="' + l2.length + '" value="' + l2.length + '" required></label>' +
              '<label class="wide">ملاحظة النقص<input name="rnote" placeholder="مثال: شحنتان لم تصلا مع السائق"></label>' +
              '<button class="main-btn" type="submit">تأكيد استلام الدفعة</button></form></div>';
          }).join('') : '') +
        '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>الفرع الحالي</th><th>الحالة</th><th>تحويل لـ</th></tr>' +
        list.map(x => {
          if (x.moveTo) {
            return '<tr><td class="mono">' + code(x) + '</td><td>' + brName(x.branchId) + '</td><td>في الطريق لـ ' + brName(x.moveTo) + '</td>' +
              '<td><button class="mini" data-recv="' + x.id + '">استلم</button></td></tr>';
          }
          const done = x.state === 'تم التسليم' || x.state === 'مرتجع' || x.state === 'فقدت';
          if (done) return '<tr><td class="mono">' + code(x) + '</td><td>' + brName(x.branchId) + '</td><td>' + x.state + '</td>' +
            '<td><span class="tsl">الشحنة منتهية ولا تُحوَّل</span></td></tr>';
          if (['مرفوع', 'في المخزن'].indexOf(x.state) < 0) return '<tr><td class="mono">' + code(x) + '</td><td>' + brName(x.branchId) + '</td><td>' + x.state + '</td>' +
            '<td><span class="tsl">لا تُحوَّل وهي مع المندوب — تُستلم في المخزن أولًا</span></td></tr>';
          return '<tr><td class="mono">' + code(x) + '</td><td>' + brName(x.branchId) + '</td><td>' + x.state + '</td><td>' +
            (db.branches.filter(b => b.id !== x.branchId).length
              ? '<select class="sel" data-br="' + x.id + '">' + db.branches.filter(b => b.id !== x.branchId).map(b => '<option value="' + b.id + '">' + b.name + '</option>').join('') + '</select> ' +
                '<button class="mini" data-move="' + x.id + '">تحويل</button>'
              : '<span class="tsl">لا يوجد فرع آخر للتحويل إليه</span>') + '</td></tr>';
        }).join('') + '</table></div>';
      break;
    }
    case 'acc': {
      const ms = {};
      o.forEach(x => {
        if (!ms[x.merchantId]) ms[x.merchantId] = { delivered: 0, cod: 0, fees: 0, paid: 0, due: 0 };
        if (x.state === 'تم التسليم') {
          const net = payNet(x);
          ms[x.merchantId].delivered++;
          ms[x.merchantId].cod += x.cod || 0;
          ms[x.merchantId].fees += x.fee || 0;
          if (x.paid) ms[x.merchantId].paid += net; else ms[x.merchantId].due += net;
        }
      });
      const aq2 = String(db.aq2 || '').trim().toLowerCase();
      const unpaidAll = o.filter(x => dueOrder(x) && !x.paid);
      const unpaid = aq2 ? unpaidAll.filter(x => (code(x) + ' ' + userName(x.merchantId) + ' ' + x.cust.name + ' ' + x.cust.phone).toLowerCase().indexOf(aq2) >= 0) : unpaidAll;
      const unremitted = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
      const cashVisible = me.role === 'manager' || can('cash.confirm');
      // إذا سمحت الشركة بالدفع قبل استلام التحصيل، يصبح المستحق كله متاحًا للدفع
      const remitOn = !!(db.settings && db.settings.requireRemit);
      h = '<div class="head"><h2>الحسابات</h2><p>التحصيل وسعر الشحن ومستحقات التاجر أرقام منفصلة</p>' +
        '<div class="filters dfilters"><label>كشف الحساب من ' + dateField('stmtFrom', db.stmtFrom) + '</label>' +
        '<label>لـ ' + dateField('stmtTo', db.stmtTo) + '</label></div></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>مسلمة</th><th>تحصيل</th>' + (canFee() ? '<th>شحن الشركة</th><th>دُفع للتاجر</th><th>الباقي للتاجر</th>' : '') + '</tr>' +
        Object.keys(ms).map(k => '<tr><td>' + userName(Number(k)) + '</td><td>' + ms[k].delivered + '</td><td>' + money(ms[k].cod) + '</td>' + (canFee() ? '<td>' + money(ms[k].fees) + '</td><td>' + money(ms[k].paid) + '</td><td>' + money(ms[k].due) + '</td>' : '') + '</tr>').join('') + '</table></div>' +
        '<div class="searchbar"><input id="aq2" placeholder="بحث بالبوليصة أو التاجر أو اسم العميل أو الهاتف" value="' + (db.aq2 || '') + '"></div>' +
        '<div class="head" style="margin-top:22px"><h2>مستحقات التاجر — شحنة بشحنة</h2><p>' + (remitOn ? remitHint() : 'الدفع متاح لكل طلب مسلَّم حسب إعدادات النظام') + '</p></div>' +
        '<div class="filters"><label>طريقة دفع المستحقات <select class="sel" id="payMethod">' + PAY_METHODS.map(m => '<option>' + m + '</option>').join('') + '</select></label></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:12px">' +
        (canFee() ? '<div class="stat"><b>' + money(unpaid.filter(x => x.cash || !remitOn).reduce((a, x) => a + payNet(x), 0)) + '</b><span>متاح للدفع</span></div>' : '') +
        (cashVisible && canFee() ? '<div class="stat"><b>' + money(unpaid.filter(x => !x.cash && remitOn).reduce((a, x) => a + payNet(x), 0)) + '</b><span>بانتظار تحصيل المندوب</span></div>' : '') + '</div>' +
        (unpaid.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>التاجر</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th></th></tr>' +
          unpaid.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.merchantId) + '</td><td>' + money(collOf(x)) + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td><td>' + money(payNet(x)) + '</td>' : '') + '<td>' + ((x.cash || !remitOn) ? (can('payout.pay') ? '<button class="mini" data-pay="' + x.id + '">تم الدفع</button>' : '<span class="chip s-3">جاهز للدفع</span>') : '<span class="chip s-2">بانتظار التحصيل</span>') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مستحقات مفتوحة.</p>') +
        (cashVisible ? '<div class="head" style="margin-top:22px"><h2>تحصيل المندوبين</h2><p>تُحصَّل المبالغ بإقفال عهدة المندوب واستلامها من الموظف ' +
          (can('custody.close') || can('custody.receive') ? '<button class="mini" data-go="cashboard">افتح العهد والتحصيل</button>' : '') + '</p></div>' +
        (unremitted.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>المندوب</th><th>المبلغ</th><th>الحالة</th></tr>' +
          unremitted.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + userName(x.courierId) + '</td><td>' + money(collOf(x)) + '</td><td><span class="chip s-2">مع المندوب</span></td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مبالغ مع المندوبين.</p>') : '') +
        (me.role === 'manager' ? '<div class="tablewrap" style="margin-top:10px"><table class="tb"><tr><th>المندوب</th><th>الإجمالي معه</th><th>شحنات</th><th>استُلم منه</th><th></th></tr>' +
        liveUsers().filter(u => u.role === 'courier').map(u => {
          const list = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم' && !x.cash && !x.holder);
          const done = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم' && x.cash);
          return '<tr><td>' + u.name + '</td><td>' + money(list.reduce((a, x) => a + collOf(x), 0)) + '</td><td>' + list.length + '</td><td>' + money(done.reduce((a, x) => a + collOf(x), 0)) + '</td>' +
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
      const cashToday = o.filter(x => x.state === 'تم التسليم' && x.cash && x.hist.some(h => inR(dayOf(h.ts)) && cashInHit(h.text)));
      const retToday = o.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && inR(dayOf(lastTs(x, 'مرتجع'))));
      const sum = (list, f) => list.reduce((a, x) => a + (f ? f(x) : 0), 0);
      h = '<div class="head"><h2>التقرير اليومي</h2><p>' + (single ? dmy(from) + ' — أرقام اليوم فقط' : 'من ' + dmy(from) + ' إلى ' + dmy(to)) + '</p>' +
        (me.role === 'manager' ? '<p><button class="mini" data-csv="1">تنزيل كل الشحنات CSV</button></p>' : '') + '</div>' +
        '<div class="filters dfilters"><label>من ' + dateField('dfrom', from) + '</label><label>لـ ' + dateField('dto', to) + '</label></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + created.length + '</b><span>بوالص جديدة</span></div>' +
        '<div class="stat"><b>' + delivered.length + '</b><span>تسليمات</span></div>' +
        '<div class="stat"><b>' + money(sum(delivered, x => collOf(x))) + '</b><span>التحصيل من المناديب</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(sum(delivered, x => x.fee)) + '</b><span>إجمالي شحن ' + dl + '</span></div>' : '') +
        (me.role === 'manager' ? '<div class="stat"><b>' + cashToday.length + '</b><span>تحصيل تم تأكيده من المندوبين</span></div>' : '') +
        (canFee() ? '<div class="stat"><b>' + money(sum(paidToday, x => payNet(x))) + '</b><span>دُفع للتجار</span></div>' : '') +
        '<div class="stat"><b>' + retToday.length + '</b><span>مرتجعات</span></div></div>' +
        '<p class="hint">التحصيل من المناديب = إجمالي التحصيل من العملاء على الشحنات المسلَّمة، قبل خصم عمولة المندوب.</p>' +
        (me.role === 'manager' ? '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>تسليمات ' + dl + '</th><th>تحصيل ' + dl + '</th><th>معه الآن</th></tr>' +
        liveUsers().filter(u => u.role === 'courier').map(u => {
          const dl = delivered.filter(x => x.courierId === u.id);
          const held = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم' && !x.cash && !x.holder);
          return '<tr><td>' + u.name + '</td><td>' + dl.length + '</td><td>' + money(sum(dl, x => collOf(x))) + '</td><td>' + money(sum(held, x => collOf(x))) + '</td></tr>';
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
      const dueAllSum = o.filter(x => dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0);
      const dueSum = o.filter(x => dueOrder(x) && !x.paid && (x.state !== 'تم التسليم' || !(db.settings && db.settings.requireRemit) || x.cash)).reduce((a, x) => a + payNet(x), 0);
      const held = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
      const heldSum = held.reduce((a, x) => a + collOf(x), 0);
      const stuck = o.filter(x => (x.state === 'مرفوع' || x.state === 'في المخزن') && daysSince((x.hist[x.hist.length - 1] || {}).ts) >= 2);
      const couriers = liveUsers().filter(u => u.role === 'courier');
      const over = couriers.map(u => ({ u: u, sum: held.filter(x => x.courierId === u.id).reduce((a, x) => a + collOf(x), 0) }))
        .filter(r => r.sum > 0 && (r.sum > courierLimit(r.u) || !r.u.on));
      const alerts = alertDefs().map(d => [d.level, d.text, d.go || '', d.goText || 'اعرض', d.need || '', d.goFilter || '']);
      const holderCashSum = holdersWithCustody().reduce((a, hd) => a + cashOf(hd.list), 0);
      const owedSum = couriers.reduce((a, u) => a + courierOwed(u.id), 0);
      const dueByMerchant = liveUsers().filter(u => u.role === 'merchant').map(u => {
        const d2 = o.filter(x => x.merchantId === u.id && dueOrder(x) && !x.paid);
        return { u: u, due: d2.reduce((a, x) => a + payNet(x), 0) };
      }).filter(r => r.due > 0);
      h = '<div class="head"><h2>لوحة المالك</h2><p>' + ((st.company) || 'METEORS EXPRESS') + ' — نظرة على الشركة كلها</p></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + open.length + '</b><span>شحنات مفتوحة</span></div>' +
        '<div class="stat"><b>' + money(heldSum) + '</b><span>أموال مع المندوبين</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(dueAllSum) + '</b><span>مستحقات التجار</span></div>' : '') +
        (canFee() && dueSum !== dueAllSum ? '<div class="stat"><b>' + money(dueSum) + '</b><span>منها جاهزة للدفع الآن</span></div>' : '') +
        '<div class="stat"><b>' + o.filter(x => x.state === 'تم التسليم').length + '</b><span>إجمالي المسلّم</span></div>' +
        '<div class="stat"><b>' + couriers.filter(u => u.on).length + '</b><span>مندوبون نشطون</span></div>' +
        '<div class="stat"><b>' + liveUsers().filter(u => u.role === 'merchant').length + '</b><span>تجار</span></div>' +
        '<div class="stat"><b>' + money(holderCashSum) + '</b><span>عهدة مع الموظفين</span></div>' +
        '<div class="stat"><b>' + money(owedSum) + '</b><span>عمولات مستحقة للصرف</span></div></div>' +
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
            (s2.perCourier.length ? '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>مسلّم الشهر</th><th>مرتجع</th><th>محاولات</th><th>معه الآن</th><th>عمولة ما في يده</th></tr>' +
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
          const bheld = bo.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder).reduce((a, x) => a + collOf(x), 0);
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
      const ms = liveUsers().filter(u => u.role === 'merchant');
      h = '<div class="head"><h2>حسابات التجار</h2><p>القائمة، الشروط، والحساب المفتوح لكل تاجر</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>التاجر</th><th>مندوب المبيعات</th><th>القائمة</th><th>شروط الدفع</th><th>شحنات</th><th>مسلّم</th>' + (canFee() ? '<th>الباقي له</th>' : '') + '<th></th></tr>' +
        ms.map(u => {
          const mo = o.filter(x => x.merchantId === u.id);
          const done = mo.filter(x => x.state === 'تم التسليم');
          const due = done.filter(x => !x.paid).reduce((a, x) => a + payNet(x), 0);
          return '<tr><td>' + u.name + (u.on ? '' : ' <span class="chip s-2">موقوف</span>') + '</td>' +
            '<td><select class="sel" data-salespick="' + u.id + '"><option value="0">بدون مندوب</option>' +
            salesPeople().map(s => '<option value="' + s.id + '"' + (u.salesId === s.id ? ' selected' : '') + '>' + s.name + '</option>').join('') +
            '</select><button class="mini" data-msales="' + u.id + '">حفظ</button></td>' +
            '<td><select class="sel" data-mlist="' + u.id + '"><option value="0">بدون قائمة</option>' +
            (db.priceLists || []).map(l => '<option value="' + l.id + '"' + (u.priceList === l.id ? ' selected' : '') + '>' + l.name + '</option>').join('') + '</select></td>' +
            '<td><input class="sel" name="terms' + u.id + '" value="' + (u.terms || '') + '" placeholder="مثلاً: كل أسبوع"><button class="mini" data-saveterms="' + u.id + '">حفظ الشروط</button>' +
            '<input class="sel" name="credit' + u.id + '" type="number" min="0" value="' + (Number(u.credit) || 0) + '" placeholder="حد الائتمان"><button class="mini" data-savecredit="' + u.id + '">حفظ الحد</button></td>' +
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
      const cs = liveUsers().filter(u => u.role === 'courier');
      const st = db.settings || {};
      h = '<div class="head"><h2>حسابات المندوبين</h2><p>الأموال الموجودة مع كل مندوب وحد التحصيل</p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>الفرع</th><th>الحالة</th><th>معه الآن</th><th>استُلم منه</th>' + (me.role === 'manager' ? '<th>العمولة</th><th>مستحق له</th>' : '') + '<th></th></tr>' +
        cs.map(u => {
          const mine = o.filter(x => x.courierId === u.id && x.state === 'تم التسليم');
          const held = mine.filter(x => !x.cash).reduce((a, x) => a + collOf(x), 0);
          const done = mine.filter(x => x.cash).reduce((a, x) => a + collOf(x), 0);
          const over = held > courierLimit(u);
          return '<tr><td>' + u.name + '</td><td>' + (u.branch ? brName(u.branch) : '—') + '</td><td>' + (u.on ? 'نشط' : 'موقوف') + '</td>' +
            '<td' + (over ? ' class="bad"' : '') + '>' + money(held) + '</td>' +
            '<td>' + money(done) + '</td>' +
            (me.role === 'manager' ? '<td><select class="sel" data-cmode="' + u.id + '"><option value="fixed"' + (commCfg(u).mode === 'fixed' ? ' selected' : '') + '>مبلغ ثابت</option><option value="percent"' + (commCfg(u).mode === 'percent' ? ' selected' : '') + '>نسبة %</option></select>' +
              '<input class="sel" data-cval="' + u.id + '" type="number" min="0" value="' + (Number(commCfg(u).value) || 0) + '"><button class="mini" data-savecomm="' + u.id + '">حفظ</button></td>' +
              '<td' + (courierOwed(u.id) > 0 ? ' class="bad"' : '') + '>' + money(courierOwed(u.id)) + '</td>' : '') +
            '<td><button class="mini" data-printcourier="' + u.id + '">كشف</button>' +
              (can('custody.close') ? (openFor2(u.id).length ? '<button class="mini" data-closecustody="' + u.id + '">إقفال العهدة عليّ</button>' : '<span class="chip s-3">لا توجد عهدة</span>') : '') +
              (canLock(u) ? '<button class="mini" data-lock="' + u.id + '">' + (u.on ? 'إيقاف' : 'تفعيل') + '</button>' : '') + '</td></tr>';
        }).join('') + '</table></div>' +
        '<div class="head" style="margin-top:20px"><h2>إضافة مندوب</h2><p>المندوب يُضاف من «المستخدمين» بدور «مندوب»، فيُنشأ له دخول بكلمة مرور من أول يوم</p></div>' +
        (can('users.manage')
          ? '<div class="filters"><button class="main-btn" data-go="users">افتح المستخدمين لإضافة مندوب</button></div>'
          : '<p class="empty">إضافة المناديب تحتاج صلاحية إدارة المستخدمين.</p>');
      break;
    }
    case 'cashboard': {
      const cs = liveUsers().filter(u => u.role === 'courier');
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
        (mineList.length ? '<div class="alert info">لديك الآن عهدة: ' + cnt(mineList.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + '، ' + money(cashOf(mineList)) + '. سلّمها للمدير أو المحاسب حتى تخرج من عهدتك.</div>' +
          (can('cash.confirm') && mineList.some(x => x.state === 'تم التسليم' && !x.cash)
            ? '<div class="filters"><button class="main-btn" style="width:auto;padding:8px 16px" data-confirmcash="1">تأكيد استلام التحصيل من عهدتي</button></div>' : '') : '') +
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
            '<td>' + (list.length ? '<select class="sel" data-cmethod="' + u.id + '">' + PAY_METHODS.map(m => '<option>' + m + '</option>').join('') + '</select>' +
              '<select class="sel" data-taken="' + u.id + '"><option value="1">المندوب استلم عمولته</option><option value="0">لم يستلمها بعد</option></select>' +
              '<button class="mini" data-closecustody="' + u.id + '">إقفال العهدة عليّ</button>' : '<span class="chip s-3">لا توجد عهدة</span>') +
            '<button class="mini" data-printcourier="' + u.id + '">كشف</button></td></tr>';
        }).join('') + '</table></div>' +
        (cs.some(u => courierOwed(u.id) > 0) ? '<div class="head" style="margin-top:18px"><h2>عمولات مستحقة للصرف</h2><p>عمولة خُصمت من التحصيل ولم تُصرف بعد — ليست عمولة المال الذي في يده</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>المندوب</th><th>مستحق له</th><th></th></tr>' +
          cs.filter(u => courierOwed(u.id) > 0).map(u => '<tr><td>' + u.name + '</td><td>' + money(courierOwed(u.id)) + '</td><td>' +
            (can('comm.pay') ? '<button class="mini" data-settlecomm="' + u.id + '">صرف العمولة</button>' : '') + '</td></tr>').join('') + '</table></div>' : '') +
        '<div class="head" style="margin-top:18px"><h2>عهدة الموظفين</h2><p>الأموال والمرتجعات المحوّلة من المندوبين حتى تحصيلها</p></div>' +
        (holders.length ? '<div class="tablewrap"><table class="tb"><tr><th>الموظف</th><th>شحنات</th><th>مبالغ</th><th>مرتجعات</th><th>آخر تحويل</th><th></th></tr>' +
          holders.map(hd => '<tr><td>' + hd.u.name + '</td><td>' + hd.list.length + '</td><td>' + money(custodyAmount(hd.list)) +
            ' <span class="chip s-' + (custodyPending(hd.list) ? 2 : 3) + '">' + (custodyPending(hd.list) ? 'بانتظار الاستلام' : 'مُستلَمة') + '</span></td><td>' + retsOf(hd.list).length + '</td>' +
            '<td class="mono">' + ((hd.list[0] || {}).custodyTs || '—') + '</td>' +
            '<td>' + (can('custody.receive') && custodyPending(hd.list) ? '<button class="mini" data-receivecustody="' + hd.id + '">استلمت العهدة</button>'
              : '<span class="chip s-' + (custodyPending(hd.list) ? 2 : 3) + '">' + (custodyPending(hd.list) ? 'بانتظار الاستلام' : 'مُستلَمة') + '</span>') +
            '<button class="mini" data-printcustody="' + hd.id + '">كشف</button></td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد عهد مع الموظفين.</p>') +
        '<div class="head" style="margin-top:18px"><h2>سجل تحويل العهد</h2><p>من سلّم لمن، ومتى</p></div>' +
        (log.length ? '<div class="tablewrap"><table class="tb"><tr><th>الوقت</th><th>من</th><th>لـ</th><th>شحنات</th><th>مبالغ</th><th>من نفّذها</th></tr>' +
          log.map(c => '<tr><td class="mono">' + c.ts + '</td><td>' + userName(c.from) + '</td><td>' + (c.to === me.id ? me.name : userName(c.to)) + '</td><td>' + (c.orders === undefined || c.orders === null ? '—' : c.orders) + '</td><td>' + money(c.cash) + '</td><td>' + c.by + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد تحويلات عهد بعد.</p>');
      break;
    }
    case 'aging': {
      const o = myOrders();
      const due = o.filter(x => dueOrder(x) && !x.paid);
      const cash = o.filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder);
      const rets = o.filter(x => x.state === 'مرتجع' && !x.toMerchant);
      const a1 = ageRows(due, x => x.state === 'فقدت' ? (x.lost || {}).ts : lastTs(x, 'تم التسليم'), payNet);
      const a2 = ageRows(cash, x => lastTs(x, 'تم التسليم'), collOf);
      const a3 = ageRows(rets, x => lastTs(x, 'مرتجع'), x => Number(x.cod) || 0);
      const row = (label, a) => '<tr><td>' + label + '</td>' + a.map(b => '<td>' + money(b.v) + '<br><span class="tsl">' + cnt(b.n, 'شحنة واحدة', 'شحنتان', 'شحنات') + '</span></td>').join('') +
        '<td><b>' + money(a.reduce((s2, b) => s2 + b.v, 0)) + '</b></td></tr>';
      const ms = liveUsers().filter(u => u.role === 'merchant');
      const over = ms.map(u => ({ u: u, e: exposureOf(u.id), lim: creditOf(u) })).filter(r => r.lim > 0 && r.e.total > r.lim);
      h = '<div class="head"><h2>أعمار المبالغ</h2><p>كل مبلغ وكم صار عليه، حتى لا يبقى دين قديم مدفونًا</p>' +
        '<p><button class="mini" data-printaging="1">طباعة ورقة الأعمار</button></p></div>' +
        '<div class="tablewrap"><table class="tb"><tr><th>البند</th><th>0-7 يوم</th><th>8-14 يوم</th><th>15-30 يوم</th><th>31+ يوم</th><th>الإجمالي</th></tr>' +
        row('مستحقات التجار', a1) + row('نقد مع المندوبين', a2) + row('مرتجعات لم تُسلَّم', a3) + '</table></div>' +
        '<div class="head" style="margin-top:18px"><h2>حد الائتمان</h2><p>المستحق غير المدفوع + قيمة الشحنات التي ما زالت في الطريق</p></div>' +
        (over.length
          ? '<div class="alert warn">' + cnt(over.length, 'تاجر تجاوز حده', 'تاجران تجاوزا حدهما', 'تجار تجاوزوا حدهم') + '</div>'
          : '<p class="empty">لا يوجد تاجر تجاوز حده. من ليس له حد مسجَّل لا يُنبَّه عليه.</p>') +
        (ms.length ? '<div class="tablewrap" style="margin-top:10px"><table class="tb"><tr><th>التاجر</th><th>المستحق</th><th>في الطريق</th><th>الإجمالي</th><th>الحد</th></tr>' +
          ms.map(u => { const e = exposureOf(u.id), lim = creditOf(u);
            return '<tr' + (lim > 0 && e.total > lim ? ' class="badrow"' : '') + '><td>' + u.name + '</td><td>' + money(e.due) + '</td><td>' + money(e.open) + '</td><td>' + money(e.total) + '</td><td>' + (lim > 0 ? money(lim) : '—') + '</td></tr>'; }).join('') +
          '</table></div>' : '');
      break;
    }
    case 'dayclose': {
      const dp = db.dayPick || now().slice(0, 10);
      // بعد الإقفال: الشاشة تعرض أرقام السجل المُغلق نفسه، مثل الورقة المطبوعة تمامًا
      const recPre = dayCloseRec(dp);
      const d = dayStats(recPre ? recPre.date : dp);
      const rec = d.rec;
      const bm = Object.keys(d.bm);
      h = '<div class="head"><h2>إقفال اليوم</h2><p>تثبيت أرقام اليوم ومطابقة الدرج، فلا تتغير بعدها</p>' +
        '<div class="filters dfilters"><label>اليوم ' + dateField('dayPick', dp) + '</label>' +
        '<button class="mini" data-printday="1">طباعة ورقة اليوم</button></div></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:14px">' +
        '<div class="stat"><b>' + d.delivered + '</b><span>شحنات سُلّمت</span></div>' +
        '<div class="stat"><b>' + money(d.collected) + '</b><span>تحصيل الشحنات المسلَّمة</span></div>' +
        '<div class="stat"><b>' + money(d.received) + '</b><span>استُلم من المندوبين</span></div>' +
        '<div class="stat"><b>' + money(d.paidM) + '</b><span>دفعنا للتجار</span></div>' +
        '<div class="stat"><b>' + money(d.paidCash) + '</b><span>منه نقدي من الدرج</span></div>' +
        '<div class="stat"><b>' + money(d.paidM - d.paidCash) + '</b><span>منه تحويل</span></div>' +
        (d.collectedM ? '<div class="stat"><b>' + money(d.collectedM) + '</b><span>محصَّل من التجار (داخل الدرج)</span></div>' : '') +
        '<div class="stat"><b>' + money(d.comm) + '</b><span>عمولات مصروفة</span></div>' +
        '<div class="stat"><b>' + money(d.expected) + '</b><span>المتوقع في الدرج (نقدي)</span></div></div>' +
        (bm.length ? '<div class="tablewrap"><table class="tb"><tr><th>طريقة الاستلام</th><th>المبلغ</th></tr>' +
          bm.map(k => '<tr><td>' + k + '</td><td>' + money(d.bm[k]) + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لم يُستلم تحصيل من مندوب في هذا اليوم.</p>') +
        (rec
          ? '<div class="alert info">اليوم مُغلق في ' + rec.ts + ' بواسطة ' + rec.by + ' · المعدود ' + money(rec.cash) +
            ' · الفرق ' + money(Number(rec.diff) || 0) + (rec.note ? ' · ' + esc(rec.note) : '') + '</div>' +
            '<div class="filters"><button class="mini" data-revday="' + rec.id + '">تراجع عن الإقفال</button></div>'
          : (dayCloseAny(dp)
            ? '<div class="alert info">هذا اليوم أُقفل ثم تُرجع عن إقفاله' + ((dayCloseAny(dp) || {}).revTs ? ' في ' + dayCloseAny(dp).revTs : '') + '. سجل الإقفال باقٍ في السجل، ولا يُقفل اليوم مرة أخرى — سجّل الفرق في ملاحظة على الحركة، أو يطلب من المالك حذف سجل الإقفال المتراجع من السجل المالي.</div>'
            : '<div class="head" style="margin-top:16px"><h2>إقفال اليوم</h2><p>اكتب النقدية المعدودة في الدرج؛ الفرق يُسجَّل كما هو ولا يُعدّل</p></div>' +
            '<form class="form" id="dcf"><input type="hidden" name="ddate" value="' + dp + '">' +
            '<label>النقدية المعدودة — المتوقع في الدرج ' + money(d.expected) + '<input name="dcount" type="number" min="0" step="0.01" value="' + Math.max(0, d.expected) + '" required></label>' +
            '<p class="hint">عدّ النقدية حتى تصل إلى ' + money(d.expected) + '. أي فرق يُسجَّل كما هو ويحتاج تأكيدًا صريحًا.</p>' +
            '<label class="wide">ملاحظة<input name="dnote" placeholder="مثال: فرق 20 ج.م مع مندوب"></label>' +
            '<button class="main-btn" type="submit">إقفال اليوم</button></form>'));
      break;
    }
    case 'ledger': {
      const pays = (db.pays || []).slice(0, 40);
      const cust = (db.custodies || []).slice(0, 40);
      const pKind = k => k === 'batch' ? 'تسوية دفعة' : k === 'rev' ? 'تراجع عن دفع' : k === 'collect' ? 'تحصيل من تاجر' : k === 'collect-rev' ? 'تراجع عن تحصيل من تاجر' : 'دفع شحنة';
      const cKind = t2 => t2 === 'close' ? 'إقفال عهدة' : t2 === 'receive' ? 'استلام عهدة' : t2 === 'commission' ? 'صرف عمولة'
        : t2 === 'dayclose' ? 'إقفال يوم' : t2 === 'dayclose-rev' ? 'تراجع عن إقفال يوم'
        : t2 === 'transfer' ? 'استلام تحويل فرع'
        : t2 === 'close-rev' ? 'تراجع عن إقفال عهدة' : t2 === 'commission-rev' ? 'تراجع عن صرف عمولة' : 'حركة';
      const canRevPay = r => !r.reversed && r.kind !== 'rev' && can(r.kind === 'batch' ? 'payout.batch' : 'payout.pay') &&
        db.orders.some(x => (r.orders || []).indexOf(x.id) >= 0 && x.paid);
      const canRevComm = r => r.type === 'commission' && !r.reversed && can('comm.pay') &&
        (db.commLedger || []).some(e => e.payId === r.id && e.settled && !e.void);
      const canRevClose = r => r.type === 'close' && !r.reversed && can('custody.close') && (r.orderIds || []).length &&
        (r.orderIds || []).every(id => { const x = db.orders.find(v => v.id === id); return x && x.holder === r.to; }) &&
        !(db.commLedger || []).some(e => e.custodyId === r.id && e.settled && !e.void);
      h = '<div class="head"><h2>سجل الحركات المالية</h2><p>كل دفع وعهدة وعمولة، مع إمكانية التراجع دون حذف الأصل</p></div>' +
        '<div class="head" style="margin-top:6px"><h2>مدفوعات التجار</h2><p>دفعة شحنة أو تسوية، ولكل واحدة رقم وأثر يبقى</p></div>' +
        (pays.length ? '<div class="tablewrap"><table class="tb"><tr><th>الإيصال</th><th>الوقت</th><th>التاجر</th><th>النوع</th><th>شحنات</th><th>المبلغ</th><th>الطريقة</th><th>نفّذها</th><th></th></tr>' +
          pays.map(r => '<tr><td class="mono">' + (r.no || '—') + '</td><td class="mono">' + r.ts + '</td><td>' + userName(r.merchantId) + '</td>' +
            '<td>' + pKind(r.kind) + (r.reversed ? ' <span class="chip s-2">تراجع ' + (r.revTs || '') + '</span>' : '') + '</td>' +
            '<td>' + r.count + '</td><td>' + money(r.total) + '</td><td>' + (r.method || PAY_METHODS[0]) + '</td><td>' + r.by + '</td><td>' +
            '<button class="mini" data-printpay="' + r.id + '">إيصال</button>' +
            (canRevPay(r) ? '<button class="mini" data-revpay="' + r.id + '">تراجع</button>' : '') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مدفوعات مسجلة بعد.</p>') +
        '<div class="head" style="margin-top:18px"><h2>العهود والعمولات</h2><p>من سلّم لمن، وما صُرف من عمولات</p></div>' +
        (cust.length ? '<div class="tablewrap"><table class="tb"><tr><th>الوقت</th><th>الحركة</th><th>من</th><th>لـ</th><th>مبالغ</th><th>الطريقة</th><th>نفّذها</th><th></th></tr>' +
          cust.map(r => '<tr><td class="mono">' + r.ts + '</td><td>' + cKind(r.type) + (r.prov ? ' <span class="chip s-3">رقم مؤقت</span>' : '') + (r.reversed ? ' <span class="chip s-2">تراجع</span>' : '') + '</td>' +
            '<td>' + userName(r.from) + '</td><td>' + (r.to === me.id ? me.name : userName(r.to)) + '</td><td>' + money(r.cash) + '</td><td>' + (r.method || '—') + '</td><td>' + r.by + '</td><td>' +
            (canRevComm(r) ? '<button class="mini" data-revcomm="' + r.id + '">تراجع عن الصرف</button>' : '') +
            (canRevClose(r) ? '<button class="mini" data-revclose="' + r.id + '">تراجع عن الإقفال</button>' : '') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد حركات عهد بعد.</p>');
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
      h = '<div class="head"><h2>إعدادات النظام</h2><p>الإعدادات التي تتحكم في عمل النظام بالكامل</p></div>' +
        (me.role === 'manager' ? '<div class="head" style="margin-top:20px"><h2>النسخ الاحتياطي</h2><p>نسخة كاملة من كل البيانات، مع الكشوف والعهود وإيصالات الدفع، تنزلها وتحتفظ بها</p></div>' +
        '<div class="filters"><button class="main-btn" style="width:auto;padding:9px 18px" data-backup="1">تنزيل نسخة كاملة</button>' +
        '<button class="mini" data-pickrestore="1">استعادة نسخة</button>' +
        '<input id="restoreFile" type="file" accept=".json,application/json" hidden></div>' +
        '<p class="hint">الاستعادة تستبدل كل البيانات الحالية، فنزّل نسخة من الوضع الحالي قبل أي استعادة.</p>' : '') +
        (me.fbRole === 'owner'
          ? '<div class="head" style="margin-top:20px"><h2>تصفير بيانات التشغيل</h2>' +
            '<p>يحذف كل الشحنات والعهود والمدفوعات وسجل الحركات والإشعارات نهائيًا، ويترك المستخدمين والإعدادات والأسعار والدليل كما هي. لا يمكن التراجع عن الحذف.</p></div>' +
            '<div class="card"><p>يُحذف: الشحنات، العهود وإقفال الأيام، إيصالات دفع التجار، سجل الحركات، الإشعارات.</p>' +
            '<p>يبقى كما هو: المستخدمون، إعدادات النظام، قوائم الأسعار، الفروع، دليل الأسماء، معرّفات الدخول.</p>' +
            '<p class="hint">نزّل نسخة احتياطية قبل التصفير إن كنت تحتاج سجلًا لما دُفع للتجار والمناديب.</p>' +
            '<div class="filters"><button class="mini" data-resetcount="1">احسب ما سيُحذف</button></div>' +
            (db.resetCount ? '<div class="tablewrap"><table class="tb"><tr><th>البيانات</th><th>عدد المستندات</th></tr>' +
              db.resetCount.map(r => '<tr><td>' + r.label + '</td><td class="mono">' + (r.n < 0 ? (r.denied ? 'لا صلاحية للقراءة' : 'تعذّر العدّ') : r.n) + '</td></tr>').join('') + '</table></div>' +
              (db.resetCount.some(r => r.n < 0) ? '<p class="hint" style="color:#c33">هذا الحساب لا يملك صلاحية قراءة كل ما سيُحذف، فلن يعمل التصفير. سجّل الدخول بحساب المالك.</p>' : '') : '') +
            '<label style="display:block;margin-top:12px">اكتب كلمة «تصفير» لتأكيد الحذف<input id="resetWord" autocomplete="off" placeholder="تصفير"></label>' +
            '<div class="filters"><button class="main-btn" style="width:auto;padding:9px 18px;background:#7a1d1d" data-resetrun="1">تصفير بيانات التشغيل</button></div>' +
            (db.resetProgress ? '<p class="hint"><b>' + db.resetProgress + '</b></p>' : '') +
            (db.resetDone ? '<p class="hint"><b>' + db.resetDone + '</b></p>' : '') +
            (db.resetFail ? '<p class="hint" style="color:#c33"><b>التصفير توقف: ' + db.resetFail + '</b></p>' : '') +
            '</div>'
          : '') +
        '<form class="form" id="sf">' +
        '<label>اسم الشركة<input name="company" value="' + (st.company || '') + '" required></label>' +
        '<label>ترقيم البوالص يبدأ من<input name="numStart" type="number" min="1" value="' + (st.numStart || 1) + '"></label>' +
        '<label>رمز العملة<input name="currency" value="' + (st.currency || 'ج.م') + '" required></label>' +
        '<label>أقصى عدد محاولات تسليم<input name="maxAttempts" type="number" min="1" max="9" value="' + (st.maxAttempts || 3) + '" required></label>' +
        '<label>يقفل الشاشة بعد خمول (دقيقة، 0 = لا يقفل)<input name="lockMin" type="number" min="0" max="240" value="' + (st.lockMin === undefined ? 15 : st.lockMin) + '"></label>' +
        '<label>حد التحصيل للمندوب<input name="cashLimit" type="number" min="0" value="' + (st.cashLimit || 3000) + '" required></label>' +
        '<label>سعر شحن المرتجع للتاجر<input name="retFee" type="number" min="0" value="' + (Number(st.retFee) || 0) + '"><i class="sub2">0 = المرتجع بلا مقابل، ويُخصم من مستحقات التاجر عند وصوله المخزن</i></label>' +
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
          (b.main ? '' : '<button class="mini" data-mainbranch="' + b.id + '">اجعله رئيسيًا</button>' +
            '<button class="mini" data-delbranch="' + b.id + '">حذف</button>') + '</td></tr>').join('') + '</table></div>' +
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
          liveUsers().filter(u => u.role === 'merchant').map(u => '<tr><td>' + u.name + '</td><td><select class="sel" data-mlist="' + u.id + '">' +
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
          '<label>كلمة المرور (مولّدة، ويمكن تغييرها)<input name="upass" type="text" dir="ltr" minlength="6" required value="' + (db.newPass || (db.newPass = randPass())) + '"></label>' +
          '<label>رقم سجل موجود (عند إعادة إنشاء حساب لتاجر نشط)<input name="urecid" type="number" min="0" placeholder="اتركه فارغًا لحساب جديد"></label>' : '') +
        '<label>الدور<select name="urole">' + (FB_ONLINE
          ? Object.keys(FB_ROLE_LABEL).filter(r => addableRoles().indexOf(FB_APP_ROLE[r] || 'staff') >= 0).map(r => '<option value="' + r + '"' + (r === 'warehouse' ? ' selected' : '') + '>' + FB_ROLE_LABEL[r] + '</option>').join('')
          : Object.keys(ROLE).filter(r => addableRoles().indexOf(r) >= 0).map(r => '<option value="' + r + '"' + (r === 'staff' ? ' selected' : '') + '>' + ROLE[r] + '</option>').join('')) + '</select></label>' +
        '<label>الفرع<select name="ubranch">' + db.branches.map(b => '<option value="' + b.id + '">' + b.name + '</option>').join('') + '</select></label>' +
        '<label>قائمة الأسعار (للتجار)<select name="uprice">' + (db.priceLists || []).map(l => '<option value="' + l.id + '">' + l.name + '</option>').join('') + '</select></label>' +
        '<div class="alert bad" id="userErr" hidden style="grid-column:1/-1"></div>' +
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
              + '<button class="mini" data-resetcancel="1">إغلاق</button></div>';
          }
          return '<form class="form" id="rpw" style="margin-top:10px"><input type="hidden" name="uid" value="' + ru.id + '">' +
            '<label class="wide">البريد الإلكتروني: ' + ru.name + '<input name="remail" type="email" dir="ltr" value="' + (ru.email || '') + '" required></label>' +
            '<p class="hint wide">سيُرسل إليه رابط يعيّن به كلمة مرور جديدة. كلمة المرور لا تظهر لك.</p>' +
            '<button class="main-btn" type="submit">أرسل رابط إعادة التعيين</button>' +
            '<button class="mini" type="button" data-resetcancel="1" style="width:auto;justify-self:start">إلغاء</button></form>';
        })() : '') +
        (db.myEmailFor && FB_ONLINE && iAmOwner() ? (function () {
          const mu = db.users.find(v => v.id === Number(db.myEmailFor));
          if (!mu) return '';
          const cur = (mu.email && String(mu.email).indexOf('@') >= 0) ? String(mu.email) : '';
          return '<form class="form" id="emf" style="margin-top:10px">' +
            '<label class="wide">بريد الدخول لحسابك: ' + mu.name + '<input name="newemail" type="email" dir="ltr" value="' + cur + '" required></label>' +
            '<p class="hint wide">بهذا البريد تدخل إلى النظام، وبه تُفتح الشاشة بعد قفل الخمول. تغييره يحتاج كلمة مرورك الحالية: إن رُفض التغيير، اخرج ثم ادخل مرة أخرى وأعد المحاولة.</p>' +
            '<button class="main-btn" type="submit">حفظ بريد الدخول</button>' +
            '<button class="mini" type="button" data-myemailcancel="1" style="width:auto;justify-self:start">إلغاء</button></form>';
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
          '<td>' + (FB_ONLINE && iAmOwner() && u.id === me.id ? '<button class="mini" data-myemail="' + u.id + '">تعديل بريد الدخول</button>' : '') + (mayTouchUser(u)
            ? (canLock(u) ? '<button class="mini" data-lock="' + u.id + '">' + (u.on ? 'إيقاف' : 'تفعيل') + '</button>' : '') +
              (FB_ONLINE ? '<button class="mini" data-resetpw="' + u.id + '">إعادة تعيين كلمة المرور</button>' : '') +
              (iAmOwner() && u.id !== me.id && u.fbRole !== 'owner' ? '<button class="mini" data-deluser="' + u.id + '">حذف</button>' : '')
            : '') + '</td></tr>').join('') + '</table></div>' : '<p class="empty">لم تُضِف أي مستخدم بعد.</p>');
      break;
    }
    case 'pass': {
      h = (me.mustChange ? '<div class="alert warn">هذا حساب جديد: عيّن كلمة مرورك الآن. لا تشاركها مع أحد، ولا يعرفها غيرك.</div>' : '') +
        '<div class="head"><h2>كلمة المرور</h2><p>غيّر كلمة مرور حسابك — اكتب كلمة المرور الحالية</p></div>' +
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
          : '<p class="empty">لا توجد إشعارات. تصل هنا كل حركة على الشحنات والمدفوعات والعهود.</p>');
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
      h = onboardNote();
      const all = o.filter(x => x.merchantId === me.id);
      const mf = db.mfilter || 'الكل';
      const mq = String(db.mq || '').trim().toLowerCase();
      let mine = all.filter(x => mf === 'الكل' || x.state === mf);
      if (mq) mine = mine.filter(x => codeHit(x, mq) || (x.cust.name + ' ' + x.cust.phone + ' ' + addrFull(x.cust)).toLowerCase().indexOf(mq) >= 0);
      searchQ = mq;
      const doneAll = all.filter(x => x.state === 'تم التسليم');
      const net = doneAll.reduce((a, x) => a + payNet(x), 0);
      const due = doneAll.filter(x => !x.paid).reduce((a, x) => a + payNet(x), 0);
      const notIn = all.filter(x => x.state === 'مرفوع');
      const attn = all.filter(x => attUsed(x) > 0 && x.state === 'قيد التوصيل');
      const back = all.filter(x => x.state === 'قيد المرتجع');
      const pend = all.filter(x => pendingEdit(x.id));
      const notes = [];
      if (pend.length) notes.push(['info', cnt(pend.length, 'طلب تعديل', 'طلبين تعديل', 'طلبات تعديل') + ' بانتظار موافقة الشركة', '']);
      if (notIn.length) notes.push(['info', cnt(notIn.length, 'شحنة', 'شحنتان', 'شحنات') + ' ما زالت مرفوعة ولم تستلمها الشركة', '<button class="mini" data-mf="مرفوع">اعرض</button>']);
      if (attn.length) notes.push(['warn', cnt(attn.length, 'طلب', 'طلبان', 'طلبات') + ' عليها محاولات تسليم ولم تُسلَّم بعد', '<button class="mini" data-mf="قيد التوصيل">اعرض</button>']);
      if (back.length) notes.push(['info', cnt(back.length, 'مرتجع', 'مرتجعين', 'مرتجعات') + ' في الطريق إليك', '<button class="mini" data-mf="قيد المرتجع">اعرض</button>']);
      if (due > 0 && canFee()) notes.push(['info', 'الباقي لك عند الشركة ' + money(due), '<button class="mini" data-go="macc">الحسابات</button>']);
      h = '<div class="head"><h2>شحناتي</h2><p>' + cnt(all.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + ' عند الشركة' + (canFee() ? ' · صافي المسلّم ' + money(net) + ' · الباقي لك ' + money(due) : '') + '</p>' +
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
        (db.lastPickup ? '<div class="alert ok" id="pickupDone" style="background:#1c5c3a;color:#fff;padding:12px 14px;border-radius:8px;font-weight:600">تم إرسال طلب الاستلام. سيصلك مندوب.</div>' : '') +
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
      const gross = done.reduce((a, x) => a + collOf(x), 0);
      const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
      const paid = done.filter(x => x.paid).reduce((a, x) => a + payNet(x), 0);
      const due = done.filter(x => !x.paid).reduce((a, x) => a + payNet(x), 0);
      const rets = o.filter(x => x.merchantId === me.id && (x.state === 'مرتجع' || x.state === 'قيد المرتجع'));
      const myPays = (db.pays || []).filter(p => p.merchantId === me.id);
      const undel = o.filter(x => x.merchantId === me.id && ['مرفوع', 'في المخزن', 'قيد التوصيل', 'قيد المرتجع'].indexOf(x.state) >= 0).length;
      h = '<div class="head"><h2>الحسابات</h2><p>' + (canFee() ? 'أموالك لدى الشركة، بالتفصيل' : 'ما تم تحصيله من شحناتك وما دُفع لك') + '</p>' +
        '<p class="hint">الكشف يعرض الشحنات المسلَّمة وحدها، لأن المستحقات لا تُحسب قبل التسليم.</p>' +
        (undel ? '<p class="hint">لديك ' + cnt(undel, 'شحنة واحدة لم تُسلَّم', 'شحنتان لم تُسلَّما', 'شحنات لم تُسلَّم') + ' بعد، ولا تدخل في هذا الكشف حتى تُسلَّم.</p>' : '') +
        '<div class="filters dfilters"><label>من ' + dateField('stmtFrom', db.stmtFrom) + '</label>' +
        '<label>لـ ' + dateField('stmtTo', db.stmtTo) + '</label>' +
        '<button class="mini" data-printstmt="' + me.id + '">طباعة كشف الحساب</button></div></div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">' +
        (canFee() ? '' : '<div class="stat"><b>' + done.length + '</b><span>شحنات مسلَّمة</span></div>') +
        '<div class="stat"><b>' + money(gross) + '</b><span>إجمالي التحصيل المسلّم</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(fees) + '</b><span>سعر الشحن</span></div>' : '') +
        '<div class="stat"><b>' + money(paid) + '</b><span>المدفوع لك</span></div>' +
        (canFee() ? '<div class="stat"><b>' + money(due) + '</b><span>الباقي لك</span></div>' : '') + '</div>' +
        (due < -0.004 ? '<div class="alert warn">عليك للشركة ' + money(-due) + ' مقابل شحن لم يُحصَّل من العميل. تسدّده للشركة، ويُخصم مما يُحصَّل لك لاحقًا.</div>' : '') +
        (canFee() ? '' : '<p class="hint">سعر الشحن وصافي كل شحنة غير ظاهرين في حسابك. كشف الحساب الكامل يرسله لك المالك عند الدفع.</p>') +
        (myPays.length ? '<div class="head" style="margin-top:18px"><h2>إيصالات الدفع</h2><p>كل دفعة بإيصالها، وتقدر تطبع نسخة في أي وقت</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>الإيصال</th><th>التاريخ</th><th>شحنات</th><th>المبلغ</th><th></th></tr>' +
          myPays.slice(0, 20).map(p => '<tr><td class="mono">' + (p.no || '—') + '</td><td class="mono">' + p.ts + '</td><td>' + (p.kind === 'collect' || p.kind === 'collect-rev' ? 'تحصيل منك' : 'دفعة لك') + '</td><td>' + money(p.total) + (p.reversed ? ' <span class="chip s-2">تراجع</span>' : '') + '</td><td><button class="mini" data-printpay="' + p.id + '">إيصال</button></td></tr>').join('') + '</table></div>' : '') +
        (done.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>تاريخ التسليم</th><th>تحصيل</th>' + (canFee() ? '<th>شحن</th><th>صافي</th>' : '') + '<th>حالتك</th></tr>' +
          done.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td class="mono">' + dayOf(lastTs(x, 'تم التسليم')) + '</td><td>' + money(collOf(x)) + (shortOf(x) > 0 ? ' <span class="chip s-4">نقص ' + money(shortOf(x)) + '</span>' : '') + '</td>' + (canFee() ? '<td>' + money(x.fee) + '</td><td>' + money(payNet(x)) + '</td>' : '') + '<td>' + (x.paid ? 'دُفع' : 'مستحق') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد شحنات مسلَّمة بعد.</p>') +
        '<div class="head" style="margin-top:18px"><h2>مرتجعاتي</h2><p>الشحنات التي عادت إلى الشركة</p></div>' +
        (rets.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>السبب</th><th>الحالة</th></tr>' +
          rets.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + (x.reason || '—') + '</td><td>' + (x.toMerchant ? 'وصل إليك' : 'في الشركة') + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مرتجعات. يظهر هنا كل شحنة عادت إليك من الشركة.</p>');
      break;
    }
    case 'cdash': {
      h = onboardNote();
      const mine = o.filter(x => Number(x.courierId) === Number(me.id) && !x.holder);
      const today = now().slice(0, 10);
      let todayList = mine.filter(x => x.hist.some(h => dayOf(h.ts) === today));
      let openList = courierOpen(me.id);
      // أي شحنة تحمل معرّفه ولم تُسلَّم ولم تُقفل تظهر له، ولو لم تُحدَّث حالتها بعد
      const stray = mine.filter(x => openList.indexOf(x) < 0 && x.state !== 'تم التسليم' && x.state !== 'مرتجع' && x.state !== 'قيد المرتجع');
      if (stray.length) { todayList = todayList.concat(stray.filter(x => todayList.indexOf(x) < 0)); openList = openList.concat(stray); }
      let myRets = mine.filter(x => x.state === 'قيد المرتجع');
      const held = mine.filter(x => x.state === 'تم التسليم' && !x.cash).reduce((a, x) => a + collOf(x), 0);
      const card = x => '<div class="card"><h3>' + code(x) + ' — ' + x.cust.name + '</h3>' +
        '<p>من: ' + userName(x.merchantId) + ' · ' + addrFull(x.cust) + ' · ' + x.cust.phone + (x.cust.phone2 ? ' / ' + x.cust.phone2 : '') + '</p>' +
        '<p>تحصيل ' + money(x.cod) + (x.state === 'تم التسليم' ? ' · حصّل ' + money(collOf(x)) + (shortOf(x) > 0 ? ' (نقص ' + money(shortOf(x)) + ')' : '') : '') + (attUsed(x) ? ' · محاولات ' + attUsed(x) + ' من ' + maxAtt() : '') + '</p>' +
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
          '<button class="mini" data-return="' + x.id + '">إرجاع الشحنة</button></div>' : '') +
        (db.delFor === x.id && x.state === 'قيد التوصيل' ? deliverForm(x) : '') + '</div>';
      const cf = db.cf || 'الكل';
      if (cf === 'مفتوح') { myRets = []; todayList = todayList.filter(x => openList.indexOf(x) >= 0); }
      else if (cf === 'مسلّم') { myRets = []; todayList = todayList.filter(x => x.state === 'تم التسليم'); openList = openList.filter(x => x.state === 'تم التسليم'); }
      else if (cf === 'مرتجع') { todayList = todayList.filter(x => x.state === 'قيد المرتجع'); openList = openList.filter(x => x.state === 'قيد المرتجع'); }
      const month = now().slice(0, 7);
      const monthDone = mine.filter(x => x.state === 'تم التسليم' && String(lastTs(x, 'تم التسليم')).slice(0, 7) === month);
      const monthRet = mine.filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && String((x.hist.filter(h => String(h.text).indexOf('مرتجع') === 0).pop() || {}).ts || '').slice(0, 7) === month);
      const rate = (monthDone.length + monthRet.length) ? Math.round(monthDone.length * 100 / (monthDone.length + monthRet.length)) : 0;
      const notDelivered = openList.filter(x => x.state !== 'تم التسليم');
      const expectCash = notDelivered.reduce((a, x) => a + (x.cod || 0), 0);
      const expectComm = notDelivered.reduce((a, x) => a + commFor(me, x.cod), 0);
      const cq = String(db.cq || '').trim().toLowerCase();
      if (cq) {
        const hit = x => codeHit(x, cq) || (x.cust.name + ' ' + x.cust.phone + ' ' + addrFull(x.cust)).toLowerCase().indexOf(cq) >= 0;
        todayList = todayList.filter(hit); openList = openList.filter(hit); myRets = myRets.filter(hit);
      }
      h = '<div class="head"><h2>شحناتي</h2><p>شحنات اليوم: ' + cnt(todayList.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + ' · لم يُقفل معك بعد: ' + cnt(openList.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + '</p></div>' +
        '<div class="searchbar"><input id="cq" placeholder="بحث بالبوليصة أو اسم العميل أو الهاتف" value="' + (db.cq || '') + '"></div>' +
        '<div class="filters">' + ['الكل', 'مفتوح', 'مسلّم', 'مرتجع'].map(f =>
          '<button class="fbtn ' + (f === cf ? 'on' : '') + '" data-cf="' + f + '">' + f + '</button>').join('') + '</div>' +
        '<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin-bottom:12px">' +
        '<div class="stat"><b>' + money(held) + '</b><span>تحصيل معك</span></div>' +
        '<div class="stat"><b>' + money(commOf(openList, me)) + '</b><span>عمولتك</span></div>' +
        '<div class="stat"><b>' + money(held - commOf(openList, me)) + '</b><span>سيُسلَّم للشركة</span></div>' +
        '<div class="stat"><b>' + myRets.length + '</b><span>مرتجع معك</span></div>' +
        '<div class="stat"><b>' + money(expectCash) + '</b><span>متوقع من شحنات لم تُسلَّم</span></div>' +
        '<div class="stat"><b>' + money(expectComm) + '</b><span>عمولتها المتوقعة</span></div>' +
        '<div class="stat"><b>' + monthDone.length + '</b><span>تسليمات الشهر</span></div>' +
        '<div class="stat"><b>' + rate + '%</b><span>نسبة التسليم</span></div></div>' +
        '<div class="head" style="margin-top:8px"><h2>عمل اليوم</h2><p>كل ما تحرّك اليوم</p></div>' +
        (todayList.length ? todayList.map(card).join('') : '<p class="empty">لا توجد حركة اليوم.</p>') +
        (function () {
          const toM = db.orders.filter(x => x.retCourier === me.id && !x.toMerchant);
          return toM.length ? '<div class="head" style="margin-top:14px"><h2>مرتجعات معك للتسليم للتاجر</h2><p>سلّمها للتاجر ثم أكّد هنا</p></div>' +
            toM.map(x => '<div class="card"><h3>' + code(x) + ' — ' + userName(x.merchantId) + '</h3><p>' + (x.reason || 'مرتجع') + '</p>' +
              '<div class="row"><span class="chip s-4">' + x.state + '</span>' +
              '<button class="mini" data-rettomerchant="' + x.id + '">سلّمت المرتجع للتاجر</button>' +
              '<button class="mini" data-open="' + x.id + '">فتح</button></div></div>').join('') : '';
        })() +
        (myRets.length ? '<div class="head" style="margin-top:14px"><h2>مرتجعات معك</h2></div>' + myRets.map(x =>
          '<div class="card"><h3>' + code(x) + ' — ' + x.cust.name + '</h3><p>' + (x.reason || 'مرتجع') + '</p>' +
          '<div class="row"><span class="chip s-' + STATES.indexOf(x.state) + '">' + x.state + '</span>' +
          '<button class="mini" data-open="' + x.id + '">فتح</button></div></div>').join('') : '') +
        '<div class="head" style="margin-top:14px"><h2>لم يُقفل معك بعد</h2><p>عمل ومال ما زال في عهدتك حتى يُقفل</p></div>' +
        (function () {
          // الشحنة التي ظهرت في «عمل اليوم» لا تُكرَّر هنا: بطاقة واحدة لكل شحنة
          const rest = openList.filter(x => todayList.indexOf(x) < 0);
          if (rest.length) return rest.map(card).join('');
          return '<p class="empty">' + (openList.length ? 'كل شحناتك المفتوحة ظاهرة في «عمل اليوم» أعلاه.' : 'لا توجد شحنات مفتوحة معك.') + '</p>';
        })();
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
      const due = mine.reduce((a, x) => a + collOf(x), 0);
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
        '<div class="stat"><b>' + money(deliveredToday.reduce((a, x) => a + collOf(x), 0)) + '</b><span>تحصيل اليوم</span></div>' +
        '<div class="stat"><b>' + returned.length + '</b><span>مرتجع معك</span></div>' +
        '<div class="stat"><b>' + money(courierOwed(me.id)) + '</b><span>عمولة مستحقة لك</span></div></div>' +
        '<div class="filters"><button class="mini" data-printcourier="' + me.id + '">كشف حسابي للطباعة</button>' +
        '<button class="mini" data-wbcourier="1">طباعة بوليصات الشحنات المسندة إليّ</button></div>' +
        wbBar() +

        (mine.length ? '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>المبلغ</th></tr>' +
          mine.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + money(collOf(x)) + '</td></tr>').join('') + '</table></div>'
          : '<p class="empty">لا توجد مبالغ معك.</p>') +
        '<p class="empty">يُعتمد الاستلام من الموظف أو المدير، وليس من هنا.</p>' +
        (closed.length ? '<div class="alert info">' + cnt(closed.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + ' من عملك أُقفلت عهدتها مع موظف الشركة، وليست عليك الآن.</div>' : '') +
        (handed.length ? '<div class="head" style="margin-top:18px"><h2>استُلم للشركة</h2><p>مبالغ تم تأكيد استلامها منك</p></div>' +
          '<div class="tablewrap"><table class="tb"><tr><th>البوليصة</th><th>العميل</th><th>المبلغ</th></tr>' +
          handed.map(x => '<tr><td class="mono">' + code(x) + '</td><td>' + x.cust.name + '</td><td>' + money(collOf(x)) + '</td></tr>').join('') +
          '</table></div>' : '');
      break;
    }
  }
  // فحص بدء العمل يظهر أعلى أول شاشة، مرة واحدة، فوق محتواها
  if (h && ['dash', 'mdash', 'cdash', 'sdash', 'csdash'].indexOf(db.view) >= 0) h = onboardNote() + h;
  $('#page').innerHTML = h;
  skeletonIfLoading();
  if (db.view === 'ship' && typeof syncPickCounts === 'function') { try { syncPickCounts(); } catch (e) { } }
  // من عليه تعيين كلمة مرور يرى التنبيه في كل شاشة حتى يعيّنها
  if (me && me.mustChange && db.view !== 'pass') {
    const bw = document.createElement('div');
    bw.className = 'alert warn';
    bw.innerHTML = 'حسابك جديد ولم تعيّن كلمة مرورك بعد. <button class="mini" data-go="pass">عيّن كلمة مرورك الآن</button>';
    $('#page').insertBefore(bw, $('#page').firstChild);
  }
  // شاشات المال: علامة واضحة أن الأرقام محفوظة من آخر فتح حتى تصل قراءة جديدة
  if (FBX.cached && ['money', 'dayclose', 'reports', 'ledger', 'caccounts', 'cashboard', 'mdash'].indexOf(db.view) >= 0) {
    const note = document.createElement('div');
    note.className = 'filters';
    note.innerHTML = '<span class="chip s-2">أرقام محفوظة من آخر فتح — تُحدَّث الآن</span>';
    $('#page').insertBefore(note, $('#page').firstChild);
  }
}

// على شاشة الموبايل تتكدس مرشحات التاريخ بدل ما تنضغط في سطر واحد
(function () {
  const st = document.createElement('style');
  st.textContent = '@media screen{.tablewrap{overflow-x:auto}' +
    '.tb td{max-width:260px;white-space:normal !important;overflow-wrap:anywhere;word-break:break-word}' +
    '.tb td.mono{white-space:nowrap !important}}' +
    '.dfilters{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}' +
    '.dfilters .dmy{width:140px;text-align:center;font-variant-numeric:tabular-nums}' +
    '@media (max-width:560px){.dfilters{flex-direction:column;align-items:stretch}' +
    '.dfilters label{display:flex;flex-direction:column;align-items:stretch;gap:4px;width:100%}' +
    '.dfilters .dmy{width:100%}}';
  (document.head || document.documentElement).appendChild(st);
})();

function openOrder(id) { db.orderId = id; db.view = 'order'; render(); }

function canPrintCourier(cid) {
  return !!(me && (me.role === 'manager' || (me.role === 'courier' && me.id === Number(cid)) || can('cash.confirm') || can('custody.close') || can('comm.pay')));
}

document.addEventListener('click', async e => {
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
  if (t = e.target.closest('[data-restoredraft]')) { restoreDraft(Number(t.dataset.restoredraft)); return; }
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
  if (t = e.target.closest('[data-manifest]')) {
    if (!can('orders.state')) return;
    printManifest(Number(t.dataset.manifest)); return;
  }
  if (t = e.target.closest('[data-scanopen]')) {
    if (!me) return;
    openScan(); return;
  }
  if (t = e.target.closest('[data-scanstart]')) { startScanCamera(); return; }
  if (t = e.target.closest('[data-scanclose]')) { closeScan(); return; }
  if (t = e.target.closest('[data-move]')) {
    if (!can('orders.state')) return;
    const x = db.orders.find(v => v.id == t.dataset.move);
    if (!NEXT[x.state].length) { alert('الشحنة مغلقة، فلا تُحوَّل بين فرع وآخر.'); return; }
    if (['مرفوع', 'في المخزن'].indexOf(x.state) < 0) { alert('لا تُحوَّل الشحنة بين الفروع وهي «' + x.state + '». التحويل للشحنات في المخزن أو التي لم تُستلم بعد.'); return; }
    const s = document.querySelector('[data-br="' + x.id + '"]');
    const toId = Number(s && s.value);
    if (!toId || !db.branches.some(b => b.id === toId)) { alert('اختر الفرع الذي تُحوَّل إليه الشحنة أولًا.'); return; }
    if (toId === x.branchId) { alert('الشحنة في هذا الفرع بالفعل.'); return; }
    x.moveTo = toId;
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
  if (t = e.target.closest('[data-delbranch]')) {
    if (!can('branches.manage')) return;
    const b = db.branches.find(v => v.id == t.dataset.delbranch);
    if (!b) return;
    if (b.main) { alert('الفرع الرئيسي لا يُحذف. اجعل فرعًا آخر رئيسيًا أولًا.'); return; }
    const usedOrders = (db.orders || []).filter(x => x.branchId === b.id || x.moveTo === b.id).length;
    const usedUsers = (db.users || []).filter(u => u.branch === b.id).length;
    if (usedOrders || usedUsers) {
      alert('لا يُحذف فرع عليه شحنات أو مستخدمون. انقلهم إلى فرع آخر أولًا (' + usedOrders + ' شحنة، ' + usedUsers + ' مستخدم).');
      return;
    }
    if (!(await uiConfirm('حذف فرع «' + b.name + '»؟ لا يمكن الرجوع.'))) return;
    logAct('حذف فرع ' + b.name);
    db.branches = db.branches.filter(v => v.id != b.id);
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
    if (!(await uiConfirm('تحذف سبب «' + v + '»؟' + (used ? ' مستخدم في ' + cnt(used, 'طلب واحد', 'طلبين', 'طلبات') + '، والسبب سيبقى محفوظًا فيها.' : '')))) return;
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
    if (!(await uiConfirm('تحذف سبب «' + v + '»؟' + (used ? ' مستخدم في ' + cnt(used, 'طلب واحد', 'طلبين', 'طلبات') + '، والسبب سيبقى محفوظًا فيها.' : '')))) return;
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
    if (!iAmOwner() && roleRank(u.role) >= myRank()) { alert('لا يمكنك إيقاف أو تفعيل حساب في مستواك أو أعلى منك.'); return; }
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
  if (t = e.target.closest('[data-myemail]')) {
    if (!iAmOwner()) return;
    db.myEmailFor = Number(t.dataset.myemail); db.resetFor = 0; render(); return;
  }
  if (t = e.target.closest('[data-myemailcancel]')) { db.myEmailFor = 0; render(); return; }
  if (t = e.target.closest('[data-deluser]')) {
    if (!iAmOwner()) { alert('حذف الحساب قرار المالك وحده.'); return; }
    const u = db.users.find(v => v.id == t.dataset.deluser);
    if (!u) return;
    if (u.id === me.id) { alert('لا يمكنك حذف حسابك أنت.'); return; }
    if (u.fbRole === 'owner') { alert('لا يمكنك حذف حساب المالك.'); return; }
    // لا يُحذف حساب له أثر مالي أو شحنات: الإيقاف هو الصح
    const links = [];
    if (db.orders.some(x => x.merchantId === u.id)) links.push('شحنات مسجلة باسمه');
    if (db.orders.some(x => x.courierId === u.id || x.holder === u.id)) links.push('شحنات مسندة إليه أو في عهدته');
    if ((db.pays || []).some(x => x.merchantId === u.id)) links.push('مدفوعات مستحقات');
    if ((db.custodies || []).some(x => x.from === u.id || x.to === u.id)) links.push('عهود أو إقفالات');
    if ((db.commLedger || []).some(x => x.courierId === u.id)) links.push('عمولات');
    if ((db.pickups || []).some(x => x.merchantId === u.id || x.courierId === u.id)) links.push('طلبات استلام');
    if (links.length) {
      alert('لا يمكن حذف «' + u.name + '» لأن عليه: ' + links.join('، ') + '.\n\nحذفه يقطع السجلات عن صاحبها. استخدم «إيقاف» بدل الحذف، فيتوقف عن الدخول وتبقى سجلاته كما هي.');
      return;
    }
    const label = FB_ROLE_LABEL[u.fbRole] || ROLE[u.role] || '';
    if (!(await uiConfirm('تحذف حساب «' + u.name + '» (' + label + ') نهائيًا؟\n\nيُزال من قائمة المستخدمين ومن دليل الأسماء، ويُزال معه معرّف الدخول (الهاتف/اسم المستخدم) فلا يستطيع الدخول بالرقم.\n\nحساب Firebase نفسه لا يمكن حذفه من المتصفح؛ وإن حاول الدخول بحساب قديم توقف عند التحقق من الجلسة برسالة «هذا الحساب غير مسجل في الشركة».\n\nلا توجد شحنات ولا مبالغ ولا عهود مرتبطة به.'))) return;
    const uKeys = [];
    if (u.phone) uKeys.push(normIdent(u.phone));
    if (u.username) uKeys.push(normIdent(u.username));
    db.users = db.users.filter(v => v.id != u.id);
    if (db.dir) delete db.dir[String(u.id)];
    logAct('حذف حساب ' + u.name + (label ? ' (' + label + ')' : ''));
    render();
    if (FB_ONLINE && FBX) {
      // صفوف الحساب التابعة تُحذف بعد نجاح حذف مستنده، لا قبله
      FB_DELKEYS[String(u.uid)] = { keys: uKeys };
    }
    return;
  }
  if (t = e.target.closest('[data-pfilter]')) { db.pfilter = t.dataset.pfilter; render(); return; }
  if (t = e.target.closest('[data-pcancel]')) {
    if (!can('orders.assign')) return;
    const p = db.pickups.find(v => v.id == t.dataset.pcancel);
    if (!p || (p.status || 'new') === 'done' || p.status === 'canceled') return;
    if (!(await uiConfirm('إلغاء طلب الاستلام من ' + userName(p.merchantId) + '؟\n\nسيظل في السجل بحالة «ملغي»، ويُبلَّغ التاجر.'))) return;
    p.status = 'canceled'; p.canceled = { ts: now(), by: me.name };
    logSaved('pickups/' + p.id, 'ألغى طلب استلام ' + userName(p.merchantId));
    notify(['merchant'], 'أُلغي طلب الاستلام الخاص بك', [p.merchantId]);
    render(); return;
  }
  if (t = e.target.closest('[data-assign]')) {
    if (!can('orders.assign')) return;
    const p = db.pickups.find(v => v.id == t.dataset.assign);
    if (!p || p.status === 'canceled') return;
    const s = document.querySelector('[data-pc="' + p.id + '"]');
    p.courierId = Number(s.value); p.status = 'assigned';
    notify(['courier'], 'طلب استلام جديد من ' + userName(p.merchantId), [p.courierId]);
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
    // الشحنة التي تُسلَّم لمندوب تصبح «قيد التوصيل»، وإلا بقيت في المخزن ولم تظهر في قائمته
    if (x.state === 'مرفوع' || x.state === 'في المخزن') x.state = 'قيد التوصيل';
    x.hist.push({ ts: now(), by: me.name, text: 'تم تعيين مندوب: ' + userName(id) });
    logSaved('orders/' + x.id, 'عيّن مندوب ' + userName(id) + ' على ' + code(x));
    notify(['manager', 'staff', 'courier'], 'الشحنة ' + code(x) + ' تم تعيينها للمندوب ' + userName(id), [id]);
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
    const st = pickStore(g);
    document.querySelectorAll('input.pick[data-pickgrp="' + g + '"]').forEach(el => {
      el.checked = true;
      st[String(el.dataset.wpick || el.dataset.pick || '')] = 1;
    });
    syncPickCounts(); return;
  }
  if (t = e.target.closest('[data-selnone]')) {
    const g = t.dataset.selnone;
    const st = pickStore(g);
    document.querySelectorAll('input.pick[data-pickgrp="' + g + '"]').forEach(el => {
      el.checked = false;
      delete st[String(el.dataset.wpick || el.dataset.pick || '')];
    });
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
    if (!list.length) { alert('حدّد شحنة واحدة على الأقل من الشحنات في انتظار الاستلام.'); return; }
    if (!(await uiConfirm('تستلم ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' في المخزن؟'))) return;
    list.forEach(x => {
      x.state = 'في المخزن';
      x.hist.push({ ts: now(), by: me.name, text: 'استلام دفعة — استلمها المخزن' });
      notify(['merchant'], 'شحنتك ' + code(x) + ' وصلت المخزن', [x.merchantId]);
    });
    db.lastRecv = list.map(x => x.id);
    logSaved(list.map(function (o) { return 'orders/' + o.id; }), 'استلم دفعة ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ': ' + list.slice(0, 5).map(code).join('، ') + (list.length > 5 ? ' و' + (list.length - 5) + ' أخرى' : ''));
    render(); return;
  }
  if (t = e.target.closest('[data-sendall]')) {
    if (!can('orders.batch')) return;
    const selEl = document.querySelector('#batchCourier');
    const cid = Number(selEl && selEl.value);
    // مقارنة رقمية: معرّف المندوب قد يصل من الخادم نصًا، والمقارنة الصارمة تُفشل التوزيع
    const cu = db.users.find(u => Number(u.id) === Number(cid));
    if (!cu) { alert('اختر المندوب أولًا.'); return; }
    const ids = [];
    document.querySelectorAll('[data-pick]:checked').forEach(el => ids.push(Number(el.dataset.pick)));
    const list = ids.map(id => db.orders.find(x => x.id === id)).filter(x => x && x.state === 'في المخزن');
    if (!list.length) { alert('حدّد شحنة واحدة على الأقل من شحنات المستودع.'); return; }
    const openNow = db.orders.filter(x => Number(x.courierId) === Number(cid) && (x.state === 'قيد التوصيل' || x.state === 'قيد المرتجع')).length;
    if (!(await uiConfirm('تسلّم ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' لـ ' + cu.name + '؟ معه الآن ' + openNow + ' مفتوحة.'))) return;
    list.forEach(x => {
      x.courierId = cid; x.state = 'قيد التوصيل';
      x.hist.push({ ts: now(), by: me.name, text: 'سُلّمت للمندوب ' + cu.name });
      notify(['merchant'], 'شحنتك ' + code(x) + ' خرجت مع المندوب ' + cu.name, [x.merchantId]);
    });
    notify(['courier'], 'معك ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' جديدة من المكتب', [cid]);
    notify(['manager'], 'المكتب سلّم ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' للمندوب ' + cu.name);
    db.lastSend = list.map(x => x.id);
    logSaved(list.map(function (o) { return 'orders/' + o.id; }), 'سلّم دفعة ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' للمندوب ' + cu.name + ': ' + list.slice(0, 5).map(code).join('، '));
    render(); return;
  }
  if (t = e.target.closest('[data-approve]')) {
    if (!canApproveEdits()) return;
    const pe = (db.edits || []).find(v => v.id == t.dataset.approve && v.status === 'pending');
    if (!pe) return;
    const x = db.orders.find(v => v.id === pe.orderId);
    if (!x) { alert('الطلب غير موجود.'); return; }
    if (!NEXT[x.state].length) { alert('الطلب ' + code(x) + ' مغلق (' + x.state + ')، ولا يمكن تعديله. ارفض الطلب وأبلغ التاجر بالسبب.'); return; }
    if (!(await uiConfirm('تنفّذ طلب تعديل ' + code(x) + '؟\n' + pe.fields.map(editLine).join('\n')))) return;
    pe.fields.forEach(f => {
      if (f.key === 'cod' || f.key === 'fee') x[f.key] = Number(f.to) || 0;
      else if (f.key === 'desc') x.desc = String(f.to);
      else x.cust[f.key] = String(f.to);
    });
    pe.status = 'approved'; pe.decidedTs = now(); pe.decidedBy = me.name;
    x.hist.push({ ts: now(), by: me.name, text: 'موافقة على تعديل التاجر — ' + pe.fields.map(editLine).join(' | ') });
    logSaved('orders/' + x.id, 'وافق على تعديل التاجر على ' + code(x) + ': ' + pe.fields.map(editLine).join(' | '));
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
    const peCode = code({ num: (db.orders.find(v => v.id === pe.orderId) || {}).num || 0 });
    logAct('رفض تعديل التاجر على ' + peCode + ': ' + rr);
    notify(['merchant'], 'طلب تعديلك على ' + peCode + ' رُفض — ' + rr, [pe.merchantId]);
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
    if (noEditClosedDay()) return;
    const cid = Number(t.dataset.closecustody);
    const list = courierOpen(cid);
    if (!list.length) { alert('لا توجد عهدة مع هذا المندوب.'); return; }
    const cash = cashOf(list);
    const cu = db.users.find(u => u.id === cid) || {};
    const comm = commOf(list, cu);
    const net = cash - comm;
    const takenEl = document.querySelector('[data-taken="' + cid + '"]');
    const taken = takenEl ? takenEl.value === '1' : true;
    const method = methodOf(document.querySelector('[data-cmethod="' + cid + '"]'));
    const inTransit = list.filter(x => x.state === 'قيد التوصيل').length;
    const inReturn = list.filter(x => x.state === 'قيد المرتجع').length;
    let msg = 'تُقفل عهدة ' + userName(cid) + ' عليك؟ ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') +
      ' · تحصيل ' + (method === PAY_METHODS[0] ? 'نقدي' : method) + ' ' + money(cash) + ' · عمولة ' + money(comm) + ' · صافي للشركة ' + money(taken ? net : cash) +
      (taken ? ' (استلم المندوب عمولته)' : ' (العمولة تبقى مستحقة للمندوب)') + '\n\nطريقة الاستلام: ' + method;
    if (inTransit) msg += '\n\nتنبيه: في الطريق الآن ' + cnt(inTransit, 'شحنة واحدة', 'شحنتان', 'شحنات') + '، وتبقى حالتها «قيد التوصيل» حتى تستلم العهدة في المخزن.';
    if (inReturn) msg += '\nتنبيه: مرتجعة في الطريق إلى المخزن ' + cnt(inReturn, 'شحنة واحدة', 'شحنتان', 'شحنات') + '، وتُسجَّل في مخزن المرتجعات عند استلام العهدة.';
    if (!(await uiConfirm(msg))) return;
    const prev = list.map(x => ({ id: x.id, holder: x.holder || 0, comm: x.comm || 0, commTaken: x.commTaken || 0 }));
    claimOrders(list.map(x => x.id),
      cur => (openFor(cid, cur) ? null : 'custody'),
      cur => {
        const p = { holder: me.id, custodyTs: now() };
        // التحصيل صار في يد الشركة بإقفال العهدة، فيُفتح دفع مستحقات التاجر
        if (cur.state === 'تم التسليم') { p.comm = commFor(cu, cur.cod); p.commTaken = taken ? 1 : 0; p.cash = 1; }
        p.hist = (cur.hist || []).concat([{ ts: now(), by: me.name, text: 'عهدة حُوّلت إلى ' + me.name + (p.comm ? ' · عمولة ' + money(p.comm) : '') }]);
        return p;
      }, 'custody', topCustodyNo(), null,
      no => ({ id: uidDoc(), no: no, ts: now(), type: 'close', from: cid, to: me.id, by: me.name, orders: list.length,
        cash: cash, commission: comm, net: taken ? net : cash, taken: taken ? 1 : 0, method: method,
        orderIds: list.map(x => x.id), prev: prev })
    ).then(r => {
      if (!r || !r.ok) {
        alert(r && r.why === 'custody' ? 'عهدة هذه الشحنات أُقفلت من جهاز آخر. عُرضت لك حالتها الحالية كما هي على السيرفر.'
          : 'تعذّر إقفال العهدة الآن (' + ((r && r.why) || 'خطأ') + '). أعد المحاولة.');
        softRefresh();
        return;
      }
    db.custodies = db.custodies || [];
    // بلا شبكة يُبنى السجل محليًا؛ ومع الشبكة كُتب داخل المعاملة أصلاً
    const recId = r.cust ? r.cust.id : uidDoc();
    // بلا شبكة: يُقفل بالرقم التالي المعروف على الجهاز ويُعلَّم مؤقتًا،
    // ويُثبَّت من العدّاد قبل إنشائه على السيرفر (fbSettleCustodyNo)
    if (!r.cust) db.custodies.unshift({ id: recId, no: topCustodyNo() + 1, prov: 1, ts: now(), type: 'close', from: cid, to: me.id, by: me.name, orders: list.length, cash: cash, commission: comm, net: taken ? net : cash, taken: taken ? 1 : 0, method: method, orderIds: list.map(x => x.id), prev: prev });
    if (!taken && comm > 0) {
      db.commLedger = db.commLedger || [];
      db.commLedger.unshift({ id: uidDoc(), ts: now(), courierId: cid, amount: comm, custodyId: recId, settled: 0 });
    }
    logAct('قفل عهدة ' + userName(cid) + ' وحوّلها لـ ' + me.name + ' — تحصيل ' + money(cash) + '، عمولة ' + money(comm) + (taken ? ' خُصمت' : ' مستحقة للمندوب'));
    notify(['manager'], 'عهدة حُوّلت من ' + userName(cid) + ' لـ ' + me.name + ' — ' + cnt(list.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + ' · تحصيل ' + money(cash) + '، عمولة ' + money(comm) + (taken ? ' خُصمت' : ' ستبقى مستحقة'));
    render();
    });
    return;
  }
  if (t = e.target.closest('[data-settlecomm]')) {
    if (!can('comm.pay')) return;
    if (noEditClosedDay()) return;
    const cid = Number(t.dataset.settlecomm);
    const open = (db.commLedger || []).filter(e => e.courierId === cid && !e.settled);
    if (!open.length) return;
    const sum = open.reduce((a, e) => a + (e.amount || 0), 0);
    if (!(await uiConfirm('تصرف عمولة ' + money(sum) + ' لـ ' + userName(cid) + '؟'))) return;
    db.custodies = db.custodies || [];
    const cmMethod = methodOf(document.querySelector('[data-cmethod="' + cid + '"]'));
    const commRec = { id: uidDoc(), ts: now(), type: 'commission', from: cid, to: me.id, by: me.name, orders: 0, cash: sum, commission: sum, net: 0, taken: 1, method: cmMethod };
    open.forEach(e => { e.settled = 1; e.settledTs = now(); e.settledBy = me.name; e.payId = commRec.id; });
    db.custodies.unshift(commRec);
    logAct('صرف عمولة ' + money(sum) + ' لـ ' + userName(cid));
    notify(['manager', 'courier'], 'عمولة صُرفت: ' + money(sum) + ' لـ ' + userName(cid), [cid]);
    render(); return;
  }
  if (t = e.target.closest('[data-receivecustody]')) {
    if (!can('custody.receive')) return;
    if (noEditClosedDay()) return;
    const uid2 = Number(t.dataset.receivecustody);
    const list = db.orders.filter(x => x.holder === uid2);
    if (!list.length) return;
    const cash = cashOf(list);
    if (!(await uiConfirm('تستلم عهدة ' + userName(uid2) + '؟ ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + '، ' + money(cash) + ' تحصيل.'))) return;
    list.forEach(x => {
      x.holder = 0;
      if (x.state === 'تم التسليم' && !x.cash) { x.cash = 1; x.hist.push({ ts: now(), by: me.name, text: 'تم استلام التحصيل ' + money(collOf(x)) + ' من عهدة ' + userName(uid2) }); }
      else if (x.state === 'قيد المرتجع') { x.state = 'مرتجع'; x.hist.push({ ts: now(), by: me.name, text: 'المرتجع وصل المخزن من عهدة ' + userName(uid2) }); }
      else if (x.state === 'قيد التوصيل') { x.state = 'في المخزن'; x.hist.push({ ts: now(), by: me.name, text: 'رجع المخزن من عهدة ' + userName(uid2) }); }
      else x.hist.push({ ts: now(), by: me.name, text: 'خرج من عهدة ' + userName(uid2) });
    });
    db.custodies = db.custodies || [];
    db.custodies.unshift({ id: uidDoc(), ts: now(), type: 'receive', from: uid2, to: me.id, by: me.name, orders: list.length, cash: cash });
    logAct('استلم عهدة ' + userName(uid2) + ' — ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + '، ' + money(cash));
    notify(['manager'], 'عهدة استُلمت من ' + userName(uid2) + ' — ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + '، ' + money(cash));
    render(); return;
  }
  if (t = e.target.closest('[data-savecredit]')) {
    if (!can('users.manage')) return;
    const u = db.users.find(v => v.id == t.dataset.savecredit);
    if (!u) return;
    const el = document.querySelector('[name="credit' + u.id + '"]');
    const v = Math.max(0, Number((el && el.value) || 0) || 0);
    u.credit = v;
    logAct('حد الائتمان لـ ' + u.name + ': ' + money(v));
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
    if (!l || !await uiConfirm('تحذف قائمة ' + l.name + '؟ التجار المرتبطون بها سيبقون بدون قائمة.')) return;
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
    if (s === 'قيد التوصيل' && !x.courierId) { alert('عيّن مندوبًا للشحنة قبل تحويلها إلى «قيد التوصيل».'); return; }
    if (s !== x.state) {
      x.state = s;
      x.hist.push({ ts: now(), by: me.name, text: 'الحالة أصبحت ' + s });
      logSaved('orders/' + x.id, 'غيّر حالة ' + code(x) + ' لـ ' + s);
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
    if (!(await uiConfirm('تحذف آخر حركة في ' + code(x) + '؟\n\n«' + last.text + '»\n\nحالة الطلب نفسها لن تتغير، لكن تاريخ آخر حركة سيتغير.'))) return;
    x.hist.pop(); logSaved('orders/' + x.id, 'حذف حركة من ' + code(x) + ': ' + last.text); render(); return;
  }
  if (t = e.target.closest('[data-lostopen]')) {
    if (!can('orders.state')) return;
    const x = db.orders.find(v => v.id == t.dataset.lostopen);
    if (!x || NEXT[x.state].indexOf('فقدت') < 0) return;
    db.lostFor = x.id; db.orderId = x.id; db.view = 'order'; render(); return;
  }
  if (t = e.target.closest('[data-lostcancel]')) { db.lostFor = 0; render(); return; }
  if (t = e.target.closest('[data-delorder]')) {
    if (me.role !== 'manager') return;
    const x = db.orders.find(v => v.id == t.dataset.delorder);
    if (!x) return;
    if (x.state === 'تم التسليم' || x.paid || x.cash || x.holder) {
      alert('لا يمكن حذف شحنة مسلَّمة أو مدفوعة أو محصَّلة أو في عهدة.\n\nإن كانت مسلَّمة بالخطأ فاستخدم «سجل الحركات المالية» للتراجع عن الدفع والعهدة أولًا، حتى تبقى الحسابات صحيحة.');
      return;
    }
    const hasMoney = false;
    if (!(await uiConfirm('تحذف الطلب ' + code(x) + ' نهائيًا؟' +
      (hasMoney ? '\n\nهذا الطلب به تحصيل ' + money(collOf(x)) + (x.paid ? ' ودُفع للتاجر' : '') +
        ' — إذا حذفته فسيخرج من كل الحسابات والكشوف، ولا يمكن التراجع.' : '')))) return;
    logSaved('orders/' + x.id, 'حذف الطلب ' + code(x) + (hasMoney ? ' — كان به تحصيل ' + money(collOf(x)) : ''));
    db.orders = db.orders.filter(v => v.id != x.id);
    db.view = 'ship'; render(); return;
  }
  if (t = e.target.closest('[data-confirmcash]')) {
    if (!can('cash.confirm')) return;
    const mineList = db.orders.filter(x => Number(x.holder) === Number(me.id) && x.state === 'تم التسليم' && !x.cash);
    if (!mineList.length) { pageNotice('bad', 'لا يوجد تحصيل في عهدتك بانتظار التأكيد.'); return; }
    if (!(await uiConfirm('تأكيد استلام تحصيل ' + cnt(mineList.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' من عهدتك بمبلغ ' + money(cashOf(mineList)) + '؟'))) return;
    claimOrders(mineList.map(x => x.id),
      cur => (cur.state === 'تم التسليم' && Number(cur.holder) === Number(me.id) && !cur.cash ? null : 'state'),
      cur => ({ cash: 1, cashTs: now(), hist: (cur.hist || []).concat([{ ts: now(), by: me.name, text: 'تأكيد استلام التحصيل من العهدة' }]) }),
      null, 0, null, null
    ).then(r => {
      if (!r || !r.ok) { pageNotice('bad', 'تعذّر تأكيد التحصيل الآن. أعد المحاولة.'); return; }
      logAct('أكّد استلام تحصيل ' + cnt(mineList.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' من عهدته بمبلغ ' + money(cashOf(mineList)));
      render();
      pageNotice('ok', 'تم تأكيد استلام التحصيل. صار دفع مستحقات التاجر متاحًا.');
    });
    return;
  }
  if (t = e.target.closest('[data-pay]')) {
    if (!can('payout.pay')) return;
    if (noEditClosedDay()) return;
    const x = db.orders.find(v => v.id == t.dataset.pay);
    if (!x || x.paid || x.state !== 'تم التسليم') return;
    if ((db.settings && db.settings.requireRemit) && !x.cash) return;
    const pm = payMethod();
    const amount = payNet(x);
    claimOrders([x.id], cur => (cur.paid ? 'paid' : (dueOrder(cur) ? null : 'state')),
      cur => ({ paid: 1, hist: (cur.hist || []).concat([{ ts: now(), by: me.name, text: 'تم دفع مستحقات التاجر ' + money(amount) }]) }), 'pay', topPayNo(),
      payMaker(x.merchantId, 'single', [x.id], amount, pm)
    ).then(r => {
      if (!r || !r.ok) {
        alert(r && r.why === 'paid' ? 'هذه الشحنة دُفعت بالفعل من جهاز آخر. عُرضت لك حالتها الحالية كما هي على السيرفر.'
          : 'تعذّر تنفيذ الدفع الآن (' + ((r && r.why) || 'خطأ') + '). أعد المحاولة.');
        softRefresh();
        return;
      }
      if (!r.pay) payRecord(x.merchantId, 'single', [x.id], amount, pm, r.no ? 'P-' + r.no : '');
      logAct('دفع مستحقات التاجر عن ' + code(x) + ' بمبلغ ' + money(amount) + ' (' + pm + ')');
      render();
    });
    return;
  }

  if (t = e.target.closest('[data-revpay]')) {
    const rec = (db.pays || []).find(v => v.id == t.dataset.revpay);
    if (noEditClosedDay()) return;
    if (!rec || rec.reversed || rec.kind === 'rev') return;
    if (!can(rec.kind === 'batch' ? 'payout.batch' : 'payout.pay')) return;
    const orders = db.orders.filter(x => (rec.orders || []).indexOf(x.id) >= 0 && x.paid);
    if (!orders.length) { alert('لا توجد شحنات مدفوعة في هذه الدفعة؛ ربما تراجع عنها أحد من قبل.'); return; }
    const total = orders.reduce((a, x) => a + payNet(x), 0);
    if (!(await uiConfirm('تراجع عن دفع ' + money(total) + ' لـ ' + userName(rec.merchantId) + '؟ ستعود الشحنات مستحقة، ويبقى أثر الدفعة في السجل.'))) return;
    orders.forEach(x => {
      x.paid = 0;
      x.hist.push({ ts: now(), by: me.name, text: 'تراجع عن دفع مستحقات التاجر ' + money(payNet(x)) });
    });
    rec.reversed = 1; rec.revTs = now(); rec.revBy = me.name;
    const revNo = nextPayNo();
    const revPayRow = { id: uidDoc(), no: revNo, ts: now(), by: me.name, byId: me.id, merchantId: rec.merchantId, kind: 'rev', of: rec.id,
      orders: orders.map(x => x.id), count: orders.length, total: total, method: rec.method || PAY_METHODS[0], reversed: 0 };
    db.pays.unshift(revPayRow);
    logSaved('pays/' + revPayRow.id, 'تراجع عن دفع مستحقات ' + userName(rec.merchantId) + ' — ' + money(total) + ' عن ' + cntOb(orders.length, 'شحنة واحدة', 'شحنتين', 'شحنات', 'شحنة'));
    notify(['manager'], 'تراجع عن دفع مستحقات ' + userName(rec.merchantId) + ': ' + money(total));
    render(); return;
  }
  if (t = e.target.closest('[data-revcomm]')) {
    if (!can('comm.pay')) return;
    if (noEditClosedDay()) return;
    const rec = (db.custodies || []).find(v => v.id == t.dataset.revcomm);
    if (!rec || rec.type !== 'commission' || rec.reversed) return;
    const rows = (db.commLedger || []).filter(e => e.payId === rec.id && e.settled && !e.void);
    if (!rows.length) { alert('لا توجد عمولات مرتبطة بهذه الحركة.'); return; }
    const sum = rows.reduce((a, e) => a + (e.amount || 0), 0);
    if (!(await uiConfirm('تراجع عن صرف عمولة ' + money(sum) + ' لـ ' + userName(rec.from) + '؟ ستعود مستحقة له.'))) return;
    rows.forEach(e => { e.void = 1; });
    rec.reversed = 1; rec.revTs = now(); rec.revBy = me.name;
    const revCommRow = { id: uidDoc(), ts: now(), type: 'commission-rev', of: rec.id, from: rec.from, to: me.id, by: me.name, orders: 0, cash: sum, commission: sum, net: 0, taken: 1 };
    db.custodies.unshift(revCommRow);
    logSaved('custodies/' + revCommRow.id, 'تراجع عن صرف عمولة ' + userName(rec.from) + ' — ' + money(sum));
    notify(['manager', 'courier'], 'تراجع عن صرف عمولة ' + userName(rec.from) + ': ' + money(sum), [rec.from]);
    render(); return;
  }
  if (t = e.target.closest('[data-revclose]')) {
    if (!can('custody.close')) return;
    if (noEditClosedDay()) return;
    const rec = (db.custodies || []).find(v => v.id == t.dataset.revclose);
    if (!rec || rec.type !== 'close' || rec.reversed) return;
    const ids = rec.orderIds || [];
    const orders = ids.map(id => db.orders.find(v => v.id === id)).filter(x => x && x.holder === rec.to);
    if (!orders.length) { alert('لا يمكن التراجع: العهدة استُلمت أو تغيّرت شحناتها.'); return; }
    if (orders.length !== ids.length) { alert('لا يمكن التراجع: بعض شحنات هذه العهدة تغيّرت. راجعها أولًا.'); return; }
    if ((db.commLedger || []).some(e => e.custodyId === rec.id && e.settled && !e.void)) {
      alert('عمولة هذه العهدة صُرفت بالفعل. تراجع عن صرف العمولة أولًا ثم تراجع عن الإقفال.'); return;
    }
    if (!(await uiConfirm('تراجع عن إقفال عهدة ' + userName(rec.from) + ' (' + cnt(orders.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + ')؟ ستعود الشحنات في عهدته.'))) return;
    const prev = {};
    (rec.prev || []).forEach(pp => { prev[pp.id] = pp; });
    orders.forEach(x => {
      const pp = prev[x.id];
      x.holder = pp ? pp.holder : rec.from;
      if (pp) { x.comm = pp.comm; x.commTaken = pp.commTaken; }
      x.hist.push({ ts: now(), by: me.name, text: 'تراجع عن إقفال العهدة — عادت إلى ' + userName(rec.from) });
    });
    (db.commLedger || []).forEach(e => { if (e.custodyId === rec.id && !e.settled) e.void = 1; });
    rec.reversed = 1; rec.revTs = now(); rec.revBy = me.name;
    const revCustRow = { id: uidDoc(), ts: now(), type: 'close-rev', of: rec.id, from: rec.to, to: rec.from, by: me.name, orders: orders.length, cash: rec.cash, commission: rec.commission, net: 0, taken: rec.taken || 0 };
    db.custodies.unshift(revCustRow);
    logSaved('custodies/' + revCustRow.id, 'تراجع عن إقفال عهدة ' + userName(rec.from) + ' — ' + cnt(orders.length, 'شحنة واحدة', 'شحنتان', 'شحنات') + '، ' + money(rec.cash));
    notify(['manager'], 'تراجع عن إقفال عهدة ' + userName(rec.from) + ': ' + cnt(orders.length, 'شحنة واحدة', 'شحنتان', 'شحنات'));
    render(); return;
  }
  if (t = e.target.closest('[data-recvret]')) {
    if (!can('returns.handle')) return;
    const x = db.orders.find(v => v.id == t.dataset.recvret);
    if (!x || x.state !== 'قيد المرتجع') return;
    x.state = 'مرتجع';
    const rFee = Math.max(0, Number((db.settings && db.settings.retFee) || 0));
    if (rFee > 0) x.retFee = rFee;
    x.hist.push({ ts: now(), by: me.name, text: 'وصل المرتجع إلى مخزن المرتجعات' + (rFee > 0 ? ' · شحن مرتجع ' + money(rFee) : '') });
    logSaved('orders/' + x.id, 'استلم مرتجع ' + code(x) + ' في المخزن', function () {
      notify(['manager', 'staff', 'merchant'], 'مرتجع ' + code(x) + ' وصل إلى المخزن', [x.merchantId]);
    });
    render(); return;
  }
  if (t = e.target.closest('[data-retassign]')) {
    if (!can('returns.handle')) return;
    const x = db.orders.find(v => v.id == t.dataset.retassign);
    if (!x || x.state !== 'مرتجع' || x.toMerchant || x.retCourier) return;
    const sel = document.querySelector('[data-retpick="' + x.id + '"]');
    const cid = Number(sel && sel.value);
    const cu = db.users.find(u => u.id === cid);
    if (!cu) { alert('اختر المندوب الذي سيوصّل المرتجع إلى التاجر.'); return; }
    if (!(await uiConfirm('تسليم المرتجع ' + code(x) + ' إلى ' + cu.name + ' ليوصّله إلى ' + userName(x.merchantId) + '؟'))) return;
    x.retCourier = cid;
    x.hist.push({ ts: now(), by: me.name, text: 'المرتجع أُسند إلى ' + cu.name + ' لتسليمه للتاجر' });
    logSaved('orders/' + x.id, 'أسند مرتجعًا ' + code(x) + ' إلى ' + cu.name + ' للتسليم للتاجر', function () {
      notify(['manager', 'staff', 'courier', 'merchant'], 'مرتجع ' + code(x) + ' مع ' + cu.name + ' ليوصّله إلى التاجر', [x.merchantId, cid]);
    });
    render(); return;
  }
  if (t = e.target.closest('[data-retcancel]')) {
    if (!can('returns.handle')) return;
    const x = db.orders.find(v => v.id == t.dataset.retcancel);
    if (!x || !x.retCourier || x.toMerchant) return;
    const cu = userName(x.retCourier);
    if (!(await uiConfirm('إلغاء إسناد المرتجع ' + code(x) + ' إلى ' + cu + '؟'))) return;
    x.hist.push({ ts: now(), by: me.name, text: 'أُلغي إسناد المرتجع إلى ' + cu });
    x.retCourier = 0;
    logSaved('orders/' + x.id, 'ألغى إسناد مرتجع ' + code(x) + ' إلى ' + cu);
    render(); return;
  }
  if (t = e.target.closest('[data-rettomerchant]')) {
    if (me.role !== 'courier') return;
    const x = db.orders.find(v => v.id == t.dataset.rettomerchant);
    if (!x || x.retCourier !== me.id || x.toMerchant) return;
    if (!(await uiConfirm('تأكيد تسليم المرتجع ' + code(x) + ' إلى ' + userName(x.merchantId) + '؟'))) return;
    x.toMerchant = 1; x.retCourier = 0;
    x.hist.push({ ts: now(), by: me.name, text: 'المرتجع سُلّم للتاجر' });
    logSaved('orders/' + x.id, 'سلّم مرتجعًا ' + code(x) + ' للتاجر ' + userName(x.merchantId), function () {
      notify(['manager', 'staff', 'merchant'], 'مرتجع ' + code(x) + ' وصل إلى التاجر', [x.merchantId]);
    });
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
  if (t = e.target.closest('[data-pickrestore]')) {
    if (me.role !== 'manager') return;
    const el = document.querySelector('#restoreFile');
    if (el) el.click();
    return;
  }
  if (t = e.target.closest('[data-resetcount]')) {
    if (me.fbRole !== 'owner') return;
    resetCounts().then(rows => { db.resetCount = rows; render(); });
    return;
  }
  if (t = e.target.closest('[data-resetrun]')) {
    if (me.fbRole !== 'owner') return;
    const w = document.querySelector('#resetWord');
    resetRun(w ? w.value : '');
    return;
  }
  if (t = e.target.closest('[data-backup]')) {
    if (me.role !== 'manager') return;
    doBackup(); return;
  }
  if (t = e.target.closest('[data-printaging]')) {
    if (!can('report.view') && !can('money.recon')) return;
    printAging(); return;
  }
  if (t = e.target.closest('[data-printday]')) {
    if (!can('money.recon') && !can('payout.batch')) return;
    printDay(db.dayPick || now().slice(0, 10)); return;
  }
  if (t = e.target.closest('[data-revday]')) {
    if (!can('money.recon')) return;
    const rec = (db.custodies || []).find(v => String(v.id) === String(t.dataset.revday));
    if (!rec || rec.reversed) return;
    if (!(await uiConfirm('تراجع عن إقفال يوم ' + rec.date + '؟\n\nالإقفال يبقى في السجل، ويُسجَّل التراجع كحركة منفصلة، ثم تصبح حركات اليوم ممكنة مرة أخرى.'))) return;
    rec.reversed = 1; rec.revTs = now();
    const revId = uidDoc();
    db.custodies.unshift({ id: revId, ts: now(), type: 'dayclose-rev', date: rec.date, cash: rec.cash, of: rec.id, by: me.name });
    fbAfter('custodies/' + revId, function () {
      logAct('تراجع عن إقفال يوم ' + rec.date);
      notify(['manager'], 'تراجع عن إقفال يوم ' + rec.date);
      render();
    });
    render(); return;
  }
  if (t = e.target.closest('[data-printpay]')) {
    const pr = (db.pays || []).find(v => String(v.id) === String(t.dataset.printpay));
    if (!pr) return;
    if (!(me.role === 'manager' || (me.role === 'merchant' && pr.merchantId === me.id) || can('payout.pay') || can('payout.batch'))) return;
    printPayReceipt(pr.id); return;
  }
  if (t = e.target.closest('[data-printsettle]')) {
    if (!can('payout.batch')) return;
    printSettle(); return;
  }
  if (t = e.target.closest('[data-collectdebt]')) {
    if (!can('payout.batch')) return;
    if (noEditClosedDay()) return;
    const mid = Number(document.querySelector('#collectMerchant') && document.querySelector('#collectMerchant').value);
    const mu = db.users.find(x => x.id === mid);
    if (!mu) return;
    const debtOf = function (id) {
      const due = db.orders.filter(x => x.merchantId === id && dueOrder(x) && !x.paid && (x.state !== 'تم التسليم' || !(db.settings && db.settings.requireRemit) || x.cash))
        .reduce((a, x) => a + payNet(x), 0);
      const got = (db.pays || []).filter(p => p.merchantId === id && (p.kind === 'collect' || p.kind === 'collect-rev'))
        .reduce((a, p) => a + (p.kind === 'collect' ? (Number(p.total) || 0) : -(Number(p.total) || 0)), 0);
      return -(due + got);
    };
    const debt = debtOf(mid);
    const amt = Number((document.querySelector('#collectAmount') || {}).value);
    if (!(amt > 0)) { alert('اكتب المبلغ المحصَّل بالأرقام.'); return; }
    if (amt > debt + 0.004) { alert('المبلغ أكبر من الدين. المتبقي عليه ' + money(Math.max(0, debt)) + '.'); return; }
    const pmC = methodOf(document.querySelector('#collectMethod'));
    if (!(await uiConfirm('تحصيل ' + money(amt) + ' من ' + mu.name + '؟\n\nعليه الآن ' + money(debt) + ' · بعد التحصيل ' + money(debt - amt) + '\nطريقة الاستلام: ' + pmC))) return;
    const rec = payRecord(mid, 'collect', [], amt, pmC);
    rec.count = 0;
    logSaved('pays/' + rec.id, 'حصّل من ' + mu.name + ' ' + money(amt) + ' من دين شحن (' + pmC + ')');
    notify(['merchant'], 'استُلم منك ' + money(amt) + ' من مستحقات الشحن. المتبقي عليك ' + money(Math.max(0, debt - amt)) + '.', [mid]);
    notify(['manager'], 'تحصيل من تاجر: ' + mu.name + ' — ' + money(amt));
    render();
    pageNotice('ok', 'تم تسجيل تحصيل ' + money(amt) + ' من ' + mu.name + '.');
    return;
  }
  if (t = e.target.closest('[data-settlemerchant]')) {
    if (!can('payout.batch')) return;
    if (noEditClosedDay()) return;
    const mid = Number(document.querySelector('#settleMerchant') && document.querySelector('#settleMerchant').value);
    const mu = db.users.find(x => x.id === mid);
    const list = db.orders.filter(x => x.merchantId === mid && dueOrder(x) && !x.paid && (x.state !== 'تم التسليم' || !(db.settings && db.settings.requireRemit) || x.cash));
    if (!mu || !list.length) { alert('لا توجد مستحقات جاهزة للدفع لهذا التاجر.'); return; }
    const total = list.reduce((a, x) => a + payNet(x), 0);
    const pmB = payMethod();
    if (!(await uiConfirm('تدفع لـ ' + mu.name + ' ' + money(total) + ' عن ' + cntOb(list.length, 'طلب واحد', 'طلبين', 'طلبات', 'طلبًا') + '؟\n\nطريقة الدفع: ' + pmB))) return;
    const ids = list.map(x => x.id);
    claimOrders(ids, cur => (cur.paid ? 'paid' : (dueOrder(cur) ? null : 'state')),
      cur => ({ paid: 1, hist: (cur.hist || []).concat([{ ts: now(), by: me.name, text: 'تم دفع مستحقات التاجر ' + money(payNet(cur)) + ' (تسوية)' }]) }), 'pay', topPayNo(),
      payMaker(mid, 'batch', ids, total, pmB)
    ).then(r => {
      if (!r || !r.ok) {
        alert(r && r.why === 'paid' ? 'بعض هذه الشحنات دُفعت بالفعل من جهاز آخر. عُرضت لك حالتها الحالية كما هي على السيرفر.'
          : 'تعذّر تنفيذ التسوية الآن (' + ((r && r.why) || 'خطأ') + '). أعد المحاولة.');
        softRefresh();
        return;
      }
      const payRec = r.pay || payRecord(mid, 'batch', ids, total, pmB, r.no ? 'P-' + r.no : '');
      db.lastSettle = { merchantId: mid, ts: now(), by: me.name, count: list.length, total: total, ids: ids, payId: payRec.id };
      logAct('سوّى حساب ' + mu.name + ': ' + money(total) + ' عن ' + cntOb(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات', 'شحنة') + ' (' + pmB + ')');
      notify(['merchant'], 'دُفع لك ' + money(total) + ' عن ' + cntOb(list.length, 'طلب واحد', 'طلبين', 'طلبات', 'طلبًا'), [mid]);
      notify(['manager'], 'تسوية تاجر: ' + mu.name + ' — ' + money(total));
      render();
    });
    return;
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
    const all = (im.items || []);
    const items = all.filter(x => !x.errs.length);
    if (!items.length) return;
    const badN = all.length - items.length;
    if (badN && !(await uiConfirm('استيراد ' + items.length + ' بوليصة جاهزة؟\n\nسيُتجاهل ' + badN + ' سطر به مشاكل، ويظهر في الملف فقط.'))) return;
    const drafts = items.map(x => ({
      id: uid(), merchantId: x.merchantId,
      cust: { name: x.name, phone: x.phone, phone2: x.phone2 || '', gov: x.gov, area: x.area || '', addr: x.addr },
      desc: x.desc || '',
      cod: x.cod, fee: x.fee, state: 'مرفوع', courierId: 0, branchId: me.branch || 1, moveTo: 0, reason: '', cash: 0, paid: 0, attempts: [],
      y: yearNow(), hist: [{ ts: now(), by: me.name, text: 'رفع بوليصة من ملف استيراد' }]
    }));
    const fin = nums => {
      drafts.forEach((d2, i) => db.orders.push(withMerchant(Object.assign({}, d2, { num: nums[i] }))));
      fbMarkSent('orders', db.orders.slice(-drafts.length));
      const n = drafts.length;
      db.imp = { items: [], bad: 0, done: n, error: '' };
      logAct('استورد ' + n + ' بوليصة من ملف CSV');
      notify(['manager', 'staff'], n + ' بوليصة استُوردت من ملف');
      render();
    };
    if (!FB_ONLINE || !FBX) { fin(numsLocal(drafts.length)); return; }
    fbCreateOrders(drafts).then(fin).catch(err => {
      console.warn('import', (err && (err.code || err.message)) || err);
      db.imp = Object.assign({}, db.imp, { error: 'لم يتم الاستيراد. أعد المحاولة — لم يُحفظ أي طلب ولم يُصرف أي رقم.' });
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
    const collected = done.reduce((a, x) => a + collOf(x), 0);
    const fees = done.reduce((a, x) => a + (x.fee || 0), 0);
    const commTaken = done.filter(x => x.cash && x.commTaken).reduce((a, x) => a + (x.comm || 0), 0);
    const commPaid = (db.custodies || []).filter(c => c.type === 'commission' && String(c.ts || '').slice(0, 10) >= from && String(c.ts || '').slice(0, 10) <= to).reduce((a, c) => a + (c.cash || 0), 0);
    const paidOut = done.filter(x => x.paid).reduce((a, x) => a + payNet(x), 0);
    const withCourier = myOrders().filter(x => x.state === 'تم التسليم' && !x.cash && !x.holder).reduce((a, x) => a + collOf(x), 0);
    const withStaff = myOrders().filter(x => x.holder).reduce((a, x) => a + cashOf([x]), 0);
    const owedCouriers = liveUsers().filter(u => u.role === 'courier').reduce((a, u) => a + courierOwed(u.id), 0);
    const owedMerchants = myOrders().filter(x => dueOrder(x) && !x.paid).reduce((a, x) => a + payNet(x), 0);
    $('#printArea').innerHTML = wbBox('تقرير التحصيل والعهد', [
      ['من', from], ['لـ', to],
      ['بوالص في الفترة', String(period.length)],
      ['تسليمات', String(done.length)],
      ['مرتجعات', String(myOrders().filter(x => (x.state === 'مرتجع' || x.state === 'قيد المرتجع') && returnedIn(x)).length)]
    ], done.map(x => canFee() ? [code(x), x.cust.name, money(collOf(x)), money(x.fee), money(payNet(x))] : [code(x), x.cust.name, money(collOf(x))]),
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
    logAct('نزّل شحناته CSV (' + cnt(mine.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ')');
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
    if (!list.length) { alert('حدّد شحنة واحدة على الأقل.'); return; }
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
    if (!x) { pageNotice('bad', 'الشحنة غير موجودة على الشاشة. حدّث الصفحة.'); return; }
    if (Number(x.courierId) !== Number(me.id)) { pageNotice('bad', 'هذه الشحنة ليست في عهدتك، فلا تُسجَّل عليها محاولة.'); return; }
    if (x.state !== 'قيد التوصيل') { pageNotice('bad', 'الشحنة حالتها «' + x.state + '» ولم تعد قيد التوصيل.'); return; }
    const mx = maxAtt();
    if (attUsed(x) >= mx) { alert('وصلت الحد الأقصى للمحاولات (' + mx + '). يجب إرجاع الشحنة أو التواصل مع المكتب.'); return; }
    const sel = document.querySelector('#attSel') || document.querySelector('[data-attcard="' + x.id + '"]');
    const reason = (sel && sel.value) || attReasons()[0];
    x.attempts = x.attempts || [];
    x.attempts.push({ ts: now(), by: me.name, reason: reason });
    logSaved('orders/' + x.id, 'محاولة تسليم ' + code(x) + ': ' + reason + ' (' + x.attempts.length + ' من ' + mx + ')');
    x.hist.push({ ts: now(), by: me.name, text: 'محاولة تسليم (' + x.attempts.length + ' من ' + mx + '): ' + reason });
    notify(['manager', 'staff'], 'محاولة تسليم ' + code(x) + ' — ' + reason);
    notify(['merchant'], 'محاولة تسليم فاشلة على ' + code(x) + ' — ' + reason, [x.merchantId]);
    if (x.attempts.length >= mx) notify(['manager'], code(x) + ' وصل ' + x.attempts.length + ' محاولات تسليم، يحتاج قرار مرتجع');
    render();
    pageNotice('ok', 'تم تسجيل المحاولة (' + x.attempts.length + ' من ' + mx + ') على ' + code(x) + ': ' + reason + '.');
    return;
  }
  if (t = e.target.closest('[data-deliver]')) {
    if (me.role !== 'courier') return;
    const x = db.orders.find(v => v.id == t.dataset.deliver);
    if (!x) { pageNotice('bad', 'الشحنة غير موجودة على الشاشة. حدّث الصفحة.'); return; }
    if (Number(x.courierId) !== Number(me.id)) { pageNotice('bad', 'هذه الشحنة ليست في عهدتك.'); return; }
    if (x.state !== 'قيد التوصيل') { pageNotice('bad', 'الشحنة حالتها «' + x.state + '» ولم تعد قيد التوصيل.'); return; }
    db.delFor = x.id; render(); return;
  }
  if (t = e.target.closest('[data-delcancel]')) { db.delFor = 0; render(); return; }
  if (t = e.target.closest('[data-return]')) {
    if (me.role !== 'courier') return;
    const x = db.orders.find(v => v.id == t.dataset.return);
    if (!x) return;
    if (Number(x.courierId) !== Number(me.id) || x.state !== 'قيد التوصيل') { pageNotice('bad', 'هذه الشحنة ليست في عهدتك أو لم تعد قيد التوصيل.'); return; }
    const sel = document.querySelector('#retSel') || document.querySelector('[data-retcard="' + x.id + '"]');
    const r = String((sel && sel.value) || retReasons()[0] || '').trim();
    if (!r) { alert('اختر سبب الإرجاع أولًا.'); return; }
    if (!(await uiConfirm('إرجاع الشحنة ' + code(x) + ' بسبب «' + r + '»؟'))) return;
    x.state = 'قيد المرتجع'; x.reason = r; x.hist.push({ ts: now(), by: me.name, text: 'مرتجع: ' + r });
    logSaved('orders/' + x.id, 'أعاد الطلب ' + code(x) + ': ' + r);
    notify(['manager', 'staff', 'merchant'], 'المندوب أعاد الطلب ' + code(x) + ' — ' + r, [x.merchantId]);
    render(); return;
  }
});

onSubmit(async e => {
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
      pageNotice('bad', !Number(me.priceList)
        ? 'حسابك لم تُسند إليه قائمة أسعار بعد، فلا يمكن حساب سعر الشحن. تواصل مع المكتب لتُسند قائمتك.'
        : 'محافظة «' + govIn + '» ليست في قائمة أسعارك. تواصل مع المكتب قبل الحفظ.');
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
      y: yearNow(), hist: [{ ts: now(), by: me.name, text: 'تم رفع البوليصة' }]
    };
    const done = nums => {
      formDrop = true;   // بعد الحفظ يُفتح نموذج فارغ، فلا تُعاد بيانات الشحنة السابقة
      db.orders.push(withMerchant(Object.assign({}, draft, { num: nums[0] })));
      fbMarkSent('orders', [db.orders[db.orders.length - 1]]);
      logAct('رفع بوليصة ' + code(db.orders[db.orders.length - 1]) + ' لـ ' + userName(merchantId) + (canFee() ? ' بمبلغ ' + money(feeOut) : ''));
      notify(['manager', 'staff'], 'بوليصة جديدة من ' + (me.role === 'merchant' ? me.name : userName(merchantId)) +
        (canFee() && listFee && feeOut !== listFee ? ' — سعر شحن مخصص ' + money(feeOut) + ' بدل ' + money(listFee) : ''));
      // يبقى على نموذج البوليصة: الكاتب يُدخل بوليصات متتالية بلا إعادة تحميل ولا فقد مؤشر
      db.view = me.role === 'merchant' ? 'mnew' : 'new';
      render();
      if (!(feeOut > 0) && me.role !== 'merchant') {
        pageNotice('bad', 'تم حفظ الشحنة ' + code(db.orders[db.orders.length - 1]) + ' بسعر شحن صفر: التاجر «' + userName(merchantId) + '» بلا قائمة أسعار مربوطة أو محافظة «' + govIn + '» غير مسعّرة في قائمته. راجع قائمة الأسعار.');
      } else {
        pageNotice('ok', 'تم حفظ الشحنة ' + code(db.orders[db.orders.length - 1]) + '. النموذج جاهز للشحنة التالية.');
      }
      const first = document.querySelector('#f [name="cname"]');
      if (first) setTimeout(function () { try { first.focus(); } catch (e) { } }, 60);
    };
    const btn = e.target.querySelector('button[type="submit"]');
    const old = btn ? btn.textContent : '';
    const fail = msg => {
      if (btn) { btn.disabled = false; btn.textContent = old; }
      const box = document.querySelector('#orderErr');
      if (box) {
        box.innerHTML = '<b>' + msg + '</b> <button type="button" class="mini" data-retryorder="1">أعد المحاولة</button>';
        box.hidden = false;
      } else { alert(msg); }
    };
    if (!FB_ONLINE || !FBX) { done(numsLocal(1)); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; }
    // تشخيص: كل إرسال يُطبع برقمه، ونتيجته، حتى يُعرف الإرسال الذي لم يُنتج طلبًا
    try { console.info('إنشاء بوليصة: بدأ ' + draft.id + ' · merchantId=' + merchantId + ' · من ' + (me && me.name)); } catch (e2) { }
    // الوعد يُعاد إلى الحارس، فيبقى الزر مُغلقًا حتى تُحسم العملية نفسها
    return fbCreateOrders([draft]).then(nums => {
      try { console.info('إنشاء بوليصة: نجح ' + draft.id + ' · أرقام=' + JSON.stringify(nums)); } catch (e2) { }
      done(nums);
    })
      .catch(err => {
        console.warn('create order', (err && (err.code || err.message)) || err);
        // رفض الخادم ليس عطل اتصال: إعادة المحاولة وحدها لا تحلّه، فنقولها صريحة
        const why = String((err && (err.code || err.message)) || '');
        const msg = why.indexOf('permission') >= 0 || why.indexOf('PERMISSION') >= 0
          ? 'رفض الخادم حفظ الشحنة. راجع بياناتها (المبلغ المطلوب والمحافظة) ثم أعد المحاولة، وإن تكرّر الرفض فأبلغ المكتب.'
          : 'لم يُحفظ الطلب. توقف الاتصال أو الخدمة. بياناتك في النموذج، اضغط «أعد المحاولة».';
        fail(msg);
        pageNotice('bad', msg, {
          retry: function () { const b = document.querySelector('#orderErr [data-retryorder]'); if (b) b.click(); }
        });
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
      // الشحنة نفسها لا تُمسّ: التاجر لا يكتبها بعد «مرفوع»، فالسجل يُكتب في طلب التعديل وحده
      db.edits.unshift({ id: uidDoc(), ts: now(), orderId: x.id, merchantId: me.id, by: me.name, byId: me.id, status: 'pending', fields: fields, note: ch.join(' | ') });
      logAct('طلب تعديل على ' + code(x) + ' من ' + me.name + ': ' + ch.join(' | '));
      notify(['manager', 'staff'], 'طلب تعديل من ' + me.name + ' على ' + code(x) + ' — بانتظار الموافقة');
      pageNotice('ok', 'تم إرسال طلب التعديل على ' + code(x) + '. بانتظار موافقة الشركة.');
      db.edit = 0; db.view = 'mdash'; render();
      alert('أُرسل طلبك إلى الشركة وهو بانتظار الموافقة. يبقى الطلب كما هو حتى تتم الموافقة.');
      return;
    }
    // شحنة «مرفوع»: التاجر يعدّلها كلها مباشرة، بما فيها المبلغ (القواعد v15)،
    // ولا يرى القيمة الجديدة إلا بعد تأكيد الخادم
    if (me.role === 'merchant' && x.state === 'مرفوع') {
      return fbSaveOrderEdit(x, fields, 'عدّل بيانات الشحنة — ' + ch.join(' | ')).then(function (next) {
        logAct('عدّل بيانات ' + code(next) + ': ' + ch.join(' | '));
        notify(['manager', 'staff'], 'تعديل على ' + code(next) + ' بواسطة ' + me.name);
        db.edit = 0; render();
        pageNotice('ok', 'تم حفظ تعديل بيانات ' + code(next) + '.');
      }).catch(function (err) {
        console.warn('merchant edit', (err && (err.code || err.message)) || err);
        pageNotice('bad', 'لم يُحفظ التعديل. بياناتك في النموذج، اضغط «أعد المحاولة».');
      });
    }
    const codOnly = fields.filter(function (fd) { return fd.key === 'cod'; });
    const direct = fields.filter(function (fd) { return fd.key !== 'cod'; });
    if (me.role === 'merchant' && codOnly.length) {
      if (pendingEdit(x.id)) {
        pageNotice('bad', 'يوجد طلب تعديل على ' + code(x) + ' بانتظار الموافقة بالفعل.');
        db.edit = 0; render(); return;
      }
      db.edits = db.edits || [];
      db.edits.unshift({ id: uidDoc(), ts: now(), orderId: x.id, merchantId: me.id, by: me.name, byId: me.id, status: 'pending', fields: codOnly, note: codOnly.map(function (fd) { return fd.label + ': ' + money(fd.from) + ' ← ' + money(fd.to); }).join(' | ') });
      logAct('طلب تعديل المبلغ على ' + code(x) + ' من ' + me.name + ': ' + codOnly.map(function (fd) { return money(fd.from) + ' ← ' + money(fd.to); }).join(' | '));
      notify(['manager', 'staff'], 'طلب تعديل المبلغ من ' + me.name + ' على ' + code(x) + ' — بانتظار الموافقة');
    }
    direct.forEach(function (fd) {
      if (fd.key === 'fee') x.fee = Number(fd.to) || 0;
      else if (fd.key === 'desc') x.desc = String(fd.to);
      else x.cust[fd.key] = String(fd.to);
    });
    // التاجر يملك cust وdesc وfee فقط؛ سجل الحركة يكتبه المكتب في سجله، لا في مستند الشحنة
    if (me.role !== 'merchant') x.hist.push({ ts: now(), by: me.name, text: 'تعديل بيانات — ' + ch.join(' | ') });
    if (direct.length) {
      logAct('عدّل بيانات ' + code(x) + ': ' + direct.map(function (fd) { return fd.label + ': ' + (fd.from || '—') + ' ← ' + (fd.to || '—'); }).join(' | '));
      notify(['manager', 'staff'], 'تعديل على ' + code(x) + ' بواسطة ' + me.name);
    }
    db.edit = 0; render();
    if (me.role === 'merchant' && codOnly.length) {
      pageNotice('ok', direct.length
        ? 'تم حفظ تعديل البيانات. وتغيير المبلغ أُرسل للشركة للموافقة، ولا يُطبَّق قبل موافقتها.'
        : 'تم إرسال تغيير المبلغ للشركة للموافقة. المبلغ الحالي ' + money(x.cod) + ' حتى تُوافق.');
    } else if (direct.length) {
      pageNotice('ok', 'تم حفظ تعديل بيانات ' + code(x) + '.');
    }
    return;
  }
  if (/^lost[0-9]+$/.test(e.target.id)) {
    e.preventDefault();
    if (!can('orders.state')) return;
    if (noEditClosedDay()) return;
    const f = new FormData(e.target);
    const x = db.orders.find(v => v.id === Number(f.get('oid')));
    if (!x || NEXT[x.state].indexOf('فقدت') < 0) return;
    const reason = String(f.get('lreason') || '').trim();
    if (!reason) { alert('اكتب سبب الفقد.'); return; }
    const amount = Math.max(0, Number(f.get('lamount')) || 0);
    if (!(await uiConfirm('تسجيل الشحنة ' + code(x) + ' مفقودة؟' + (amount > 0 ? '\n\nتعويض التاجر: ' + money(amount) : '\n\nبدون تعويض للتاجر.')))) return;
    x.state = 'فقدت';
    x.lost = { ts: now(), by: me.name, reason: reason, amount: amount, paid: 0 };
    x.hist.push({ ts: now(), by: me.name, text: 'فقدت: ' + reason + (amount > 0 ? ' · تعويض التاجر ' + money(amount) : '') });
    logSaved('orders/' + x.id, 'سجّل فقد الشحنة ' + code(x) + ': ' + reason + (amount > 0 ? ' — تعويض ' + money(amount) : ''));
    notify(['manager', 'staff', 'merchant'], 'الشحنة ' + code(x) + ' سُجّلت مفقودة: ' + reason + (amount > 0 ? ' — تعويض ' + money(amount) : ''), [x.merchantId]);
    db.lostFor = 0; render(); return;
  }
  if (/^rcv[0-9]+$/.test(e.target.id)) {
    e.preventDefault();
    if (!can('orders.state')) return;
    const f = new FormData(e.target);
    const b = Number(f.get('rbranch'));
    const list = db.orders.filter(x => x.moveTo === b);
    if (!list.length) return;
    const got = Number(f.get('rcount'));
    if (isNaN(got) || got < 0 || got > list.length) { alert('اكتب عددًا بين 0 و' + list.length + '.'); return; }
    const note = String(f.get('rnote') || '').trim();
    const missing = list.length - got;
    if (missing > 0 && !note) { alert('اكتب ملاحظة توضح سبب نقص ' + cnt(missing, 'شحنة واحدة', 'شحنتين', 'شحنات') + '.'); return; }
    if (!(await uiConfirm('تأكيد استلام ' + got + ' من ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + ' في فرع ' + brName(b) + '؟' +
      (missing > 0 ? '\n\nناقص ' + cnt(missing, 'شحنة واحدة', 'شحنتان', 'شحنات') + ' تبقى «في الطريق» حتى تصل.' : '')))) return;
    const arrived = list.slice(0, got), left = list.slice(got);
    arrived.forEach(x => {
      x.branchId = b; x.moveTo = 0;
      x.hist.push({ ts: now(), by: me.name, text: 'الفرع استلم الشحنة (دفعة)' });
    });
    db.custodies = db.custodies || [];
    db.custodies.unshift({ id: uidDoc(), ts: now(), type: 'transfer', to: b, by: me.name, orders: got, sent: list.length,
      missing: missing, cash: arrived.reduce((a, x) => a + (Number(x.cod) || 0), 0),
      missingIds: left.map(x => x.id), note: note });
    logAct('استلم فرع ' + brName(b) + ': ' + got + ' من ' + cnt(list.length, 'شحنة واحدة', 'شحنتين', 'شحنات') + (missing > 0 ? ' — ناقص ' + cnt(missing, 'شحنة واحدة', 'شحنتان', 'شحنات') : ''));
    if (missing > 0) notify(['manager'], 'تحويل لفرع ' + brName(b) + ': وصل ' + got + ' من ' + list.length + ' — ' + note);
    render(); return;
  }
  if (e.target.id === 'dcf') {
    e.preventDefault();
    if (!can('money.recon') && !can('payout.batch')) return;
    const f = new FormData(e.target);
    const date = String(f.get('ddate') || '').slice(0, 10) || now().slice(0, 10);
    if (closedDay(date)) { alert('اليوم ' + date + ' مُغلق بالفعل.'); return; }
    const was = dayCloseAny(date);
    if (was) {
      alert('اليوم ' + date + ' أُقفل ثم تُرجع عن إقفاله' + (was.revTs ? ' في ' + was.revTs : '') + '.\n\nسجل الإقفال باقٍ في السجل، فإقفال اليوم مرة أخرى لا يصل إلى الخادم. سجّل الفرق في ملاحظة، أو يطلب من المالك حذف سجل الإقفال المتراجع ثم يُقفل اليوم.');
      return;
    }
    const counted = Number(f.get('dcount'));
    if (isNaN(counted) || counted < 0) { alert('اكتب النقدية المعدودة بالأرقام.'); return; }
    const d = dayStats(date);
    const diff = counted - d.expected;
    const note = String(f.get('dnote') || '').trim();
    // فرق غير صفري: تأكيد صريح منفصل قبل تسجيله في دفاتر الشركة
    if (diff !== 0) {
      if (!(await uiConfirm('الفرق ليس صفرًا: المعدود ' + money(counted) + ' والمتوقع ' + money(d.expected) + '، أي ' + money(diff) + '.\n\nسيُسجَّل هذا الفرق في دفاتر الشركة كما هو. هل تؤكد الإقفال بهذا الفرق؟'))) return;
    }
    if (!(await uiConfirm('إقفال يوم ' + date + '؟\n\nالمتوقع في الدرج ' + money(d.expected) + ' · المعدود ' + money(counted) +
      ' · الفرق ' + money(diff) + '\n\nبعد الإقفال لا تتغير مبالغ هذا اليوم، وأي حركة مالية عليه تُرفض.'))) return;
    db.custodies = db.custodies || [];
    // معرّف إقفال اليوم ثابت لليوم: محاولة إقفال ثانية لنفس اليوم لا تُنشئ سجلًا ثانيًا
    db.custodies.unshift({ id: 'dc-' + date, ts: now(), type: 'dayclose', date: date, cash: counted, expected: d.expected,
      diff: diff, received: d.received, paid: d.paidM, paidCash: d.paidCash, commission: d.comm, orders: d.delivered, methodTotals: d.bm,
      note: note, by: me.name });
    fbAfter('custodies/dc-' + date, function () {
      logAct('أقفل يوم ' + date + ' — معدود ' + money(counted) + '، متوقع ' + money(d.expected) + '، فرق ' + money(diff));
      notify(['manager'], 'إقفال يوم ' + date + ' — فرق ' + money(diff));
      render();
      pageNotice('ok', 'تم إقفال يوم ' + date + '.');
    });
    render(); return;
  }
  if (/^dlv[0-9]+$/.test(e.target.id)) {
    e.preventDefault();
    if (me.role !== 'courier') return;
    if (noEditClosedDay()) return;
    const f = new FormData(e.target);
    const x = db.orders.find(v => v.id === Number(f.get('oid')));
    if (!x) return;
    if (Number(x.courierId) !== Number(me.id) || x.state !== 'قيد التوصيل') { pageNotice('bad', 'هذه الشحنة ليست في عهدتك أو لم تعد قيد التوصيل.'); return; }
    const amt = Number(f.get('damt'));
    if (isNaN(amt) || amt < 0) { alert('اكتب المبلغ المحصَّل بالأرقام.'); return; }
    if (amt > (x.cod || 0)) { alert('المبلغ المحصَّل أكبر من المطلوب (' + money(x.cod) + '). راجع المبلغ قبل التأكيد.'); return; }
    const note = String(f.get('dnote') || '').trim();
    const short = (x.cod || 0) - amt;
    if (short > 0 && !note) { alert('اكتب سبب نقص التحصيل (' + money(short) + ').'); return; }
    if (!(await uiConfirm(short > 0
      ? 'تسجيل التسليم ' + code(x) + ' بمبلغ ' + money(amt) + ' من ' + money(x.cod) + '؟\n\nنقص التحصيل ' + money(short) + ' يظهر على الشحنة وعلى كشف التاجر.'
      : 'تأكيد التسليم: ' + code(x) + ' — ' + x.cust.name + '\n\nاستلمت من العميل ' + money(amt) + '؟'))) return;
    x.state = 'تم التسليم'; x.collected = amt;
    if (short > 0) x.shortNote = note;
    x.hist.push({ ts: now(), by: me.name, text: 'تم التسليم والتحصيل ' + money(amt) + (short > 0 ? ' — نقص ' + money(short) + ': ' + note : '') });
    const lim = courierLimit(me);
    const heldNow = db.orders.filter(v => v.courierId === me.id && v.state === 'تم التسليم' && !v.cash).reduce((a, v) => a + collOf(v), 0);
    if (lim && heldNow > lim) notify(['manager'], 'المندوب ' + me.name + ' معه ' + money(heldNow) + '، فوق حده الأقصى');
    logAct('سلّم ' + code(x) + ' وحصّل ' + money(amt) + (short > 0 ? ' (نقص ' + money(short) + ')' : ''));
    notify(['manager', 'staff', 'merchant'], 'المندوب سلّم الشحنة ' + code(x) + (short > 0 ? ' بمبلغ ' + money(amt) + ' — نقص ' + money(short) : ''), [x.merchantId]);
    db.delFor = 0; render(); return;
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
    const userErr = function (msg) {
      const box = document.getElementById('userErr');
      if (box) { box.textContent = msg; box.hidden = false; }
      pageNotice('bad', msg);
    };
    if (!can('users.add')) { userErr('لا تملك صلاحية إضافة مستخدم.'); return; }
    if (!String(new FormData(e.target).get('uname') || '').trim()) { userErr('اكتب اسم المستخدم أولًا.'); return; }
    const f = new FormData(e.target);
    const name = String(f.get('uname') || '').trim();
    const role = String(f.get('urole') || 'staff');
    if (!name) return;
    const appRole = FB_ONLINE ? (FB_APP_ROLE[role] || 'staff') : role;
    if (!mayAddRole(appRole)) { userErr('لا تملك صلاحية إنشاء حساب بدور ' + (ROLE[appRole] || role) + '.'); return; }
    const reqPerms = [];
    f.forEach((v, k) => { if (k.indexOf('perm:') === 0 && v) reqPerms.push(k.slice(5)); });
    if (me.role !== 'manager') {
      const extra = reqPerms.filter(k => grantablePerms().indexOf(k) < 0);
      if (extra.length) { userErr('لا يمكنك منح صلاحية لا تملكها: ' + extra.map(permLabel).join('، ')); return; }
    }
    if (FB_ONLINE) {
      const emailIn = String(f.get('uemail') || '').trim();
      const phoneIn = String(f.get('uphone') || '').trim();
      const userIn = String(f.get('uusername') || '').trim().toLowerCase();
      const pass = String(f.get('upass') || '');
      if (!FB_ROLE_LABEL[role]) return;
      if (phoneIn && !phoneOk(phoneIn)) { userErr('رقم الهاتف غير صحيح: ' + PHONE_MSG); return; }
      if (pass.length < 6) { userErr('كلمة المرور مطلوبة، ولا تقل عن ٦ أحرف.'); return; }
      if (!emailIn && !phoneIn && !userIn) { userErr('اكتب بريدًا إلكترونيًا أو رقم هاتف أو اسم مستخدم، فبها يتم الدخول.'); return; }
      const pKey = phoneIn ? normIdent(phoneIn) : '';
      const uKey = userIn || '';
      const dupe = db.users.some(u => (pKey && u.phone && normPhone(u.phone) === normPhone(pKey)) || (uKey && String(u.username || '').toLowerCase() === uKey));
      if (dupe) { userErr(pKey && db.users.some(u => u.phone && normPhone(u.phone) === normPhone(pKey)) ? 'رقم الهاتف مستخدم بالفعل لحساب آخر.' : 'اسم المستخدم مستخدم بالفعل.'); return; }
      // بلا تحديد يدوي: صلاحيات الدور من نفس خريطة الفحص، فلا يعمل الموظف الجديد بلا شاشات
      const perms = reqPerms.length ? reqPerms.slice() : (FB_PERMS[role] || []).slice();
      const priceIn = Number(f.get('uprice')) || 0;
      if (role === 'merchant' && !(db.priceLists || []).length) { userErr('لا توجد قائمة أسعار بعد. أضف قائمة من «قوائم الأسعار» ثم أنشئ حساب التاجر.'); return; }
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
          id: newId, name: name, email: authEmail, emailInternal: !emailIn, mustChange: true,
          phone: phoneIn, username: userIn, pass: pass, fbRole: role,
          on: !!f.get('uon'), branch: Number(f.get('ubranch')) || 1, perms: perms, createdBy: me.id,
          priceList: role === 'merchant' ? (priceIn || Number(((db.priceLists || [])[0] || {}).id) || 0) : undefined
        }).then(newUid => {
          const u = {
            id: newId, uid: newUid, name: name, email: authEmail, emailInternal: !emailIn,
            phone: phoneIn, username: userIn, user: userIn || authEmail, pass: '', mustChange: true,
            role: FB_APP_ROLE[role] || 'staff', fbRole: role, branch: Number(f.get('ubranch')) || 1,
            on: !!f.get('uon'), perms: perms, addRoles: [], createdBy: me.id
          };
          if (role === 'merchant') { u.priceList = Number(priceIn) || 0; u.terms = ''; if (!perms.length) u.perms = MPERMS_DEFAULT.slice(); }
          if (role === 'sales') u.comm = { mode: 'percent', value: 0 };
          db.users = db.users.filter(x => x.id !== newId);
          db.users.push(u);
          FBX.uids = (FBX.uids || []).concat([String(u.id)]);
          // المستند كُتب فعلًا في الإنشاء: لا يُعاد إرساله كتعديل فيُرفض ويقلق المدير
          try { fbMarkSent('users', [u]); fbMarkSent('directory', [Object.assign({ id: u.id, name: u.name, role: u.fbRole, uid: u.uid }, u.fbRole === 'merchant' ? { phone: u.phone || '', gov: u.gov || '', addr: u.addr || '' } : {})]); } catch (e3) { }
          logAct('أضاف مستخدم ' + name + ' (' + FB_ROLE_LABEL[role] + ')' + (perms.length ? ' بصلاحيات: ' + perms.length : ''));
          notify(['manager'], 'مستخدم جديد: ' + name + ' — ' + FB_ROLE_LABEL[role]);
          const pwUsed = String((document.querySelector('[name="upass"]') || {}).value || '');
          db.newPass = randPass();
          pageNotice('ok', 'تم حفظ المستخدم ' + name + '. كلمة مروره الأولى (تُعرض مرة واحدة، ويلزمه تغييرها عند أول دخول): ' + pwUsed, { copy: pwUsed });
          render();
        });
      }).catch(err => { reset(); userErr(fbUserErr(err)); });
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
    else u.perms = (FB_PERMS[role] || FB_PERMS.warehouse).slice();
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
      .then(() => {
        const mu = db.users.find(x => x.uid === cu.uid);
        if (mu) mu.mustChange = false;
        me.mustChange = false;
        // كتابة الحقل وحده على الخادم: القواعد تسمح لصاحبه برفعه عن نفسه فقط
        try { FBX.db.collection('users').doc(cu.uid).update({ mustChange: false }); } catch (e) { }
        alert('تم تغيير كلمة المرور.');
        e.target.reset();
      })
      .catch(err => {
        const c = (err && err.code) || '';
        if (c === 'auth/wrong-password' || c === 'auth/invalid-credential') alert('كلمة المرور الحالية غير صحيحة.');
        else if (c === 'auth/weak-password') alert('كلمة المرور الجديدة ضعيفة، يجب ألا تقل عن ٦ أحرف.');
        else if (c === 'auth/requires-recent-login') alert('سجّل الخروج ثم الدخول من جديد، وبعدها غيّر كلمة المرور.');
        else alert(fbErrMsg(err));
      });
    return;
  }
  if (e.target.id === 'emf') {
    e.preventDefault();
    if (!FB_ONLINE || !FBX || !FBX.auth || !FBX.auth.currentUser) { alert('تعديل بريد الدخول متاح في النسخة المتصلة فقط.'); return; }
    if (!iAmOwner()) { alert('تعديل بريد الدخول متاح للمالك على حسابه.'); return; }
    const f = new FormData(e.target);
    const v = String(f.get('newemail') || '').trim().toLowerCase();
    if (!v || v.indexOf('@') < 1) { alert('اكتب بريدًا إلكترونيًا صحيحًا.'); return; }
    const mu = db.users.find(x => x.id === me.id);
    if (!mu) return;
    const old = String(mu.email || '').toLowerCase();
    if (v === old) { db.myEmailFor = 0; render(); return; }
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; }
    const curAuth = String((FBX.auth.currentUser && FBX.auth.currentUser.email) || '');
    // بريد الدخول في Firebase يتغيّر برابط تأكيد يُرسل إلى العنوان الجديد (تغيير فوري غير مسموح في المشروع)
    const authStep = (v === curAuth) ? Promise.resolve(false) : FBX.auth.currentUser.verifyBeforeUpdateEmail(v).then(function () { return true; });
    authStep.then(function (sent) {
      mu.email = v; mu.emailInternal = false;
      me.email = v;
      // معرّفات الدخول (الهاتف واسم المستخدم) تُوجَّه إلى البريد الجديد، فلا يتعطّل الدخول بها
      const keys = [];
      if (mu.phone) keys.push(normIdent(mu.phone));
      if (mu.username) keys.push(normIdent(mu.username));
      return Promise.all(keys.map(function (k) {
        return FBX.db.collection('identifiers').doc(k).set({ email: v, id: mu.id }, { merge: true }).catch(function () { });
      })).then(function () { return sent; });
    }).then(function (sent) {
      logAct('حفظ بريد دخوله: ' + v + (sent ? ' (بانتظار تأكيد الرابط)' : ''));
      db.myEmailFor = 0; save(); render();
      pageNotice('ok', sent
        ? 'حُفظ بريد الدخول. أرسلنا رابط تأكيد إلى ' + v + ' — افتحه ليصبح بريد الدخول الفعلي، وإلى ذلك الحين ادخل ببريدك الحالي.'
        : 'حُفظ بريد الدخول: ' + v + '.');
    }).catch(function (err) {
      if (btn) { btn.disabled = false; btn.textContent = 'حفظ بريد الدخول'; }
      const c = (err && err.code) || '';
      pageNotice('bad', c === 'auth/requires-recent-login'
        ? 'لتغيير بريد الدخول يجب تأكيد هويتك أولًا: اخرج ثم ادخل بكلمة المرور، وبعدها أعد المحاولة.'
        : (c === 'auth/email-already-in-use' ? 'هذا البريد مستخدم في حساب آخر.' : 'تعذّر تغيير بريد الدخول الآن. أعد المحاولة.'));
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
    // الحساب يُنشأ كاملًا (دخول + دور + دليل): الإنشاء المحلي وحده كان يحفظ الدور «موظف مخزن»
    // على الخادم، فيأخذ التاجر صلاحيات المكتب ولا يستطيع الدخول أصلًا
    // بلا قائمة أسعار لا يستطيع التاجر رفع شحنة واحدة، فلا يُنشأ حساب معطّل
    const plM = Number(f.get('mlist')) || 0;
    if (!plM) { alert('اختر قائمة أسعار للتاجر. بلا قائمة لا يستطيع رفع أي شحنة.'); return; }
    const id = uid();
    const authEmail = 'u' + id + '@meteors-express.internal';
    const permsM = MPERMS_DEFAULT.slice();
    const pwM = randPass();
    fbCreateUser({ id: id, name: nm, email: authEmail, emailInternal: true, phone: mph, username: 'merchant' + id,
      pass: pwM, mustChange: true, fbRole: 'merchant', on: true, branch: 1, perms: permsM, createdBy: me.id,
      priceList: plM, gov: String(f.get('mgov') || ''), addr: String(f.get('maddr') || '')
    }).then(function (newUid) {
      const u = { id: id, uid: newUid, name: nm, email: authEmail, emailInternal: true, phone: mph,
        username: 'merchant' + id, user: 'merchant' + id, pass: '', role: 'merchant', fbRole: 'merchant',
        branch: 1, on: true, perms: permsM, addRoles: [], createdBy: me.id, mustChange: true,
        priceList: plM, terms: '', gov: String(f.get('mgov') || ''), addr: String(f.get('maddr') || '') };
      db.users = db.users.filter(x => x.id !== id);
      db.users.push(u);
      FBX.uids = (FBX.uids || []).concat([String(u.id)]);
      try {
        fbMarkSent('users', [u]);
        fbMarkSent('directory', [Object.assign({ id: u.id, name: u.name, role: u.fbRole, uid: u.uid },
          { phone: u.phone || '', gov: u.gov || '', addr: u.addr || '' })]);
      } catch (e3) { }
      logAct('أضاف تاجر ' + nm);
      pageNotice('ok', 'تم حفظ التاجر ' + nm + '. كلمة مروره الأولى (تُعرض مرة واحدة، ويلزمه تغييرها عند أول دخول): ' + pwM, { copy: pwM });
      render();
    }).catch(function (err) { alert(fbUserErr(err)); });
    return;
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
    const authEmail = 'u' + id + '@meteors-express.internal';
    const brC = Number(f.get('cbranch')) || 1;
    const pwC = randPass();
    fbCreateUser({ id: id, name: nm, email: authEmail, emailInternal: true, phone: cph, username: 'courier' + id,
      pass: pwC, mustChange: true, fbRole: 'courier', on: true, branch: brC, perms: [], createdBy: me.id
    }).then(function (newUid) {
      const u = { id: id, uid: newUid, name: nm, email: authEmail, emailInternal: true, phone: cph,
        username: 'courier' + id, user: 'courier' + id, pass: '', role: 'courier', fbRole: 'courier',
        branch: brC, on: true, perms: [], addRoles: [], createdBy: me.id, mustChange: true,
        cashMin: 0, cashMax: (db.settings && db.settings.cashLimit) || 0 };
      db.users = db.users.filter(x => x.id !== id);
      db.users.push(u);
      FBX.uids = (FBX.uids || []).concat([String(u.id)]);
      try { fbMarkSent('users', [u]); fbMarkSent('directory', [Object.assign({ id: u.id, name: u.name, role: u.fbRole, uid: u.uid })]); } catch (e3) { }
      logAct('أضاف مندوب ' + nm);
      pageNotice('ok', 'تم حفظ المندوب ' + nm + '. كلمة مروره الأولى (تُعرض مرة واحدة، ويلزمه تغييرها عند أول دخول): ' + pwC, { copy: pwC });
      render();
    }).catch(function (err) { alert(fbUserErr(err)); });
    return;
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
    // ما لا تعرضه الشاشة لهذا الدور لا يُسقط عند الحفظ (كان حفظ الصلاحيات يمحو صلاحيات قائمة)
    const shownKeys = plist.map(function (p) { return p[0]; });
    const untouched = (permsOf(u) || []).filter(function (k) { return shownKeys.indexOf(k) < 0; });
    u.perms = u.role === 'manager' ? picked.filter(function (k) { return k === 'fee.view'; }) : untouched.concat(picked);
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
  if (e.target.id === 'scanForm') {
    e.preventDefault();
    const f = new FormData(e.target);
    openByCode(String(f.get('scode') || ''));
    return;
  }
  if (e.target.id === 'lockForm') {
    e.preventDefault();
    const f = new FormData(e.target);
    const pass = String(f.get('lpass') || '');
    tryUnlock(pass).then(function (r) {
      if (r && r.ok) { unlockNow(); render(); return; }
      const er = document.getElementById('lockErr');
      const why = (r && r.why) || 'failed';
      if (er) er.textContent = why === 'bad-pass' ? 'كلمة المرور غير صحيحة.'
        : why === 'no-email' ? 'تعذّر التحقق من حساب الدخول لهذا المستخدم، فلا يمكن فتح القفل بكلمة المرور. استخدم «دخول بحساب آخر».'
          : why === 'too-many' ? 'محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.'
            : 'تعذّر فتح القفل الآن. أعد المحاولة، أو استخدم «دخول بحساب آخر».';
    });
    return;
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
    db.settings.retFee = Math.max(0, Number(f.get('retFee')) || 0);
    const lk = Number(f.get('lockMin'));
    db.settings.lockMin = isNaN(lk) ? 15 : Math.max(0, lk);
    db.settings.requireRemit = f.get('requireRemit') ? 1 : 0;
    db.settings.branchScope = f.get('branchScope') ? 1 : 0;
    logAct('حفظ إعدادات النظام (محاولات: ' + before + ' ← ' + db.settings.maxAttempts + ')');
    paintBrands(); render(); resetLock(); return;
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
    const mid = Number(me.id);
    if (!mid) { alert('تعذّر تحديد رقم حسابك. أعد تحميل الصفحة ثم أعد المحاولة.'); return; }
    db.pickups.unshift({ id: uidDoc(), merchantId: mid, note: String(f.get('note') || ''), ts: now(), status: 'new', courierId: 0 });
    db.lastPickup = db.pickups[0].ts;
    try {
      const row = db.pickups[0];
      console.info('طلب استلام: merchantId=' + row.merchantId + ' (' + typeof row.merchantId + ') · me.id=' + me.id + ' (' + typeof me.id + ') · أنا=' + me.name + ' · الحقول=' + JSON.stringify(row));
    } catch (e2) { }
    notify(['manager', 'staff'], 'طلب استلام من ' + me.name);
    render();
    pageNotice('ok', 'تم إرسال طلب الاستلام. سيصلك مندوب.');
    return;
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
// زر قفل يدوي في الشريط العلوي، وإعادة تشغيل مؤقت الخمول مع كل حركة
(function () {
  const ob = document.getElementById('outBtn');
  if (ob && !document.getElementById('lockBtn')) {
    const b = document.createElement('button');
    b.id = 'lockBtn';
    b.className = 'icobtn';
    b.title = 'قفل الشاشة';
    b.textContent = 'قفل';
    b.addEventListener('click', function () { lockNow(); });
    ob.parentNode.insertBefore(b, ob);
  }
  let last = 0;
  const bump = function () {
    const t = Date.now();
    if (t - last < 5000) return;
    last = t;
    if (!isLocked) resetLock();
  };
  ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) {
    document.addEventListener(ev, bump, true);
  });
})();
async function signOutNow() {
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
}
$('#outBtn').addEventListener('click', () => { signOutNow(); });

// ===== الإنشاء يُقفل حتى تُحسم عمليته: إقرار أو رفض أو مهلة معلنة =====
// لا مؤقت قصير يفتح الزر والعملية ما زالت في الطريق: الزر مربوط بوعد المعالج نفسه
const BUSY_CLICK = '[data-closecustody],[data-receivecustody],[data-pay],[data-batchpay],[data-paycomm]';
function guardSecs() { const w = Number(window.__guardWait); return w > 0 ? w : 30; }
function guardMsg() { return 'لم يصل تأكيد الحفظ خلال ' + guardSecs() + ' ثانية. تحقق من السجل قبل إعادة المحاولة.'; }
// عمليات الشاشة الجارية: الإقفال يُفرج عنه عند انتهائها لا عند انتهاء زمن
const OPS = { n: 0, idle: null };
function opBegin() { OPS.n++; }
function opEnd() { OPS.n = Math.max(0, OPS.n - 1); if (!OPS.n && OPS.idle) { const d = OPS.idle; OPS.idle = null; d(); } }
function opIdle(cb) { if (!OPS.n) cb(); else OPS.idle = cb; }
function busyOn(el) {
  if (!el || el.__busy) return false;
  el.__busy = 1;
  el.disabled = true;
  return true;
}
function busyOff(el, txt) {
  if (!el) return;
  el.__busy = 0;
  if (document.body.contains(el)) { el.disabled = false; if (txt != null) el.textContent = txt; }
}
// نموذج: يُقفل الزر ويُنتظر وعد المعالج — إقرار أو رفض — ثم يُفرج عنه
function onSubmit(fn) {
  document.addEventListener('submit', async function (e) {
    const f = e.target;
    if (!f || !f.querySelector) { return fn(e); }
    // نموذج الدخول ليس إنشاء سجل: رسائله وحده تتولاه
    if (f.id === 'fbLogin') { return fn(e); }
    if (f.__busy) { e.preventDefault(); e.stopPropagation(); return; }
    const btn = f.querySelector('button[type="submit"]');
    const prev = btn ? btn.textContent : '';
    f.__busy = 1;
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; btn.__guard = 1; }
    pendSet(f.id, 'جارٍ الحفظ…');
    try { applyPend(); } catch (e0) { }
    loadStart('جارٍ الحفظ…');
    let settled = false;
    const release = function (unknown) {
      if (settled) return;
      // المهلة لا تفتح الزر: الكتابة قد تصل، فالنقرة الثانية تصنع بوليصة مكررة.
      // يبقى مُغلقًا ومعه مخرجان صريحان، ويُفتح وحده إذا وصل الجواب بعد ذلك
      if (unknown) {
        clearTimeout(tm);
        PEND[f.id] = { unknown: 1, since: Date.now() };
        try { applyPend(); } catch (e1) { }
        loadEnd();
        pageNotice('bad', guardMsg());
        return;
      }
      settled = true;
      clearTimeout(tm);
      f.__busy = 0;
      pendClear(f.id);
      if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = prev; btn.__guard = 0; }
      try { applyPend(); } catch (e1) { }
      loadEnd();
    };
    const tm = setTimeout(function () { release(true); }, guardSecs() * 1000);
    try {
      const p = fn(e);
      if (p && p.then) await p;
    } catch (err) { console.warn('form submit', (err && (err.code || err.message)) || err); }
    release(false);
  });
}
// إلغاء أي تأكيد يُفرج عن الزر المُغلق في النموذج الظاهر
document.addEventListener('uicancel', function () {
  const f = document.querySelector('#f') || document.querySelector('form.form');
  if (f && f.__busy) {
    f.__busy = 0;
    pendClear(f.id);
    const b = f.querySelector('button[type="submit"]');
    if (b && document.body.contains(b)) { b.disabled = false; if (b.textContent.indexOf('جارٍ') >= 0) b.textContent = b.getAttribute('data-label') || 'حفظ'; }
    try { applyPend(); } catch (e) { }
    loadEnd();
  }
});
// أزرار الإغلاق والاستلام والدفع: تُقفل حتى تنتهي معاملة الشاشة التي بدأتها
document.addEventListener('click', function (e) {
  const t = e.target && e.target.closest ? e.target.closest(BUSY_CLICK) : null;
  if (!t) return;
  if (!busyOn(t)) { e.preventDefault(); e.stopPropagation(); return; }
  loadStart('جارٍ التنفيذ…');
  let settled = false;
  const release = function (unknown) {
    if (settled) return;
    settled = true;
    clearTimeout(tm);
    busyOff(t);
    loadEnd();
    if (unknown) pageNotice('bad', guardMsg());
  };
  const tm = setTimeout(function () { release(true); }, guardSecs() * 1000);
  // مهلة قصيرة لبدء المعاملة (قد يسبقها تأكيد على الشاشة)، ثم الإفراج عند انتهائها
  setTimeout(function () { opIdle(function () { release(false); }); }, 1200);
});

$('#loginUserBtn').addEventListener('click', () => {
  const id = Number($('#loginUser').value);
  const u = db.users.find(x => x.id === id && x.on);
  if (!u) { $('#loginErr').textContent = 'اختر حسابًا من القائمة.'; return; }
  $('#loginErr').textContent = '';
  me = u; db.view = ''; clearSearch(); sessionStorage.setItem(SKEY, u.id); render(); resetLock();
});

$('#login').addEventListener('click', e => {
  const b = e.target.closest('[data-role]');
  if (!b) return;
  const u = db.users.find(x => x.role === b.dataset.role && x.on);
  if (!u) { $('#loginErr').textContent = 'لا يوجد مستخدم بهذا الدور.'; return; }
  $('#loginErr').textContent = '';
  me = u; db.view = ''; clearSearch(); sessionStorage.setItem(SKEY, u.id); render(); resetLock();
});

// عدد المحدد في كل جدول، وزر الطباعة يحمل العدد الحالي
function syncPickCounts() {
  document.querySelectorAll('[data-countgrp]').forEach(function (el) {
    el.textContent = document.querySelectorAll('input.pick[data-pickgrp="' + el.dataset.countgrp + '"]:checked').length;
  });
  const b = document.querySelector('#wpickBtn');
  if (b) {
    const n = document.querySelectorAll('input.pick[data-pickgrp="ship"]:checked').length
      || Object.keys((db.picks && db.picks.ship) || {}).length;
    b.textContent = n ? 'طباعة المحدد (' + n + ')' : 'طباعة المحدد';
    b.classList.toggle('off', !n);
  }
}

// التحديد يبقى محفوظًا أثناء تغيير الورق أو عدد النسخ، فلا يضيع اختيار المستخدم
function pickStore(g) { db.picks = db.picks || {}; return (db.picks[g] = db.picks[g] || {}); }
function picked(g, id) { return !!(db.picks && db.picks[g] && db.picks[g][String(id)]); }
document.addEventListener('change', e => {
  if (e.target.classList && e.target.classList.contains('pick')) {
    const g = e.target.dataset.pickgrp || 'ship';
    const id = String(e.target.dataset.wpick || e.target.dataset.pick || '');
    const st = pickStore(g);
    if (e.target.checked) st[id] = 1; else delete st[id];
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
  if (e.target.id === 'dfrom') { setD('dfrom', e.target); return; }
  if (e.target.id === 'restoreFile') {
    if (me.role !== 'manager') return;
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = function () { restoreBackup(rd.result); };
    rd.onerror = function () { alert('تعذّرت قراءة الملف.'); };
    rd.readAsText(f);
    return;
  }
  if (e.target.id === 'pfrom') { setD('pfrom', e.target); return; }
  if (e.target.id === 'pto') { setD('pto', e.target); return; }
  if (e.target.id === 'dayPick') { setD('dayPick', e.target); return; }
  if (e.target.id === 'stmtFrom') { setD('stmtFrom', e.target); return; }
  if (e.target.id === 'stmtTo') { setD('stmtTo', e.target); return; }
  if (e.target.id === 'dto') { setD('dto', e.target); return; }
  if (e.target.id === 'rfrom') { setD('rfrom', e.target); return; }
  if (e.target.id === 'rto') { setD('rto', e.target); return; }
  const form = e.target.closest('#f') || e.target.closest('#ef');
  if (!form) return;
  const govEl = form.querySelector('[name="cgov"]');
  const feeEl = form.querySelector('[name="fee"]');
  if (!govEl) return;
  const mEl = form.querySelector('[name="merchantId"]');
  const editing = form.id === 'ef' ? db.orders.find(v => v.id === db.edit) : null;
  const mid = mEl ? Number(mEl.value) : (editing ? editing.merchantId : me.id);
  const gov = String(govEl.value).trim();
  const v = feeFor(mid, gov);
  if (feeEl && v > 0) feeEl.value = v;
  const note = form.querySelector('#feeNote');
  const noList = !Number((db.users.find(u => Number(u.id) === Number(mid)) || {}).priceList);
  if (note) note.textContent = noList
    ? 'حسابك لم تُسند إليه قائمة أسعار بعد. تواصل مع المكتب قبل الحفظ.'
    : (v > 0
      ? (canFee() ? 'سعر الشحن ' + money(v) + ' لمحافظة ' + gov + ' من قائمة أسعارك.' : 'محافظة ' + gov + ' مغطاة في قائمة أسعارك.')
      : (gov ? 'محافظة ' + gov + ' ليست في قائمة أسعارك — تواصل مع المكتب قبل الحفظ.' : 'يُحدَّد سعر الشحن من قائمة أسعار الشركة حسب المحافظة.'));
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
    if (typeof firebase.auth !== 'function') return null;
    const app = (firebase.apps && firebase.apps.length) ? firebase.app() : firebase.initializeApp(FB_CFG);
    // Firestore لا ينزل مع أول فتح: يُحمَّل بعد نجاح الدخول، فتكون فتحة الدخول أخف
    let fdb = null;
    if (typeof firebase.firestore === 'function') {
      fdb = firebase.firestore();
      try { fdb.enablePersistence({ synchronizeTabs: true }).catch(function () { }); } catch (e) { }
    }
    return { app: app, auth: firebase.auth(), db: fdb, user: null, snap: null, ver: {}, retryN: 0, busy: false, again: false, more: null, count: null, done: 0, ready: null };
  } catch (e) { return null; }
})();
// تحميل SDK Firestore عند الحاجة فقط (بعد الدخول أو عند وجود جلسة سابقة)
// كل تنبيه يظهر داخل الشاشة؛ نافذة المتصفح لا تُستخدم إلا في الاختبارات
const FB_NATIVE_ALERT = (typeof window !== 'undefined' && window.alert) ? window.alert.bind(window) : function () { };
const FB_NATIVE_CONFIRM = (typeof window !== 'undefined' && window.confirm) ? window.confirm.bind(window) : function () { return true; };
if (typeof window !== 'undefined') {
  window.__nativeConfirm = FB_NATIVE_CONFIRM;
  window.alert = function (m) {
    const txt = String(m || '').trim();
    const ok = /^تم|^حُفظ|^حُدِّث/.test(txt);
    // النجاح يُعلَن بعد تأكيد الخادم فقط؛ وما زال في الطريق يُقال عنه ذلك صراحةً
    const queued = ok && typeof unsentNow === 'function' && unsentNow();
    const said = queued ? txt + ' — لم تصل للشركة بعد، وستُرسل عند عودة الاتصال' : txt;
    if (window.__test_mode) { FB_NATIVE_ALERT(said); return; }
    if (typeof uiToast !== 'function') return;
    uiToast(said, queued ? 'warn' : ok ? 'ok' : 'bad');
  };
}
const FB_FIRESTORE_SRC = 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore-compat.js';
function fbLoadFirestore() {
  if (!FBX) return Promise.resolve(null);
  if (FBX.db) return Promise.resolve(FBX.db);
  if (FBX.ready) return FBX.ready;
  FBX.ready = new Promise(function (res, rej) {
    const done = function () {
      try {
        if (typeof firebase.firestore !== 'function') { rej(new Error('firestore-sdk')); return; }
        const fdb = firebase.firestore();
        try { fdb.enablePersistence({ synchronizeTabs: true }).catch(function () { }); } catch (e) { }
        FBX.db = fdb;
        res(fdb);
      } catch (e) { rej(e); }
    };
    if (typeof firebase.firestore === 'function') { done(); return; }
    const sc = document.createElement('script');
    sc.src = FB_FIRESTORE_SRC;
    sc.async = true;
    sc.onload = done;
    sc.onerror = function () { rej(new Error('firestore-sdk')); };
    document.head.appendChild(sc);
  });
  return FBX.ready;
}
// ?demo=1 أو meteors_offline=1 = نسخة تجريبية على الجهاز بالرغم من وجود Firebase
const FB_DEMO = /(\?|&)demo=1/.test(location.search) || localStorage.getItem('meteors_offline') === '1';
if (FB_DEMO) FBX = null;

// أدوار Firestore ← أدوار الشاشة، وصلاحيات كل دور
const FB_APP_ROLE = { owner: 'manager', manager: 'manager', accountant: 'staff', warehouse: 'staff', courier: 'courier', sales: 'sales', cs: 'cs', merchant: 'merchant' };
const FB_ROLE_LABEL = { manager: 'مدير', accountant: 'محاسب', warehouse: 'موظف مخزن', courier: 'مندوب', sales: 'مندوب مبيعات', cs: 'خدمة العملاء', merchant: 'تاجر' };
const FB_PERMS = {
  // المحاسب: يرى المال ويتصرف فيه — يدفع للتاجر، ويقفل عهدة المندوب، ويؤكد استلام التحصيل
  accountant: ['orders.view', 'report.view', 'money.recon', 'history.view', 'audit.view',
    'payout.pay', 'payout.batch', 'custody.close', 'cash.confirm', 'comm.pay'],
  warehouse: ['orders.view', 'orders.create', 'orders.edit', 'orders.state', 'orders.assign', 'orders.batch', 'returns.handle', 'orders.note', 'orders.follow', 'report.view'],
  courier: [],
  merchant: MPERMS_DEFAULT.slice(),
  sales: ['orders.note', 'orders.follow', 'report.view'],
  cs: ['orders.note', 'orders.follow', 'follow.resolve']
};
const FB_COLLS = ['users', 'directory', 'orders', 'pickups', 'edits', 'notifs', 'audit', 'priceLists', 'branches', 'pays', 'custodies', 'commLedger'];

// المعرّف: رقم موبايل (أرقام فقط) أو اسم مستخدم (حروف صغيرة) أو بريد إلكتروني كما هو
// ===== أرقام الهاتف المصرية: 11 رقمًا وتبدأ بـ 01 =====
const EG_MOBILE = /^01[0-9]{9}$/;
const PHONE_MSG = 'رقم الهاتف يجب أن يكون 11 رقمًا ويبدأ بـ 01. راجع الرقم وأعد المحاولة.';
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
    // الرقم أو اسم المستخدم يُترجم إلى بريد الدخول من معرّفات الدخول،
    // وقراءتها تحتاج Firestore، وهو لا ينزل إلا عند الحاجة
    if (!FBX || !FBX.auth) throw { code: 'app/lookup' };
    try { await fbLoadFirestore(); } catch (e) { throw { code: 'app/lookup' }; }
    if (!FBX.db) throw { code: 'app/lookup' };
    const key = normIdent(raw);
    if (!key) throw { code: 'auth/invalid-credential' };
    // توافق مع الحسابات القديمة التي حُفظ معرّفها بالصيغة الدولية قبل توحيد الشكل
    const keys = [key];
    if (/^0[0-9]{10}$/.test(key)) keys.push('2' + key);
    let d = null;
    for (let i = 0; i < keys.length; i++) {
      try { d = await FBX.db.collection('identifiers').doc(keys[i]).get(); }
      catch (e) { throw { code: 'app/lookup' }; }
      if (d && d.exists) break;
    }
    if (!d || !d.exists) throw { code: 'auth/invalid-credential' };
    email = String((d.data() || {}).email || '');
    if (!email) throw { code: 'auth/invalid-credential' };
  }
  return FBX.auth.signInWithEmailAndPassword(email, pass);
}
// رسالة الدخول: فشل قراءة المعرّف ليس كلمة مرور خطأ
// رسائل الحقول الإلزامية من عندنا: نافذة المتصفح تظهر بلغة المتصفح، فنستبدلها بنص عربي
function arabicFieldMsg(el) {
  const v = el && el.validity ? el.validity : null;
  if (!v) return 'تحقق من هذا الحقل.';
  if (v.valueMissing) {
    if (el.type === 'checkbox' || el.type === 'radio') return 'اختر هذا الخيار.';
    if (el.type === 'file') return 'اختر ملفًا.';
    if (el.type === 'password') return 'اكتب كلمة المرور.';
    return 'اكتب هذا الحقل.';
  }
  if (v.typeMismatch && el.type === 'email') return 'اكتب بريدًا إلكترونيًا صحيحًا.';
  if (v.typeMismatch) return 'القيمة غير صحيحة في هذا الحقل.';
  if (v.rangeUnderflow || v.rangeOverflow || v.stepMismatch) return 'القيمة خارج النطاق المسموح.';
  if (v.patternMismatch) return 'الصيغة غير صحيحة في هذا الحقل.';
  if (v.tooShort) return 'النص أقصر من المسموح.';
  if (v.tooLong) return 'النص أطول من المسموح.';
  return 'تحقق من هذا الحقل.';
}
document.addEventListener('invalid', function (e) {
  const el = e.target;
  if (!el || typeof el.setCustomValidity !== 'function') return;
  el.setCustomValidity(arabicFieldMsg(el));
}, true);
document.addEventListener('input', function (e) {
  const el = e.target;
  if (el && typeof el.setCustomValidity === 'function' && el.validationMessage) el.setCustomValidity('');
}, true);
document.addEventListener('change', function (e) {
  const el = e.target;
  if (el && typeof el.setCustomValidity === 'function' && el.validationMessage) el.setCustomValidity('');
}, true);
function fbLoginMsg(e) {
  const c = (e && e.code) || '';
  const m = String((e && (e.message || e.customData)) || '');
  if (c === 'auth/too-many-requests' || /TOO_MANY_ATTEMPTS|too many requests|quota/i.test(m)) {
    return 'محاولات دخول كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.';
  }
  if (c === 'app/lookup') return 'تعذّر الوصول إلى بيانات الدخول الآن. تحقق من الإنترنت ثم أعد المحاولة.';
  if (c === 'app/empty') return 'اكتب بيانات الدخول.';
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-email') {
    return 'البريد الإلكتروني أو رقم الهاتف أو اسم المستخدم، أو كلمة المرور، غير صحيحة.';
  }
  return fbErrMsg(e);
}
function fbSetSync(txt, warn) {
  const b = $('#demoBadge');
  if (!b) return;
  b.textContent = txt || '';
  b.hidden = !txt;
  b.classList.toggle('demo-chip', !!warn);
}
function fbErrMsg(e) {
  const c = (e && e.code) || '';
  if (c === 'auth/operation-not-allowed' || c === 'auth/configuration-not-found') return 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور غير مُفعَّل بعد في Firebase (Authentication ← Sign-in method ← Email/Password).';
  if (c === 'auth/invalid-api-key' || c === 'auth/api-key-not-valid') return 'مفتاح المشروع غير مقبول. راجع إعداد Firebase.';
  if (c === 'auth/unauthorized-domain') return 'هذا النطاق غير مضاف في Firebase → Authentication → Settings → Authorized domains.';
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found') return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (c === 'auth/too-many-requests') return 'محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.';
  if (c === 'auth/network-request-failed') return 'لا يوجد اتصال بالإنترنت. أعد المحاولة.';
  return 'تعذّر الدخول. أعد المحاولة.';
}
function uidOf(id) {
  const n = Number(id);
  const u = (db.users || []).find(x => x.id === n);
  if (u && u.uid) return u.uid;
  const d = (db.dir || {})[String(n)];
  return d ? d.uid : null;
}
// الشكل الذي يُكتب في Firestore (بدون كلمات مرور، وبمعرّفات المالك والمندوب للمطابقة)
// اسم التاجر وهاتفه يُكتبان على الشحنة نفسها عند الإنشاء، فلا يحتاج المندوب قراءة ملفات التجار
// مستندات كُتبت على السيرفر داخل معاملتها (إنشاء الشحنات): تُسجَّل كمرسلة فورًا،
// فلا يراها الفرق إنشاءً جديدًا في الإرسال التالي ويطلب كتابتها مرة أخرى
function fbMarkSent(c, rows) {
  if (!FBX || !FBX.snap || !FBX.snap[c]) return;
  (rows || []).forEach(x => {
    if (!x) return;
    const id = fbKey(c, x);
    FBX.snap[c][id] = JSON.stringify(fbDoc(c, x));
    FBX.ver[c + '/' + id] = 0;
  });
}
function withMerchant(d) {
  const u = (db.users || []).find(x => Number(x.id) === Number(d.merchantId)) || {};
  return Object.assign({}, d, { merchantName: String(u.name || d.merchantName || '').trim(), merchantPhone: String(u.phone || d.merchantPhone || '').trim() });
}
function fbDoc(c, x) {
  const d = JSON.parse(JSON.stringify(x));
  delete d.fbId; delete d.uid; delete d.pass;
  if (c === 'orders') {
    const mu = (db.users || []).find(u => u.id === Number(x.merchantId)) || {};
    // من لا يقرأ ملف التاجر (المندوب) لا يكتب اسمه فارغًا فوق الاسم المحفوظ
    d.merchantName = mu.name || x.merchantName || '';
    d.merchantPhone = mu.phone || x.merchantPhone || '';
  }
  if (c === 'users') { d.role = x.fbRole || 'warehouse'; delete d.perms; if (x.perms) d.perms = x.perms; }
  // كل الربط برقم السجل (merchantId/courierId) لا بالـ UID، حتى لو أُعيد إنشاء الحساب
  // البيانات تفضل مربوطة بنفس التاجر/المندوب
  return d;
}
function fbSettings() { return Object.assign({}, db.settings || {}, { seq: db.seq, numStart: numStart() }); }
// دليل الأسماء: الاسم والدور فقط، يقرأه جميع المستخدمين (التاجر والمندوب لا يقرآن ملفات بعضهما)
function fbDirRows() {
  return (db.users || []).filter(u => u.uid).map(u => {
    const row = { id: u.id, name: u.name, role: u.fbRole || 'warehouse', uid: u.uid };
    // المندوب لا يقرأ ملف التاجر، ويحتاج هاتفه ومحافظته وعنوانه للاتصال وتسليم المرتجعات
    if (u.role === 'merchant' || u.fbRole === 'merchant') {
      row.phone = u.phone || ''; row.gov = u.gov || ''; row.addr = u.addr || '';
    }
    return row;
  });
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
/* ===== صندوق الإرسال: كل تغيير يُحفظ محليًا قبل إرساله، ولا يُعتبر مُرسلًا إلا بعد نجاحه ===== */
const OKEY = 'meteors_outbox';
function outboxRead() {
  try { const a = JSON.parse(localStorage.getItem(OKEY) || '[]'); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function outboxWrite(list) {
  try { localStorage.setItem(OKEY, JSON.stringify(list.slice(0, 120))); }
  catch (e) { console.warn('outbox full', (e && e.message) || e); }
}
function outboxAdd(entries) {
  if (!entries.length) return;
  const list = outboxRead();
  entries.forEach(e => {
    const i = list.findIndex(x => x.c === e.c && x.id === e.id);
    if (i >= 0) { e.base = list[i].base; e.ver = list[i].ver; list[i] = e; }
    else list.push(e);
  });
  outboxWrite(list);
}
function outboxDrop(keys) {
  if (!keys.length) return;
  const set = {};
  keys.forEach(k => { set[k] = 1; });
  outboxWrite(outboxRead().filter(x => !set[x.c + '/' + x.id]));
}
function outboxCount() { return outboxRead().length; }
// ما يُقال للمكتب (سطر السجل والإشعار) لا يُكتب إلا بعد أن يصل المستند فعلًا.
// الرفض يُسقطه، فلا يُبلَّغ أحد بإقفال لم يحدث
function fbAfter(key, fn) { FBX.after = FBX.after || {}; FBX.after[key] = fn; }
function fbAfterDrop(key) { if (FBX.after) delete FBX.after[key]; }
// سطر السجل لا يُكتب إلا بعد أن يقبل الخادم الحركة التي يصفها.
// يُسجَّل على مفاتيح المستندات؛ فإن رُفضت الكتابة سقط السطر معها (fbAfterDrop)
function logSaved(keys, text, after) {
  const list = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
  const runAfter = function () { if (typeof after === 'function') { try { after(); } catch (e) { } } };
  if (!FB_ONLINE || !FBX || !list.length) { logAct(text); runAfter(); return; }
  let left = list.length;
  list.forEach(function (k) {
    fbAfter(k, function () {
      left--;
      if (left <= 0) { logAct(text); runAfter(); }
    });
  });
}
function fbAfterRun(key) { const fn = FBX.after && FBX.after[key]; if (!fn) return; delete FBX.after[key]; try { fn(); } catch (e) { } }
// الفروق بين ما في الشاشة وما أُرسل آخر مرة
function fbDiff() {
  if (!FBX || !FBX.snap) return [];
  const snap = fbSnapshot(), ops = [];
  FB_COLLS.forEach(c => {
    if (c === 'directory' && (!me || !FB_BACKOFFICE[me.fbRole])) return;
    const cur = snap[c] || {}, old = FBX.snap[c] || {};
    const rows = c === 'directory' ? fbDirRows() : (db[c] || []);
    rows.forEach(x => {
      const id = fbKey(c, x);
      if (FBX.hold && FBX.hold[c + '/' + id]) return;   // مسودة رفضها الخادم: لا تُرسل حتى يطلب المستخدم
      if (cur[id] !== old[id] && cur[id] != null) ops.push({ c: c, id: id, u: (me && me.uid) || '', base: old[id] ? JSON.parse(old[id]) : null, ver: FBX.ver[c + '/' + id] || 0, data: JSON.parse(cur[id]) });
    });
    if (c !== 'directory') Object.keys(old).forEach(id => {
      if (!cur[id] && old[id] != null) ops.push({ c: c, id: id, u: (me && me.uid) || '', base: JSON.parse(old[id]), ver: FBX.ver[c + '/' + id] || 0, del: 1 });
    });
  });
  if (snap.settings !== FBX.snap.settings) {
    // الإعدادات يرسلها المالك والمدير. غيرهما يرسل العدّاد seq وحده فقط،
    // حتى لا يكتب إعدادًا قديمًا فوق إعداد أحدث من جهاز آخر.
    const leadRole = ['owner', 'manager'].indexOf(me && me.fbRole) >= 0;
    let push = leadRole;
    if (!push) {
      try {
        const a = JSON.parse(FBX.snap.settings || '{}'), b = JSON.parse(snap.settings || '{}');
        const keys = Object.keys(Object.assign({}, a, b));
        push = keys.length === 1 && keys[0] === 'seq';
      } catch (e) { push = false; }
    }
    if (push) ops.push({ c: 'settings', id: 'main', base: null, ver: 0, data: fbSettings() });
  }
  return ops;
}
function fbQueue(now) {
  if (!FB_ONLINE) return;
  clearTimeout(FBX.t);
  if (now) { fbFlush(); return; }
  FBX.t = setTimeout(() => { fbFlush(); }, 250);
}
// كتابة مسبقة قبل أي إرسال: لو أُغلق التطبيق في المنتصف يبقى التغيير محفوظًا
function fbPersistNow() {
  if (!FB_ONLINE || !FBX || !FBX.snap) return;
  const ops = fbDiff();
  if (ops.length) outboxAdd(ops);
}
// إنشاء مستند لدور لا يقرأ مجموعته (تاجر أو مندوب): القواعد تسمح له بقراءة مستنده هو فقط،
// فقراءة مستند غير موجود تُرفض ويُرفض معها كل الإرسال. الإنشاء هنا يُكتب بلا قراءة سابقة،
// والخادم هو من يحكم: نجحت الكتابة فالمستند أُنشئ، ورُفضت فالرقم ليس لنا أو الحقول لا تُقبل
// هل المستند على السيرفر هو نفسه ما أرسلناه؟ (النسخة ووقت الخادم يتغيّران بحقّهما)
function fbSameRow(mine, server) {
  if (!server) return false;
  return Object.keys(mine || {}).every(k => k === 'v' || k === 'at' || JSON.stringify(mine[k]) === JSON.stringify(server[k]));
}
function fbNewSet(ref, data) {
  return ref.set(data, { merge: false }).then(
    () => ({ ok: true, data: data }),
    e => (e && e.code === 'permission-denied') ? { conflict: true, blindDenied: e } : Promise.reject(e)
  );
}
function fbPushNew(op) {
  const ref = FBX.db.collection(op.c).doc(String(op.id));
  const data = Object.assign({}, op.data || {}, { v: (Number(op.ver) || 0) + 1 });
  // قراءة المستند مسموحة لصاحبه وحده: نجاحها يعني أن الرقم مستخدم، فنقارن الصف لنعرف
  // هل هو صفّنا الذي ضاعت لقطته، أم رقم أخذه سجل آخر
  return ref.get().then(
    sn => {
      if (!sn || !sn.exists) return fbNewSet(ref, data);
      const server = sn.data() || {}, d = op.data || {};
      const ours = op.c === 'orders'
        ? (String(server.num) === String(d.num) && Number(server.merchantId) === Number(d.merchantId))
        : op.c === 'pickups' ? (Number(server.merchantId) === Number(d.merchantId) && String(server.ts) === String(d.ts))
          : op.c === 'edits' ? (Number(server.orderId) === Number(d.orderId) && String(server.ts) === String(d.ts))
            : true;
      // صفّنا نفسه على السيرفر كما أرسلناه: الإنشاء وصل، فلا رفض ولا إعادة ترقيم
      if (ours && fbSameRow(d, server)) return { ok: true, adopted: true, data: server };
      return ours ? { conflict: true, lostBase: true } : { conflict: true, taken: true };
    },
    () => fbNewSet(ref, data)
  );
}
// عهدة أُقفلت بلا شبكة: رقمها مؤقت. قبل إنشائها على السيرفر يُثبَّت من العدّاد في معاملة واحدة،
// فيُحجز الرقم للجهاز (رفع العدّاد) ولا يتكرر مع جهاز آخر. ولو كان العدّاد قد تجاوزه تُؤخذ الأرقام التالية
function fbSettleCustodyNo(op) {
  const cref = FBX.db.doc('counters/' + companyId());
  const mine = Number(op.data && op.data.no) || 0;
  return FBX.db.runTransaction(tx => tx.get(cref).then(d => {
    const cd = d.exists ? (d.data() || {}) : {};
    const last = Math.max(1000, Number(cd.custody) || 0);
    const keep = mine > last;
    const no = keep ? mine : last + 1;
    const bump = { custody: no };
    if (!d.exists) bump.last = Number(cd.last) || 0;
    tx.set(cref, bump, { merge: true });
    return { no: no, keep: keep };
  }), { maxAttempts: 8 }).then(r => {
    op.data = Object.assign({}, op.data, { no: r.no, prov: 0 });
    const row = (db.custodies || []).find(x => String(x.id) === String(op.id));
    if (row) { row.no = r.no; row.prov = 0; }
    save();
    if (!r.keep) {
      // الرقم المؤقت كان قد صُرف لعهدة أخرى: يُعرض الرقم الجديد على من أقفل، فلا يبقى رقم على الورق يخالف النظام
      syncNote('هذه العهدة أُقفلت بلا شبكة برقم مؤقت، وقد أخذت رقمها النهائي ' + r.no + ' بعد الإرسال.', 0);
      if (typeof uiToast === 'function') uiToast('العهدة أخذت الرقم ' + r.no + '.', 'info');
    }
    render();
    return true;
  }).catch(() => false);
}
// إرسال مستند واحد: لا يكتب فوق تغيير جهاز آخر، بل يدمج حقوله هو فقط
function fbPushDoc(op) {
  const f = FBX.db;
  const ref = op.c === 'settings' ? f.doc('settings/main') : f.collection(op.c).doc(op.id);
  const key = op.c + '/' + op.id;
  // عهدة برقم مؤقت: يُثبَّت رقمها أولًا، ثم تُكتب بمسارها العادي
  if (!op.del && !op.base && op.c === 'custodies' && op.data && op.data.prov) {
    // لم يُثبَّت الرقم (لا شبكة): تبقى العهدة مؤقتة في الطابور ولا تُكتب برقم مؤقت
    return fbSettleCustodyNo(op).then(ok => ok ? fbPushDoc(op)
      : Promise.reject(Object.assign(new Error('custody number pending'), { code: 'unavailable' })));
  }
  // سجل الحركات يُضاف فقط ولا يُعدَّل، فلا يحتاج معاملة تقرأ المستند قبل الكتابة
  if (op.c === 'notifs' && !op.del) {
    const nrow = Object.assign({}, op.data, { v: (Number(op.data && op.data.v) || 0) + 1 });
    return ref.set(nrow, { merge: false }).then(() => ({ ok: true, data: nrow }));
  }
  if (op.c === 'audit' && !op.del) {
    const row = Object.assign({}, op.data, { v: (Number(op.data && op.data.v) || 0) + 1 });
    if (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) {
      row.at = firebase.firestore.FieldValue.serverTimestamp();
    } else { delete row.at; }
    return ref.set(row, { merge: false }).then(() => ({ ok: true, data: row }));
  }
  // الإنشاء من دور لا يقرأ المجموعة كاملة لا يمر بمعاملة تقرأ المستند أولًا
  if (!op.del && !op.base && op.c !== 'settings' && me && !FB_BACKOFFICE[me.fbRole]) {
    return fbPushNew(op).then(r => {
      if (r && r.ok && r.data) FBX.ver[key] = Number(r.data.v) || 0;
      return r;
    });
  }
  const baseV = Number(op.ver) || 0;
  return f.runTransaction(tx => tx.get(ref).then(s => {
    const server = (s && s.exists) ? (s.data() || {}) : null;
    const serverV = server ? (Number(server.v) || 0) : 0;
    if (op.del) {
      if (!server) return { ok: true, gone: true };
      if (serverV !== baseV) return { conflict: true };
      tx.delete(ref);
      return { ok: true };
    }
    // الإيصال الجديد معرّفه رقمه: وجوده مسبقًا يعني أن الرقم مستخدم، فلا نكتب فوقه
    // (تعديل إيصال قائم — كالتراجع عنه — يبقى مسموحًا لأنه ليس إنشاءً)
    if (op.c === 'pays' && server && !op.base) return { conflict: true };
    // إنشاء برقم صرفه جهاز آخر من قبل: المستند موجود، فلو كتبنا عليه صار تعديلًا
    // قد لا يملك صاحبه صلاحيته. نأخذ رقمًا جديدًا بدل أن يُفقد السجل بصمت.
    // سطر السجل والإشعار يُضافان فقط: حقلهما at يعود من الخادم بصيغة أخرى،
    // فمقارنة الحقول تُنتج رفضًا كاذبًا. وجود المستند يعني أنه حُفظ
    if (server && !op.base && (op.c === 'audit' || op.c === 'notifs')) return { ok: true, adopted: true, data: server };
    if (server && !op.base && op.c !== 'settings') {
      // هل المستند الموجود هو صفّنا نحن (فقدنا لقطته) أم صفّ آخر أخذ نفس الرقم؟
      const d = op.data || {};
      const ours = op.c === 'orders'
        ? (String(server.num) === String(d.num) && Number(server.merchantId) === Number(d.merchantId))
        : op.c === 'pickups' ? (Number(server.merchantId) === Number(d.merchantId) && String(server.ts) === String(d.ts))
          : op.c === 'edits' ? (Number(server.orderId) === Number(d.orderId) && String(server.ts) === String(d.ts))
            : true;
      if (ours && fbSameRow(d, server)) return { ok: true, adopted: true, data: server };   // الإنشاء وصل فعلًا
      if (ours) return { conflict: true, lostBase: true };   // تعديل بلا لقطة: تعارض نسخة
      return { conflict: true, taken: true };                // رقم مستخدم: نأخذ رقمًا جديدًا
    }
    // التاجر على شحنته: cust وdesc وfee وv فقط، وما عداها لا يُكتب أصلًا
    if (op.c === 'orders' && me && me.fbRole === 'merchant' && op.base && server) {
      const allowed = ['cust', 'desc', 'fee'];
      const changed = Object.keys(op.data || {}).filter(k => k !== 'v' && JSON.stringify((op.data || {})[k]) !== JSON.stringify((op.base || {})[k]));
      const bad = changed.filter(k => allowed.indexOf(k) < 0);
      if (bad.length) return { conflict: true, merchantFields: bad };
      const patch = Object.assign({}, server);
      allowed.forEach(k => { if (op.data && op.data[k] !== undefined) patch[k] = op.data[k]; });
      patch.v = serverV + 1;
      tx.set(ref, patch, { merge: false });
      return { ok: true, data: patch };
    }
    let out = op.data, didMerge = false;
    if (server && serverV !== baseV) {
      // جهاز آخر عدّل نفس المستند: نأخذ من تغييرنا الحقول التي غيّرها هذا المستخدم فقط
      out = Object.assign({}, server);
      Object.keys(op.data).forEach(k => {
        if (k === 'v') return;
        const was = op.base ? op.base[k] : undefined;
        if (JSON.stringify(op.data[k]) !== JSON.stringify(was)) out[k] = op.data[k];
      });
      didMerge = true;
    }
    if (op.c !== 'settings') out = Object.assign({}, out, { v: (server ? serverV : baseV) + 1 });
    // وقت الخادم على سجل الحركات: القواعد ترفض أي حركة بلا وقت من الخادم
    if (op.c === 'audit' && !op.del) {
      if (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) {
        out = Object.assign({}, out, { at: firebase.firestore.FieldValue.serverTimestamp() });
      } else {
        delete out.at;
      }
    }
    tx.set(ref, out, { merge: false });
    return { ok: true, merged: didMerge, data: out };
  })).then(r => {
    if (r && r.ok) {
      if (op.del) delete FBX.ver[key];
      else if (r.data) FBX.ver[key] = Number(r.data.v) || 0;
    }
    return r;
  });
}
async function fbFlush() {
  if (!FB_ONLINE || !FBX.snap) return;
  if (FBX.busy) { FBX.again = true; return; }
  FBX.busy = true;
  clearTimeout(FBX.t);
  loadStart('جارٍ الحفظ…', { watch: 45, retry: function () { if (FB_ONLINE) fbFlush(); } });
  try {
    const ops = outboxMergeOps(fbDiff());
    // لا فرق ولا قائمة إرسال: الشاشة تطابق الشركة
    if (!ops.length) { outboxDropStale(); FBX.unsaved = outboxCount() > 0; fbSyncChip(); unsavedBanner(); return; }
    outboxAdd(ops);
    // محاولة جديدة: تُرفع علامة الفشل، فلا رسالة ما دامت المحاولة جارية
    outboxUnfail(ops.map(function (o) { return o.c + '/' + o.id; }));
    unsavedBanner();
    const done = [], failed = [], merged = [], failWhy = {};
    for (const op of ops) {
      try {
        const r = await fbPushDoc(op);
        done.push(op);
        if (r && r.merged) merged.push(op);
        if (r && r.taken) { renumberRow(op); done.push(op); continue; }
        // رفض الكتابة بلا قراءة سابقة: المستند لسجل آخر أو الحقول لا تُقبل — يُعرض الرفض ولا يُعاد الرقم
        if (r && r.blindDenied) { await refusedWrite(op, r.blindDenied, true); done.push(op); continue; }
        if (r && r.lostBase) { await refusedWrite(op, null, true); done.push(op); continue; }
        if (r && r.conflict && op.del) {
          // السجل تغيّر على جهاز آخر: لا يُحذف بلا مراجعة، ويُعرض ذلك للفاعل
          await refusedDelete(op, null); done.push(op); continue;
        }
        if (r && r.merchantFields) { await refusedWrite(op, { code: 'permission-denied' }, true); done.push(op); continue; }
        if (r && r.conflict && op.c === 'pays') {
          // رقم إيصال مستخدم بالفعل: لا يُعاد الرقم ولا يُكتب فوق إيصال قائم
          await refusedWrite(op, null, true);
          continue;
        }
        if (r && r.conflict) failed.push(op);
        else if (op.del) { afterDelete(op); delete FBX.snap[op.c][op.id]; }
        if (FBX.hold) delete FBX.hold[op.c + '/' + op.id];
        // ما بعد التأكيد لا يعمل إلا لكتابة قُبلت فعلًا
        if (failed.indexOf(op) < 0) fbAfterRun(op.c + '/' + op.id);
        if (FBX.newIds && FBX.newIds[String(op.id)]) delete FBX.newIds[String(op.id)];
        else if (op.c === 'settings') FBX.snap.settings = JSON.stringify(op.data);
        else FBX.snap[op.c][op.id] = JSON.stringify(op.data);
      } catch (e) {
        console.warn('fb push ' + op.c + '/' + op.id, (e && (e.code || e.message)) || e);
        // تشخيص الرفض: ما أُرسل، ومن أرسله، حتى يُعرف البند المسؤول بلا تخمين
        try {
          console.warn('رفض الحفظ: ' + op.c + '/' + op.id + ' · أنا: id=' + (me && me.id) + ' (' + typeof (me && me.id) + ') role=' + (me && me.fbRole) +
            ' · أرسلنا: ' + JSON.stringify(op.data || op.base || {}).slice(0, 600));
        } catch (e2) { }
        if (op.del) { await refusedDelete(op, e); done.push(op); continue; }
        if (await refusedWrite(op, e)) { done.push(op); continue; }
        failWhy[op.c + '/' + op.id] = outboxWhyOf(e);
        outboxAttempt(op.c + '/' + op.id, failWhy[op.c + '/' + op.id]);
        failed.push(op);
      }
    }
    outboxDrop(done.filter(o => failed.indexOf(o) < 0).map(o => o.c + '/' + o.id));
    merged.forEach(o => {
      const label = o.c === 'orders' ? 'الشحنة ' + code(o.data || {}) : o.c === 'users' ? 'المستخدم ' + ((o.data || {}).name || '') : 'سجل';
      notify(['manager', 'staff'], 'تم دمج تعديلك مع تعديل آخر على ' + label + ' — راجعها');
    });
    if (merged.length) { save(); render(); }
    // أي تعديل وصل السيرفر: نحدّث الشاشة من مصدرها بدل انتظار التحديث الدوري
    // الحالة تُحسب من الطابور بعد كل إرسال، حتى لو لم يكن فيه شيء
    FBX.unsaved = outboxCount() > 0;
    if (done.length) fbTouchRefresh();
    if (failed.length) {
      FBX.retryN = Math.min((FBX.retryN || 0) + 1, 6);
      const wait = [2000, 5000, 15000, 30000, 60000, 120000][FBX.retryN - 1];
      clearTimeout(FBX.retry);
      if (FBX.retryN >= 6) {
        // استُنفدت المحاولات: تُعلَّم البنود فاشلة وتظهر الرسالة، والإعادة التلقائية تتوقف حتى يضغط المستخدم
        const keys = failed.map(function (o) { return o.c + '/' + o.id; });
        const k0 = Object.keys(failWhy)[0];
        outboxFail(keys, k0 ? failWhy[k0] : 'tries');
        FBX.unsaved = true;
        fbSyncChip();
      } else {
        FBX.retry = setTimeout(() => { if (FB_ONLINE) fbFlush(); }, wait);
      }
    } else {
      FBX.retryN = 0;
      clearTimeout(FBX.retry);
      // بند بقي في قائمة الإرسال بلا علامة فشل (لم يُحاول في هذه الدورة): يُحاول مرة أخرى بعد قليل
      let left = 0;
      try { left = outboxRead().filter(function (o) { return !o.f; }).length; } catch (e) { left = 0; }
      if (left) FBX.retry = setTimeout(function () { if (FB_ONLINE) fbFlush(); }, 8000);
    }
  } finally {
    FBX.busy = false;
    loadEnd();
    // «لم يُؤكَّد بعد» تُحسب من الطابور في كل خروج، فلا تبقى عالقة بعد رفض
    try { FBX.unsaved = outboxCount() > 0; } catch (e) { }
    fbSyncChip();
    if (FBX.again) { FBX.again = false; fbQueue(); }
  }
}
// كتابة رفضتها القواعد نهائيًا: لا تُعاد المحاولة، ويُعرض ما على السيرفر فعلاً
function syncClear() {
  const el = document.getElementById('syncNote');
  if (!el) return;
  // ملاحظة عن مسودة لم تُرسل تبقى حتى تُحل، والرفض الحديث يبقى ليُقرأ.
  // ما يُمسح هو ما نُسي: ملاحظة مرّ عليها وقت ثم جاء تحديث ناجح من الخادم
  if (el.dataset.retryKey) return;
  const at = Number(el.dataset.at) || 0;
  if (Date.now() - at < 60000) return;
  el.remove();
}
function syncNote(text, restoreId, retryKey) {
  let el = document.getElementById('syncNote');
  if (!el) {
    el = document.createElement('div');
    el.id = 'syncNote';
    el.style.cssText = 'position:fixed;inset-inline:0;bottom:0;z-index:60;background:#7a1d1d;color:#fff;padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;font-size:14px';
    const t = document.createElement('span'); t.id = 'syncNoteText'; t.style.cssText = 'line-height:1.6';
    const box = document.createElement('span'); box.style.cssText = 'display:flex;gap:8px;flex:none';
    const rb = document.createElement('button'); rb.id = 'syncNoteRestore'; rb.textContent = 'استعادة ما كتبته';
    rb.style.cssText = 'background:#fff;color:#7a1d1d;border:0;border-radius:6px;padding:5px 12px;cursor:pointer;font:inherit';
    rb.onclick = function () {
      const id = el.getAttribute('data-restore');
      el.hidden = true;
      if (!id) return;
      restoreDraft(Number(id));
    };
    const rb2 = document.createElement('button'); rb2.id = 'syncNoteRetry'; rb2.textContent = 'أعد المحاولة';
    rb2.style.cssText = 'background:#fff;color:#7a1d1d;border:0;border-radius:6px;padding:5px 12px;cursor:pointer;font:inherit';
    rb2.onclick = function () {
      const k = el.getAttribute('data-retry');
      el.hidden = true;
      if (!k) return;
      if (FBX.hold) delete FBX.hold[k];
      render();
      fbQueue(true);
    };
    const cb = document.createElement('button'); cb.textContent = 'إخفاء';
    cb.style.cssText = 'background:transparent;color:#fff;border:1px solid #fff6;border-radius:6px;padding:5px 12px;cursor:pointer;font:inherit';
    cb.onclick = function () { el.hidden = true; };
    box.appendChild(rb); box.appendChild(rb2); box.appendChild(cb);
    el.appendChild(t); el.appendChild(box);
    document.body.appendChild(el);
  }
  el.hidden = false;
  el.setAttribute('data-restore', restoreId ? String(restoreId) : '');
  el.setAttribute('data-retry', retryKey ? String(retryKey) : '');
  // ملاحظة المسودة غير المرسلة تُعلَّم، فلا يمسحها تحديث ناجح قبل أن تُحل
  el.dataset.retryKey = retryKey ? '1' : '';
  el.dataset.at = String(Date.now());
  document.getElementById('syncNoteText').textContent = text;
  document.getElementById('syncNoteRestore').hidden = !restoreId;
  document.getElementById('syncNoteRetry').hidden = !retryKey;
}
// مسودة التعديل المرفوض: تعود للحقول كما كتبها المستخدم، ولا تُرسل قبل أن يراها
function restoreDraft(id) {
  const d = (db.drafts || {})[String(id)];
  if (!d) return;
  const i = (db.orders || []).findIndex(x => String(x.id) === String(id));
  if (i >= 0) db.orders[i] = Object.assign({}, db.orders[i], d.fields);
  delete db.drafts[String(id)];
  db.orderId = Number(id); db.edit = Number(id); db.view = 'order';
  save(); render();
}
// ما يُزال بعد نجاح حذف مستند: صف الدليل ومعرّفات الدخول (الوعد المكتوب في نص التأكيد)
const FB_DELKEYS = {};
function afterDelete(op) {
  if (!FBX || !FBX.db || op.c !== 'users') return;
  const key = String(op.id);
  let row = null;
  try { row = (FBX.snap && FBX.snap.users && FBX.snap.users[key]) ? JSON.parse(FBX.snap.users[key]) : null; } catch (e) { row = null; }
  // مستند الدليل معرّفه رقم المستخدم، ومستند المستخدم معرّفه uid
  if (row && row.id != null) FBX.db.collection('directory').doc(String(row.id)).delete().catch(function () {
    syncNote('أُزيل الحساب، لكن صف الدليل لم يُحذف من الخادم. أعد المحاولة أو احذفه من لوحة Firestore.', 0);
  });
  const rec = FB_DELKEYS[key] || null;
  const keys = (rec && rec.keys) ? rec.keys : (row ? [normIdent(row.phone), normIdent(row.username)].filter(Boolean) : []);
  const fail = [];
  keys.forEach(function (k) {
    if (k) FBX.db.collection('identifiers').doc(k).delete().catch(function () { fail.push('معرّف الدخول'); });
  });
  // الحساب أُزيل، لكن بقي ما لم يُحذف: يُقال بوضوح بدل الفشل الصامت
  setTimeout(function () {
    if (fail.length) syncNote('أُزيل الحساب، لكن ' + fail.join(' و') + ' لم يُحذف من الخادم. أعد المحاولة أو احذفه من لوحة Firestore.', 0);
  }, 800);
  delete FB_DELKEYS[key];
}
// رقم مستخدم على السيرفر: نأخذ رقمًا جديدًا للسجل الجديد بدل الكتابة فوق سجل قائم
function renumberRow(op) {
  if (!op || !db[op.c]) return false;
  const rows = db[op.c];
  const i = rows.findIndex(x => String(fbKey(op.c, x)) === String(op.id));
  if (i < 0) return false;
  const fresh = uid();
  rows[i] = Object.assign({}, rows[i], { id: fresh });
  if (op.c === 'notifs' || op.c === 'audit') rows[i].id = fresh;
  save();
  // نحذف لقطة الرقم القديم فقط: الصف بالرقم الجديد يبقى «غير مُرسل» حتى يُرسل فعلًا
  if (FBX.snap && FBX.snap[op.c]) delete FBX.snap[op.c][String(op.id)];
  syncNote('رقم السجل كان مستخدمًا على الخادم، فأُعطي السجل رقمًا جديدًا (' + fresh + ') وسيُرسل.', 0);
  render();
  return true;
}
// الحذف ليس تعديلًا بين جهازين: لا إشعار تعارض ولا مسودة، ويُعرض ما حدث للفاعل وحده
function refusedDelete(op, err) {
  const c = String((err && (err.code || err.message)) || '');
  const denied = c.indexOf('permission-denied') >= 0;
  const row = op.base || op.data || {};
  const label = op.c === 'orders' ? 'الشحنة ' + code(row) : (op.c === 'users' ? 'المستخدم «' + String(row.name || '') + '»' : 'السجل');
  return FBX.db.collection(op.c).doc(String(op.id)).get().then(sn => {
    const server = (sn && sn.exists) ? (sn.data() || {}) : null;
    if (!server) {
      // حُذف فعلًا: لا شيء يُعرض
      if (FBX.snap[op.c]) delete FBX.snap[op.c][op.id];
      save();
      return true;
    }
    // ما زال على السيرفر: يعود للشاشة كما هو، فلا يظن أحد أنه حُذف
    const rows = db[op.c] || [];
    const i = rows.findIndex(x => String(fbKey(op.c, x)) === String(op.id));
    const back = (i >= 0) ? Object.assign({}, rows[i], server) : Object.assign({ id: Number(op.id) || op.id }, server);
    // مستند المستخدم معرّفه uid، واللقطة تربط به؛ بدونه يُقرأ الصف كسجل جديد برقم آخر
    if (op.c === 'users') back.uid = back.uid || String(op.id);
    if (i >= 0) rows[i] = back; else rows.push(back);
    // تُسجَّل اللقطة بنفس صيغة المقارنة، وإلا بدا الصف تغييرًا جديدًا وأُعيد إرساله
    if (FBX.snap[op.c]) FBX.snap[op.c][op.id] = JSON.stringify(fbDoc(op.c, back));
    save();
    if (denied) syncNote('تعذّر حذف ' + label + ' لأن الخادم رفض الحذف. لم يتغيّر شيء؛ راجع صلاحيتك أو ارتباط السجل بحركة مالية.', 0);
    else syncNote('لم يُحذف ' + label + ' لأن بياناته تغيّرت على جهاز آخر، فلم يُحذف شيء. حدّث الصفحة ثم أعد الحذف.', 0);
    if (typeof uiToast === 'function') uiToast(denied ? 'تعذّر حذف ' + label + '. لم يتغيّر شيء.' : 'لم يُحذف ' + label + '؛ بياناته تغيّرت على جهاز آخر. لم يتغيّر شيء.', 'bad');
    render();
    return true;
  }).catch(() => {
    syncNote('تعذّر حذف ' + label + '. أعد تحميل الصفحة وتأكد من الحذف.', 0);
    return true;
  });
}
// سطر السجل والإشعار يُضافان ولا يُعدَّلان: رفضهما ليس تعارضًا مع جهاز آخر
function refusedAppend(op) {
  const what = op.c === 'notifs' ? 'الإشعار' : 'سطر السجل';
  syncNote('لم يُحفظ ' + what + ' على الخادم. راجع الشاشة بعد التحديث، ولا تعتمد على السجل وحده.', 0);
  if (typeof uiToast === 'function') uiToast('لم يُحفظ ' + what + ' على الخادم.', 'bad');
  return Promise.resolve(true);
}
function refusedWrite(op, err, force) {
  if (op && op.del) return refusedDelete(op, err);
  if (op && (op.c === 'audit' || op.c === 'notifs') && !op.base) return refusedAppend(op);
  const c = String((err && (err.code || err.message)) || '');
  if (!force && c.indexOf('permission-denied') < 0 && c.indexOf('invalid-argument') < 0) return Promise.resolve(false);
  const row = op.data || op.base || {};
  const isOrder = op.c === 'orders';
  const label = isOrder ? 'الشحنة ' + code(row)
    : op.c === 'users' ? 'المستخدم «' + String(row.name || '') + '»'
      : op.c === 'pickups' ? 'طلب الاستلام'
        : op.c === 'edits' ? 'طلب التعديل'
          : op.c === 'notifs' ? 'الإشعار'
            : op.c === 'pays' ? 'إيصال الدفع'
              : op.c === 'custodies' ? 'العهدة'
                : 'السجل';
  let hasDraft = false;
  if (isOrder && op.base && op.data && !op.del) {
    const draft = {};
    Object.keys(op.data).forEach(k => {
      if (k === 'v') return;
      if (JSON.stringify(op.data[k]) !== JSON.stringify(op.base[k])) draft[k] = op.data[k];
    });
    if (Object.keys(draft).length) {
      db.drafts = db.drafts || {};
      db.drafts[String(op.id)] = { ts: now(), by: (me && me.name) || '', fields: draft };
      hasDraft = true;
    }
  }
  // رفض الصلاحية أو الحالة ليس تعارضًا مع جهاز آخر: لا نقول «عُرضت النسخة المحفوظة» ولا ننسبه لجهاز
  const denied = c.indexOf('permission-denied') >= 0 || c.indexOf('invalid-argument') >= 0;
  const ref = op.c === 'settings' ? FBX.db.doc('settings/main') : FBX.db.collection(op.c).doc(String(op.id));
  return ref.get().then(sn => {
    const server = sn && sn.exists ? (sn.data() || {}) : null;
    // إنشاء رفضه الخادم: الصف يبقى على الشاشة كما كتبه المستخدم، ولا يُعاد إرساله إلا بضغطه
    if (denied || !server) fbAfterDrop(op.c + '/' + op.id);
    // إقفال اليوم لا يبقى كمسودة: بقاؤه يجعل الشاشة تقول «مُغلق» واليوم غير مُغلق على الخادم
    const isDayClose = op.c === 'custodies' && op.data && op.data.type === 'dayclose';
    if (!op.base && !op.del && denied && !server && !isDayClose) {
      FBX.hold = FBX.hold || {};
      const keepRows = db[op.c] || [];
      const keepI = keepRows.findIndex(x => String(fbKey(op.c, x)) === String(op.id));
      FBX.hold[op.c + '/' + op.id] = JSON.parse(JSON.stringify(keepI >= 0 ? keepRows[keepI] : (op.data || {})));
      if (FBX.snap[op.c]) delete FBX.snap[op.c][op.id];
      save();
      syncNote('لم يُحفظ ' + label + ' على الخادم. ما كتبته ما زال على الشاشة — راجعه ثم اضغط «أعد المحاولة».', 0, op.c + '/' + op.id);
      if (typeof uiToast === 'function') uiToast('لم يُحفظ ' + label + '. ما كتبته ما زال على الشاشة.', 'bad');
      render();
      return true;
    }
    if (op.c === 'orders') {
      const i = (db.orders || []).findIndex(x => String(x.id) === String(op.id));
      if (server) {
        const fixed = Object.assign({}, server, { id: Number(op.id) || op.id });
        if (i >= 0) db.orders[i] = fixed; else db.orders.push(fixed);
        FBX.snap.orders[String(op.id)] = JSON.stringify(fbDoc('orders', fixed));
        FBX.ver['orders/' + op.id] = Number(server.v) || 0;
      } else if (i >= 0) {
        db.orders.splice(i, 1); delete FBX.snap.orders[String(op.id)];
      }
    } else if (op.c !== 'settings') {
      // أي مجموعة أخرى: الصف يعود لنسخة الخادم كما هي، فلا تظن الشاشة أن تعديلك حُفظ
      const rows = db[op.c] || (db[op.c] = []);
      const i = rows.findIndex(x => String(fbKey(op.c, x)) === String(op.id));
      if (server) {
        const back = Object.assign({ id: Number(op.id) || op.id }, server);
        if (i >= 0) rows[i] = Object.assign({}, rows[i], back); else rows.push(back);
        if (FBX.snap[op.c]) FBX.snap[op.c][op.id] = JSON.stringify(fbDoc(op.c, rows[i >= 0 ? i : rows.length - 1]));
      } else if (i >= 0) { rows.splice(i, 1); if (FBX.snap[op.c]) delete FBX.snap[op.c][op.id]; }
    } else if (op.c === 'users') {
      const i = (db.users || []).findIndex(x => String(x.id) === String(op.id));
      if (server) {
        if (i >= 0) db.users[i] = Object.assign({}, db.users[i], server, { uid: String(op.id) });
        else db.users.push(Object.assign({ uid: String(op.id) }, server));
        const back = (i >= 0) ? db.users[i] : db.users[db.users.length - 1];
        FBX.snap.users[String(op.id)] = JSON.stringify(fbDoc('users', back));
      } else if (i >= 0) { db.users.splice(i, 1); delete FBX.snap.users[String(op.id)]; }
    }
    save();
    // «جهاز آخر عدّله» تُقال فقط إذا كانت نسخة الخادم تختلف فعلًا عن التي بنينا عليها
    const realConflict = !denied && !!server && !!op.base && JSON.stringify(server) !== JSON.stringify(op.base);
    if (denied || !realConflict) {
      notify(['manager', 'staff'], 'لم يُحفظ تعديل على ' + label + ': الخادم رفض الحفظ. لم يتغيّر شيء.');
      syncNote('لم يُحفظ تعديلك على ' + label + (denied ? ' لأن الخادم رفض الحفظ (صلاحية أو حالة السجل).' : ' ولم يتغيّر شيء.') +
        (hasDraft ? ' ما كتبته محفوظ ويمكنك استعادته بعد المراجعة.' : ''), hasDraft ? op.id : 0);
    } else {
      notify(['manager', 'staff', 'merchant', 'courier'], 'رُفض حفظ تعديل على ' + label + ' لأن جهازًا آخر عدّله — عُرضت النسخة المحفوظة على السيرفر');
      syncNote(isOrder ? 'هذه الشحنة تغيّرت على السيرفر، وعُرضت لك حالتها المحفوظة.' + (hasDraft ? ' تعديلك لم يُحفظ، ويمكنك استعادة ما كتبته ومراجعته قبل إعادة الإرسال.' : '')
        : 'رُفض حفظ تعديل على ' + label + ' لأن جهازًا آخر عدّله، وعُرضت النسخة المحفوظة على السيرفر.', hasDraft ? op.id : 0);
    }
    render();
    return true;
  }).catch(() => { syncNote('رُفض حفظ تعديل على ' + label + '، وتعذّر عرض النسخة المحفوظة. أعد تحميل الصفحة.', 0); return true; });
}
// ===== تصفير بيانات التشغيل: حذف بدفعات، وإيقاف عند أول فشل =====
const RESET_COLLS = [
  { c: 'orders', label: 'الشحنات' },
  { c: 'custodies', label: 'العهود وإقفال الأيام' },
  { c: 'pays', label: 'إيصالات دفع التجار' },
  { c: 'audit', label: 'سجل الحركات' },
  { c: 'notifs', label: 'الإشعارات' }
];
function resetCounts() {
  if (!FB_ONLINE || !FBX) return Promise.resolve([]);
  return Promise.all(RESET_COLLS.map(x => FBX.db.collection(x.c).get()
    .then(s => ({ c: x.c, label: x.label, n: s.docs.length }))
    .catch(e => ({ c: x.c, label: x.label, n: -1, denied: String((e && (e.code || e.message)) || '').indexOf('permission-denied') >= 0 }))));
}
async function resetRun(word) {
  if (!me) { alert('سجّل الدخول أولًا.'); return; }
  if (me.fbRole !== 'owner') { alert('هذا الحساب لا يملك صلاحية التصفير. التصفير للمالك وحده.'); return; }
  if (String(word || '').trim() !== 'تصفير') { alert('اكتب كلمة «تصفير» كما هي للتأكيد.'); return; }
  if (!FB_ONLINE || !FBX) { alert('التصفير يحتاج اتصالًا بالإنترنت.'); return; }
  if (!(await uiConfirm('سيُحذف نهائيًا: الشحنات، العهود وإقفال الأيام، إيصالات الدفع، سجل الحركات، الإشعارات.\n\nويبقى: المستخدمون والإعدادات والأسعار والفروع والدليل.\n\nهل تريد المتابعة؟'))) return;
  db.resetFail = ''; db.resetDone = ''; db.resetCount = null; db.resetProgress = 'جارٍ البدء…'; render();
  const done = [];
  const progress = t => { db.resetProgress = t; if (db.view === 'settings') render(); };
  for (const item of RESET_COLLS) {
    let n = 0;
    try {
      while (true) {
        const snap = await FBX.db.collection(item.c).limit(200).get();
        if (!snap.docs.length) break;
        progress('جارٍ الحذف: ' + item.label + ' — ' + n);
        // حذف بدفعات: ٤٠٠ مستند في الطلب الواحد بدل مستند لكل رحلة
        for (let i = 0; i < snap.docs.length; i += 400) {
          const part = snap.docs.slice(i, i + 400);
          const bt = FBX.db.batch();
          part.forEach(d => bt.delete(FBX.db.collection(item.c).doc(d.id)));
          await bt.commit();
          n += part.length;
          progress('جارٍ الحذف: ' + item.label + ' — ' + n);
        }
      }
      done.push({ label: item.label, n: n });
      progress('تم حذف ' + item.label + ': ' + n);
    } catch (e) {
      const code = String((e && (e.code || e.message)) || e);
      const denied = code.indexOf('permission-denied') >= 0;
      let left = -1;
      try { const s2 = await FBX.db.collection(item.c).get(); left = s2.docs.length; } catch (e2) { left = -1; }
      db.resetProgress = '';
      db.resetFail = (denied
        ? 'هذا الحساب لا يملك صلاحية الحذف. لم يُكمل «' + item.label + '»' + (done.length ? ' (حُذف قبل ذلك: ' + done.map(d => d.label + ' ' + d.n).join('، ') + ')' : '') + '. سجّل الدخول بحساب المالك ثم أعد المحاولة.'
        : 'فشل حذف «' + item.label + '»' + (left >= 0 ? ' — بقي ' + left + ' مستندًا' : ' — تعذّر عدّ الباقي') +
          '. ما حُذف قبل ذلك: ' + (done.length ? done.map(d => d.label + ' ' + d.n).join('، ') : 'لا شيء') + '. أعد المحاولة لإكمال التصفير.')
        + '\nتفصيل الخطأ: ' + code;
      save(); render();
      return;
    }
  }
  db.resetProgress = '';
  // تنظيف الذاكرة المحلية والعدّاد: أول بوليصة بعد التصفير = رقم البداية
  db.orders = []; db.custodies = []; db.pays = []; db.audit = []; db.notifs = [];
  db.resetCount = null;
  const start = numStart();
  try {
    await FBX.db.doc('counters/' + companyId()).set({ last: start - 1 }, { merge: true });
    db.seq = start;
  } catch (e) {
    db.resetFail = 'حُذفت البيانات، لكن تعذّر إرجاع العدّاد إلى ' + (start - 1) + '، فترقيم البوالص سيكمل من حيث انتهى.';
  }
  ['orders', 'custodies', 'pays', 'audit', 'notifs'].forEach(c => { if (FBX.snap && FBX.snap[c]) FBX.snap[c] = {}; });
  outboxWrite(outboxRead().filter(e => ['orders', 'custodies', 'pays', 'audit', 'notifs'].indexOf(e.c) < 0));
  db.resetDone = 'تم التصفير: ' + done.map(d => d.label + ' ' + d.n).join('، ') + '. أول بوليصة جديدة ستكون برقم ' + start + '.';
  logAct('تصفير بيانات التشغيل: ' + done.map(d => d.label + ' ' + d.n).join('، '));
  save();
  render();
  alert('تم التصفير.\n' + done.map(d => d.label + ': ' + d.n).join('\n') + '\nأول بوليصة جديدة ستكون برقم ' + start + '.');
  db.view = 'ship'; render();
}
// شريط الحالة: يظهر فقط عندما يستحق الانتباه
// تحديث هادئ بعد أي تعديل ناجح: يحفظ الشاشة والبحث والفلتر ويعيد قراءة البيانات
let fbTouchT = null;
function fbTouchRefresh() {
  clearTimeout(fbTouchT);
  fbTouchT = setTimeout(function () {
    if (!FB_ONLINE || FBX.busy || document.hidden || outboxCount() || pendAny()) return;
    if (typeof fbDiff === 'function' && fbDiff().length) return;
    const a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
    softRefresh();
  }, 600);
}
// ===== رسائل داخل الشاشة بدل نوافذ المتصفح =====
function uiToast(text, kind) {
  let box = document.getElementById('toastBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toastBox';
    // أسفل الشاشة فوق شريط المزامنة: لا يغطي أزرار الشريط العلوي ولا يعترض النقر إلا على الرسالة نفسها
    box.style.cssText = 'position:fixed;bottom:64px;left:50%;transform:translateX(-50%);z-index:80;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;max-width:min(92vw,560px)';
    document.body.appendChild(box);
  }
  const k = kind === 'bad' ? 'bad' : kind === 'warn' ? 'warn' : kind === 'ok' ? 'ok' : 'info';
  // التحذير والخطأ لا يختفيان وحدهما: يبقيان حتى يغلقهما المستخدم.
  // النجاح والمعلومة يختفيان بعد ٨ ثوانٍ — وقت كافٍ للقراءة.
  const sticky = (k === 'bad' || k === 'warn');
  const txt = String(text || '');
  const same = Array.prototype.filter.call(box.children, function (ch) { return ch.getAttribute('data-txt') === txt; });
  if (same.length) { same[0].style.opacity = '1'; return; }
  const bg = k === 'bad' ? '#7a1d1d' : k === 'warn' ? '#8a5a00' : k === 'ok' ? '#1c5c3a' : '#0E2233';
  const t = document.createElement('div');
  t.setAttribute('data-txt', txt);
  t.setAttribute('data-kind', k);
  if (sticky) t.setAttribute('role', 'alert');
  t.style.cssText = 'background:' + bg + ';color:#fff;padding:11px 16px;border-radius:10px;display:flex;gap:12px;align-items:flex-start;' +
    'font-size:14px;line-height:1.6;box-shadow:0 6px 20px #0006;white-space:pre-line;text-align:right;direction:rtl;pointer-events:auto;' +
    'max-width:100%;opacity:0;transition:opacity .18s';
  const sp = document.createElement('span');
  sp.style.cssText = 'flex:1';
  sp.textContent = txt;
  t.appendChild(sp);
  if (sticky) {
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = 'إغلاق';
    x.style.cssText = 'flex:none;background:transparent;color:#fff;border:1px solid #fff8;border-radius:8px;padding:5px 12px;font:inherit;cursor:pointer';
    x.onclick = function () { t.remove(); };
    t.appendChild(x);
  }
  box.appendChild(t);
  // لا يتكدس أكثر من أربع رسائل تحذير: الأقدم يُزال حتى تبقى الشاشة مقروءة
  const warns = Array.prototype.filter.call(box.children, function (ch) { return ch.getAttribute('data-kind') === 'bad' || ch.getAttribute('data-kind') === 'warn'; });
  while (warns.length > 4) { const old = warns.shift(); if (old) old.remove(); }
  requestAnimationFrame(() => { t.style.opacity = '1'; });
  if (!sticky) setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 250); }, 8000);
}
// مؤشر العمل: شريط أعلى الصفحة يظهر فور بدء أي قراءة أو كتابة، وشاشة كاملة
// عندما لا تكون هناك بيانات معروضة بعد. البيانات القديمة تبقى أثناء التحديث الهادئ
const LOAD = { n: 0, txt: '', tok: 0, slow: null, first: true, vis: false, timer: null };
function loadCss() {
  if (document.getElementById('loadCss')) return;
  const st = document.createElement('style');
  st.id = 'loadCss';
  st.textContent = '@keyframes loadSlide{0%{background-position:0 0}100%{background-position:-200% 0}}' +
    '@keyframes loadSpin{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}' +
    // صفوف هيكلية هادئة مكان الجدول أثناء أول تحميل: نفس ارتفاع الصفوف فلا يقفز التنسيق
    '.sklwrap{display:flex;flex-direction:column;gap:10px;padding:10px 2px}' +
    '.sklrow{display:flex;gap:12px;height:20px}' +
    '.sklc{display:block;height:14px;border-radius:6px;background:linear-gradient(90deg,#e7ede9,#f5f8f6,#e7ede9);background-size:200% 100%;animation:loadSlide 1.5s linear infinite}' +
    '.sklc.w1{width:20%}.sklc.w2{width:40%}.sklc.w3{width:22%}' +
    '.empty{min-height:72px}';
  (document.head || document.documentElement).appendChild(st);
}
function loadPaint() {
  // مؤشر واحد خفيف: شريط رفيع أعلى الصفحة، ولا يظهر إطلاقًا قبل نصف ثانية
  const on = LOAD.n > 0 && LOAD.vis;
  const bar = document.getElementById('loadBar');
  if (!on) {
    if (bar) bar.remove();
    if (document.body) document.body.removeAttribute('aria-busy');
    return;
  }
  loadCss();
  if (!bar) {
    const b = document.createElement('div');
    b.id = 'loadBar';
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;height:3px;z-index:130;' +
      'background:linear-gradient(90deg,#1c5c3a,#8fd0a8,#1c5c3a);background-size:200% 100%;animation:loadSlide 1.1s linear infinite';
    document.body.appendChild(b);
  }
  if (document.body) document.body.setAttribute('aria-busy', 'true');
}
// صفوف هيكلية مكان المحتوى الفارغ أثناء التحميل فقط
function skelBlock(rows) {
  const r = rows || 5;
  let h = '<div class="sklwrap" aria-hidden="true">';
  for (let i = 0; i < r; i++) h += '<div class="sklrow"><span class="sklc w1"></span><span class="sklc w2"></span><span class="sklc w3"></span></div>';
  return h + '</div>';
}
let SKELKEEP = null;
function skeletonIfLoading() {
  if (!LOAD.n || !LOAD.vis) return;
  const p = document.getElementById('page');
  if (!p) return;
  const em = p.querySelector('.empty');
  if (!em) return;
  const d = document.createElement('div');
  d.innerHTML = skelBlock(5);
  SKELKEEP = { em: em, sk: d.firstChild };
  em.replaceWith(d.firstChild);
}
// الصفوف الهيكلية بديل مؤقت: تعود الحالة الفارغة كما كانت فور انتهاء التحميل،
// فلا تبقى الشاشة تُظهر تحميلًا لا ينتهي
function skeletonRestore() {
  const k = SKELKEEP; SKELKEEP = null;
  if (!k || !k.sk || !k.em) return;
  if (!k.sk.parentNode || !document.body.contains(k.sk)) return;
  k.sk.replaceWith(k.em);
}
// كل بداية تزيد العدّاد ونهايتها تُنقصه، فلا يبقى المؤشر عالقًا إذا تداخلت عمليتان
function loadStart(txt, opts) {
  const o = opts || {};
  LOAD.n++;
  LOAD.txt = txt || LOAD.txt || 'جارٍ التحميل…';
  const tok = ++LOAD.tok;
  if (!LOAD.vis) {
    // لا يظهر شيء إن انتهت العملية أسرع من نصف ثانية
    clearTimeout(LOAD.timer);
    LOAD.timer = setTimeout(function () {
      if (LOAD.tok !== tok || !LOAD.n) return;
      LOAD.vis = true;
      loadPaint();
      skeletonIfLoading();
    }, 500);
  } else loadPaint();
  if (o.watch) {
    clearTimeout(LOAD.slow);
    LOAD.slow = setTimeout(function () {
      if (LOAD.tok !== tok || !LOAD.n) return;
      LOAD.n = 0; LOAD.txt = '';
      loadPaint();
      pageNotice('bad', o.fail || 'لم تنتهِ العملية خلال ' + Math.round(o.watch) + ' ثانية. تحقق من الاتصال ثم أعد المحاولة.', { retry: o.retry });
    }, Math.round(o.watch * 1000));
  }
}
function loadEnd() {
  LOAD.n = Math.max(0, LOAD.n - 1);
  if (!LOAD.n) {
    clearTimeout(LOAD.slow); LOAD.slow = null; LOAD.txt = '';
    clearTimeout(LOAD.timer); LOAD.timer = null; LOAD.vis = false;
    try { skeletonRestore(); } catch (e) { }
  }
  loadPaint();
}
// قراءة بيانات الشركة كاملة: المؤشر يعمل معها، ويُغلق في كل الحالات
async function fbLoadAllW() {
  loadStart('جارٍ تحميل البيانات…', { watch: 40, retry: function () { softRefresh(); } });
  try {
    let r;
    try { r = await fbLoadAll(); }
    catch (e1) {
      // إعادة محاولة تلقائية واحدة بعد ثانية، ثم نترك المعالجة المعتادة للأخطاء
      await new Promise(function (res) { setTimeout(res, 1000); });
      r = await fbLoadAll();
    }
    LOAD.first = false; syncClear(); return r;
  } catch (e2) {
    // بعد محاولتين: رسالة واحدة قصيرة، والمعروض يبقى كما هو حتى تعود الشبكة
    try { FBX.ready = true; } catch (e) { }
    if (me && db && db.users && db.users.length) {
      pageNotice('bad', 'تعذّر تحديث البيانات الآن. المعروض هو آخر ما وصل، وسنعيد المحاولة تلقائيًا.', { retry: function () { softRefresh(); } });
    }
    throw e2;
  }
  finally { loadEnd(); }
}
// إشعار الصفحة: يُقرأ على الهاتف بلا تدقيق — نجاح بلون النجاح يختفي بعد قراءته،
// ورفض يبقى حتى يُغلق ومعه زر إعادة المحاولة. لا يظهر شيء منهما إلا عند حدوث فعل
function pageNotice(kind, text, opts) {
  const o = opts || {};
  let el = document.getElementById('pageNotice');
  if (el) el.remove();
  el = document.createElement('div');
  el.id = 'pageNotice';
  el.setAttribute('data-kind', kind);
  const bad = kind === 'bad';
  el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:120;display:flex;gap:10px;align-items:center;justify-content:space-between;' +
    'background:' + (bad ? '#7a1d1d' : '#1c5c3a') + ';color:#fff;padding:14px 16px;font-size:16px;line-height:1.7;' +
    'box-shadow:0 8px 24px #0007;direction:rtl;text-align:right';
  const t = document.createElement('span');
  t.id = 'pageNoticeText';
  t.style.cssText = 'flex:1;font-weight:600';
  t.textContent = String(text || '');
  if (o.copy) {
    const cb = document.createElement('button');
    cb.type = 'button';
    cb.className = 'mini';
    cb.textContent = 'نسخ كلمة المرور';
    cb.style.cssText = 'background:#fff;color:#123;border:0;padding:8px 12px;border-radius:8px;font-weight:700;cursor:pointer';
    cb.onclick = function () {
      const done = function () { cb.textContent = 'تم النسخ'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(o.copy).then(done, done);
        else { const ta = document.createElement('textarea'); ta.value = o.copy; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); }
      } catch (e) { cb.textContent = 'حدّد النص وانسخه يدويًا'; }
    };
    t.appendChild(document.createElement('br'));
    t.appendChild(cb);
  }
  const box = document.createElement('span');
  box.style.cssText = 'display:flex;gap:8px;flex:none';
  if (o.retry) {
    const rb = document.createElement('button');
    rb.id = 'pageNoticeRetry'; rb.type = 'button'; rb.textContent = 'أعد المحاولة';
    rb.style.cssText = 'background:#fff;color:' + (bad ? '#7a1d1d' : '#1c5c3a') + ';border:0;border-radius:8px;padding:9px 14px;font:inherit;font-weight:700;cursor:pointer';
    rb.onclick = function () { el.remove(); try { o.retry(); } catch (e) { } };
    box.appendChild(rb);
  }
  const cb = document.createElement('button');
  cb.id = 'pageNoticeClose'; cb.type = 'button'; cb.textContent = 'إخفاء';
  cb.style.cssText = 'background:transparent;color:#fff;border:1px solid #fff7;border-radius:8px;padding:9px 14px;font:inherit;cursor:pointer';
  cb.onclick = function () { el.remove(); };
  box.appendChild(cb);
  el.appendChild(t); el.appendChild(box);
  document.body.appendChild(el);
  if (!bad) setTimeout(function () { if (document.body.contains(el)) el.remove(); }, 9000);
  return el;
}
// تأكيد داخل الشاشة: يرجع وعدًا، ولا يفتح نافذة المتصفح
function uiConfirm(text, danger) {
  if (window.__test_mode && window.__nativeConfirm) return Promise.resolve(window.__nativeConfirm(String(text || '')));
  // كل تأكيد على حذف أو تصفير أو تراجع يُعرض بزر أحمر
  if (danger === undefined) danger = /حذف|تحذف|تصفير|تراجع|إلغاء إسناد|مسح/.test(String(text || ''));
  return new Promise(function (resolve) {
    const back = document.createElement('div');
    back.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:90;display:flex;align-items:center;justify-content:center;padding:18px';
    const box = document.createElement('div');
    box.style.cssText = 'background:#12293d;color:#fff;border-radius:14px;padding:18px;max-width:min(92vw,520px);width:100%;box-shadow:0 12px 40px #0008';
    const msg = document.createElement('div');
    msg.textContent = String(text || '');
    msg.style.cssText = 'font-size:15px;line-height:1.8;white-space:pre-line;margin-bottom:14px';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:flex-start';
    const yes = document.createElement('button');
    yes.textContent = 'تأكيد';
    yes.style.cssText = 'background:' + (danger ? '#7a1d1d' : '#1f6feb') + ';color:#fff;border:0;border-radius:9px;padding:10px 20px;font:inherit;cursor:pointer';
    const no = document.createElement('button');
    no.textContent = 'إلغاء';
    no.style.cssText = 'background:transparent;color:#fff;border:1px solid #ffffff55;border-radius:9px;padding:10px 20px;font:inherit;cursor:pointer';
    const done = v => {
      back.remove(); resolve(v);
      // تأكيد أُلغي: يُفرج عن أي قفل انتظار في النموذج فورًا، فالعملية انتهت بلا كتابة
      if (!v) { try { document.dispatchEvent(new CustomEvent('uicancel')); } catch (e) { } }
    };
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    back.onclick = ev => { if (ev.target === back) done(false); };
    row.appendChild(yes); row.appendChild(no);
    box.appendChild(msg); box.appendChild(row); back.appendChild(box);
    document.body.appendChild(back);
    no.focus();
  });
}
// أرقام محفوظة: تُعلَّم بوضوح حتى لا تبدو حديثة
function cacheNote() {
  return FBX.cached ? '<div class="filters"><span class="chip s-2">أرقام محفوظة من آخر فتح — تُحدَّث الآن</span></div>' : '';
}
function fbSyncChip() {
  try { unsavedBanner(); } catch (e) { }
  if (!FB_ONLINE) return;
  // لا شارة ولا رقم أثناء الحفظ أو الانتظار: التحذير يظهر فقط عند فشل حقيقي (شريط أسفل الشاشة)
  if (FBX.cached) { fbSetSync('بيانات محفوظة من آخر فتح — تُحدَّث الآن', true); return; }
  fbSetSync('', false);
}
// إعادة إرسال ما بقي من جلسة سابقة، ودمجه في الذاكرة حتى تعرضه الشاشات
async function fbResumeOutbox() {
  if (!FB_ONLINE || !FBX) return;
  // صفوف مستخدم آخر على نفس الجهاز لا تُرسل باسمنا
  const mine = (me && me.uid) || '';
  const all = outboxRead();
  const foreign = all.filter(e => e.u && mine && e.u !== mine);
  if (foreign.length) outboxDrop(foreign.map(e => e.c + '/' + e.id));
  const list = all.filter(e => !e.u || !mine || e.u === mine);
  if (!list.length) { fbSyncChip(); return; }
  const done = [];
  for (const e of list) {
    try {
      // هل التغيير على الخادم أصلًا؟ تأكيد ضاع قبل إغلاق الصفحة لا يُعاد إرساله ولا يُعرض كتحذير
      let sn = null;
      try { sn = await FBX.db.collection(e.c).doc(String(e.id)).get(); } catch (e2) { sn = null; }
      const srv = sn && sn.exists ? (sn.data() || {}) : null;
      if (e.del ? !srv : (srv && fbSameRow(e.data || {}, srv))) { done.push(e); continue; }
      const r = await fbPushDoc(e);
      if (r && r.conflict && e.del) { await refusedDelete(e, null); done.push(e); continue; }
      if (r && r.conflict) {
        notify(['manager', 'staff'], 'لم يُنفَّذ تعديل ' + (e.c === 'orders' ? 'الشحنة ' + code(e.data || e.base || {}) : 'سجل') + ' لأن جهازًا آخر عدّله — راجعه');
        done.push(e); continue;
      }
      done.push(e);
      if (e.del) afterDelete(e);
      applyOutbox(e, r && r.data);
    } catch (err) {
      if (e.del) { await refusedDelete(e, err); done.push(e); continue; }
      if (await refusedWrite(e, err)) { done.push(e); continue; }
      outboxAttempt(e.c + '/' + e.id, outboxWhyOf(err));
      break;
    }
  }
  outboxDrop(done.map(e => e.c + '/' + e.id));
  if (done.length) {
    FBX.snap = fbSnapshot();
    render();
  }
  fbSyncChip();
}
function applyOutbox(e, written) {
  if (e.c === 'settings') { if (written) db.settings = Object.assign({}, db.settings, written); return; }
  const rows = db[e.c] || [];
  const i = rows.findIndex(x => String(fbKey(e.c, x)) === String(e.id));
  if (e.del) { if (i >= 0) db[e.c] = rows.filter((x, j) => j !== i); return; }
  const doc = written || e.data;
  if (i >= 0) rows[i] = Object.assign({}, rows[i], doc);
  else if (doc) { db[e.c] = rows.concat([Object.assign({}, doc)]); }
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
  loadStart('جارٍ قراءة الطلبات…', { watch: 60, retry: function () { if (FBX && FBX.more) fbLoadRest(); } });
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
    loadEnd();
    loadChip();
  }
}
window.addEventListener('online', () => {
  if (!FB_ONLINE) return;
  fbResumeOutbox();
  fbQueue(true);
  if (FBX && FBX.more) fbLoadRest();
});
// لا يضيع تغيير عند إغلاق التبويب أو تصغير المتصفح: نحفظه ثم نرسل فورًا
document.addEventListener('visibilitychange', () => {
  if (!FB_ONLINE) return;
  if (document.visibilityState === 'hidden') { fbPersistNow(); fbQueue(true); }
  else {
    // العودة إلى التبويب: تُقرأ الأرقام من جديد. التحديث الدوري لا يعمل والتبويب مخفي،
    // فبدونه تبقى الرئيسية تعرض مستحقات قديمة بعد تسليم جاء من جهاز آخر
    fbCheckSelf();
    if (typeof fbTouchRefresh === 'function') fbTouchRefresh();
  }
});
// لا يكفي تنبيه اللحظة: نتحقق من حالة الحساب دوريًا وعند العودة إلى التبويب
function fbCheckSelf() {
  if (!FB_ONLINE || !FBX || !FBX.user) return Promise.resolve();
  return FBX.db.doc('users/' + FBX.user.uid).get().then(d => {
    if (!d.exists || (d.data() || {}).on === false) {
      clearInterval(FBX.selfT);
      FBX.auth.signOut();
      $('#loginErr').textContent = 'حسابك موقوف. تواصل مع المدير.';
    }
  }).catch(() => { });
}
window.addEventListener('pagehide', () => { if (FB_ONLINE) { fbPersistNow(); fbQueue(true); } });
async function fbLoadAll() {
  const f = FBX.db, uid = FBX.user.uid, role = me.fbRole;
  // صفوف العرض التجريبية تُزال من الذاكرة المحلية بعد الاتصال، فلا تُكتب إلى الشركة
  if (db && Array.isArray(db.users)) db.users = db.users.filter(u => !u.demo);
  const grab = async (name) => {
    // مستند المستخدم قُرئ بالفعل في فحص الجلسة، فلا نقرأه مرة ثانية
    if (name === 'users' && !FB_BACKOFFICE[role] && FBX.selfDoc) return [FBX.selfDoc];
    // المال يُقرأ لصاحب العلاقة فقط: المكتب المالي كله، والتاجر مدفوعاته، والمندوب عمولاته
    const moneyRole = ['owner', 'manager', 'accountant'].indexOf(role) >= 0;
    // الدليل للمكتب فقط: المندوب يأخذ اسم التاجر وهاتفه من شحناته
    if (name === 'directory' && (role === 'merchant' || role === 'courier')) return [];
    if (name === 'priceLists' && role === 'courier') return [];
    if (name === 'edits' && role === 'courier') return [];
    if (!moneyRole && ['audit', 'custodies', 'commLedger', 'pays'].indexOf(name) >= 0 &&
      !(name === 'pays' && role === 'merchant') && !(name === 'commLedger' && role === 'courier')) {
      // غير المكتب المالي يقرأ إقفال اليوم فقط (المكتب والمندوب)، لأن شاشاته تمنع التعديل على يوم مُغلق
      if (name !== 'custodies' || role === 'merchant') return [];
      try {
        const ss = await f.collection('custodies').where('type', '==', 'dayclose').get();
        return ss.docs.map(d => Object.assign({}, d.data() || {}, { fbId: d.id }));
      } catch (e) { console.warn('fb read custodies', (e && (e.code || e.message)) || e); return []; }
    }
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
      else if (role === 'sales') {
        // مندوب المبيعات يرى تجاره فقط، لا كل شحنات الشركة
        const ids = (data.users || []).filter(u => Number(u.salesId) === Number(me.id)).map(u => Number(u.id)).filter(x => x);
        if (!ids.length) return [];
        if (ids.length <= 10) ref = ref.where('merchantId', 'in', ids);
        else {
          const parts = [];
          for (const mid2 of ids) {
            const q2 = name === 'orders' ? f.collection('orders').where('merchantId', '==', mid2) : f.collection('pickups').where('merchantId', '==', mid2);
            const ss = await q2.get();
            ss.docs.forEach(d => { const o = d.data() || {}; o.fbId = d.id; parts.push(o); });
          }
          return parts;
        }
      }
    }
    if (name === 'pays' && role === 'merchant') ref = ref.where('merchantId', '==', Number(me.id));
    if (name === 'priceLists' && role === 'merchant') ref = ref.where('id', '==', Number(me.priceList) || 0);
    if (name === 'commLedger' && role === 'courier') ref = ref.where('courierId', '==', Number(me.id));
    if (name === 'edits' && role === 'merchant') ref = ref.where('merchantId', '==', Number(me.id));
    if (name === 'notifs' && (role === 'merchant' || role === 'courier')) ref = ref.where('uids', 'array-contains', Number(me.id));
    const s = await ref.get();
    return s.docs.map(d => { const o = d.data() || {}; o.fbId = d.id; return o; });
  };
  const data = {};
  // المستخدمون أولًا: بعض الأدوار تبني قراءاتها على قائمة التجار
  try { data.users = await grab('users'); }
  catch (e) { data.users = null; console.warn('fb read users', (e && (e.code || e.message)) || e); }
  if (data.users === null) throw new Error('users-unreadable');
  // الباقي معًا: لا ينتظر أي منها الآخر، فيقل عدد الرحلات المتتابعة من 12 إلى 2
  const rest = FB_COLLS.filter(n => n !== 'users');
  const jobs = rest.map(n => grab(n).then(v => [n, v]).catch(e => { console.warn('fb read ' + n, (e && (e.code || e.message)) || e); return [n, null]; }));
  if (FB_BACKOFFICE[role]) jobs.push(fbOrdersCount().then(c => ['__count', c]).catch(() => ['__count', null]));
  jobs.push(f.doc('settings/main').get().then(d => ['__settings', d.exists ? d.data() : null]).catch(() => ['__settings', null]));
  const done = await Promise.all(jobs);
  done.forEach(pair => { if (pair[0] === '__count') FBX.count = pair[1]; else if (pair[0] === '__settings') data.__settings = pair[1]; else data[pair[0]] = pair[1]; });
  const st = data.__settings;

  // معرّفات الحسابات التي قرأها الخادم: هي وحدها تُعرض في قوائم الاختيار
  FBX.uids = (data.users || []).map(u => String(u.id));
  const users = (data.users || []).map((u, i) => {
    const fbRole = u.role || 'warehouse';
    return Object.assign({}, u, {
      id: Number(u.id) || (i + 1), uid: u.fbId, fbRole: fbRole, email: u.email || '',
      name: String(u.name || '').trim(),
      phone: u.phone || '', username: u.username || '', emailInternal: !!u.emailInternal,
      role: FB_APP_ROLE[fbRole] || 'staff',
      perms: (fbRole === 'merchant')
        ? MPERMS_DEFAULT.concat((Array.isArray(u.perms) ? u.perms : []).filter(p => MPERMS_DEFAULT.indexOf(p) < 0 && p !== 'audit.view'))
        : (Array.isArray(u.perms) ? u.perms : (FB_PERMS[fbRole] || [])),
      createdBy: Number(u.createdBy) || 0,
      on: u.on !== false
    });
  });
  const dir = {};
  // الدليل يحمل بيانات التاجر التي يحتاجها المندوب: الاسم والهاتف والمحافظة والعنوان
  const loadedDir = {};
  (data.directory || []).forEach(d => {
    loadedDir[String(d.id)] = d;
    dir[String(d.id)] = { name: d.name, role: d.role, uid: d.uid || d.fbId, phone: d.phone || '', gov: d.gov || '', addr: d.addr || '' };
  });
  users.forEach(u => { dir[String(u.id)] = { name: u.name, role: u.fbRole, uid: u.uid, phone: u.phone || '', gov: u.gov || '', addr: u.addr || '' }; });

  const plain = k => (data[k] || []).map(x => Object.assign({}, x, { id: Number(x.id) || x.id }));
  db = {
    users: users, dir: dir,
    orders: plain('orders'), pickups: plain('pickups'), edits: plain('edits'),
    notifs: plain('notifs'), audit: plain('audit'),
    priceLists: plain('priceLists'), branches: plain('branches'),
    pays: plain('pays'), custodies: plain('custodies'), commLedger: plain('commLedger'),
    settings: Object.assign({
      company: 'METEORS EXPRESS', numStart: 130, currency: 'ج.م', maxAttempts: 3,
      requireRemit: 1, branchScope: 0, cashLimit: 3000,
      attemptReasons: ATT_DEFAULT.slice(), returnReasons: RET_DEFAULT.slice()
    }, st || {})
  };
  // مسودة رفضها الخادم تعود إلى الشاشة بعد أي تحديث، فلا يضيع ما كتبه المستخدم
  Object.keys(FBX.hold || {}).forEach(k => {
    const parts = k.split('/'), c = parts[0], id = parts.slice(1).join('/');
    if (!db[c] || !Array.isArray(db[c])) return;
    if (db[c].some(x => String(fbKey(c, x)) === String(id))) return;
    db[c].unshift(Object.assign({}, FBX.hold[k], { id: Number(id) || id }));
  });
  if (!db.branches.some(b => Number(b.id) === 1)) db.branches.unshift({ id: 1, name: 'الجيزة', main: !db.branches.some(b => b.main) });
  if (Array.isArray(db.settings.attemptReasons)) db.settings.attemptReasons = fixReasons(db.settings.attemptReasons);
  if (Array.isArray(db.settings.returnReasons)) db.settings.returnReasons = fixReasons(db.settings.returnReasons);
  // الأحدث أولًا في السجلات، فلا يتغير ترتيبها بعد التحديث الهادئ
  const byTs = (a, b) => String((b && b.ts) || '').localeCompare(String((a && a.ts) || ''));
  ['pays', 'custodies', 'audit', 'notifs', 'edits', 'pickups'].forEach(c => { if (Array.isArray(db[c])) db[c].sort(byTs); });
  // العدّاد مشترك: قوائم الأسعار والفروع تأخذ أرقامها منه أيضًا، فلا يصح أن يعود للوراء بعد إعادة التحميل
  // العدّاد مشترك بين كل السجلات: أي مجموعة تُصرف منها أرقام يجب أن تدخل في حساب الأعلى
  const numIds = arr => (arr || []).map(x => Number(x && x.id)).filter(n => isFinite(n) && n > 0);
  const ids = [].concat(numIds(db.users), numIds(db.orders), numIds(db.pickups), numIds(db.notifs),
    numIds(db.priceLists), numIds(db.branches), numIds(db.edits), numIds(db.audit), numIds(db.commLedger), numIds(db.custodies));
  db.seq = Math.max.apply(null, [Number((st || {}).seq) || 0].concat(ids.filter(x => typeof x === 'number' && isFinite(x)))) + 1;
  db.wbPaper = db.settings.wbPaper || 'a4'; db.wbPer = db.settings.wbPer || 1;
  dirFromOrders();
  save();
  FBX.ver = {};
  FB_COLLS.forEach(c => {
    const rows = c === 'directory' ? fbDirRows() : (db[c] || []);
    rows.forEach(x => { FBX.ver[c + '/' + fbKey(c, x)] = Number(x.v) || 0; });
  });
  FBX.snap = fbSnapshot();
  outboxDropStale();   // ما بقي في قائمة الإرسال بعد تحميل كامل صار مطابقًا للخادم
  outboxDemote();      // فشل قديم: يُعاد بهدوء، ويظهر مرة أخرى فقط إن فشل الآن
  FBX.ready = true;
  // المسودة المحجوزة لا تدخل بصمة «ما أُرسل»، فتُرسل عند رفع الحجز
  Object.keys(FBX.hold || {}).forEach(k => {
    const parts = k.split('/');
    if (FBX.snap[parts[0]]) delete FBX.snap[parts[0]][parts.slice(1).join('/')];
  });
  // دليل قديم بلا هاتف/محافظة/عنوان للتاجر: نكمل الصفوف الناقصة في أول اتصال
  if (me && FB_BACKOFFICE[me.fbRole]) {
    // صفوف دليل بلا مستخدم (حساب محذوف): تُزال تلقائيًا حتى لا يبقى اسم في الدليل
    const known = {};
    (db.users || []).forEach(u => { known[String(u.id)] = 1; });
    Object.keys(loadedDir).forEach(k => {
      if (!known[k]) {
        try { FBX.db.collection('directory').doc(k).delete().catch(function () { }); } catch (e) { }
        delete dir[k];
      }
    });
    let needDir = false;
    fbDirRows().forEach(r => {
      const k = String(r.id), was = loadedDir[k] || {};
      const diff = String(was.phone || '') !== String(r.phone || '') || String(was.gov || '') !== String(r.gov || '') ||
        String(was.addr || '') !== String(r.addr || '') || String(was.name || '') !== String(r.name || '');
      if (diff) { delete FBX.snap.directory[k]; needDir = true; }
    });
    if (needDir) fbQueue();
  }
  fbResumeOutbox();
}
// مفاتيح البيانات: كل ما عداها حالة شاشة يجب أن تبقى بعد التحديث الهادئ
const DB_DATA_KEYS = ['users', 'dir', 'orders', 'pickups', 'edits', 'notifs', 'audit', 'priceLists', 'branches',
  'pays', 'custodies', 'commLedger', 'settings', 'seq', 'wbPaper', 'wbPer'];
function softRefresh() {
  // لا إعادة رسم وفيها حفظ معلّق: كانت تُعيد زر النموذج مفتوحًا قبل الجواب
  if (pendAny()) return Promise.resolve();
  const old = db;
  const oldSearch = searchQ;
  return fbLoadAllW().then(function () {
    Object.keys(old).forEach(function (k) {
      if (DB_DATA_KEYS.indexOf(k) < 0) db[k] = old[k];
    });
    searchQ = oldSearch;
    dirFromOrders();
    render();
    fbSyncChip();
  }).catch(function () { });
}
async function fbSession(u) {
  // حالة الدخول قد تُبلَّغ مرتين لنفس المستخدم: نحمّل مرة واحدة
  if (FBX.sessionUid === u.uid && FBX.sessionDone) return;
  // جهاز يتبدّل عليه الحساب: بصمة الحساب السابق لا تُقارَن بحساب آخر،
  // وإلا ظنّ النظام أن صفوفًا اختفت فحاول حذفها من الخادم
  if (FBX.sessionUid && FBX.sessionUid !== u.uid) { FBX.snap = {}; FBX.ver = {}; FBX.hold = {}; FBX.after = {}; }
  FBX.sessionUid = u.uid; FBX.sessionDone = false;
  FBX.user = u;
  fbBusy = true;
  // أول رسم فوري من آخر نسخة محفوظة على الجهاز: قبل SDK وقبل أي انتظار للشبكة
  let lastUid = '';
  try { lastUid = localStorage.getItem('meteors_last_uid') || ''; } catch (e) { lastUid = ''; }
  if (!FBX.painted && db && (db.users || []).length && lastUid === u.uid) {
    const cu = (db.users || []).find(x => x.uid === u.uid);
    if (cu) {
      me = Object.assign({}, cu, { uid: u.uid, fbRole: cu.fbRole || cu.role || 'warehouse', role: FB_APP_ROLE[cu.fbRole || cu.role] || cu.role || 'staff',
        perms: Array.isArray(cu.perms) ? cu.perms : (FB_PERMS[cu.fbRole || cu.role] || []) });
      FBX.cached = true;
      FBX.painted = true;
      // آخر شاشة كان عليها الجهاز تعود مع أول رسم، فلا يظهر شيء ثم يُستبدل
      try {
        const lv = localStorage.getItem('meteors_view') || '';
        if (lv && VIEWS_OK.indexOf(lv) >= 0) db.view = lv;
      } catch (e) { }
      $('#login').hidden = true; $('#app').hidden = false;
      render(); fbSyncChip();
    }
  }
  // SDK Firestore ينزل الآن فقط، بعد أن صار هناك من يدخل (ويُنتظر هنا لأن قراءة السجل تحتاجه)
  try { await fbLoadFirestore(); }
  catch (e) {
    fbBusy = false; fbRetry = u; FB_ONLINE = false; me = null;
    console.warn('firestore sdk', (e && e.message) || e);
    $('#loginErr').textContent = 'تعذّر تحميل خدمة البيانات. تحقق من الاتصال ثم أعد المحاولة.';
    render(); return;
  }
  // قراءة سجل المستخدم: خطأ الشبكة يُعاد، ولا يعني أبدًا أن الحساب غير مسجل
  let snap = null, lastErr = null;
  for (let i = 0; i < 5; i++) {
    try { snap = await FBX.db.doc('users/' + u.uid).get(); lastErr = null; break; }
    catch (e) {
      // القواعد ترفض قراءة سجل غير موجود: الحساب ليس من الشركة، وليس انقطاع شبكة
      if (String((e && (e.code || e.message)) || '').indexOf('permission-denied') >= 0) {
        fbBusy = false; fbRetry = null; await FBX.auth.signOut();
        $('#loginErr').textContent = 'هذا الحساب غير مسجل في الشركة. تواصل مع المدير.';
        render(); return;
      }
      lastErr = e; await new Promise(r => setTimeout(r, 700 * (i + 1)));
    }
  }
  if (lastErr) {
    fbBusy = false; fbRetry = u; FB_ONLINE = false; me = null;
    console.warn('fb user doc', (lastErr && (lastErr.code || lastErr.message)) || lastErr);
    render(); return;
  }
  if (!snap || !snap.exists) { fbBusy = false; await FBX.auth.signOut(); $('#loginErr').textContent = 'هذا الحساب غير مسجل في الشركة. تواصل مع المدير.'; render(); return; }
  const d = snap.data() || {};
  if (d.on === false) { fbBusy = false; await FBX.auth.signOut(); $('#loginErr').textContent = 'الحساب موقوف.'; render(); return; }
  // نحتفظ بمستند المستخدم من فحص الجلسة بدل قراءته مرة ثانية في التحميل
  FBX.selfDoc = Object.assign({}, d, { fbId: u.uid });
  FB_ONLINE = true;
  const fbRole = d.role || 'warehouse';
  me = Object.assign({}, d, {
    uid: u.uid, fbRole: fbRole, id: Number(d.id) || 0,
    role: FB_APP_ROLE[fbRole] || 'staff',
    // مصفوفة فارغة في مستند قديم = صلاحيات الدور، لا «بلا صلاحيات»
    perms: (Array.isArray(d.perms) && d.perms.length) ? d.perms : (FB_PERMS[fbRole] || []).slice(),
    on: true, name: d.name || u.email
  });
  resetLock();
  // الهيكل يظهر الآن؛ البيانات تملؤه بعد قليل
  if (!FBX.painted) { $('#login').hidden = true; $('#app').hidden = false; render(); }
  FBX.painted = true;
  // تحميل بقية البيانات: نُعيد المحاولة عند انقطاع مؤقت بدل الرجوع لشاشة الدخول
  let loadErr = null;
  for (let i = 0; i < 3; i++) {
    try { await fbLoadAllW(); loadErr = null; break; }
    catch (e) { loadErr = e; await new Promise(r => setTimeout(r, 900 * (i + 1))); }
  }
  if (loadErr) {
    fbBusy = false; fbRetry = u; FB_ONLINE = false; me = null;
    console.warn('fb load', (loadErr && (loadErr.code || loadErr.message)) || loadErr);
    render(); return;
  }
  me = db.users.find(x => x.uid === u.uid) || me;
  // حساب جديد لم يعيّن كلمة مروره بعد: نفتح له شاشة كلمة المرور أولًا
  if (me && me.mustChange) { db.view = 'pass'; render(); }
  FBX.cached = false;
  try { localStorage.setItem('meteors_last_uid', u.uid); } catch (e) { }
  fbSyncChip();
  if (FBX.watch) { try { FBX.watch(); } catch (e) { } }
  FBX.watch = FBX.db.doc('users/' + u.uid).onSnapshot(s => {
    // نسخة الكاش ليست دليلًا على حذف الحساب: لا نخرج إلا بتأكيد من الخادم
    if (s.metadata && s.metadata.fromCache) return;
    if (!s.exists) { FBX.auth.signOut(); $('#loginErr').textContent = 'هذا الحساب غير مسجل في الشركة. تواصل مع المدير.'; return; }
    if ((s.data() || {}).on === false) { FBX.auth.signOut(); $('#loginErr').textContent = 'الحساب موقوف.'; }
  }, () => { });
  fbBusy = false; fbRetry = null; FBX.sessionDone = true;
  clearInterval(FBX.selfT);
  FBX.selfT = setInterval(() => { fbCheckSelf(); }, 45000);
  // تحديث هادئ: يعيد قراءة البيانات كل 20 ثانية إن لم يكن هناك تعديل غير مُرسل أو حقل مفتوح
  clearInterval(FBX.pollT);
  FBX.pollT = setInterval(function () {
    if (!FB_ONLINE || FBX.busy || document.hidden || outboxCount() || pendAny()) return;
    const a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
    softRefresh();
  }, 20000);
  const bp = brandParts();
  document.title = bp.big + ' ' + bp.small;
  clearSearch();
  try {
    const lv = localStorage.getItem('meteors_view') || '';
    db.view = lv && VIEWS_OK.indexOf(lv) >= 0 ? lv : '';
  } catch (e) { db.view = ''; }
  // هل يمكن فتح قفل هذه الجلسة أصلًا؟ يُعرف مرة واحدة عند الدخول
  FBX.lockEmail = '';
  FBX.lockChecked = false;
  authEmailOf((db.users || []).find(v => v.id === me.id) || {}).then(function (em) {
    FBX.lockEmail = em || '';
    FBX.lockChecked = true;
  }).catch(function () { FBX.lockEmail = ''; FBX.lockChecked = true; });
  render();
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
  return 'لم تتم العملية. أعد المحاولة.';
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
  const userDoc = {
    id: d.id, name: d.name, email: d.email, emailInternal: !!d.emailInternal,
    phone: d.phone || '', username: d.username || '',
    role: d.fbRole, on: d.on !== false, branch: d.branch || 1, perms: d.perms || [],
    createdBy: Number(d.createdBy) || 0
  };
  // قائمة أسعار التاجر جزء من حسابه: بلا كتابتها لا يستطيع رفع بوليصة واحدة
  if (d.fbRole === 'merchant') userDoc.priceList = Number(d.priceList) || 0;
  if (d.mustChange) userDoc.mustChange = true;
  await FBX.db.collection('users').doc(newUid).set(userDoc, { merge: false });
  const dirDoc = { id: d.id, name: d.name, role: d.fbRole, uid: newUid };
  if (d.role === 'merchant' || d.fbRole === 'merchant') { dirDoc.phone = d.phone || ''; dirDoc.gov = d.gov || ''; dirDoc.addr = d.addr || ''; }
  await FBX.db.collection('directory').doc(String(d.id)).set(dirDoc, { merge: false });
  const keys = [];
  if (d.phone) keys.push(normIdent(d.phone));
  if (d.username) keys.push(normIdent(d.username));
  for (const k of keys) {
    if (!k) continue;
    await FBX.db.collection('identifiers').doc(k).set({ email: d.email }, { merge: false });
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
  const fit = () => { document.body.style.paddingTop = (d.getBoundingClientRect().height + 8) + 'px'; };
  fit();
  requestAnimationFrame(fit);
  setTimeout(fit, 300);
}
// الشاشات التي يجوز أن تعود إليها الصفحة بعد إعادة التحميل
const VIEWS_OK = ['dash', 'sdash', 'smer', 'ship', 'import', 'reports', 'ret', 'csdash', 'follow', 'batch', 'money',
  'edits', 'pick', 'branch', 'acc', 'report', 'own', 'maccounts', 'caccounts', 'cashboard', 'aging', 'dayclose',
  'ledger', 'settings', 'brs', 'prices', 'users', 'pass', 'notifs', 'audit', 'mdash', 'mpick', 'mprices', 'mprof',
  'macc', 'cdash', 'cpick', 'cash'];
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
      if (!u) { FBX.user = null; FBX.sessionUid = null; FBX.sessionDone = false; FBX.selfDoc = null; FB_ONLINE = false; me = null; fbRetry = null; FBX.painted = false; FBX.cached = false; try { localStorage.removeItem('meteors_last_uid'); } catch (e) { } render(); return; }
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
// نموذج الدخول يشرح خطأه بنفسه، فلا نافذة من المتصفح بلغة أخرى
try { $('#fbLogin').setAttribute('novalidate', ''); } catch (e) { }
$('#fbLogin').addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const ident = String(fd.get('ident') || '').trim();
  const pass = String(fd.get('password') || '');
  $('#loginErr').textContent = '';
  if (!ident || !pass) { $('#loginErr').textContent = 'اكتب بيانات الدخول.'; return; }
  if (!FBX) {
    const u = demoFind(ident, pass);
    if (!u) { $('#loginErr').textContent = 'البيانات غير صحيحة. أعد المحاولة.'; return; }
    me = u; db.view = ''; clearSearch(); sessionStorage.setItem(SKEY, u.id); render();
    return;
  }
  // نبدأ تنزيل SDK بالتوازي مع طلب الدخول بدل انتظاره بعده
  try { if (FBX && !FBX.db) fbLoadFirestore().catch(function () { }); } catch (e) { }
  fbSignIn(ident, pass).catch(err => {
    $('#loginErr').textContent = fbLoginMsg(err);
  });
});
if (!FBX) restore();
render();
// تنزيل SDK هادئ بعد أول رسم: أول فتح يبقى خفيفًا، ومن يسجّل الدخول يجده جاهزًا
if (FBX) setTimeout(function () { try { fbLoadFirestore().catch(function () { }); } catch (e) { } }, 1500);