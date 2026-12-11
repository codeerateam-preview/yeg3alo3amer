/* ==========================================================================
   Content model — single source of truth for menu, offers, reviews, hours.
   Every value is bilingual so the page can switch language without reloading.
   Prices and reviews are the restaurant's own records; swap the arrays for a
   backend response and every section follows without touching the UI code.
   ========================================================================== */

/* The single source for every contact link on the page. */
export const CONTACT = {
  phone: "+201012345678",
  phoneDisplay: "01012345678",
  whatsapp: "201012345678",
  email: "info@yeg3alo3amer.com",
  mapsQuery: "شارع الهرم الجيزة",
};

export const CATEGORIES = [
  { id: "grills", ar: "المشويات", en: "Grills" },
  { id: "oriental", ar: "الأكلات الشرقية", en: "Oriental dishes" },
  { id: "tagines", ar: "الطواجن", en: "Tagines" },
  { id: "starters", ar: "المقبلات", en: "Starters" },
  { id: "drinks", ar: "المشروبات", en: "Drinks" },
  { id: "desserts", ar: "الحلويات", en: "Desserts" },
];

export const DISHES = [
  { id: "kofta", category: "grills", price: 145, ar: "ربع كفتة مشوية", en: "Quarter grilled kofta", descAr: "كفتة لحمة مشوية على الفحم، ومعاها طحينة وخبز بلدي.", descEn: "Charcoal-grilled minced meat kofta, served with tahini and baladi bread." },
  { id: "kebab", category: "grills", price: 190, ar: "ربع كباب", en: "Quarter kebab", descAr: "كباب لحمة مشوي على الفحم مع بصل وجرجير.", descEn: "Charcoal-grilled meat kebab with onion and rocket." },
  { id: "chicken", category: "grills", price: 180, ar: "نصف فرخة مشوية", en: "Half grilled chicken", descAr: "نصف فرخة متبلة ومشوية، معاها أرز أو سلطة.", descEn: "Half marinated grilled chicken, served with rice or salad." },
  { id: "mixgrill", category: "grills", price: 320, ar: "ميكس جريل", en: "Mixed grill", descAr: "طبق مشكل فيه كفتة وكباب وفرخة وطماطم مشوية.", descEn: "A mixed platter of kofta, kebab, chicken and grilled tomato." },
  { id: "fattah", category: "oriental", price: 165, ar: "فتة لحمة", en: "Beef fattah", descAr: "أرز وخبز محمّص وصوص طحينة بالثوم، وفوقهم لحمة.", descEn: "Rice and toasted bread with garlicky tahini sauce, topped with beef." },
  { id: "hawawshi", category: "oriental", price: 95, ar: "حواوشي بلدي", en: "Baladi hawawshi", descAr: "خبز بلدي محشو لحمة مفرومة متبلة ومحمّر في الفرن.", descEn: "Baladi bread stuffed with spiced minced meat, baked until crisp." },
  { id: "rice", category: "oriental", price: 45, ar: "أرز شرقي", en: "Oriental rice", descAr: "أرز بالشعيرية والمكسرات.", descEn: "Rice with vermicelli and nuts." },
  { id: "molokhia", category: "tagines", price: 85, ar: "طاجن ملوخية", en: "Molokhia tagine", descAr: "ملوخية بالثوم والكزبرة، في طاجن.", descEn: "Molokhia with garlic and coriander, served in a clay tagine." },
  { id: "okra", category: "tagines", price: 175, ar: "طاجن بامية باللحمة", en: "Okra tagine with beef", descAr: "بامية وصوص طماطم ولحمة، متسوّية في الطاجن.", descEn: "Okra, tomato sauce and beef, slow-cooked in a tagine." },
  { id: "salad", category: "starters", price: 35, ar: "سلطة خضراء", en: "Green salad", descAr: "خيار وطماطم وخس وبصل، مع ليمون وزيت.", descEn: "Cucumber, tomato, lettuce and onion with lemon and oil." },
  { id: "tahini", category: "starters", price: 25, ar: "طحينة", en: "Tahini", descAr: "طحينة سمسم بالليمون.", descEn: "Sesame tahini with lemon." },
  { id: "mango", category: "drinks", price: 55, ar: "عصير مانجو", en: "Mango juice", descAr: "عصير مانجو طازة.", descEn: "Fresh mango juice." },
  { id: "kunafa", category: "desserts", price: 75, ar: "كنافة بالقشطة", en: "Kunafa with cream", descAr: "كنافة سخنة بالقشطة والشربات.", descEn: "Warm kunafa with cream and syrup." },
];

