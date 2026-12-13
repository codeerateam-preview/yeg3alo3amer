/* ==========================================================================
   i18n — every user-facing string in both languages.
   Arabic is the default and the source text; English mirrors it exactly.
   ========================================================================== */

import { CONTACT, HOURS } from "./data.js?v=r12121500";

const DICT = {
  ar: {
    "meta.title": "يجعلو عامر | Yeg3alo 3amer — مطعم شرقي ومشويات في شارع الهرم",
    "meta.description": "يجعلو عامر، مطعم شرقي ومشويات ومأكولات مصرية في شارع الهرم، الجيزة. شوف المنيو بالأسعار، العروض، المواعيد، واطلب على واتساب.",

    "a11y.skip": "تخطَّ إلى المحتوى",
    "a11y.toTop": "رجوع لأعلى",
    "a11y.quickTools": "أدوات سريعة",

    "brand.home": "يجعلو عامر — الصفحة الرئيسية",
    "brand.name": "يجعلو عامر",
    "brand.nameEn": "Yeg3alo 3amer",
    "brand.tag": "اللمة تحلى والأكل يعمر",

    "nav.mainLabel": "التنقل الرئيسي",
    "nav.drawerLabel": "قائمة التنقل",
    "nav.menu": "المنيو",
    "nav.about": "عن المطعم",
    "nav.offers": "العروض",
    "nav.gallery": "المعرض",
    "nav.reviews": "التقييمات",
    "nav.visit": "الموقع",
    "nav.viewMenu": "عرض المنيو",
    "nav.open": "افتح القائمة",
    "nav.close": "إغلاق",

    "lang.group": "اللغة",
    "theme.label": "المظهر",
    "theme.toDark": "الوضع الليلي",
    "theme.toLight": "الوضع النهاري",
    "cta.order": "اطلب على واتساب",
    "cart.open": "سلة الطلب",
    "cart.title": "طلبك",
    "cart.empty": "السلة فاضية. اختار من المنيو أو من العروض.",
    "cart.total": "الإجمالي",
    "cart.send": "إرسال الطلب على واتساب",
    "cart.clear": "تفريغ السلة",
    "cart.close": "إغلاق",
    "cart.less": "تقليل الكمية",
    "cart.more": "زيادة الكمية",
    "cart.qty": "الكمية",
    "cart.remove": "حذف الصنف",
    "cart.notConfirmed": "الطلب مش متسجل عند المطعم غير لما تبعت الرسالة ويأكدها. زر الإرسال بيفتح واتساب بس.",
    /* The row button sits beside the dish description, so it carries a short
       label: the row already says what the dish is. */
    "dish.add": "أضف",
    "dish.reserve": "احجز طاولة",
    "offer.add": "أضف العرض للطلب",
    "nav.booking": "الحجز",
    "booking.eyebrow": "حجز طاولة",
    "booking.title": "احجز طاولتك",
    "booking.lead": "اكتب بياناتك وابعت طلب الحجز على واتساب، والمطعم يأكدلك.",
    "booking.name": "الاسم",
    "booking.phone": "رقم الهاتف",
    "booking.people": "عدد الأفراد",
    "booking.date": "التاريخ",
    "booking.time": "الوقت",
    "booking.note": "ملاحظات (اختياري)",
    "booking.submit": "إرسال طلب الحجز",
    "booking.pendingNote": "الحجز منتظر تأكيد المطعم. مش بنأكد حجز قبل ما المطعم يرد.",
    "booking.sent": "فتحنا واتساب برسالة الحجز. ابعت الرسالة، والحجز لسه منتظر تأكيد المطعم.",
    "booking.sentRecorded": "فتحنا واتساب برسالة الحجز، وسجلنا الطلب. الحجز لسه منتظر تأكيد المطعم.",
    "booking.errName": "اكتب الاسم.",
    "booking.errPhone": "اكتب رقم هاتف صحيح.",
    "booking.errPeople": "عدد الأفراد من 1 لـ 40.",
    "booking.errDate": "اختار تاريخ من النهارده ورايح.",
    "booking.errTime": "اختار وقت صحيح.",

    "hero.eyebrow": "مطعم شرقي · مشويات · مأكولات مصرية",
    "hero.title": "اللمة تحلى،<br>والأكل <em>يعمر</em>.",
    "hero.text": "مشويات على الفحم، طواجن على النار، وأكل شرقي بيتعمل كل يوم في مطبخنا. تعال قابلنا في شارع الهرم، أو اطلب ووصّلك.",
    "hero.ctaMenu": "شوف المنيو",
    "hero.rating": "تقييمات الزوار",
    "hero.hours": "يوميًا من {open} لـ {close} · الجمعة من {friOpen} لـ {friClose}",
    "hero.address": "شارع الهرم، الجيزة",
    "hero.imageAlt": "سفرة مصرية فيها مشويات وأرز وسلطات",

    "about.eyebrow": "عن المطعم",
    "about.title": "أكل بيتي بطعم اللمة",
    "about.text": "يجعلو عامر مطعم شرقي في شارع الهرم، بيعمل المشويات والطواجن والأكلات المصرية كل يوم بمكونات طازجة. فكرتنا بسيطة: أكل تعرفه، طعمه مظبوط، وسعره واضح، في مكان تقدر تجيب فيه العيلة والأصحاب.",
    "about.point1Title": "مشويات على الفحم",
    "about.point1Text": " — الكفتة والكباب والفرخة بتتشوي على الطلب.",
    "about.point2Title": "طواجن ومأكولات مصرية",
    "about.point2Text": " — ملوخية وبامية وفتة وأرز شرقي من مطبخ البيت.",
    "about.point3Title": "أسعار مكتوبة في المنيو",
    "about.point3Text": " — كل صنف بسعره قدامك، من غير مفاجآت في الحساب.",
    "about.imageAlt": "صالة المطعم من جوه",
    "about.caption": "صالتنا في شارع الهرم، من {open} لـ {close}.",

    "menu.eyebrow": "المنيو",
    "menu.title": "كل الأصناف بالأسعار",
    "menu.lead": "اختار القسم اللي تحبه، والأسعار بالجنيه المصري.",
    "menu.tabsLabel": "أقسام المنيو",
    "menu.all": "كل الأصناف",
    "menu.count": "%n صنفًا في المنيو",
    "menu.countFew": "%n أصناف في المنيو",
    "menu.countTwo": "صنفين في المنيو",
    "menu.countOne": "صنف واحد",
    "menu.countZero": "لا توجد أصناف",
    "menu.empty": "لا توجد أصناف في هذا القسم.",
    "menu.currency": "ج.م",

    "featured.eyebrow": "الأكثر طلبًا",
    "featured.title": "أطباق يستاهل تبدأ بيها",
    "featured.lead": "أربع أطباق بنجهزها كل يوم، وهي أول حاجة بننصح بيها لو أول مرة تزورنا.",

    "offers.eyebrow": "عروض",
    "offers.title": "عروض للمة والأصحاب",
    "offers.lead": "ثلاث وجبات مجمّعة، اطلبها من المطعم أو على واتساب.",
    "offers.badge": "الأكثر طلبًا",
    "offer.order": "اطلب العرض",
    "offer.currency": "جنيه",
    "offer.message": "مرحبًا، أريد طلب {offer} بسعر {price} جنيهًا من مطعم يجعلو عامر.",

    "why.eyebrow": "ليه يجعلو عامر",
    "why.title": "أربع حاجات بنلتزم بيها",
    "why.lead": "مش وعود كبيرة، حاجات تقدر تشوفها بنفسك.",
    "why.item1Title": "تقييم الزوار",
    "why.item1Text": "من {count} لزوار المطعم.",
    "why.item2Title": "منيو بأسعار واضحة",
    "why.item2Text": "كل صنف مكتوب بسعره على الموقع وفي المطعم.",
    "why.item3Title": "طلب مباشر على واتساب",
    "why.item3Text": "ابعت طلبك على {phone} وإحنا نجهزه.",
    "why.item4Title": "شغالين كل يوم",
    "why.item4Text": "من {open} لـ {close}، والجمعة من {friOpen} لـ {friClose}.",

    "gallery.eyebrow": "المعرض",
    "gallery.title": "من المطبخ والصالة",
    "gallery.lead": "صور من أكلنا ومن المكان.",
    "gallery.alt1": "سفرة مشويات مصرية",
    "gallery.alt2": "طاجن بامية باللحمة",
    "gallery.alt3": "صالة المطعم",
    "gallery.alt4": "حواوشي بلدي",
    "gallery.alt5": "كنافة بالقشطة",
    "gallery.alt6": "طبق ميكس جريل",
    "gallery.cap1": "سفرة مشويات",
    "gallery.cap2": "طاجن بامية",
    "gallery.cap3": "الصالة",
    "gallery.cap4": "حواوشي بلدي",
    "gallery.cap5": "كنافة بالقشطة",
    "gallery.cap6": "ميكس جريل",

    "reviews.eyebrow": "التقييمات",
    "reviews.title": "تقييمات الزوار",
    "reviews.lead": "آراء زوار المطعم، الأحدث أولًا.",
    "reviews.stars": "من 5 نجوم",
    "reviews.sortLabel": "الترتيب",
    "reviews.sortNewest": "الأحدث أولًا",
    "reviews.sortHighest": "الأعلى تقييمًا",
    "reviews.loadMore": "عرض المزيد",
    "reviews.allShown": "كل التقييمات معروضة",
    "reviews.showing": "عرض %shown من %total",
    "reviews.readMore": "اقرأ التقييم كامل",
    "reviews.readLess": "اختصار",
    "reviews.emptyTitle": "لا توجد تقييمات معروضة حاليًا",
    "reviews.emptyText": "لسه مفيش تقييمات منشورة هنا. لو زرت المطعم، ابعتلنا رأيك على واتساب.",
    "reviews.errorTitle": "تعذّر تحميل التقييمات",
    "reviews.errorText": "حصلت مشكلة في تحميل التقييمات. جرّب تحمّلها تاني.",
    "reviews.retry": "حاول تاني",
    "reviews.loading": "بنحمّل التقييمات…",
    "reviews.noneYet": "لا توجد تقييمات بعد",
    "reviews.countZero": "لا توجد تقييمات",
    "reviews.countOne": "تقييم واحد",
    "reviews.countTwo": "تقييمان",
    "reviews.countFew": "%n تقييمات",
    "reviews.countMany": "%n تقييمًا",

    "hours.eyebrow": "المواعيد",
    "hours.title": "مواعيد العمل",
    "hours.openNow": "مفتوح الآن",
    "hours.closedNow": "مغلق الآن",
    "hours.note": "الطلب على واتساب شغال خلال مواعيد العمل.",
    "hours.separator": " – ",

    "visit.eyebrow": "الموقع والتواصل",
    "visit.title": "تعال لنا في الهرم",
    "visit.lead": "العنوان ورقم التليفون وواتساب، كل حاجة في مكان واحد.",
    "visit.addressLabel": "العنوان",
    "visit.phoneLabel": "تليفون",
    "visit.whatsappLabel": "واتساب",
    "visit.emailLabel": "البريد",
    "visit.address": "شارع الهرم، الجيزة، مصر",
    "visit.mapTitle": "شارع الهرم، الجيزة",
    "visit.mapText": "اضغط على الزر ليُفتح مكان المطعم على خرائط جوجل، ويمكنك عمل اتجاهات من موقعك.",
    "visit.mapCta": "افتح على الخريطة",

    "footer.about": "مطعم شرقي ومشويات ومأكولات مصرية في شارع الهرم، الجيزة. اللمة تحلى والأكل يعمر.",
    "footer.navTitle": "روابط",
    "footer.contactTitle": "تواصل",
    "footer.rights": "© 2026 يجعلو عامر. جميع الحقوق محفوظة.",
    "wa.message": "مرحبًا، أريد أن أطلب من مطعم يجعلو عامر.",
  },

  en: {
    "meta.title": "Yeg3alo 3amer | يجعلو عامر — Oriental grill restaurant on Haram Street",
    "meta.description": "Yeg3alo 3amer, an oriental grill and Egyptian food restaurant on Haram Street, Giza. See the menu with prices, the offers, the opening hours, and order on WhatsApp.",

    "a11y.skip": "Skip to content",
    "a11y.toTop": "Back to top",
    "a11y.quickTools": "Quick actions",

    "brand.home": "Yeg3alo 3amer — home",
    "brand.name": "Yeg3alo 3amer",
    "brand.nameEn": "يجعلو عامر",
    "brand.tag": "Good food, good company",

    "nav.mainLabel": "Main navigation",
    "nav.drawerLabel": "Navigation menu",
    "nav.menu": "Menu",
    "nav.about": "About",
    "nav.offers": "Offers",
    "nav.gallery": "Gallery",
    "nav.reviews": "Reviews",
    "nav.visit": "Location",
    "nav.viewMenu": "View menu",
    "nav.open": "Open menu",
    "nav.close": "Close",

    "lang.group": "Language",
    "theme.label": "Theme",
    "theme.toDark": "Switch to dark mode",
    "theme.toLight": "Switch to light mode",
    "cta.order": "Order on WhatsApp",
    "cart.open": "Your order",
    "cart.title": "Your order",
    "cart.empty": "Your cart is empty. Pick something from the menu or the offers.",
    "cart.total": "Total",
    "cart.send": "Send the order on WhatsApp",
    "cart.clear": "Empty the cart",
    "cart.close": "Close",
    "cart.less": "Decrease quantity",
    "cart.more": "Increase quantity",
    "cart.qty": "Quantity",
    "cart.remove": "Remove item",
    "cart.notConfirmed": "The restaurant has not received anything until you send the message and they confirm it. The button only opens WhatsApp.",
    "dish.add": "Add",
    "dish.reserve": "Book a table",
    "offer.add": "Add this offer",
    "nav.booking": "Book a table",
    "booking.eyebrow": "Table booking",
    "booking.title": "Book your table",
    "booking.lead": "Fill in your details and send the request on WhatsApp; the restaurant confirms it.",
    "booking.name": "Name",
    "booking.phone": "Phone number",
    "booking.people": "Party size",
    "booking.date": "Date",
    "booking.time": "Time",
    "booking.note": "Notes (optional)",
    "booking.submit": "Send the booking request",
    "booking.pendingNote": "The booking is waiting for the restaurant to confirm it. Nothing is confirmed before they answer.",
    "booking.sent": "We opened WhatsApp with your booking message. Send it; the booking still waits for the restaurant.",
    "booking.sentRecorded": "We opened WhatsApp with your booking message and recorded the request. The booking still waits for the restaurant.",
    "booking.errName": "Enter a name.",
    "booking.errPhone": "Enter a valid phone number.",
    "booking.errPeople": "Party size must be 1 to 40.",
    "booking.errDate": "Pick today or a later date.",
    "booking.errTime": "Pick a valid time.",

    "hero.eyebrow": "Oriental · Grills · Egyptian food",
    "hero.title": "The table gets better,<br>and the food <em>fills it</em>.",
    "hero.text": "Charcoal grills, tagines off the fire and oriental dishes cooked in our kitchen every day. Come and see us on Haram Street, or order and we will bring it over.",
    "hero.ctaMenu": "See the menu",
    "hero.rating": "Guest reviews",
    "hero.hours": "Every day {open} to {close} · Friday {friOpen} to {friClose}",
    "hero.address": "Haram Street, Giza",
    "hero.imageAlt": "An Egyptian table with grills, rice and salads",

    "about.eyebrow": "About the restaurant",
    "about.title": "Home cooking, made for company",
    "about.text": "Yeg3alo 3amer is an oriental restaurant on Haram Street, serving grills, tagines and Egyptian dishes every day with fresh ingredients. Our idea is simple: food you know, cooked right, at a price you can see, in a place where you can bring the family and friends.",
    "about.point1Title": "Charcoal grills",
    "about.point1Text": " — kofta, kebab and chicken are grilled to order.",
    "about.point2Title": "Tagines and Egyptian dishes",
    "about.point2Text": " — molokhia, okra, fattah and oriental rice from a home kitchen.",
    "about.point3Title": "Prices written on the menu",
    "about.point3Text": " — every dish is priced in front of you, with no surprises on the bill.",
    "about.imageAlt": "The restaurant dining room",
    "about.caption": "Our dining room on Haram Street, {open} to {close}.",

    "menu.eyebrow": "Menu",
    "menu.title": "Every dish, with prices",
    "menu.lead": "Pick a section. All prices are in Egyptian pounds.",
    "menu.tabsLabel": "Menu sections",
    "menu.all": "All dishes",
    "menu.count": "%n dishes on the menu",
    "menu.countFew": "%n dishes on the menu",
    "menu.countTwo": "%n dishes on the menu",
    "menu.countOne": "1 dish",
    "menu.countZero": "No dishes",
    "menu.empty": "No dishes in this section.",
    "menu.currency": "EGP",

    "featured.eyebrow": "Most ordered",
    "featured.title": "Four dishes worth starting with",
    "featured.lead": "Four dishes we make every day, and the first thing we suggest if it is your first visit.",

    "offers.eyebrow": "Offers",
    "offers.title": "Offers for family and friends",
    "offers.lead": "Three set meals. Order them at the restaurant or on WhatsApp.",
    "offers.badge": "Most ordered",
    "offer.order": "Order this offer",
    "offer.currency": "EGP",
    "offer.message": "Hello, I would like to order the {offer} for {price} EGP from Yeg3alo 3amer.",

    "why.eyebrow": "Why Yeg3alo 3amer",
    "why.title": "Four things we commit to",
    "why.lead": "Not big promises, things you can check yourself.",
    "why.item1Title": "Guest rating",
    "why.item1Text": "From {count}.",
    "why.item2Title": "A menu with clear prices",
    "why.item2Text": "Every dish is priced on the site and in the restaurant.",
    "why.item3Title": "Order directly on WhatsApp",
    "why.item3Text": "Send your order to {phone} and we will prepare it.",
    "why.item4Title": "Open every day",
    "why.item4Text": "{open} to {close}, and Friday {friOpen} to {friClose}.",

    "gallery.eyebrow": "Gallery",
    "gallery.title": "From the kitchen and the room",
    "gallery.lead": "Pictures of our food and our place.",
    "gallery.alt1": "An Egyptian grill spread",
    "gallery.alt2": "Okra and beef tagine",
    "gallery.alt3": "The restaurant dining room",
    "gallery.alt4": "Baladi hawawshi",
    "gallery.alt5": "Kunafa with cream",
    "gallery.alt6": "A mixed grill platter",
    "gallery.cap1": "Grill spread",
    "gallery.cap2": "Okra tagine",
    "gallery.cap3": "The room",
    "gallery.cap4": "Baladi hawawshi",
    "gallery.cap5": "Kunafa with cream",
    "gallery.cap6": "Mixed grill",

    "reviews.eyebrow": "Reviews",
    "reviews.title": "Guest reviews",
    "reviews.lead": "What guests say, newest first.",
    "reviews.stars": "out of 5 stars",
    "reviews.sortLabel": "Sort",
    "reviews.sortNewest": "Newest first",
    "reviews.sortHighest": "Highest rated",
    "reviews.loadMore": "Show more reviews",
    "reviews.allShown": "All reviews shown",
    "reviews.showing": "Showing %shown of %total",
    "reviews.readMore": "Read the full review",
    "reviews.readLess": "Show less",
    "reviews.emptyTitle": "No reviews to show yet",
    "reviews.emptyText": "Nothing has been published here yet. If you have visited, send us your thoughts on WhatsApp.",
    "reviews.errorTitle": "Reviews could not load",
    "reviews.errorText": "Something went wrong loading the reviews. Try again.",
    "reviews.retry": "Try again",
    "reviews.loading": "Loading reviews…",
    "reviews.noneYet": "No reviews yet",
    "reviews.countZero": "no reviews",
    "reviews.countOne": "1 review",
    "reviews.countTwo": "2 reviews",
    "reviews.countFew": "%n reviews",
    "reviews.countMany": "%n reviews",

    "hours.eyebrow": "Hours",
    "hours.title": "Opening hours",
    "hours.openNow": "Open now",
    "hours.closedNow": "Closed now",
    "hours.note": "WhatsApp orders are answered during opening hours.",
    "hours.separator": " – ",

    "visit.eyebrow": "Location and contact",
    "visit.title": "Come and see us in Haram",
    "visit.lead": "Address, phone and WhatsApp, all in one place.",
    "visit.addressLabel": "Address",
    "visit.phoneLabel": "Phone",
    "visit.whatsappLabel": "WhatsApp",
    "visit.emailLabel": "Email",
    "visit.address": "Haram Street, Giza, Egypt",
    "visit.mapTitle": "Haram Street, Giza",
    "visit.mapText": "The button opens our spot on Google Maps, and you can get directions from where you are.",
    "visit.mapCta": "Open in Maps",

    "footer.about": "An oriental grill and Egyptian food restaurant on Haram Street, Giza. Good food, good company.",
    "footer.navTitle": "Links",
    "footer.contactTitle": "Contact",
    "footer.rights": "© 2026 Yeg3alo 3amer. All rights reserved.",
    "wa.message": "Hello, I would like to order from Yeg3alo 3amer.",
  },
};

