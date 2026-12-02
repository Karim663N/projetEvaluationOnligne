// Moteur d'analyse de CV ExamGuard (local, deterministe, sans appel reseau).
// Toujours execute : il fournit le score, l'adequation aux metiers, la checklist recruteur et le
// parcours d'apprentissage. Quand une IA (Groq / Gemini) est configuree, elle ajoute l'avis redige ;
// sinon le moteur fournit aussi les points forts et les formations.

export type Difficulty = 'Débutant' | 'Intermédiaire' | 'Avancé';

export interface LocalCourse { title: string; reason: string; difficulty: Difficulty; focusArea: string; url: string }

export interface LocalCvAnalysis {
  pointsForts: string[];
  pointsAmeliorer: string[];
  competences: string[];
  recommendedCourses: LocalCourse[];
}

export interface CvDimension { key: string; label: string; score: number; hint: string }
export interface CvRoleMatch { role: string; icon: string; match: number; have: string[]; missing: string[] }
export interface CvCheck { label: string; ok: boolean; tip: string }
export interface CvRoadmapStep { title: string; why: string; duration: string; weeks: number; difficulty: Difficulty; focusArea: string; url: string; unlocks: string[] }

export interface CvInsights {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  gradeLabel: string;
  level: string;
  headline: string;
  summary: string;
  dimensions: CvDimension[];
  roles: CvRoleMatch[];
  skillGroups: { area: string; skills: string[] }[];
  checklist: CvCheck[];
  roadmap: CvRoadmapStep[];
  totalWeeks: number;
  strengths: string[];
  improvements: string[];
  stats: { skills: number; areas: number; words: number };
}

// ─── Referentiel de competences ────────────────────────────────────────────────

type Area = 'web' | 'prog' | 'data' | 'db' | 'cloud' | 'mobile' | 'security' | 'tools' | 'design';

interface Skill { label: string; area: Area; patterns: RegExp[] }

const w = (s: string) => new RegExp(`(^|[^a-z0-9+#.])${s}(?![a-z0-9+#])`, 'i');

