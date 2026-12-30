'use strict';
// The one place that knows Algeria's wilayas, shared by the API and the web app.
// Plain CommonJS because the compiled API requires it at runtime.

/** Codes are the ones printed on licence plates; coordinates are the chief towns. */
const WILAYAS = [
  { code: '01', fr: 'Adrar', ar: 'أدرار', lat: 27.87, lon: -0.29 },
  { code: '02', fr: 'Chlef', ar: 'الشلف', lat: 36.17, lon: 1.33 },
  { code: '03', fr: 'Laghouat', ar: 'الأغواط', lat: 33.8, lon: 2.88 },
  { code: '04', fr: 'Oum El Bouaghi', ar: 'أم البواقي', lat: 35.88, lon: 7.11 },
  { code: '05', fr: 'Batna', ar: 'باتنة', lat: 35.56, lon: 6.17 },
  { code: '06', fr: 'Béjaïa', ar: 'بجاية', lat: 36.75, lon: 5.06 },
  { code: '07', fr: 'Biskra', ar: 'بسكرة', lat: 34.85, lon: 5.73 },
  { code: '08', fr: 'Béchar', ar: 'بشار', lat: 31.62, lon: -2.22 },
  { code: '09', fr: 'Blida', ar: 'البليدة', lat: 36.47, lon: 2.83 },
  { code: '10', fr: 'Bouira', ar: 'البويرة', lat: 36.37, lon: 3.9 },
  { code: '11', fr: 'Tamanrasset', ar: 'تمنراست', lat: 22.79, lon: 5.53 },
  { code: '12', fr: 'Tébessa', ar: 'تبسة', lat: 35.4, lon: 8.12 },
  { code: '13', fr: 'Tlemcen', ar: 'تلمسان', lat: 34.88, lon: -1.32 },
  { code: '14', fr: 'Tiaret', ar: 'تيارت', lat: 35.37, lon: 1.32 },
  { code: '15', fr: 'Tizi Ouzou', ar: 'تيزي وزو', lat: 36.71, lon: 4.05 },
  { code: '16', fr: 'Alger', ar: 'الجزائر', lat: 36.75, lon: 3.06 },
  { code: '17', fr: 'Djelfa', ar: 'الجلفة', lat: 34.67, lon: 3.26 },
  { code: '18', fr: 'Jijel', ar: 'جيجل', lat: 36.82, lon: 5.77 },
  { code: '19', fr: 'Sétif', ar: 'سطيف', lat: 36.19, lon: 5.41 },
  { code: '20', fr: 'Saïda', ar: 'سعيدة', lat: 34.83, lon: 0.15 },
  { code: '21', fr: 'Skikda', ar: 'سكيكدة', lat: 36.88, lon: 6.91 },
  { code: '22', fr: 'Sidi Bel Abbès', ar: 'سيدي بلعباس', lat: 35.19, lon: -0.63 },
  { code: '23', fr: 'Annaba', ar: 'عنابة', lat: 36.9, lon: 7.77 },
  { code: '24', fr: 'Guelma', ar: 'قالمة', lat: 36.46, lon: 7.43 },
  { code: '25', fr: 'Constantine', ar: 'قسنطينة', lat: 36.37, lon: 6.61 },
  { code: '26', fr: 'Médéa', ar: 'المدية', lat: 36.26, lon: 2.75 },
  { code: '27', fr: 'Mostaganem', ar: 'مستغانم', lat: 35.93, lon: 0.09 },
  { code: '28', fr: "M'Sila", ar: 'المسيلة', lat: 35.71, lon: 4.54 },
  { code: '29', fr: 'Mascara', ar: 'معسكر', lat: 35.4, lon: 0.14 },
  { code: '30', fr: 'Ouargla', ar: 'ورقلة', lat: 31.95, lon: 5.32 },
  { code: '31', fr: 'Oran', ar: 'وهران', lat: 35.7, lon: -0.63 },
  { code: '32', fr: 'El Bayadh', ar: 'البيض', lat: 33.68, lon: 1.02 },
  { code: '33', fr: 'Illizi', ar: 'إليزي', lat: 26.48, lon: 8.47 },
  { code: '34', fr: 'Bordj Bou Arréridj', ar: 'برج بوعريريج', lat: 36.07, lon: 4.76 },
  { code: '35', fr: 'Boumerdès', ar: 'بومرداس', lat: 36.77, lon: 3.48 },
  { code: '36', fr: 'El Tarf', ar: 'الطارف', lat: 36.77, lon: 8.31 },
  { code: '37', fr: 'Tindouf', ar: 'تندوف', lat: 27.67, lon: -8.15 },
  { code: '38', fr: 'Tissemsilt', ar: 'تيسمسيلت', lat: 35.61, lon: 1.81 },
  { code: '39', fr: 'El Oued', ar: 'الوادي', lat: 33.36, lon: 6.86 },
  { code: '40', fr: 'Khenchela', ar: 'خنشلة', lat: 35.44, lon: 7.14 },
  { code: '41', fr: 'Souk Ahras', ar: 'سوق أهراس', lat: 36.29, lon: 7.95 },
  { code: '42', fr: 'Tipaza', ar: 'تيبازة', lat: 36.59, lon: 2.45 },
  { code: '43', fr: 'Mila', ar: 'ميلة', lat: 36.45, lon: 6.26 },
  { code: '44', fr: 'Aïn Defla', ar: 'عين الدفلى', lat: 36.26, lon: 1.97 },
  { code: '45', fr: 'Naâma', ar: 'النعامة', lat: 33.27, lon: -0.31 },
  { code: '46', fr: 'Aïn Témouchent', ar: 'عين تموشنت', lat: 35.3, lon: -1.14 },
  { code: '47', fr: 'Ghardaïa', ar: 'غرداية', lat: 32.49, lon: 3.67 },
  { code: '48', fr: 'Relizane', ar: 'غليزان', lat: 35.74, lon: 0.56 },
  { code: '49', fr: 'Timimoun', ar: 'تيميمون', lat: 29.26, lon: 0.23 },
  { code: '50', fr: 'Bordj Badji Mokhtar', ar: 'برج باجي مختار', lat: 21.33, lon: 0.95 },
  { code: '51', fr: 'Ouled Djellal', ar: 'أولاد جلال', lat: 34.43, lon: 5.06 },
  { code: '52', fr: 'Béni Abbès', ar: 'بني عباس', lat: 30.13, lon: -2.17 },
  { code: '53', fr: 'In Salah', ar: 'عين صالح', lat: 27.2, lon: 2.48 },
  { code: '54', fr: 'In Guezzam', ar: 'عين قزام', lat: 19.57, lon: 5.77 },
  { code: '55', fr: 'Touggourt', ar: 'تقرت', lat: 33.11, lon: 6.07 },
  { code: '56', fr: 'Djanet', ar: 'جانت', lat: 24.55, lon: 9.48 },
  { code: '57', fr: "El M'Ghair", ar: 'المغير', lat: 33.95, lon: 5.92 },
  { code: '58', fr: 'El Meniaa', ar: 'المنيعة', lat: 30.58, lon: 2.88 }
];

