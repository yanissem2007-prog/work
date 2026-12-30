/**
 * Seed the database with realistic demo data so the feed, jobs, communities
 * and network feel alive on a fresh install.
 *
 * Run from repo root:   npm run seed
 * Or from apps/api:      npm run seed
 *
 * Login afterwards with:  demo@work.app  /  password123
 */
import bcrypt from 'bcryptjs';
import { logger } from '../config/logger';
import { wilayaFromLocation, wilayaName } from '@work/types/wilayas';
import { plateService } from '../modules/plates/plates.service';
import { DEMO_COMPANIES, DEMO_JOBS } from './seed.jobs';

import { UserModel } from '../modules/auth/auth.model';
import { PostModel } from '../modules/posts/posts.model';
import { FollowModel } from '../modules/posts/interactions.model';
import { CompanyModel } from '../modules/jobs/company.model';
import { JobModel } from '../modules/jobs/jobs.model';
import { CommunityModel, MembershipModel } from '../modules/communities/communities.model';

const PASSWORD = 'password123';

const PEOPLE = [
  {
    handle: 'demo',
    name: 'Demo User',
    email: 'demo@work.app',
    role: 'student',
    headline: 'Étudiant en informatique · USTHB',
    skills: ['TypeScript', 'React', 'Node.js']
  },
  {
    handle: 'sara',
    name: 'Sara Bouali',
    email: 'sara@work.app',
    role: 'student',
    headline: 'Designer produit · Alger',
    skills: ['Figma', 'Design Systems', 'UX Research']
  },
  {
    handle: 'yanis',
    name: 'Yanis Berrouba',
    email: 'yanis@work.app',
    role: 'recruiter',
    companyName: 'Yassir',
    headline: 'Talent Acquisition · Yassir',
    skills: ['Recrutement', 'Tech']
  },
  {
    handle: 'meriem',
    name: 'Meriem Tahar',
    email: 'meriem@work.app',
    role: 'recruiter',
    companyName: 'Djezzy',
    headline: 'Responsable RH · Djezzy',
    skills: ['Recrutement']
  },
  {
    handle: 'omar',
    name: 'Omar Kaci',
    email: 'omar@work.app',
    role: 'student',
    headline: 'Développeur frontend · Oran',
    skills: ['React', 'CSS', 'Next.js']
  },
  {
    handle: 'aicha',
    name: 'Aïcha Lounis',
    email: 'aicha@work.app',
    role: 'student',
    headline: 'Data scientist · Constantine',
    skills: ['Python', 'PyTorch', 'SQL']
  },
  {
    handle: 'lyes',
    name: 'Lyes Mansouri',
    email: 'lyes@work.app',
    role: 'student',
    headline: 'Développeur mobile · Sétif',
    skills: ['Kotlin', 'Flutter']
  },
  {
    handle: 'nour',
    name: 'Nour Hamidi',
    email: 'nour@work.app',
    role: 'student',
    headline: 'Marketing digital · Béjaïa',
    skills: ['Marketing', 'Contenu']
  }
];

const POSTS = [
  "Nouveau parcours d'inscription livré chez nous — activation +38 %. Bravo à toute l'équipe.",
  'Un projet terminé vaut mieux que cinq tutoriels. Construisez en public.',
  'On recrute 2 ingénieurs backend à Alger. Écrivez-moi si les paiements et la fiabilité vous parlent.',
  "J'ai refait mon portfolio ce week-end avec Next.js. Ça valait le coup.",
  'Votre réseau compte autant que votre CV. Partagez en commentaire ce que vous avez livré cette semaine.',
  "Stage de fin d'études validé chez Sonatrach. Je partage mes notes de préparation si ça aide.",
  'Les container queries CSS ont changé ma façon de construire des composants responsive.',
  "La scène tech algérienne bouge vite. Qui construit quelque chose d'intéressant en ce moment ?",
  "Conseil design : jouez sur les contrastes d'échelle plutôt que sur la décoration.",
  "Retour d'expérience : trois candidatures ciblées valent mieux que trente envoyées au hasard."
];