const LANGS = ["ar", "en"];

/* One language per page, not one per module instance. Other modules import
   this file with different ?v= stamps, which the browser loads as separate
   instances: a language held in a local variable would be switched in the
   header and stay Arabic in the menu, because the menu reads its own copy.
   The live value lives on window so every instance sees the same one. */
const SHARED_LANG = "__y3aLang";

const sharedLang = () => {
  const value = typeof window === "undefined" ? null : window[SHARED_LANG];
  return LANGS.includes(value) ? value : null;
};

let currentLang = sharedLang() || "ar";
const listeners = new Set();

export function getLang() {
  return sharedLang() || currentLang;
}

/* Times and the phone number live in data.js. Copy refers to them by token so
   the page can never drift from the data it renders. */
const CLOCK = {
  ar: (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    const total = hours * 60 + minutes;
    if (total === 720) return "12 الظهر";
    const hour = hours % 12 === 0 ? 12 : hours % 12;
    const tail = minutes ? `:${String(minutes).padStart(2, "0")}` : "";
    if (total < 720) return `${hour}${tail} بعد منتصف الليل`;
    if (total < 1080) return `${hour}${tail} بعد الظهر`;
    return `${hour}${tail} مساءً`;
  },
  en: (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    if (hours === 12 && minutes === 0) return "noon";
    const hour = hours % 12 === 0 ? 12 : hours % 12;
    if (!minutes) return `${hour} ${hours < 12 ? "AM" : "PM"}`;
    return `${hour}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
  },
};

function copyTokens() {
  const clock = CLOCK[getLang()] ?? CLOCK.ar;
  return {
    open: clock(HOURS.weekdays.open),
    close: clock(HOURS.weekdays.close),
    friOpen: clock(HOURS.friday.open),
    friClose: clock(HOURS.friday.close),
    phone: CONTACT.phoneDisplay,
  };
}

export function t(key) {
  const text = DICT[getLang()][key] ?? DICT.ar[key] ?? key;
  if (!text.includes("{")) return text;
  const tokens = copyTokens();
  return text.replace(/\{(\w+)\}/g, (match, name) => tokens[name] ?? match);
}

export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function applyAttributes(lang) {
  document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    el.dataset.i18nAttr.split(",").forEach((pair) => {
      const [attr, key] = pair.split(":").map((part) => part.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
}

function applyText(lang) {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
}

function applyDocumentMeta(lang) {
  document.title = t("meta.title");
  const description = document.querySelector('meta[name="description"]');
  if (description) description.setAttribute("content", t("meta.description"));
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", t("meta.title"));
  const ogDescription = document.querySelector('meta[property="og:description"]');
  if (ogDescription) ogDescription.setAttribute("content", t("meta.description"));
  const ogLocale = document.querySelector('meta[property="og:locale"]');
  if (ogLocale) ogLocale.setAttribute("content", lang === "ar" ? "ar_EG" : "en_US");
}

function setLang(lang, { persist = true, notify = true } = {}) {
  currentLang = LANGS.includes(lang) ? lang : "ar";
  if (typeof window !== "undefined") window[SHARED_LANG] = currentLang;
  const root = document.documentElement;
  root.lang = currentLang;
  root.dir = currentLang === "ar" ? "rtl" : "ltr";
  root.dataset.lang = currentLang;

  applyText(currentLang);
  applyAttributes(currentLang);
  applyDocumentMeta(currentLang);

  document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.langBtn === currentLang));
  });

  if (persist) {
    try {
      localStorage.setItem("y3a-lang", currentLang);
    } catch (error) {
      /* private mode: language simply is not remembered */
    }
    const url = new URL(window.location.href);
    if (currentLang === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    window.history.replaceState({}, "", url);
  }

  if (notify) listeners.forEach((listener) => listener(currentLang));
}

export function initLang() {
  const initial = document.documentElement.dataset.lang === "en" ? "en" : "ar";
  setLang(initial, { persist: false });
  document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.langBtn));
  });
}
