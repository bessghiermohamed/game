# Evolve or Die: Warrior Battle — نسخة HTML5 / Android

إعادة إنتاج كاملة قابلة للعب للعبة **Evolve or Die: Warrior Battle** باستخدام **HTML5 + Canvas + JavaScript (ES Modules)**، بدون أي مكتبات خارجية أو أصول محمية، مصمّمة للعمل بسلاسة على هواتف Android والمتصفحات.

- **المستودع:** https://github.com/bessghiermohamed/game
- **اللعب مباشرة عبر الويب (GitHub Pages — ES Modules أصلية):** https://bessghiermohamed.github.io/game/
- **ملف HTML مستقل يعمل بدون إنترنت:** [`dist/evolve-or-die.html`](dist/evolve-or-die.html)
- **بناء APK:** من تبويب **Actions → Build Android APK → Run workflow**، أو بدفع وسم `v*` فيُنشأ Release مرفق بملفَي APK تلقائياً.
- **الإصدارات (APK جاهز للتنزيل):** https://github.com/bessghiermohamed/game/releases

## ما الجديد في v2.2.0 (إصلاح الواجهة والحركة وإعادة هيكلة الكود بالكامل)

هذا الإصدار يعالج ثلاث مشكلات أساسية أُبلغ عنها: **بطاقات الاستدعاء تحجب ساحة المعركة**، **حركة الشخصيات غير سلسة ومرنة**، و**بنية كود متشابكة ومليئة بالعيوب**. تمت إعادة كتابة البنية بالكامل إلى **27 وحدة ES Module صغيرة ومتخصّصة** بلا أي متغيرات عامة مبعثرة (الواجهة الخارجية الوحيدة هي `window.EOD` للتشخيص والاختبارات).

### 1. البطاقات لم تعد تحجب المعركة إطلاقاً

| قبل (v2.1.0) | الآن (v2.2.0) |
|---|---|
| البطاقات مرسومة عند `y = 458` فوق خط الأرض `GROUND = 488`، فتغطي أجسام الجنود والقتال. | بطاقات الاستدعاء داخل **رصيف سفلي معتم** (`DOCK_H = 128`) يبدأ بعد خط الأرض بـ 30px؛ أعلى البطاقات عند `groundY + 64` أي **تحت الأرض تماماً**. |
| الشريط العلوي يترك فراغاً كبيراً في السماء وبطاقات مزدحمة فوق الجنود. | شريط علوي نظيف يحتوي عداد العملات + **خريطة مصغّرة تفاعلية (minimap)** للقفز بالكاميرا + زر المرحلة، وشريط موارد اللحم/الجيش أسفل الرصيف فوق البطاقات. |
| شرائط Letterbox في الأسفل والأعلى على الهواتف الطويلة. | ارتفاع منطقي متكيّف (`600..820` للعرض 360) يملأ شاشات 20:9 بالكامل مع دعم `safe-area-inset` و`100dvh` وHiDPI حتى DPR 2.5. |

> اختبار آلي إلزامي يتحقق من هذا القيد على 3 أحجام هواتف مختلفة: كل منطقة لمس لبطاقات الاستدعاء وأزرار HUD تقع أسفل `groundY` وداخل حدود الشاشة.

### 2. حركة الشخصيات السلسة والمرنة