const COMPANIES = [
  { slug: 'yassir', name: 'Yassir', industry: 'Mobilité & paiement', size: '1k-5k', location: 'Alger' },
  { slug: 'djezzy', name: 'Djezzy', industry: 'Télécommunications', size: '1k-5k', location: 'Alger' },
  { slug: 'sonatrach', name: 'Sonatrach', industry: 'Énergie', size: '5k+', location: 'Alger' },
  { slug: 'ooredoo', name: 'Ooredoo Algérie', industry: 'Télécommunications', size: '1k-5k', location: 'Alger' },
  { slug: 'temtem-one', name: 'Temtem One', industry: 'Logiciel', size: '51-200', location: 'Alger' },
  { slug: 'chargily', name: 'Chargily', industry: 'Fintech', size: '11-50', location: 'Alger' }
];

// Monthly gross salaries in DZD, in line with the Algerian market.
const JOBS = [
  {
    title: 'Développeur Full-Stack',
    company: 'yassir',
    type: 'full-time',
    experienceLevel: 'senior',
    remote: false,
    location: 'Alger',
    region: 'Centre',
    salaryMin: 130000,
    salaryMax: 190000,
    skills: ['TypeScript', 'React', 'Node.js']
  },
  {
    title: 'Ingénieur Data',
    company: 'djezzy',
    type: 'full-time',
    experienceLevel: 'mid',
    remote: false,
    location: 'Alger',
    region: 'Centre',
    salaryMin: 120000,
    salaryMax: 170000,
    skills: ['Python', 'SQL', 'Spark']
  },
  {
    title: 'Ingénieur DevOps',
    company: 'sonatrach',
    type: 'full-time',
    experienceLevel: 'senior',
    remote: false,
    location: 'Hassi Messaoud',
    region: 'Sud',
    salaryMin: 180000,
    salaryMax: 260000,
    skills: ['Docker', 'Kubernetes', 'Linux']
  },
  {
    title: 'Développeur Mobile',
    company: 'ooredoo',
    type: 'full-time',
    experienceLevel: 'mid',
    remote: false,
    location: 'Oran',
    region: 'Ouest',
    salaryMin: 110000,
    salaryMax: 160000,
    skills: ['Kotlin', 'Flutter']
  },
  {
    title: 'Designer Produit',
    company: 'temtem-one',
    type: 'full-time',
    experienceLevel: 'mid',
    remote: true,
    location: 'Télétravail',
    region: 'Centre',
    salaryMin: 90000,
    salaryMax: 140000,
    skills: ['Figma', 'Design Systems']
  },
  {
    title: 'Stage Développeur Frontend',
    company: 'chargily',
    type: 'internship',
    experienceLevel: 'intern',
    remote: false,
    location: 'Constantine',
    region: 'Est',
    salaryMin: 35000,
    salaryMax: 45000,
    skills: ['React', 'TypeScript']
  }
];

const COMMUNITIES = [
  {
    slug: 'frontend-dz',
    name: 'Frontend DZ',
    description: 'React, CSS et interfaces — la communauté frontend algérienne.',
    tags: ['React', 'CSS']
  },
  {
    slug: 'algeria-tech',
    name: 'Algeria Tech',
    description: 'Développeurs et fondateurs qui construisent en Algérie.',
    tags: ['Startup']
  },
  {
    slug: 'design-dz',
    name: 'Design DZ',
    description: 'Design produit, systèmes et artisanat.',
    tags: ['Figma', 'Design']
  }
];