const BY_CODE = new Map(WILAYAS.map((w) => [w.code, w]));

/** Towns people type that are not the name of their wilaya. */
const TOWNS = {
  algiers: '16',
  'bab ezzouar': '16',
  hydra: '16',
  arzew: '31',
  'hassi messaoud': '30',
  'sidi abdellah': '16'
};

/** Lowercase, without Latin accents: "Béjaïa" → "bejaia". */
const fold = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const isWilayaCode = (code) => BY_CODE.has(code);
const getWilaya = (code) => BY_CODE.get(code);
const wilayaName = (code, locale) => {
  const w = BY_CODE.get(code);
  return w ? (locale === 'ar' ? w.ar : w.fr) : '';
};

/** Finds the wilaya in a free-text location: "Hassi Messaoud, Algérie" → "30". */
function wilayaFromLocation(location) {
  if (!location) return null;
  const words = ` ${fold(location).replace(/[^a-z'\u0600-\u06ff]+/g, ' ')} `;
  const has = (name) => words.includes(` ${fold(name)} `);
  const town = Object.keys(TOWNS).find(has);
  if (town) return TOWNS[town];
  const found = WILAYAS.find((w) => has(w.fr) || has(w.ar));
  return found ? found.code : null;
}

const EARTH_KM = 6371;
const rad = (deg) => (deg * Math.PI) / 180;

/** Straight-line distance between two chief towns, in whole kilometres. */
function distanceKm(a, b) {
  const from = BY_CODE.get(a);
  const to = BY_CODE.get(b);
  if (!from || !to) return null;
  const h =
    Math.sin(rad(to.lat - from.lat) / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(rad(to.lon - from.lon) / 2) ** 2;
  return Math.round(2 * EARTH_KM * Math.asin(Math.sqrt(h)));
}

/** The wilaya itself and every one whose chief town is within the radius, nearest first. */
function wilayasWithin(code, radiusKm) {
  return WILAYAS.map((w) => ({ code: w.code, km: distanceKm(code, w.code) }))
    .filter((w) => w.km !== null && w.km <= radiusKm)
    .sort((a, b) => a.km - b.km)
    .map((w) => w.code);
}

/** A member plate the way it is painted: 5-digit serial, category and year, wilaya. */
const formatPlate = (p) => `${String(p.serial).padStart(5, '0')} ${p.series} ${p.wilaya}`;

exports.WILAYAS = WILAYAS;
exports.fold = fold;
exports.isWilayaCode = isWilayaCode;
exports.getWilaya = getWilaya;
exports.wilayaName = wilayaName;
exports.wilayaFromLocation = wilayaFromLocation;
exports.distanceKm = distanceKm;
exports.wilayasWithin = wilayasWithin;
exports.formatPlate = formatPlate;