- **هيكل عظمي حقيقي مع حركة عكسية ثنائية المفصل (2-bone IK)** لرسم الأرجل والركبتين بدقة بدلاً من خطوط متصلّبة، وحراسة حالة الطول الصفري لـ `solveIK`.
- **تقدّم خطوة القدم مرتبط بالمسافة المقطوعة فعلياً (foot-locked stride):** تتقدّم مرحلة المشي `stride` بمقدار `المسافة ÷ الطول الخطوي`، فلا تنزلق الأقدام على الأرض (foot skating) ولا تتحرك في مكانها عند التوقف.
- **محرك سرعة ناعم (velocity motor) بتنعيم أسّي مستقل عن معدل الإطارات (`damp`):** تسارع وتباطؤ تدريجي عند البدء والتوقف والانعطاف، بدلاً من القفز الفوري للسرعة.
- **تفرّق ذكي للحشود (crowd separation) مع دعم التصادم مع حدود الساحة (PBD wall transfer):** الجنود لا يتراكبون في نقطة واحدة حتى عند الازدحام عند قاعدة العدو، وتوزّع عمق المسارات (`lane`) يفصل الصفوف بصرياً.
- **ضربات موقوتة (windup + strike frame):** الضربة تُحتسب عند لحظة وصول السلاح بعد حركة تحضيرية واضحة، مع ارتداد سلاح (recoil)، وانزلاق للخلف عند الصدمة (Shockwave knockback)، وتوقّف تام بدون انجراف أثناء التجميد (Freeze).
- **خطوة محاكاة ثابتة 60Hz مع استيفاء للعرض (render interpolation):** `lerp(px, x, alpha)` للكاميرا والجنود والمقذوفات يعطي سلاسة على شاشات 60Hz و90Hz و120Hz.

### 3. أخطاء حقيقية اكتشفتها الاختبارات الجديدة وأُصلحت في هذا الإصدار

أُعيدت كتابة الاختبارات لتكون **اختبارات سلوك حقيقية** بدلاً من فحص نصوص الملفات أو النقر على إحداثيات ثابتة مخمّنة:

| الخطأ الذي كُشف | الأثر قبل الإصلاح | الإصلاح |
|---|---|---|
| **خلل طبقات اللمس (`activeLayerName`)** | وجود زر الإعدادات في طبقة `chrome` جعل كل نقرات أزرار المحتوى (`screen`) تُتجاهل تماماً في اللمس الحقيقي. | نموذج «مستويات عزل الإدخال» (planes): `screen + chrome` مستوى واحد، و`overlay` / `modal` يعزلان فقط عند فتحهما، مع ترتيب عكسي للرسم وحاجز خلفية يمنع مرور النقرات. |
| **القدرات الخارقة تشحن نفسها لانهائياً** | ضرر `Meteor` وغيرها كان يعيد شحن عدّاد SUPER فوراً إلى 100%، مما يسمح بتكرار القدرة بلا توقف. | ضرر القدرات الخارقة (بما فيها Airstrike) لا يشحن عدّاد SUPER. |
| **`solveIK` عند تطابق النقطتين** | عندما تتساوى إحداثيات المفصل والهدف يصبح الاتجاه `(0,0)` فينهار طول العظم إلى صفر. | اتجاه وحدة افتراضي ثابت عند المسافة الصفرية. |
| **انتهاء عمر المقذوفات** | مقذوف انتهى عمره قرب هدفه كان يصيبه عند خطوة الموقع التالي. | أي مقذوف ينتهي عمره يتلاشى فوراً بلا أي ضرر مهما كانت المسافة. |
| **قفل المرحلة 2 في بداية اللعبة** | شاشة المراحل كانت تفتح `s.stage + 1` فتتيح المرحلة 2 قبل الفوز بالأولى. | الحد الأقصى للفتح هو `s.stage` مع حماية أيضاً داخل دالة الإجراء. |
| **عجلة الحظ تقفز إلى الزاوية 0** | بعد توقّف العجلة كانت تعود بصرياً إلى وضع البداية فوراً. | زاوية العجلة تُقرأ من `_wheelAngle` المحفوظ بعد توقّف الدوران. |
| **بطاقة غير مستوية ونصوص خارج الإطار** | تسمية «Locked» خارج بطاقة الوحدة، زر `25 GEMS` يبدو كأنه شراء، ومربعات شبكة الورق مقطوعة. | بطاقات وحدات موحّدة كل محتواها داخل إطارها مع صورة ظلية للوحدات المغلقة، وورق مربعات مرسوم بدقة بكسل الجهاز. |