const SKILLS: Skill[] = [
  { label: 'HTML/CSS', area: 'web', patterns: [w('html5?'), w('css3?')] },
  { label: 'JavaScript', area: 'web', patterns: [w('javascript'), w('js'), w('es6')] },
  { label: 'TypeScript', area: 'web', patterns: [w('typescript')] },
  { label: 'React', area: 'web', patterns: [w('react(\\.js|js)?')] },
  { label: 'Angular', area: 'web', patterns: [w('angular')] },
  { label: 'Vue.js', area: 'web', patterns: [w('vue\\.?js'), w('vue ?3'), w('nuxt')] },
  { label: 'Next.js', area: 'web', patterns: [w('next\\.?js')] },
  { label: 'Node.js', area: 'web', patterns: [w('node(\\.js|js)?')] },
  { label: 'Express', area: 'web', patterns: [w('express(\\.js)?')] },
  { label: 'PHP', area: 'web', patterns: [w('php')] },
  { label: 'Laravel', area: 'web', patterns: [w('laravel')] },
  { label: 'Symfony', area: 'web', patterns: [w('symfony')] },
  { label: 'Django', area: 'web', patterns: [w('django')] },
  { label: 'Flask', area: 'web', patterns: [w('flask'), w('fastapi')] },
  { label: 'Spring Boot', area: 'web', patterns: [w('spring( ?boot)?')] },
  { label: '.NET', area: 'web', patterns: [w('\\.net'), w('asp\\.net')] },
  { label: 'Tailwind CSS', area: 'web', patterns: [w('tailwind')] },
  { label: 'Bootstrap', area: 'web', patterns: [w('bootstrap')] },
  { label: 'API REST', area: 'web', patterns: [w('rest ?api'), w('api ?rest(ful)?'), w('restful'), w('graphql')] },
  { label: 'Python', area: 'prog', patterns: [w('python')] },
  { label: 'Java', area: 'prog', patterns: [w('java')] },
  { label: 'C++', area: 'prog', patterns: [w('c\\+\\+')] },
  { label: 'C#', area: 'prog', patterns: [w('c#')] },
  { label: 'C', area: 'prog', patterns: [/(^|[\s,;/(])c(?=\s*[,;/)]|\s*$)/i, w('langage c')] },
  { label: 'Go', area: 'prog', patterns: [w('golang')] },
  { label: 'Rust', area: 'prog', patterns: [w('rust')] },
  { label: 'Kotlin', area: 'mobile', patterns: [w('kotlin')] },
  { label: 'Swift', area: 'mobile', patterns: [w('swift')] },
  { label: 'Flutter', area: 'mobile', patterns: [w('flutter'), w('dart')] },
  { label: 'React Native', area: 'mobile', patterns: [w('react native')] },
  { label: 'Android', area: 'mobile', patterns: [w('android')] },
  { label: 'Machine Learning', area: 'data', patterns: [w('machine learning'), w('apprentissage automatique'), w('ml')] },
  { label: 'Deep Learning', area: 'data', patterns: [w('deep learning'), w('apprentissage profond'), w('reseaux? de neurones'), w('neural networks?')] },
  { label: 'TensorFlow', area: 'data', patterns: [w('tensorflow'), w('keras')] },
  { label: 'PyTorch', area: 'data', patterns: [w('pytorch')] },
  { label: 'scikit-learn', area: 'data', patterns: [w('scikit-?learn'), w('sklearn')] },
  { label: 'Pandas / NumPy', area: 'data', patterns: [w('pandas'), w('numpy')] },
  { label: 'Statistiques', area: 'data', patterns: [w('statistiques?'), w('statistics'), w('probabilites')] },
  { label: 'Data visualisation', area: 'data', patterns: [w('matplotlib'), w('seaborn'), w('plotly'), w('data ?visuali[sz]ation'), w('dataviz')] },
  { label: 'NLP', area: 'data', patterns: [w('nlp'), w('traitement (automatique )?du langage')] },
  { label: 'Vision par ordinateur', area: 'data', patterns: [w('computer vision'), w('vision par ordinateur'), w('opencv')] },
  { label: 'Power BI', area: 'data', patterns: [w('power ?bi')] },
  { label: 'Tableau', area: 'data', patterns: [w('tableau software'), w('tableau desktop')] },
  { label: 'Excel', area: 'data', patterns: [w('excel')] },
  { label: 'SQL', area: 'db', patterns: [w('sql')] },
  { label: 'MySQL', area: 'db', patterns: [w('mysql')] },
  { label: 'PostgreSQL', area: 'db', patterns: [w('postgres(ql)?')] },
  { label: 'MongoDB', area: 'db', patterns: [w('mongo(db)?')] },
  { label: 'Oracle', area: 'db', patterns: [w('oracle')] },
  { label: 'Firebase', area: 'db', patterns: [w('firebase')] },
  { label: 'Redis', area: 'db', patterns: [w('redis')] },
  { label: 'AWS', area: 'cloud', patterns: [w('aws'), w('amazon web services')] },
  { label: 'Azure', area: 'cloud', patterns: [w('azure')] },
  { label: 'Google Cloud', area: 'cloud', patterns: [w('gcp'), w('google cloud')] },
  { label: 'Docker', area: 'cloud', patterns: [w('docker')] },
  { label: 'Kubernetes', area: 'cloud', patterns: [w('kubernetes'), w('k8s')] },
  { label: 'CI/CD', area: 'cloud', patterns: [w('ci ?/ ?cd'), w('jenkins'), w('github actions'), w('gitlab ci')] },
  { label: 'Linux', area: 'cloud', patterns: [w('linux'), w('ubuntu'), w('bash'), w('shell')] },
  { label: 'Réseaux', area: 'security', patterns: [w('reseaux? informatiques?'), w('networking'), w('cisco'), w('tcp ?/ ?ip'), w('ccna')] },
  { label: 'Cybersécurité', area: 'security', patterns: [w('cyber ?securite'), w('cybersecurity'), w('pentest(ing)?'), w('securite informatique')] },
  { label: 'Git', area: 'tools', patterns: [w('git'), w('github'), w('gitlab')] },
  { label: 'Agile / Scrum', area: 'tools', patterns: [w('agile'), w('scrum'), w('kanban')] },
  { label: 'Jira', area: 'tools', patterns: [w('jira')] },
  { label: 'Tests logiciels', area: 'tools', patterns: [w('tests? unitaires?'), w('unit tests?'), w('jest'), w('junit'), w('pytest'), w('cypress'), w('selenium')] },
  { label: 'UML', area: 'tools', patterns: [w('uml')] },
  { label: 'Figma', area: 'design', patterns: [w('figma'), w('adobe xd')] },
  { label: 'UI/UX', area: 'design', patterns: [w('ui ?/ ?ux'), w('ux design'), w('ui design')] },
];

