/* Orbit Frontier — Persian / English. T('English text') returns the text in the current language. */
(() => {
  const FA = {
    'ORBIT': 'مرز', 'FRONTIER': 'مدار', 'LIVE MULTIPLAYER': 'چندنفره‌ی زنده',
    'BEST': 'رکورد', 'COINS': 'سکه', '▶ PLAY': '▶ بازی', '👥 MULTIPLAYER': '👥 چندنفره', '🚀 HANGAR': '🚀 آشیانه',
    'HOW TO PLAY': 'راهنما', 'OK': 'باشه', 'HANGAR': 'آشیانه', 'BACK': 'برگشت', 'MULTIPLAYER': 'چندنفره',
    'PILOT NAME': 'نام خلبان', 'Pilot': 'خلبان', '⚡ QUICK PUBLIC ROOM': '⚡ اتاق عمومی سریع', '➕ CREATE PRIVATE ROOM': '➕ ساخت اتاق خصوصی',
    'ROOM CODE': 'کد اتاق', 'JOIN': 'ورود', 'ROOM': 'اتاق', '🔗 COPY INVITE LINK': '🔗 کپی لینک دعوت', 'PILOTS': 'خلبان‌ها',
    '🚀 START RACE': '🚀 شروع مسابقه', 'Waiting for the host to start…': 'منتظر شروع میزبان…', 'LEAVE ROOM': 'خروج از اتاق',
    'ALTITUDE': 'ارتفاع', 'RACE ALTITUDE': 'ارتفاع مسابقه', 'PERFECTS': 'پرفکت‌ها', 'MAX COMBO': 'بیشترین کمبو',
    '↻ RETRY': '↻ دوباره', '🚀 REMATCH': '🚀 مسابقه‌ی دوباره', 'MENU': 'منو', '★ NEW BEST ★': '★ رکورد تازه ★',
    'PIONEER': 'پیشگام', 'FALCON': 'شاهین', 'COMET': 'دنباله‌دار', 'TITAN': 'تایتان', 'NOVA': 'نوا', 'AURUM': 'زرین',
    'The classic 3-stage launcher': 'پرتابگر کلاسیک سه‌طبقه', '4 stages, reusable look': 'چهار طبقه، ظاهر بازگشت‌پذیر',
    'Hotter engines + boost': 'موتور داغ‌تر + بوست', 'Heavy 5-stage lifter': 'پرتابگر سنگین پنج‌طبقه',
    'Plasma drive, big boost': 'پیشران پلاسما، بوست بزرگ', '6 golden stages': 'شش طبقه‌ی طلایی',
    'CRUISING ALTITUDE': 'ارتفاع پرواز', 'STRATOSPHERE': 'پوشن‌سپهر', 'WELCOME TO SPACE!': 'به فضا خوش آمدی!', 'LOW ORBIT': 'مدار پایین',
    'ISS ORBIT': 'مدار ایستگاه فضایی', '1,000 KM!': '۱٬۰۰۰ کیلومتر!', 'DEEP SPACE': 'فضای ژرف', 'LEGEND': 'افسانه',
    'TROPOSPHERE': 'وردسپهر', 'MESOSPHERE': 'میان‌سپهر', 'THERMOSPHERE': 'گرماسپهر', 'LOW EARTH ORBIT': 'مدار پایین زمین', 'HIGH ORBIT': 'مدار بالا',
    'LATE': 'دیر', 'PERFECT!': 'عالی!', 'PERFECT': 'عالی', 'GOOD': 'خوب', 'TOO EARLY': 'زود', 'CAPSULE · BOOST!': 'کپسول · بوست!', 'CAPSULE': 'کپسول',
    'EMPTY!': 'خالی شد!', 'SHIELD SAVED YOU': 'سپر نجاتت داد', 'OUCH!': 'آخ!', '+FUEL': '+سوخت', 'SHIELD': 'سپر', 'MAGNET': 'آهنربا',
    'KÁRMÁN LINE · 100 KM': 'خط کارمن · ۱۰۰ کیلومتر', 'METRES': 'متر', 'KM': 'کیلومتر', 'BOOST': 'بوست', 'FUEL': 'سوخت', 'TAP!': 'بزن!',
    'km/h': 'کیلومتر/ساعت', 'COMBO': 'کمبو', 'TAP TO LAUNCH': 'برای پرتاب بزن',
    'Tap = release stage · ◀ ▶ steer': 'ضربه = جدا کردن طبقه · ◀ ▶ فرمان',
    'SPACE / CLICK = launch & release stage · ← → steer': 'Space / کلیک = پرتاب و جدا کردن طبقه · ← → فرمان',
    'Release in the GREEN zone →': 'در ناحیه‌ی سبز جدا کن ←', 'GO!': 'برو!', 'RACE STARTS': 'شروع مسابقه', 'TAP TO\nCHANGE': 'بزن تا\nجدا شه',
    'stages': 'طبقه', 'SELECTED': 'انتخاب‌شده', 'SELECT': 'انتخاب', 'unlocked!': 'باز شد!', 'HOST': 'میزبان', 'YOU': 'تو',
    'A race is in progress. You will join the next one.': 'یک مسابقه در جریان است. در مسابقه‌ی بعدی وارد می‌شوی.',
    '🚀 START (waiting for pilots)': '🚀 شروع (منتظر خلبان‌ها)', 'Invite link copied!': 'لینک دعوت کپی شد!', 'Network error': 'خطای شبکه',
    'The host left. Room closed.': 'میزبان رفت؛ اتاق بسته شد.', 'flying': 'در پرواز', '🏆 You won the race!': '🏆 مسابقه را بردی!', 'wins!': 'برنده شد!',
    'Others are still flying…': 'بقیه هنوز در پروازند…', 'Waiting for host rematch.': 'منتظر مسابقه‌ی دوباره‌ی میزبان.',
    '⚠ Multiplayer library could not load (offline?). Single player still works.': '⚠ کتابخانه‌ی چندنفره بارگذاری نشد (آفلاینی؟). تک‌نفره کار می‌کند.',
    'Unknown error': 'خطای ناشناخته', 'Room not found. Check the code.': 'اتاق پیدا نشد؛ کد را بررسی کن.', 'That room code is taken, try again.': 'این کد گرفته شده، دوباره امتحان کن.',
    'Could not reach the matchmaking broker. Check your internet.': 'به سرور هماهنگی وصل نشدیم؛ اینترنت را بررسی کن.', 'This browser does not support WebRTC.': 'این مرورگر از WebRTC پشتیبانی نمی‌کند.',
    'Connection timed out. The room may be closed, or your network blocks peer-to-peer.': 'زمان اتصال تمام شد. شاید اتاق بسته باشد یا شبکه‌ات اتصال مستقیم را مسدود کند.',
    'Room is full (8 pilots max).': 'اتاق پر است (حداکثر ۸ خلبان).', 'Quit': 'خروج', 'm': 'متر', 'km': 'کیلومتر',
    'help1': '<b>ضربه / Space</b> برای پرتاب.',
    'help2': 'هر طبقه سوختش را می‌سوزاند. <b>وقتی نشانگر سوخت به ناحیه‌ی <span class="g">سبز</span> رسید دوباره بزن</b> تا طبقه جدا شود و <b>عالی</b> بگیری. عالی‌های پشت‌سرهم کمبو می‌سازند.',
    'help3': 'زود جدا کنی سوخت هدر می‌رود. دیر جدا کنی طبقه‌ی خالی پایین می‌کشدت.',
    'help4': '<b>◀ ▶ / A D / جهت‌نماها</b> برای فرار از پرنده، هواپیما، شهاب و ماهواره. برخورد سرعتت را کم می‌کند.',
    'help5': '<span class="y">سکه</span>، <span class="r">سوخت</span>، <span class="c">سپر</span> و <span class="m">آهنربا</span> جمع کن و با سکه در آشیانه موشک تازه بخر.',
    'help6': '<b>چندنفره:</b> اتاق بساز، کد یا لینک را بفرست و زنده و مستقیم مسابقه بده.',
  };
  const EN = {
    'help1': '<b>TAP / SPACE</b> to launch.',
    'help2': 'Every stage burns its fuel. <b>Tap again to release the stage</b> right when the fuel gauge reaches the <span class="g">GREEN</span> zone for a <b>PERFECT</b> boost. Chain perfects for a combo multiplier.',
    'help3': 'Too early wastes fuel. Too late and the empty stage drags you down.',
    'help4': '<b>◀ ▶ / A D / arrow keys</b> steer around birds, planes, meteors and satellites. Hits slow you down.',
    'help5': 'Grab <span class="y">coins</span>, <span class="r">fuel cans</span>, <span class="c">shields</span> and <span class="m">magnets</span>. Spend coins on new rockets in the Hangar.',
    'help6': '<b>Multiplayer:</b> create a room, share the code or link, and race live, peer to peer.',
  };
  let lang = localStorage.getItem('orbitfrontier_lang') || 'fa';
  const faDigits = s => String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  window.T = s => (lang === 'fa' ? (FA[s] ?? s) : (EN[s] ?? s));
  window.N = s => (lang === 'fa' ? faDigits(s) : String(s)); // numbers in the current script
  window.LANG = () => lang;
  window.applyLang = () => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
    document.querySelectorAll('[data-th]').forEach(el => { el.innerHTML = T(el.dataset.th); });
    document.querySelectorAll('[data-tp]').forEach(el => { el.placeholder = T(el.dataset.tp); });
    document.querySelectorAll('[data-tt]').forEach(el => { el.title = T(el.dataset.tt); });
    const b = document.getElementById('bLang'); if (b) b.textContent = lang === 'fa' ? 'EN' : 'فا';
  };
  window.setLang = l => { lang = l; localStorage.setItem('orbitfrontier_lang', l); applyLang(); };
})();