### 4. بنية الكود الجديدة (ES Modules نقية)

| المسار | المسؤولية |
|---|---|
| `index.html` | نقطة دخول الويب وGitHub Pages — تحمّل `src/main.js` كـ ES Module أصلي عبر HTTPS |
| `src/core/` | `data.js` (جداول موازنة مجمّدة وخرائط O(1))، `math.js` (رياضيات وIK)، `save.js` (تحميل آمن بقائمة بيضاء واقتصاد) |
| `src/battle/` | `sim.js` (حلقة المحاكاة النقية الحتمية بـ PRNG قابل للبذر)، `ai.js` (حركة وذكاء وتفرّق)، `combat.js` (ضرر ودرع وشحن)، `powers.js` (جدول معالجات 8 قدرات)، `hud.js` (الرصيف والبطاقات والعجلة)، `render.js` (رسم المعركة مع استيفاء الإطارات) |
| `src/render/` | `primitives.js`، `icons.js`، `background.js` (مناظر parallax وورق مربعات مخزّن)، `stickman.js` (الهيكل العظمي IK وحركة الأسلحة والملابس)، `widgets.js` |
| `src/engine/` | `ui.js` (مناطق لمس مسماة ومجمّعة بلا allocations لكل إطار، قصّ وعزل مستويات)، `viewport.js` (DPR وتحجيم متكيف)، `audio.js` (WebAudio إجرائي مع محدد صوت) |
| `src/screens/` | شاشات `shop` و`mobs` و`cards` و`levels` و`settings` و`overlays` وجدول الأفعال المركزي `actions.js` (يربط كل معرّف منطقة لمس بعملية واحدة واضحة) |
| `src/app.js` و`src/main.js` | منسّق التطبيق (تنقّل، إدخال، دورة حياة، حفظ دوري) ونقطة الإقلاع الوحيدة التي تُعرّف `window.EOD` |
| `tools/build.mjs` | مجمّع ESM خاص بلا تبعيات: يحوّل الـ 27 وحدة إلى IIFE واحد للعمل المستقل (`file://`) ولـ Capacitor APK، مع فحص تطابق كل الاستيرادات مع الصادرات وقت البناء، وينظّف `dist/web` من أي ملفات قديمة |

## التشغيل والبناء والاختبارات

```bash
npm run serve     # يفتح index.html (ES Modules أصلية) على http://localhost:8080
npm run build     # يبني dist/evolve-or-die.html و dist/web/{index.html,game.js,style.css}
npm test          # 18 اختبار وحدة ومحاكاة حقيقية في Node (بلا متصفح) عبر node:assert
npm run verify    # 22 اختباراً في Chromium بأحداث لمس/فأرة حقيقية على معرّفات العناصر

# اختبار البنى الثلاث يدوياً (كما يفعل CI):
node tools/verify.mjs
node tools/verify.mjs dist/web/index.html
python3 -m http.server 8471 --bind 127.0.0.1 &
node tools/verify.mjs http://127.0.0.1:8471/index.html
```

### تفاصيل الاختبارات الآلية
- **`tools/smoke.mjs` (18 مجموعة اختبار في Node):** يستورد `src/` مباشرة كـ ES Modules ويفحص جداول الموازنة، IK، أمان الحفظ ومنع `__proto__`، قفل فتحات البطاقات، الدرع، انتهاء عمر المقذوفات، عدم شحن القدرات الخارقة لنفسها، فصل الحشود ومنع الانهيار عند الجدران، الفوز بالمرحلة 1 في ≥18 من 20 محاكاة، وتأثيرات القدرات الثماني كلّها.
- **`tools/verify.mjs` (22 اختباراً في Chromium):** يرسل أحداث `Input.dispatchMouseEvent` حقيقية إلى إحداثيات العناصر التي يُرجعها `app.ui.find(id)` (بلا أرقام بكسل مخمّنة)، ويختبر: عدم حجب البطاقات للساحة على 3 نسب شاشة، اللمس الفعلي للبطاقات والفتحات والأزرار، سحب الكاميرا باللمس والخريطة المصغّرة، فتح التطور عبر النوافذ ومنع مرور النقرات، عجلة الحظ ذرّياً، الفوز ومضاعفة المكافأة، الحفظ بعد إعادة تحميل الصفحة، سرعة الإطارات (~60 FPS) وصفر أخطاء JS، **وتطابق نتائج المحاكاة بين المتصفح وNode حرفياً (Bundler parity)**.