const SOFT = [
  { label: 'Communication', patterns: [w('communication')] },
  { label: 'Travail en équipe', patterns: [w('travail en equipe'), w('esprit d.equipe'), w('teamwork'), w('team ?work')] },
  { label: 'Leadership', patterns: [w('leadership')] },
  { label: 'Autonomie', patterns: [w('autonom(e|ie)'), w('autonomous')] },
  { label: 'Résolution de problèmes', patterns: [w('resolution de problemes'), w('problem solving')] },
  { label: 'Gestion de projet', patterns: [w('gestion de projets?'), w('project management')] },
  { label: 'Adaptabilité', patterns: [w('adaptabilite'), w('adaptability'), w('curiosite'), w('curious')] },
];

const LANGUAGES = [
  { label: 'Anglais', patterns: [w('anglais'), w('english'), w('toeic'), w('ielts'), w('toefl')] },
  { label: 'Français', patterns: [w('francais'), w('french'), w('delf'), w('dalf')] },
  { label: 'Arabe', patterns: [w('arabe'), w('arabic')] },
  { label: 'Allemand', patterns: [w('allemand'), w('german')] },
  { label: 'Espagnol', patterns: [w('espagnol'), w('spanish')] },
  { label: 'Italien', patterns: [w('italien'), w('italian')] },
];

const ACTION_VERBS = [
  'developpe', 'concu', 'realise', 'mis en place', 'optimise', 'gere', 'cree', 'implemente', 'deploye', 'automatise',
  'dirige', 'ameliore', 'encadre', 'pilote', 'developed', 'designed', 'built', 'implemented', 'created', 'led', 'managed',
  'optimized', 'deployed', 'automated', 'improved', 'delivered',
];

const AREA_NAMES: Record<Area, string> = {
  web: 'Développement web', prog: 'Programmation', data: 'Data science & IA', db: 'Bases de données',
  cloud: 'Cloud & DevOps', mobile: 'Mobile', security: 'Réseaux & sécurité', tools: 'Méthodes & outils', design: 'Design d’interface',
};

// ─── Metiers cibles et prerequis ───────────────────────────────────────────────

interface Req { name: string; any: string[]; course: { title: string; weeks: number; difficulty: Difficulty; query: string } }

const req = (name: string, any: string[], title: string, weeks: number, difficulty: Difficulty, query: string): Req =>
  ({ name, any, course: { title, weeks, difficulty, query } });

