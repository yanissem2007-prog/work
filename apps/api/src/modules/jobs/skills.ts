import { fold } from '@work/types/wilayas';

/**
 * Names for the same skill, in the languages people write here. The first one
 * stands for the group. Only true equivalents belong here: "React" and "React
 * Native" are different skills.
 */
const SAME_SKILL: readonly (readonly string[])[] = [
  ['javascript', 'js', 'ecmascript', 'es6'],
  ['typescript', 'ts'],
  ['react', 'react.js', 'reactjs'],
  ['next.js', 'nextjs', 'next'],
  ['node.js', 'nodejs', 'node'],
  ['vue', 'vue.js', 'vuejs'],
  ['angular', 'angular.js', 'angularjs'],
  ['express', 'express.js', 'expressjs'],
  ['tailwind', 'tailwind css', 'tailwindcss'],
  ['html', 'html5'],
  ['css', 'css3'],
  ['python', 'python3', 'python 3'],
  ['go', 'golang'],
  ['c#', 'csharp', 'c sharp'],
  ['c++', 'cpp'],
  ['.net', 'dotnet', '.net core', 'asp.net'],
  ['postgresql', 'postgres', 'psql'],
  ['mongodb', 'mongo'],
  ['kubernetes', 'k8s'],
  ['aws', 'amazon web services'],
  ['google cloud', 'gcp', 'google cloud platform'],
  ['ci/cd', 'cicd', 'intégration continue'],
  ['machine learning', 'ml', 'apprentissage automatique', 'تعلم الآلة'],
  ['artificial intelligence', 'ai', 'ia', 'intelligence artificielle', 'الذكاء الاصطناعي'],
  ['data analysis', 'analyse de données', 'data analytics', 'تحليل البيانات'],
  ['excel', 'microsoft excel', 'ms excel'],
  ['word', 'microsoft word', 'ms word'],
  ['ui design', 'design ui', 'ui', 'تصميم الواجهات'],
  ['ux design', 'design ux', 'ux'],
  ['graphic design', 'design graphique', 'graphisme', 'تصميم جرافيك'],
  ['seo', 'référencement', 'référencement naturel'],
  ['digital marketing', 'marketing digital', 'marketing numérique', 'التسويق الرقمي'],
  ['project management', 'gestion de projet', 'gestion de projets', 'إدارة المشاريع'],
  ['accounting', 'comptabilité', 'المحاسبة', 'محاسبة'],
  ['finance', 'المالية'],
  ['sales', 'vente', 'ventes', 'المبيعات'],
  ['negotiation', 'négociation', 'التفاوض'],
  ['customer service', 'service client', 'relation client', 'خدمة العملاء', 'خدمة الزبائن'],
  ['human resources', 'ressources humaines', 'rh', 'hr', 'الموارد البشرية'],
  ['recruitment', 'recrutement', 'recruiting', 'التوظيف'],
  ['payroll', 'paie', 'الأجور'],
  ['logistics', 'logistique', 'اللوجستيك'],
  ['supply chain', 'chaîne logistique', 'سلسلة التوريد'],
  ['communication', 'التواصل'],
  ['english', 'anglais', 'الإنجليزية'],
  ['french', 'français', 'الفرنسية'],
  ['arabic', 'arabe', 'العربية'],
  ['networking', 'réseaux', 'networks', 'الشبكات'],
  ['cybersecurity', 'cybersécurité', 'cyber security', 'الأمن السيبراني'],
  ['electricity', 'électricité', 'الكهرباء'],
  ['maintenance', 'الصيانة'],
  ['quality control', 'contrôle qualité', 'مراقبة الجودة']
];

const clean = (skill: string) => skill.trim().replace(/\s+/g, ' ').toLowerCase();

const GROUP_OF = new Map(SAME_SKILL.flatMap((group) => group.map((name) => [fold(name), group] as const)));

/** One spelling per skill, for comparing: "JS", "Javascript" and "ECMAScript" all give "javascript". */
export function canonicalSkill(skill: string): string {
  const key = fold(clean(skill));
  return GROUP_OF.get(key)?.[0] ?? key;
}

/** Trimmed, lowercased and without duplicates, as stored in `skillsNorm`. */
export const normSkills = (skills: readonly string[] | null | undefined): string[] => [
  ...new Set((skills ?? []).map(clean).filter(Boolean))
];

/** Every stored spelling that means one of these skills, for a Mongo `$in`. */
export const skillSpellings = (skills: readonly string[] | null | undefined): string[] => [
  ...new Set(normSkills(skills).flatMap((s) => [s, ...(GROUP_OF.get(fold(s)) ?? [])]))
];