### بناء APK للتوقيع والتثبيت
يعمل workflow `.github/workflows/apk.yml` عبر **Capacitor 8** (Node 22 + JDK 21 + Android SDK 36) بعد اجتياز `npm test` وثلاثة مسارات تحقق المتصفح، ويُنتج:
- `evolve-or-die-debug.apk` — للتجربة المباشرة.
- `evolve-or-die-release.apk` — موقّع بالمفتاح الدائم المخزّن في أسرار GitHub Actions (نفس شهادة الإصدارات السابقة، فتعمل الترقية فوقها دون إزالة التطبيق).

بصمة شهادة التوقيع (SHA-256): `97:10:48:CA:81:07:82:77:C7:0E:C9:DE:68:51:9B:81:F1:60:EA:A9:A6:76:F6:43:B9:36:59:A9:EA:B2:67:CB`

## الأنظمة المنفّذة

- **القتال:** مورد اللحم، 3 بطاقات استدعاء من السطح القتالي المكون من 3 وحدات، موجات وزعماء كل 5 موجات، 12 وحدة (مشاة، رماة، شامان للشفاء، ضرر مساحي، طيران، رافعات ثقيلة)، قاعدة لكل طرف، تعزيز مضاعفة المكافأة.
- **القدرات الخارقة:** عجلة دائرية تُفتح عند شحن SUPER × 8 قدرات مع فتح تدريجي حسب المرحلة.
- **الترقيات والبطاقات:** 7 ترقيات قاعدة و12 وحدة قابلة للفتح والتجهيز و4 فتحات بطاقات إحصائية (8 بطاقات) مع فتح تتابعي وحماية من وضع البطاقات في فتحات مقفلة.
- **التطور والاقتصاد:** 5 حقب بتصاميم خلفية وأعداء مختلفة، عملات وجواهر، هدية يومية بسلسلة أيام، مهام يومية، عجلة حظ، حزمة بطاقات، إنجازات، و30 مرحلة.

---

## English summary

A complete, playable, dependency-free HTML5 Canvas recreation of **Evolve or Die: Warrior Battle** (`v2.2.0`), built as 27 clean ES modules with no global variable soup and no proprietary assets.

- **Cards never obstruct the battlefield:** summon cards live in an opaque bottom dock entirely below the ground line (`cardY >= groundY + 64`), verified on compact, 19.5:9 and 20:9 viewports. Tall phones fill the full screen with no letterbox bars.
- **Smooth, flexible movement:** 2-bone IK legs with foot-locked stride derived from real displacement, exponential velocity damping, crowd separation with boundary-aware projection, timed windup strikes, and 60Hz fixed-step simulation with render interpolation.
- **Clean architecture:** pure deterministic `BattleSim` (seeded PRNG, injected hooks, zero DOM access) separate from rendering and screens; named hit-region UI with explicit input isolation planes; single `window.EOD` debug/test namespace.
- **Verified with real tests:** 18 Node unit/simulation suites (`npm test`) and 22 real-input Chromium tests (`npm run verify`) across all three builds (offline single-file HTML, Capacitor `dist/web`, and native ES modules over HTTP on GitHub Pages).

> Visuals and audio are original code-drawn and procedurally synthesized, inspired by public Google Play screenshots and the game description. No proprietary assets were extracted or redistributed.