const R = {
  jsts: req('JavaScript / TypeScript', ['JavaScript', 'TypeScript'], 'JavaScript moderne et TypeScript', 4, 'Débutant', 'javascript typescript'),
  front: req('Framework front (React, Angular, Vue)', ['React', 'Angular', 'Vue.js', 'Next.js'], 'React : construire des interfaces modernes', 5, 'Intermédiaire', 'react front end'),
  back: req('Framework back-end', ['Node.js', 'Express', 'Django', 'Flask', 'Spring Boot', 'Laravel', 'Symfony', '.NET'], 'API back-end avec Node.js et Express', 5, 'Intermédiaire', 'node.js express backend'),
  htmlcss: req('HTML/CSS', ['HTML/CSS', 'Tailwind CSS', 'Bootstrap'], 'HTML, CSS et design responsive', 3, 'Débutant', 'html css responsive web design'),
  db: req('Base de données (SQL / NoSQL)', ['SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'Oracle', 'Firebase', 'Redis'], 'Bases de données SQL et NoSQL', 4, 'Débutant', 'sql nosql databases'),
  sql: req('SQL', ['SQL', 'MySQL', 'PostgreSQL', 'Oracle'], 'SQL pour l’analyse de données', 3, 'Débutant', 'sql for data analysis'),
  api: req('API REST', ['API REST'], 'Concevoir des API REST', 2, 'Intermédiaire', 'rest api design'),
  git: req('Git / GitHub', ['Git'], 'Git et GitHub pour les développeurs', 1, 'Débutant', 'git github'),
  tests: req('Tests logiciels', ['Tests logiciels'], 'Tests logiciels et qualité du code', 3, 'Intermédiaire', 'software testing'),
  uiux: req('UI/UX (Figma)', ['UI/UX', 'Figma'], 'Fondamentaux UI/UX avec Figma', 3, 'Débutant', 'ui ux design figma'),
  serverLang: req('Langage serveur (Java, Python, C#…)', ['Java', 'Python', 'Node.js', 'PHP', 'C#', 'Go'], 'Programmation orientée objet en Java', 6, 'Débutant', 'object oriented programming java'),
  docker: req('Docker', ['Docker'], 'Docker : conteneuriser ses applications', 2, 'Intermédiaire', 'docker containers'),
  python: req('Python', ['Python'], 'Python pour la data et l’automatisation', 4, 'Débutant', 'python programming'),
  pandas: req('Pandas / NumPy', ['Pandas / NumPy'], 'Analyse de données avec Pandas et NumPy', 3, 'Débutant', 'pandas numpy data analysis'),
  ml: req('Machine Learning', ['Machine Learning', 'scikit-learn'], 'Machine Learning Specialization', 8, 'Intermédiaire', 'machine learning specialization'),
  dl: req('Deep Learning', ['Deep Learning', 'TensorFlow', 'PyTorch'], 'Deep Learning avec TensorFlow et PyTorch', 8, 'Avancé', 'deep learning specialization'),
  stats: req('Statistiques', ['Statistiques'], 'Statistiques pour la data science', 4, 'Intermédiaire', 'statistics for data science'),
  dataviz: req('Data visualisation (Power BI, Tableau)', ['Data visualisation', 'Power BI', 'Tableau'], 'Tableaux de bord avec Power BI', 3, 'Débutant', 'power bi dashboards'),
  excel: req('Excel avancé', ['Excel'], 'Excel avancé pour l’analyse', 2, 'Débutant', 'excel data analysis'),
  linux: req('Linux', ['Linux'], 'Linux et ligne de commande', 3, 'Débutant', 'linux command line'),
  k8s: req('Kubernetes', ['Kubernetes'], 'Kubernetes : orchestrer des conteneurs', 4, 'Avancé', 'kubernetes'),
  cicd: req('CI/CD', ['CI/CD'], 'Intégration et déploiement continus (CI/CD)', 2, 'Intermédiaire', 'ci cd github actions'),
  cloud: req('Cloud (AWS, Azure, GCP)', ['AWS', 'Azure', 'Google Cloud'], 'Fondamentaux du cloud AWS', 4, 'Débutant', 'aws cloud practitioner'),
  mobileFw: req('Framework mobile (Flutter, Kotlin, Swift)', ['Flutter', 'React Native', 'Kotlin', 'Swift', 'Android'], 'Développement mobile avec Flutter', 6, 'Intermédiaire', 'flutter mobile app development'),
  mobileBack: req('Back-end mobile (Firebase)', ['Firebase', 'Node.js'], 'Firebase pour les applications mobiles', 2, 'Débutant', 'firebase'),
  network: req('Réseaux (TCP/IP)', ['Réseaux'], 'Fondamentaux des réseaux informatiques', 4, 'Débutant', 'computer networking'),
  security: req('Cybersécurité', ['Cybersécurité'], 'Cybersécurité : les fondamentaux', 6, 'Débutant', 'cybersecurity fundamentals'),
};

interface RoleDef { role: string; icon: string; reqs: Req[]; cert: { title: string; weeks: number; query: string } }

const ROLES: RoleDef[] = [
  { role: 'Développeur Full-Stack', icon: 'layers', reqs: [R.jsts, R.front, R.back, R.htmlcss, R.db, R.api, R.git, R.tests],
    cert: { title: 'Certificat professionnel Full-Stack (Meta ou IBM)', weeks: 6, query: 'full stack developer professional certificate' } },
  { role: 'Développeur Front-End', icon: 'eye', reqs: [R.htmlcss, R.jsts, R.front, R.uiux, R.git, R.tests],
    cert: { title: 'Meta Front-End Developer Certificate', weeks: 6, query: 'meta front end developer' } },
  { role: 'Développeur Back-End', icon: 'command', reqs: [R.serverLang, R.back, R.db, R.api, R.docker, R.git, R.tests],
    cert: { title: 'Certificat professionnel Back-End (Meta ou IBM)', weeks: 6, query: 'back end developer professional certificate' } },
  { role: 'Data Scientist / Ingénieur IA', icon: 'sparkles', reqs: [R.python, R.pandas, R.ml, R.dl, R.sql, R.stats, R.dataviz],
    cert: { title: 'IBM Data Science Professional Certificate', weeks: 8, query: 'ibm data science professional certificate' } },
  { role: 'Data Analyst', icon: 'chart', reqs: [R.sql, R.excel, R.dataviz, R.python, R.pandas, R.stats],
    cert: { title: 'Google Data Analytics Certificate', weeks: 6, query: 'google data analytics' } },
  { role: 'Ingénieur DevOps / Cloud', icon: 'refresh', reqs: [R.linux, R.docker, R.k8s, R.cicd, R.cloud, R.git, R.python],
    cert: { title: 'AWS Certified Cloud Practitioner', weeks: 4, query: 'aws certified cloud practitioner' } },
  { role: 'Développeur Mobile', icon: 'zap', reqs: [R.mobileFw, R.mobileBack, R.api, R.uiux, R.git],
    cert: { title: 'Meta React Native / Google Android Developer', weeks: 6, query: 'mobile app development certificate' } },
  { role: 'Cybersécurité & Réseaux', icon: 'shield', reqs: [R.network, R.security, R.linux, R.python, R.cloud],
    cert: { title: 'Google Cybersecurity Certificate', weeks: 6, query: 'google cybersecurity certificate' } },
];

// ─── Outils ────────────────────────────────────────────────────────────────────

const coursera = (q: string) => `https://www.coursera.org/search?query=${encodeURIComponent(q)}`;
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').toLowerCase();
const has = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text));
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const weeksLabel = (n: number) => (n <= 1 ? '1 semaine' : `${n} semaines`);