export const FEATURED = [
  { dishId: "mixgrill", image: "assets/img/mixgrill.jpg", altAr: "طبق ميكس جريل على ترابيزة خشب", altEn: "A mixed grill platter on a wooden table" },
  { dishId: "okra", image: "assets/img/tagine.jpg", altAr: "طاجن بامية باللحمة", altEn: "Okra and beef tagine" },
  { dishId: "hawawshi", image: "assets/img/hawawshi.jpg", altAr: "حواوشي بلدي مقطّع على لوح خشب", altEn: "Baladi hawawshi cut on a wooden board" },
  { dishId: "kunafa", image: "assets/img/kunafa.jpg", altAr: "طبق كنافة بالقشطة", altEn: "A plate of kunafa with cream" },
];

export const OFFERS = [
  {
    id: "family",
    featured: true,
    ar: "عرض العيلة",
    en: "Family offer",
    peopleAr: "4 أفراد",
    peopleEn: "4 people",
    descAr: "الوجبة اللي بتجمع أربعة على سفرة واحدة.",
    descEn: "The meal that puts four people around one table.",
    itemsAr: ["ميكس جريل", "أرز شرقي", "سلطات"],
    itemsEn: ["Mixed grill", "Oriental rice", "Salads"],
    price: 899,
    image: "assets/img/offer-family.jpg",
    imageAltAr: "سفرة مشويات كبيرة عليها ميكس جريل وأرز وسلطات",
    imageAltEn: "A large grill spread with mixed grill, rice and salads",
  },
  {
    id: "friends",
    featured: false,
    ar: "عرض الصحاب",
    en: "Friends offer",
    peopleAr: "2 أفراد",
    peopleEn: "2 people",
    descAr: "مناسب لقعدة سريعة مع حد من أصحابك.",
    descEn: "Good for a quick sitting with a friend.",
    itemsAr: ["2 ميكس جريل", "2 مشروب"],
    itemsEn: ["2 mixed grills", "2 drinks"],
    price: 699,
    image: "assets/img/offer-friends.jpg",
    imageAltAr: "طبق ميكس جريل مشوي على الفحم",
    imageAltEn: "A charcoal-grilled mixed grill platter",
  },
  {
    id: "lunch",
    featured: false,
    ar: "عرض الغداء",
    en: "Lunch offer",
    peopleAr: "فرد واحد",
    peopleEn: "1 person",
    descAr: "وجبة غداء كاملة بسعر واحد.",
    descEn: "A complete lunch in one meal.",
    itemsAr: ["وجبة مشويات", "أرز", "سلطة"],
    itemsEn: ["Grill meal", "Rice", "Salad"],
    price: 199,
    image: "assets/img/offer-single.jpg",
    imageAltAr: "طبق مشويات مشوي على الفحم",
    imageAltEn: "A charcoal-grilled meat platter",
  },
];

/* Reviews are records, not decoration: the section's average, count, sorting and
   paging are all computed from this array. Replace this array with a backend
   response (see assets/js/reviews.js) and the whole UI follows it. */