/** Inserts the Algerian demo data set. Expects an open Mongoose connection. */
export async function runSeed({ reset = false }: { reset?: boolean } = {}) {
  logger.info('seeding…');

  if (reset) {
    await Promise.all([
      UserModel.deleteMany({}),
      PostModel.deleteMany({}),
      FollowModel.deleteMany({}),
      CompanyModel.deleteMany({}),
      JobModel.deleteMany({}),
      CommunityModel.deleteMany({}),
      MembershipModel.deleteMany({})
    ]);
    logger.info('collections reset');
  }

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  // Users (upsert by email)
  const users: Record<string, InstanceType<typeof UserModel>> = {};
  for (const p of PEOPLE) {
    const u = await UserModel.findOneAndUpdate(
      { email: p.email },
      { $set: { ...p, passwordHash, status: 'active', emailVerified: true } },
      { new: true, upsert: true }
    );
    users[p.handle] = u;
    // Headlines end with a town ("Développeur mobile · Sétif").
    const wilaya = wilayaFromLocation(p.headline) ?? '16';
    await UserModel.updateOne({ _id: u._id, location: null }, { $set: { location: wilayaName(wilaya) } });
    await plateService.claim(String(u._id), wilaya);
  }
  logger.info(`users: ${Object.keys(users).length}`);

  // Follows — everyone follows the first 3 "influencers"
  const influencers = [users.sara, users.yanis, users.meriem];
  for (const u of Object.values(users)) {
    for (const inf of influencers) {
      if (String(u._id) === String(inf._id)) continue;
      await FollowModel.updateOne(
        { followerId: u._id, followingId: inf._id },
        { $setOnInsert: { followerId: u._id, followingId: inf._id } },
        { upsert: true }
      );
    }
  }
  logger.info('follows wired');

  // Companies (owned by recruiter yanis)
  const companies: Record<string, InstanceType<typeof CompanyModel>> = {};
  for (const c of [...COMPANIES, ...DEMO_COMPANIES]) {
    const co = await CompanyModel.findOneAndUpdate(
      { slug: c.slug },
      { $set: { ...c, ownerId: users.yanis._id, verified: true } },
      { new: true, upsert: true }
    );
    companies[c.slug] = co;
  }
  logger.info(`companies: ${Object.keys(companies).length}`);

  // Jobs
  let jobCount = 0;
  for (const j of [...JOBS, ...DEMO_JOBS]) {
    const co = companies[j.company];
    const exists = await JobModel.findOne({ title: j.title, companyId: co._id });
    if (exists) continue;
    await JobModel.create({
      ...j,
      companyId: co._id,
      recruiterId: users.yanis._id,
      description: `Nous recherchons un(e) ${j.title}. Vous livrerez des fonctionnalités de bout en bout au sein d'une équipe à taille humaine, avec de vraies responsabilités. Bonne maîtrise attendue de : ${j.skills.join(', ')}.`,
      status: 'open',
      currency: 'DZD',
      // Spread over three weeks, and never announced as news.
      createdAt: new Date(Date.now() - jobCount * 17 * 3600_000),
      announcedAt: new Date()
    });
    jobCount++;
  }
  logger.info(`jobs: ${jobCount}`);

  // Posts — round-robin authors
  const authors = Object.values(users);
  let postCount = 0;
  for (let i = 0; i < POSTS.length; i++) {
    const author = authors[i % authors.length];
    const exists = await PostModel.findOne({ content: POSTS[i] });
    if (exists) continue;
    await PostModel.create({
      authorId: author._id,
      content: POSTS[i],
      visibility: 'public',
      tags: ['career', 'tech'],
      stats: {
        likes: Math.floor(Math.random() * 1200),
        comments: Math.floor(Math.random() * 140),
        reposts: Math.floor(Math.random() * 80),
        bookmarks: Math.floor(Math.random() * 60),
        views: Math.floor(Math.random() * 9000)
      },
      trendingScore: Math.floor(Math.random() * 100),
      createdAt: new Date(Date.now() - i * 3 * 3600_000)
    });
    postCount++;
  }
  logger.info(`posts: ${postCount}`);

  // Communities (owned by demo) + memberships
  for (const c of COMMUNITIES) {
    const com = await CommunityModel.findOneAndUpdate(
      { slug: c.slug },
      {
        $set: {
          ...c,
          ownerId: users.demo._id,
          visibility: 'public',
          channels: [
            { name: 'welcome', slug: 'welcome', type: 'announcement', position: 0, readOnlyFor: ['member'] },
            { name: 'general', slug: 'general', type: 'text', position: 1 },
            { name: 'resources', slug: 'resources', type: 'resource', position: 2 }
          ]
        },
        $setOnInsert: { membersCount: 0 }
      },
      { new: true, upsert: true }
    );
    // members: demo (owner) + a few others
    const members = [users.demo, users.sara, users.omar, users.aicha];
    let added = 0;
    for (const m of members) {
      const r = await MembershipModel.updateOne(
        { communityId: com._id, userId: m._id },
        {
          $setOnInsert: {
            communityId: com._id,
            userId: m._id,
            role: String(m._id) === String(users.demo._id) ? 'owner' : 'member'
          }
        },
        { upsert: true }
      );
      if (r.upsertedCount) added++;
    }
    if (added) await CommunityModel.updateOne({ _id: com._id }, { $inc: { membersCount: added } });
  }
  logger.info(`communities: ${COMMUNITIES.length}`);

  logger.info('────────────────────────────────────────');
  logger.info('✅ Seed complete.');
  logger.info('   Login:  demo@work.app  /  password123');
  logger.info('────────────────────────────────────────');
}
