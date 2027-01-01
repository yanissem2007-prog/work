/**
 * Extra demo jobs, spread over the country so the map has something to say.
 * The employers are invented: these are examples, not real openings.
 */
export const DEMO_COMPANIES = [
  { slug: 'atelier-numidia', name: 'Atelier Numidia', industry: 'Studio web', size: '11-50', location: 'Constantine' },
  {
    slug: 'tassili-energie',
    name: 'Tassili Énergie',
    industry: 'Énergie solaire',
    size: '201-1k',
    location: 'Ouargla'
  },
  { slug: 'marsa-logistique', name: 'Marsa Logistique', industry: 'Transport', size: '201-1k', location: 'Oran' },
  { slug: 'clinique-ibn-sina', name: 'Clinique Ibn Sina', industry: 'Santé', size: '51-200', location: 'Sétif' },
  { slug: 'djurdjura-lait', name: 'Djurdjura Lait', industry: 'Agroalimentaire', size: '201-1k', location: 'Béjaïa' },
  { slug: 'casbah-studio', name: 'Casbah Studio', industry: 'Design', size: '11-50', location: 'Alger' }
];

type Level = 'intern' | 'entry' | 'mid' | 'senior';
type Row = [
  title: string,
  company: string,
  location: string,
  region: string,
  level: Level,
  min: number,
  max: number,
  skills: string[]
];

const ROWS: Row[] = [
  ['Développeur Backend', 'casbah-studio', 'Alger', 'Centre', 'mid', 120, 165, ['Node.js', 'MongoDB', 'TypeScript']],
  ['Designer UI', 'casbah-studio', 'Alger', 'Centre', 'entry', 75, 105, ['Figma', 'Design Systems']],
  ['Community Manager', 'casbah-studio', 'Blida', 'Centre', 'entry', 55, 75, ['Contenu', 'Marketing']],
  ['Technicien Support', 'marsa-logistique', 'Boumerdès', 'Centre', 'entry', 50, 70, ['Linux', 'Réseaux']],
  ['Contrôleur Qualité', 'djurdjura-lait', 'Tizi Ouzou', 'Centre', 'mid', 70, 95, ['HACCP', 'Excel']],
  ['Ingénieur Process', 'djurdjura-lait', 'Béjaïa', 'Centre', 'mid', 95, 130, ['AutoCAD', 'Python']],
  ['Commercial Régional', 'djurdjura-lait', 'Bouira', 'Centre', 'entry', 60, 90, ['Vente', 'Négociation']],
  ['Développeur React', 'atelier-numidia', 'Constantine', 'Est', 'mid', 100, 140, ['React', 'TypeScript', 'CSS']],
  ['Développeur PHP', 'atelier-numidia', 'Annaba', 'Est', 'mid', 85, 120, ['PHP', 'Laravel', 'SQL']],
  ['Stage Marketing Digital', 'atelier-numidia', 'Batna', 'Est', 'intern', 25, 35, ['Marketing', 'SEO']],
  ['Infirmier de Bloc', 'clinique-ibn-sina', 'Sétif', 'Est', 'mid', 65, 90, ['Soins', 'Bloc opératoire']],
  ['Biologiste', 'clinique-ibn-sina', 'Jijel', 'Est', 'senior', 110, 150, ['Analyses', 'Qualité']],
  ['Assistant RH', 'clinique-ibn-sina', 'Bordj Bou Arréridj', 'Est', 'entry', 50, 65, ['Paie', 'Excel']],
  ['Ingénieur Logistique', 'marsa-logistique', 'Oran', 'Ouest', 'senior', 140, 190, ['Excel', 'SQL', 'SAP']],
  ['Data Analyst', 'marsa-logistique', 'Oran', 'Ouest', 'mid', 95, 130, ['SQL', 'Python', 'Power BI']],
  ['Responsable Entrepôt', 'marsa-logistique', 'Mostaganem', 'Ouest', 'mid', 80, 110, ['Gestion', 'SAP']],
  ['Développeur Java', 'marsa-logistique', 'Sidi Bel Abbès', 'Ouest', 'mid', 90, 125, ['Java', 'Spring', 'SQL']],
  ['Professeur de Français', 'casbah-studio', 'Tlemcen', 'Ouest', 'entry', 45, 60, ['Pédagogie']],
  ['Ingénieur Photovoltaïque', 'tassili-energie', 'Ouargla', 'Sud', 'senior', 170, 230, ['Solaire', 'AutoCAD']],
  ['Technicien Maintenance', 'tassili-energie', 'Adrar', 'Sud', 'mid', 110, 150, ['Électricité', 'Solaire']],
  ['Chef de Chantier', 'tassili-energie', 'Tamanrasset', 'Sud', 'senior', 160, 210, ['Gestion', 'Sécurité']],
  ['Géologue', 'tassili-energie', 'Illizi', 'Sud', 'senior', 180, 240, ['SIG', 'Python']],
  ['Agent HSE', 'tassili-energie', 'Ghardaïa', 'Sud', 'mid', 90, 120, ['Sécurité', 'Audit']],
  ['Comptable', 'tassili-energie', 'Béchar', 'Sud', 'mid', 70, 95, ['Comptabilité', 'Excel']]
];

export const DEMO_JOBS = ROWS.map(([title, company, location, region, experienceLevel, min, max, skills]) => ({
  title,
  company,
  type: experienceLevel === 'intern' ? ('internship' as const) : ('full-time' as const),
  experienceLevel,
  remote: false,
  location,
  region,
  salaryMin: min * 1000,
  salaryMax: max * 1000,
  skills
}));
