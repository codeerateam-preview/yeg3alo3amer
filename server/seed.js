/* Seed the database from the site's content module, once, so the dashboard
   opens on the restaurant's real menu instead of an empty table. */
import { db } from "./core.js";
import { nowIso, newId } from "./db.js";
import { DISHES, OFFERS, REVIEWS } from "../assets/js/data.js";

const GALLERY = [
  ["assets/img/hero.jpg", "سفرة مشويات", "Grill spread", "سفرة مشويات مصرية", "Egyptian grill spread"],
  ["assets/img/tagine.jpg", "طاجن بامية", "Okra tagine", "طاجن بامية باللحمة", "Okra and beef tagine"],
  ["assets/img/interior.jpg", "الصالة", "The room", "صالة المطعم", "The dining room"],
  ["assets/img/hawawshi.jpg", "حواوشي بلدي", "Baladi hawawshi", "حواوشي بلدي مقطّع", "Baladi hawawshi, sliced"],
  ["assets/img/kunafa.jpg", "كنافة بالقشطة", "Kunafa with cream", "طبق كنافة بالقشطة", "A plate of kunafa with cream"],
  ["assets/img/mixgrill.jpg", "ميكس جريل", "Mixed grill", "طبق ميكس جريل", "A mixed grill platter"],
];

export function seedContent() {
  const stamp = nowIso();

  if (db.prepare("SELECT COUNT(*) AS n FROM menu_items").get().n === 0) {
    const ins = db.prepare(
      "INSERT INTO menu_items (id, category_id, price, ar, en, desc_ar, desc_en, image, available, hidden, sort, updated_at) VALUES (?,?,?,?,?,?,?,?,1,0,?,?)"
    );
    DISHES.forEach((d, i) => ins.run(`dish_${d.id}`, d.category, d.price, d.ar, d.en, d.descAr, d.descEn, "", i, stamp));
  }

  if (db.prepare("SELECT COUNT(*) AS n FROM offers").get().n === 0) {
    const ins = db.prepare(
      "INSERT INTO offers (id, ar, en, people_ar, people_en, desc_ar, desc_en, items_ar, items_en, price, image, featured, active, sort, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)"
    );
    OFFERS.forEach((o, i) => ins.run(`offer_${o.id}`, o.ar, o.en, o.peopleAr, o.peopleEn, o.descAr, o.descEn,
      JSON.stringify(o.itemsAr), JSON.stringify(o.itemsEn), o.price, o.image, o.featured ? 1 : 0, i, stamp));
  }

  if (db.prepare("SELECT COUNT(*) AS n FROM reviews").get().n === 0) {
    const ins = db.prepare(
      "INSERT INTO reviews (id, date, stars, name_ar, name_en, text_ar, text_en, published, sort, updated_at) VALUES (?,?,?,?,?,?,?,1,?,?)"
    );
    REVIEWS.forEach((r, i) => ins.run(`rev_${i + 1}`, r.date, r.stars, r.nameAr, r.nameEn, r.ar, r.en, i, stamp));
  }

  if (db.prepare("SELECT COUNT(*) AS n FROM gallery").get().n === 0) {
    const ins = db.prepare(
      "INSERT INTO gallery (id, image, caption_ar, caption_en, alt_ar, alt_en, visible, sort, updated_at) VALUES (?,?,?,?,?,?,1,?,?)"
    );
    GALLERY.forEach((g, i) => ins.run(newId("img"), g[0], g[1], g[2], g[3], g[4], i, stamp));
  }
}