// ─── Moteur ────────────────────────────────────────────────────────────────────

export function buildCvInsights(resumeText: string): CvInsights {
  const raw = resumeText || '';
  const text = normalize(raw);
  const words = text.split(' ').filter(Boolean).length;

  const skills = SKILLS.filter((s) => has(text, s.patterns));
  const labels = new Set(skills.map((s) => s.label));
  const areaCount = new Map<Area, number>();
  for (const s of skills) areaCount.set(s.area, (areaCount.get(s.area) ?? 0) + 1);
  const areas = [...areaCount.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  const isTech = skills.length >= 2;

  const soft = SOFT.filter((s) => has(text, s.patterns)).map((s) => s.label);
  const langs = LANGUAGES.filter((l) => has(text, l.patterns)).map((l) => l.label);
  const englishCert = /toeic|ielts|toefl|cambridge|(^|[^a-z0-9])(b2|c1|c2)([^a-z0-9]|$)/.test(text);
  const internship = has(text, [w('stages?'), w('stagiaire'), w('internship'), w('intern'), w('alternance')]);
  const workExp = has(text, [w('experiences? professionnelles?'), w('work experience'), w('freelance'), w('cdi'), w('cdd'), w('employe'), w('developpeur chez'), w('consultant')]);
  const yearsMatch = text.match(/(\d{1,2}) ?\+? ?(ans|annees|years?) ?(d.?experience|of experience|experience)/);
  const years = yearsMatch ? Number(yearsMatch[1]) : 0;
  const projectHits = (text.match(/projets?|projects?|pfe|hackathon/g) || []).length;
  const education = has(text, [w('ingenieur'), w('engineering'), w('engineer')]) ? { label: 'Cycle ingénieur', pts: 90 }
    : has(text, [w('master'), w('mastere'), w('msc')]) ? { label: 'Master', pts: 90 }
    : has(text, [w('licence'), w('bachelor'), w('bsc')]) ? { label: 'Licence', pts: 72 }
    : has(text, [w('bts'), w('dut'), w('iut')]) ? { label: 'BTS / DUT', pts: 60 }
    : has(text, [w('baccalaureat'), w('bac')]) ? { label: 'Baccalauréat', pts: 45 } : null;
  const certif = has(text, [w('certifications?'), w('certifie'), w('certified'), w('certificat')]);
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(raw);
  const hasPhone = [
    /\+\d{1,3}[\s.-]?\d{1,3}([\s.-]?\d{2,3}){2,4}/, // +216 22 123 456, +33 6 12 34 56 78
    /(^|\D)0\d([\s.]\d{2}){4}(\D|$)/, // 06 12 34 56 78
    /(^|\D)\d{2}[\s.-]?\d{3}[\s.-]?\d{3}(\D|$)/, // 22 123 456, 22-123-456, 22123456
    /(t[eé]l[eé]?phone|t[eé]l|phone|mobile|gsm)\s*[:.]?\s*\+?\d/i,
  ].some((p) => p.test(raw));
  const hasLinks = /github\.com|linkedin\.com|gitlab\.com|portfolio|behance|kaggle/.test(text);
  const quantified = /\d+ ?%|\d+ ?\+ |\d+ ?(k|utilisateurs|users|clients|projets|projects|personnes|ms|heures|hours)([^a-z]|$)/.test(text);
  const verbs = ACTION_VERBS.filter((v) => text.includes(v)).length;
  const sections = {
    skills: /competences|skills|savoir-faire|technologies/.test(text),
    education: /formation|education|diplome|cursus|etudes/.test(text),
  };

  // Dimensions (0-100)
  const tech = clamp(Math.min(55, skills.length * 4) + Math.min(30, areas.length * 6) + (labels.has('Git') ? 8 : 0) + (labels.has('Tests logiciels') ? 7 : 0));
  const exp = clamp((internship ? 30 : 0) + (workExp ? 15 : 0) + Math.min(40, years * 12) + Math.min(20, projectHits * 7));
  const edu = clamp((education?.pts ?? 25) + (certif ? 10 : 0) - 5);
  const impact = clamp((quantified ? 30 : 0) + (hasLinks ? 25 : 0) + (hasEmail ? 10 : 0) + (hasPhone ? 10 : 0) + Math.min(15, verbs * 5) + (words >= 120 && words <= 900 ? 10 : 0));
  const lang = clamp((langs.includes('Anglais') ? 50 : 0) + (englishCert ? 15 : 0) + langs.filter((l) => l !== 'Anglais').length * 18);
  const softScore = clamp(soft.length * 22);

  const dimensions: CvDimension[] = [
    { key: 'tech', label: 'Compétences techniques', score: tech, hint: `${skills.length} compétences dans ${areas.length} domaine${areas.length > 1 ? 's' : ''}` },
    { key: 'exp', label: 'Expérience & projets', score: exp, hint: [internship && 'stage', workExp && 'expérience pro', years ? `${years} an${years > 1 ? 's' : ''}` : '', projectHits && 'projets'].filter(Boolean).join(' · ') || 'peu d’expérience détaillée' },
    { key: 'edu', label: 'Formation', score: edu, hint: education ? `${education.label}${certif ? ' · certification' : ''}` : 'diplôme non identifié' },
    { key: 'impact', label: 'Impact & présentation', score: impact, hint: [quantified ? 'résultats chiffrés' : 'pas de chiffres', hasLinks ? 'liens pro' : 'sans liens'].join(' · ') },
    { key: 'lang', label: 'Langues', score: lang, hint: langs.length ? langs.join(', ') : 'aucune langue indiquée' },
    { key: 'soft', label: 'Savoir-être', score: softScore, hint: soft.length ? soft.slice(0, 3).join(', ') : 'non mis en avant' },
  ];
  const score = clamp(tech * 0.3 + exp * 0.25 + edu * 0.15 + impact * 0.15 + lang * 0.08 + softScore * 0.07);
  const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : 'D';
  const gradeLabel = { A: 'Excellent', B: 'Solide', C: 'À renforcer', D: 'À construire' }[grade];

  // Adequation metiers
  const roleScores = ROLES.map((r) => {
    const have = r.reqs.filter((q) => q.any.some((s) => labels.has(s)));
    const missingReqs = r.reqs.filter((q) => !q.any.some((s) => labels.has(s)));
    return {
      def: r, missingReqs,
      match: clamp((have.length / r.reqs.length) * 100),
      have: have.map((q) => q.any.filter((s) => labels.has(s)).join(' / ')),
      missing: missingReqs.map((q) => q.name),
    };
  }).sort((a, b) => b.match - a.match);
  const best = roleScores[0];
  const roles: CvRoleMatch[] = roleScores.slice(0, 3).map((r) => ({ role: r.def.role, icon: r.def.icon, match: r.match, have: r.have, missing: r.missing.slice(0, 4) }));

  const level = years >= 5 ? 'Confirmé' : years >= 2 ? 'Intermédiaire' : internship || workExp ? 'Junior' : 'Débutant';

  // Checklist recruteur (ATS)
  const checklist: CvCheck[] = [
    { label: 'Coordonnées complètes', ok: hasEmail && hasPhone, tip: 'Indiquez un e-mail professionnel et un numéro de téléphone.' },
    { label: 'Liens professionnels', ok: hasLinks, tip: 'Ajoutez LinkedIn, GitHub ou un portfolio.' },
    { label: 'Section compétences', ok: sections.skills && isTech, tip: 'Regroupez outils et technologies dans une section dédiée.' },
    { label: 'Expérience ou stage', ok: internship || workExp, tip: 'Valorisez un stage, une alternance ou un job étudiant.' },
    { label: 'Formation', ok: Boolean(education) || sections.education, tip: 'Précisez diplôme, établissement et années.' },
    { label: 'Projets concrets', ok: projectHits > 0, tip: 'Présentez 2 à 3 projets avec la technologie utilisée.' },
    { label: 'Langues avec niveau', ok: langs.length >= 2, tip: 'Indiquez vos langues et leur niveau (B2, C1, TOEIC…).' },
    { label: 'Résultats chiffrés', ok: quantified, tip: 'Quantifiez : « temps de chargement −40 % », « 200 utilisateurs ».' },
    { label: 'Verbes d’action', ok: verbs >= 3, tip: 'Commencez vos lignes par « Développé », « Conçu », « Optimisé »…' },
    { label: 'Longueur adaptée', ok: words >= 120 && words <= 900, tip: words < 120 ? 'Le CV est trop court : détaillez missions et projets.' : 'Le CV est long : visez une page, deux au maximum.' },
  ];

  // Parcours d'apprentissage : prerequis manquants du metier vise, puis anglais, puis certification
  const roadmap: CvRoadmapStep[] = [];
  const push = (s: Omit<CvRoadmapStep, 'duration'>) => { if (roadmap.length < 5 && !roadmap.some((x) => x.title === s.title)) roadmap.push({ ...s, duration: weeksLabel(s.weeks) }); };
  if (!isTech) {
    push({ title: 'Compétences numériques essentielles', why: 'Construire une base technique visible sur le CV.', weeks: 3, difficulty: 'Débutant', focusArea: 'Numérique', url: coursera('digital skills'), unlocks: ['Bureautique', 'Outils collaboratifs'] });
    push({ title: 'Python pour débutants', why: 'Le langage le plus demandé pour démarrer en informatique.', weeks: 4, difficulty: 'Débutant', focusArea: 'Programmation', url: coursera('python for everybody'), unlocks: ['Python'] });
  }
  for (const q of best.missingReqs.slice(0, 3)) {
    push({ title: q.course.title, why: `Prérequis du métier ${best.def.role} absent du CV.`, weeks: q.course.weeks, difficulty: q.course.difficulty, focusArea: q.name, url: coursera(q.course.query), unlocks: [q.any[0]] });
  }
  if (!langs.includes('Anglais') || !englishCert) {
    push({ title: 'Anglais professionnel (TOEIC / IELTS)', why: langs.includes('Anglais') ? 'Un score officiel rend votre niveau crédible.' : 'L’anglais est demandé dans la plupart des offres techniques.', weeks: 6, difficulty: 'Intermédiaire', focusArea: 'Langues', url: coursera('business english'), unlocks: ['Anglais certifié'] });
  }
  push({ title: best.def.cert.title, why: `Certification reconnue qui valide le profil ${best.def.role}.`, weeks: best.def.cert.weeks, difficulty: 'Intermédiaire', focusArea: 'Certification', url: coursera(best.def.cert.query), unlocks: ['Certification'] });
  const totalWeeks = roadmap.reduce((s, r) => s + r.weeks, 0);

  // Forces et axes de progression
  const strengths: string[] = [];
  for (const area of areas.slice(0, 2)) {
    strengths.push(`Bonne base en ${AREA_NAMES[area].toLowerCase()} (${skills.filter((s) => s.area === area).slice(0, 4).map((s) => s.label).join(', ')}).`);
  }
  if (isTech && best.match >= 50) strengths.push(`Profil déjà aligné à ${best.match} % avec le métier de ${best.def.role}.`);
  if (internship || workExp) strengths.push('Expérience pratique en entreprise (stage ou poste) mentionnée.');
  if (projectHits > 0) strengths.push('Projets concrets présentés : preuve de mise en pratique.');
  if (education) strengths.push(`Parcours académique : ${education.label.toLowerCase()}.`);
  if (langs.length >= 2) strengths.push(`Profil multilingue (${langs.join(', ')}).`);
  if (quantified) strengths.push('CV orienté résultats, avec des réalisations chiffrées.');
  if (strengths.length === 0) strengths.push('Le CV est lisible ; il reste à détailler compétences et réalisations.');

  const improvements: string[] = [];
  if (isTech && best.missing.length) improvements.push(`Pour viser ${best.def.role} : acquérir ${best.missing.slice(0, 2).join(' et ')}.`);
  for (const c of checklist) if (!c.ok) improvements.push(c.tip);

  const summary = isTech
    ? `${skills.length} compétences détectées dans ${areas.length} domaines. Meilleure adéquation : ${best.def.role} (${best.match} %).`
    : 'Peu de compétences techniques identifiées : le CV gagnera à les expliciter dans une section dédiée.';

  return {
    score, grade, gradeLabel, level,
    headline: isTech ? `${best.def.role} · ${level}` : `Profil à structurer · ${level}`,
    summary,
    dimensions,
    roles,
    skillGroups: areas.map((a) => ({ area: AREA_NAMES[a], skills: skills.filter((s) => s.area === a).map((s) => s.label) }))
      .concat(soft.length ? [{ area: 'Savoir-être', skills: soft }] : [])
      .concat(langs.length ? [{ area: 'Langues', skills: langs }] : []),
    checklist,
    roadmap,
    totalWeeks,
    strengths: strengths.slice(0, 5),
    improvements: improvements.slice(0, 5),
    stats: { skills: skills.length, areas: areas.length, words },
  };
}

/** Format historique (points forts, competences, formations) derive du moteur. */
export function analyzeCvLocally(resumeText: string, insights = buildCvInsights(resumeText)): LocalCvAnalysis {
  return {
    pointsForts: insights.strengths,
    pointsAmeliorer: insights.improvements,
    competences: insights.skillGroups.flatMap((g) => g.skills).slice(0, 16),
    recommendedCourses: insights.roadmap.map((r) => ({ title: r.title, reason: r.why, difficulty: r.difficulty, focusArea: r.focusArea, url: r.url })),
  };
}

/** Meme analyse, au format Markdown attendu par CvAnalysisSections (4 sections). */
export function localAnalysisMarkdown(a: LocalCvAnalysis): string {
  const bullets = (items: string[]) => items.map((i) => `- ${i}`).join('\n');
  return [
    '## 🎯 Analyse du CV',
    `- Profil centré sur : ${a.competences.slice(0, 5).join(', ') || 'compétences à préciser'}.`,
    '- Analyse automatique par le moteur ExamGuard (service IA non disponible) : indicative.',
    '',
    '## 1️⃣ Points Forts',
    bullets(a.pointsForts),
    '',
    '## 2️⃣ Compétences',
    bullets([...a.competences.slice(0, 8), ...a.pointsAmeliorer.slice(0, 3).map((p) => `À renforcer : ${p}`)]),
    '',
    '## 3️⃣ Formations Recommandées',
    a.recommendedCourses.map((c) => `- [${c.title}](${c.url}) — ${c.reason}`).join('\n'),
  ].join('\n');
}
