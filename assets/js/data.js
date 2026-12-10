/* ==========================================================================
   Content model — single source of truth for menu, offers, reviews, hours.
   Every value is bilingual so the page can switch language without reloading.
   All figures are demo data supplied by the project brief.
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
    itemsAr: ["2 ميكس جريل", "4 أرز شرقي", "4 سلطات"],
    itemsEn: ["2 mixed grills", "4 oriental rice", "4 salads"],
    price: 899,
    wasPrice: null,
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
    wasPrice: null,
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
    itemsAr: ["وجبة مشويات فردية", "أرز شرقي", "سلطة"],
    itemsEn: ["Single grill meal", "Oriental rice", "Salad"],
    price: 199,
    wasPrice: null,
    image: "assets/img/offer-lunch.jpg",
    imageAltAr: "وجبة مشويات فردية مع أرز وسلطة",
    imageAltEn: "A single grill meal with rice and salad",
  },
];

export const REVIEWS = [
  { ar: "المشويات طعمها زي البيت، والميكس جريل يكفي اتنين.", en: "The grills taste home-made, and the mixed grill is enough for two.", nameAr: "أحمد م.", nameEn: "Ahmed M.", stars: 5 },
  { ar: "الطواجن سخنة وطازة، والخدمة سريعة.", en: "The tagines came out hot and fresh, and service was quick.", nameAr: "منى ع.", nameEn: "Mona A.", stars: 5 },
  { ar: "الأسعار مكتوبة وواضحة، والمكان مناسب للعيلة.", en: "Prices are written and clear, and the place works for families.", nameAr: "كريم ف.", nameEn: "Karim F.", stars: 4 },
];

/* Sat–Thu 12:00–01:00, Friday 14:00–02:00 (closing time is after midnight). */
export const HOURS = {
  weekdays: { ar: "السبت – الخميس", en: "Saturday – Thursday", open: "12:00", close: "01:00", openLabelAr: "12 ظهرًا", closeLabelAr: "1 صباحًا", openLabelEn: "12:00 PM", closeLabelEn: "1:00 AM" },
  friday: { ar: "الجمعة", en: "Friday", open: "14:00", close: "02:00", openLabelAr: "2 ظهرًا", closeLabelAr: "2 صباحًا", openLabelEn: "2:00 PM", closeLabelEn: "2:00 AM" },
};
