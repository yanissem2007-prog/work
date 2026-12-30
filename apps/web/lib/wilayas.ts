/** Official wilaya codes, the numbers printed on Algerian licence plates: [French, Arabic]. */
export const WILAYAS = {
  '01': ['Adrar', 'أدرار'],
  '02': ['Chlef', 'الشلف'],
  '03': ['Laghouat', 'الأغواط'],
  '04': ['Oum El Bouaghi', 'أم البواقي'],
  '05': ['Batna', 'باتنة'],
  '06': ['Béjaïa', 'بجاية'],
  '07': ['Biskra', 'بسكرة'],
  '08': ['Béchar', 'بشار'],
  '09': ['Blida', 'البليدة'],
  '10': ['Bouira', 'البويرة'],
  '11': ['Tamanrasset', 'تمنراست'],
  '12': ['Tébessa', 'تبسة'],
  '13': ['Tlemcen', 'تلمسان'],
  '14': ['Tiaret', 'تيارت'],
  '15': ['Tizi Ouzou', 'تيزي وزو'],
  '16': ['Alger', 'الجزائر'],
  '17': ['Djelfa', 'الجلفة'],
  '18': ['Jijel', 'جيجل'],
  '19': ['Sétif', 'سطيف'],
  '20': ['Saïda', 'سعيدة'],
  '21': ['Skikda', 'سكيكدة'],
  '22': ['Sidi Bel Abbès', 'سيدي بلعباس'],
  '23': ['Annaba', 'عنابة'],
  '24': ['Guelma', 'قالمة'],
  '25': ['Constantine', 'قسنطينة'],
  '26': ['Médéa', 'المدية'],
  '27': ['Mostaganem', 'مستغانم'],
  '28': ["M'Sila", 'المسيلة'],
  '29': ['Mascara', 'معسكر'],
  '30': ['Ouargla', 'ورقلة'],
  '31': ['Oran', 'وهران'],
  '32': ['El Bayadh', 'البيض'],
  '33': ['Illizi', 'إليزي'],
  '34': ['Bordj Bou Arréridj', 'برج بوعريريج'],
  '35': ['Boumerdès', 'بومرداس'],
  '36': ['El Tarf', 'الطارف'],
  '37': ['Tindouf', 'تندوف'],
  '38': ['Tissemsilt', 'تيسمسيلت'],
  '39': ['El Oued', 'الوادي'],
  '40': ['Khenchela', 'خنشلة'],
  '41': ['Souk Ahras', 'سوق أهراس'],
  '42': ['Tipaza', 'تيبازة'],
  '43': ['Mila', 'ميلة'],
  '44': ['Aïn Defla', 'عين الدفلى'],
  '45': ['Naâma', 'النعامة'],
  '46': ['Aïn Témouchent', 'عين تموشنت'],
  '47': ['Ghardaïa', 'غرداية'],
  '48': ['Relizane', 'غليزان'],
  '49': ['Timimoun', 'تيميمون'],
  '50': ['Bordj Badji Mokhtar', 'برج باجي مختار'],
  '51': ['Ouled Djellal', 'أولاد جلال'],
  '52': ['Béni Abbès', 'بني عباس'],
  '53': ['In Salah', 'عين صالح'],
  '54': ['In Guezzam', 'عين قزام'],
  '55': ['Touggourt', 'تقرت'],
  '56': ['Djanet', 'جانت'],
  '57': ["El M'Ghair", 'المغير'],
  '58': ['El Meniaa', 'المنيعة']
} as const satisfies Record<string, readonly [string, string]>;

export type WilayaCode = keyof typeof WILAYAS;

/** Codes in plate order. Object key order is unreliable here: '10' sorts before '01'. */
export const WILAYA_CODES = (Object.keys(WILAYAS) as WilayaCode[]).sort((a, b) => Number(a) - Number(b));

/** Towns recruiters type that are not the name of their wilaya. */
const TOWNS: Record<string, WilayaCode> = {
  algiers: '16',
  'hassi messaoud': '30',
  'bab ezzouar': '16',
  hydra: '16',
  arzew: '31'
};

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const wilayaName = (code: WilayaCode, locale: string) => WILAYAS[code][locale === 'ar' ? 1 : 0];

/** Finds the wilaya in a free-text location: "Hassi Messaoud, Algérie" → "30". */
export function wilayaFromLocation(location?: string | null): WilayaCode | null {
  if (!location) return null;
  const words = ` ${fold(location).replace(/[^a-z'\u0600-\u06ff]+/g, ' ')} `;
  const has = (name: string) => words.includes(` ${fold(name)} `);
  const town = Object.keys(TOWNS).find(has);
  if (town) return TOWNS[town];
  return WILAYA_CODES.find((code) => WILAYAS[code].some(has)) ?? null;
}