export const REVIEWS = [
  {
    id: "r-2026-11-28",
    date: "2026-11-28",
    stars: 5,
    nameAr: "أحمد محمود",
    nameEn: "Ahmed Mahmoud",
    ar: "المشويات طعمها زي البيت بالظبط، والميكس جريل يكفي اتنين. جبنا العيلة كلها والطلبات وصلت سخنة، والرز الشرقي كان أحلى حاجة على السفرة.",
    en: "The grills taste just like home, and the mixed grill really does feed two. We came with the whole family, everything arrived hot, and the oriental rice was the best thing on the table.",
  },
  {
    id: "r-2026-11-14",
    date: "2026-11-14",
    stars: 5,
    nameAr: "منى عبد الرحمن",
    nameEn: "Mona Abdelrahman",
    ar: "الطواجن سخنة وطازة، والخدمة سريعة.",
    en: "The tagines came out hot and fresh, and service was quick.",
  },
  {
    id: "r-2026-10-30",
    date: "2026-10-30",
    stars: 4,
    nameAr: "كريم فتحي",
    nameEn: "Karim Fathy",
    ar: "الأسعار مكتوبة وواضحة، والمكان مناسب للعيلة. الكباب كان محتاج شوية ملح بس.",
    en: "Prices are written and clear, and the place works for families. The kebab could have used a bit more salt.",
  },
  {
    id: "r-2026-10-12",
    date: "2026-10-12",
    stars: 5,
    nameAr: "سارة إبراهيم",
    nameEn: "Sara Ibrahim",
    ar: "أحسن حواوشي أكلته في الهرم، والعيش محمّر من بره وطري من جوه. طلبت تاني ووصّلولي في نص ساعة.",
    en: "The best hawawshi I have had in Haram: crisp outside, soft inside. I ordered again and it reached me in half an hour.",
  },
  {
    id: "r-2026-09-27",
    date: "2026-09-27",
    stars: 4,
    nameAr: "محمد الشريف",
    nameEn: "Mohamed El-Sherif",
    ar: "أكل حلو وسعر معقول. القعدة بره أحلى من جوه في الصيف.",
    en: "Good food at a fair price. The outdoor seating is nicer than indoors in summer.",
  },
  {
    id: "r-2026-09-05",
    date: "2026-09-05",
    stars: 3,
    nameAr: "هدير سامي",
    nameEn: "Hadir Sami",
    ar: "الأكل طعمه حلو، بس استنينا وقت طويل يوم الجمعة، والطاجن وصل بعد المشويات.",
    en: "The food tastes good, but we waited a long time on Friday and the tagine arrived after the grills.",
  },
  {
    id: "r-2026-08-19",
    date: "2026-08-19",
    stars: 5,
    nameAr: "عمر خالد",
    nameEn: "Omar Khaled",
    ar: "طلبت عرض الصحاب مع صاحبي، وكفى وكفّى. الكفتة متتبلة مظبوط والفرخة مش ناشفة.",
    en: "I ordered the friends' offer with a friend and it was plenty. The kofta is seasoned right and the chicken was not dry.",
  },
  {
    id: "r-2026-07-30",
    date: "2026-07-30",
    stars: 4,
    nameAr: "نورهان علي",
    nameEn: "Nourhan Ali",
    ar: "الملوخية بالطريقة اللي بحبها، والرز بالمكسرات كان حلو.",
    en: "The molokhia is exactly how I like it, and the rice with nuts was lovely.",
  },
  {
    id: "r-2026-07-11",
    date: "2026-07-11",
    stars: 5,
    nameAr: "يوسف حسن",
    nameEn: "Youssef Hassan",
    ar: "زرت المطعم مرتين في شهر واحد. المرة الأولى ميكس جريل والمرة التانية فتة لحمة، والاتنين تحفة. المكان نضيف والحمام نضيف، ودي حاجة تفرق معايا.",
    en: "I visited twice in one month: mixed grill the first time, beef fattah the second, and both were excellent. The place is clean and so are the bathrooms, which matters to me.",
  },
  {
    id: "r-2026-06-21",
    date: "2026-06-21",
    stars: 5,
    nameAr: "دينا مصطفى",
    nameEn: "Dina Mostafa",
    ar: "الكنافة بالقشطة طلبتها سخنة على الآخر، وطعمها زي كنافة المحلات الكبيرة.",
    en: "The kunafa with cream came out properly hot, and it tastes like the big shops.",
  },
  {
    id: "r-2026-05-16",
    date: "2026-05-16",
    stars: 4,
    nameAr: "طارق عبد الله",
    nameEn: "Tarek Abdallah",
    ar: "الطلب على واتساب سهل وسريع، والرد كان في دقايق. حبيت إن الأسعار موجودة على الموقع قبل ما أطلب.",
    en: "Ordering on WhatsApp was easy and fast, and they replied in minutes. I liked that prices were on the site before I ordered.",
  },
  {
    id: "r-2026-04-04",
    date: "2026-04-04",
    stars: 5,
    nameAr: "مي سمير",
    nameEn: "Mai Samir",
    ar: "أول مرة أزور المطعم مع أصحابي، وقعدتنا كانت هادية والخدمة لطيفة. هنرجع تاني أكيد.",
    en: "First visit with my friends: a calm table and friendly service. We will definitely come back.",
  },
];

/* Sat–Thu 12:00–01:00, Friday 14:00–02:00 (closing time is after midnight). */
export const HOURS = {
  weekdays: { ar: "السبت – الخميس", en: "Saturday – Thursday", open: "12:00", close: "01:00", openLabelAr: "12 ظهرًا", closeLabelAr: "1 صباحًا", openLabelEn: "12:00 PM", closeLabelEn: "1:00 AM" },
  friday: { ar: "الجمعة", en: "Friday", open: "14:00", close: "02:00", openLabelAr: "2 ظهرًا", closeLabelAr: "2 صباحًا", openLabelEn: "2:00 PM", closeLabelEn: "2:00 AM" },
};
