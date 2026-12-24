# Evolve or Die: Warrior Battle — نسخة HTML5

إعادة إنتاج كاملة قابلة للعب للعبة **Evolve or Die: Warrior Battle** (`com.cyberholics.evolveordie.warriors`) باستخدام **HTML5 + Canvas + JavaScript خالص**، بدون أي مكتبات خارجية أو أصول محمية، ومصمّمة للعمل بسلاسة على هواتف Android وغيرها من المتصفحات.

- **المستودع:** https://github.com/bessghiermohamed/game
- **اللعب مباشرة عبر الويب (GitHub Pages):** https://bessghiermohamed.github.io/game/
- **تحميل ملف Android المستقل:** [`dist/evolve-or-die.html`](dist/evolve-or-die.html)
- **بناء APK:** من تبويب **Actions → Build Android APK → Run workflow**، أو بدفع وسم `v*` فيُنشأ Release مرفق بملفَي APK تلقائياً.

### بناء ملف APK من المستودع
يعمل workflow `.github/workflows/apk.yml` على `ubuntu-latest` ويستخدم **Capacitor 8** (Node 22 + JDK 21 + Android SDK 36) ويُنتج ملفين جاهزين للتثبيت:
- `evolve-or-die-debug.apk` — للتجربة المباشرة.
- `evolve-or-die-release.apk` — نسخة مُوقّعة محسّنة.

الأيقونة وشاشة البداية مولّدة من `android-res/` بألوان اللعبة، والاتجاه مثبّت على Portrait. أسرار التوقيع الدائم (`ANDROID_KEYSTORE_BASE64` و`ANDROID_STORE_PASSWORD` و`ANDROID_KEY_ALIAS` و`ANDROID_KEY_PASSWORD`) مُعدّة في **Settings → Secrets and variables → Actions**، لذا توقّع كل بناءات الإصدار بنفس المفتاح ويمكن تثبيت التحديثات فوق الإصدار السابق بدون إزالة التطبيق. بصمة شهادة التوقيع (SHA-256): `49:C9:9E:E3:4A:E9:61:4F:E1:87:7F:43:C2:D6:71:D2:98:92:71:B8:3A:AA:8C:CA:47:75:EF:20:9E:27:4D:60`. إن حُذفت الأسرار يعود workflow لتوليد مفتاح مؤقت عند كل بناء.

## التشغيل السريع

- **افتح مباشرة على الهاتف (بدون إنترنت):** حمّل [`dist/evolve-or-die.html`](dist/evolve-or-die.html) وافتحه في Chrome، أو أضفه إلى الشاشة الرئيسية ليعمل كتطبيق.
- **تطوير محلي:**
  ```bash
  npm run serve     # يفتح index.html على http://localhost:8080
  npm run build     # يولّد dist/evolve-or-die.html و dist/web/
  npm run verify    # اختبار دخان آلي عبر Chromium
  ```
  لا توجد حزم `npm install` مطلوبة؛ المشروع يعتمد على Node.js المدمج فقط.

## هيكل المستودع

| المسار | الوصف |
|---|---|
| `index.html` | نقطة الدخول للتطوير |
| `src/data.js` | تعريفات الحقب، الوحدات (12)، البطاقات (8)، الترقيات (7)، القدرات الخارقة (8)، المهام، والحفظ المحلي مع تحقق وتطبيع البيانات |
| `src/audio.js` | محرّك WebAudio إجرائي: مؤثرات قتال وواجهة + موسيقى خلفية حسب الحقبة (بدون ملفات صوتية) |
| `src/draw.js` | رسم ورق المربعات والخلفيات المخزّنة مؤقتاً، شخصيات Stickman، الأيقونات، والأزرار |
| `src/battle.js` | محاكاة المعركة: استدعاء الجنود باللحم، الموجات والزعماء، الذكاء القتالي، القدرات الخارقة، الفوز/الخسارة |
| `src/game.js` | التنقل، المتجر، المهام اليومية، الترقيات، البطاقات، التطور، الإعدادات، الإدخال اللمسي، وحلقة اللعبة |
| `tools/build.mjs` | بناء نسخة ملف واحد مستقل + نسخة مواقع متعددة الملفات |
| `tools/verify.mjs` | اختبار آلي بدون تبعيات عبر Chrome DevTools Protocol |
| `dist/evolve-or-die.html` | **اللعبة الجاهزة للعب** (كل الكود في ملف واحد) |

## التحسينات الهندسية في هذه النسخة

- **عرض عالي الدقة (HiDPI):** تكييف `devicePixelRatio` حتى 2.5 مع تحجيم مرن لملء الشاشة بأمان (بما في ذلك `safe-area-inset` و`100dvh` على Android).
- **محاكاة بخطوة زمنية ثابتة (60Hz fixed timestep)**: سلاسة ومطابقة فيزيائية على شاشات 60Hz و90Hz و120Hz بغض النظر عن معدل الإطارات.
- **تخزين مؤقت للخلفيات:** رسم ورق المربعات ومناظر الحقب مرة واحدة لكل حقبة على canvas منفصل.
- **إدارة دورة الحياة:** إيقاف مؤقت تلقائي عند إخفاء التطبيق، حفظ فوري عند `visibilitychange` / `pagehide`، وإيقاف الصوت في الخلفية.
- **صوت كامل:** تفعيل فعلي لخيار «Background Music» بمقاطع إجرائية متغيرة حسب الحقبة، وتخفيف تكرار المؤثرات المتلاحقة لمنع الإزعاج.
- **استجابة لمسية:** اهتزاز خفيف عند اللمس (`navigator.vibrate`)، ودعم كامل لـ Pointer Events مع منع التكبير المزدوج والتمرير العرضي.
- **حفظ آمن:** تطبيع وتقييد قيم الملف المحمي عند التحميل لحمايته من التلف أو الإصدارات القديمة.

## الأنظمة المنفّذة

- **القتال:** مورد اللحم المتجدد، 3 بطاقات استدعاء، موجات متصاعدة وزعماء كل 5 موجات، 12 وحدة بمهارات (رمي، شفاء، ضرر مساحي، طيران)، وتدمير قاعدة العدو.
- **القدرات الخارقة:** عجلة تُشحن بالقتال × 8 قدرات (Meteor، Rage، Heal، Clone، Freeze، Lightning، Shockwave، Airstrike).
- **القاعدة:** 7 ترقيات (مستوى الجنود، سعة/توليد اللحم، مضاعف العملات، صحة القاعدة، حد الجيش، شحن القدرة).
- **الوحدات والبطاقات:** فتح 12 وحدة واختيار 3 للمعركة؛ 4 فتحات بطاقات و8 بطاقات إحصائية قابلة للترقية بالجواهر.
- **التطور:** حقب متعاقبة مع إعادة ضبط التقدم ومضاعف صعوبة `×1.73` لكل تطور.
- **الاقتصاد والمكافآت:** عملات، جواهر، هدية يومية 7 أيام، مهام يومية، عجلة حظ، حزمة بطاقات، إنجازات، 30 مرحلة، وإعدادات كاملة.

---

## English summary

A complete, playable, dependency-free HTML5 Canvas recreation of **Evolve or Die: Warrior Battle**, built for Android and desktop. Features 12 unlockable units, 8 superpowers, 8 upgradeable cards, 7 base upgrades, era evolution with progress reset, daily quests, rewards, 30 levels, procedural WebAudio SFX/music, and local save persistence.

Run `npm run build` to generate the single-file offline build `dist/evolve-or-die.html`, and `npm run verify` for the automated Chromium smoke test.

> **Note:** Original game visuals and mechanics were recreated from publicly available Google Play screenshots and description using original hand-written code, vector drawing, and procedural audio — no proprietary assets were extracted.
