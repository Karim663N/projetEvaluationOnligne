// Jeu de donnees de demonstration ExamGuard AI (MongoDB).
// Enseignants et etudiants (pas d'administrateur), classes, examens en francais, copies notees ou a corriger,
// rapports de surveillance calcules par le vrai service ML (si lance), badges, certificats et journal.
// Idempotent : un element deja present (meme e-mail, code de classe ou titre d'examen) n'est pas recree.
// Mot de passe de tous les comptes : PASSWORD ci-dessous.

import { PrismaClient, type User } from '@prisma/client';
import bcrypt from 'bcryptjs';

try { process.loadEnvFile?.(); } catch { /* .env absent : DATABASE_URL doit etre dans l'environnement */ }

const prisma = new PrismaClient();
const PASSWORD = '123456789';
const ML_API_URL = process.env.ML_API_URL || 'http://127.0.0.1:8000';
const DAY = 86_400_000;

// ─── Aleatoire reproductible ─────────────────────────────────────────────────
let state = 20261202;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const gauss = (m: number, s: number) => m + s * Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const clamp01 = (v: number) => Math.max(0.02, Math.min(0.98, v));
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// ─── Comptes ──────────────────────────────────────────────────────────────────
const TEACHERS = [
  { email: 'teacher@gmail.com', name: 'Pr. Amel Haddad' },
  { email: 'walid.mansouri@exemple.tn', name: 'Dr. Walid Mansouri' },
  { email: 'ines.gharbi@exemple.tn', name: 'Pr. Ines Gharbi' },
];

// [e-mail, nom, niveau (probabilite moyenne de bonne reponse), progression (gain sur les examens recents)]
const STUDENTS: [string, string, number, number?][] = [
  ['student@gmail.com', 'Yasmine Trabelsi', 0.76, 0.5],
  ['yassine.benali@exemple.tn', 'Yassine Ben Ali', 0.84],
  ['mariem.jlassi@exemple.tn', 'Mariem Jlassi', 0.91],
  ['oussama.hammami@exemple.tn', 'Oussama Hammami', 0.55],
  ['sarra.mejri@exemple.tn', 'Sarra Mejri', 0.78],
  ['nour.chaabane@exemple.tn', 'Nour Chaabane', 0.66],
  ['khalil.ayari@exemple.tn', 'Khalil Ayari', 0.47],
  ['rania.bouazizi@exemple.tn', 'Rania Bouazizi', 0.81],
  ['aziz.kefi@exemple.tn', 'Mohamed Aziz Kefi', 0.6],
  ['eya.saidi@exemple.tn', 'Eya Saidi', 0.73],
  ['firas.benamor@exemple.tn', 'Firas Ben Amor', 0.52],
  ['amira.zouari@exemple.tn', 'Amira Zouari', 0.88],
  ['hamza.dridi@exemple.tn', 'Hamza Dridi', 0.63],
  ['lina.masmoudi@exemple.tn', 'Lina Masmoudi', 0.7],
  ['compte.inactif@exemple.tn', 'Compte désactivé', 0.5],
];
const INACTIVE = 'compte.inactif@exemple.tn';

// Comportements suspects simules (copie rapide et parfaite + nombreux changements d'onglet),
// avec la decision deja prise par l'enseignant (sans decision : alerte a examiner).
const CHEATERS: [string, string, ('CONFIRMED' | 'REVIEW')?][] = [
  ['khalil.ayari@exemple.tn', 'Quiz React & Next.js'],
  ['firas.benamor@exemple.tn', 'SQL : requêtes et jointures', 'CONFIRMED'],
  ['oussama.hammami@exemple.tn', 'Fondamentaux du Machine Learning'],
  ['hamza.dridi@exemple.tn', 'Sécurité des réseaux', 'REVIEW'],
];
const DECISION_NOTES = {
  CONFIRMED: 'Réponses quasi instantanées et nombreux changements d’onglet : entretien avec l’étudiant, copie annulée.',
  REVIEW: 'Rythme très rapide : à vérifier avec l’étudiant lors de la prochaine séance.',
};

// ─── Classes ──────────────────────────────────────────────────────────────────
const CLASSES = [
  { code: 'WEB-L3', name: 'Développement Web Full-Stack — L3 Informatique', description: 'React, Next.js, API REST et bonnes pratiques du web moderne.', teacher: 0, students: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14], pending: [10] },
  { code: 'BDD-M1', name: 'Bases de données avancées — M1', description: 'Modélisation, SQL avancé, transactions et NoSQL (MongoDB).', teacher: 0, students: [0, 1, 2, 4, 7, 10, 11, 12], pending: [13] },
  { code: 'IA-M1', name: 'Intelligence artificielle & Machine Learning — M1', description: 'Apprentissage supervisé, évaluation des modèles et réseaux de neurones.', teacher: 0, students: [0, 2, 3, 5, 9, 11, 13], pending: [6] },
  { code: 'NET-L3', name: 'Réseaux & Cybersécurité — L3', description: 'TCP/IP, routage, pare-feu et sécurité des systèmes.', teacher: 1, students: [1, 3, 6, 8, 10, 12, 13], pending: [] },
  { code: 'GL-L3', name: 'Génie logiciel & méthodes agiles — L3', description: 'UML, Scrum, tests et qualité logicielle.', teacher: 2, students: [0, 4, 5, 7, 8, 9, 11, 12], pending: [2] },
];

// ─── Examens ─────────────────────────────────────────────────────────────────
type QType = 'SINGLE' | 'MULTIPLE' | 'BOOLEAN' | 'TEXT_ESSAY';
interface Q { text: string; points: number; type: QType; options: [string, boolean][]; hard?: number }
const qcm = (text: string, points: number, options: [string, boolean][], hard = 0.3): Q => ({ text, points, type: options.filter((o) => o[1]).length > 1 ? 'MULTIPLE' : 'SINGLE', options, hard });
const vf = (text: string, answer: boolean, hard = 0.2): Q => ({ text, points: 1, type: 'BOOLEAN', options: [['Vrai', answer], ['Faux', !answer]], hard });
const essay = (text: string, points: number): Q => ({ text, points, type: 'TEXT_ESSAY', options: [] });

interface ExamDef { title: string; description: string; duration: number; passing: number; cls: string; published: boolean; daysAgo: [number, number]; leaveOpenForDemo?: boolean; questions: Q[] }

const EXAMS: ExamDef[] = [
  {
    title: 'Quiz React & Next.js', description: 'Composants, hooks, rendu serveur et routage avec l’App Router.', duration: 20, passing: 60, cls: 'WEB-L3', published: true, daysAgo: [16, 19],
    questions: [
      qcm('Que signifie JSX ?', 1, [['JavaScript XML', true], ['Java Syntax Extension', false], ['JSON eXtended', false], ['JavaScript eXecute', false]], 0.1),
      qcm('Quel hook gère l’état local d’un composant ?', 1, [['useEffect', false], ['useState', true], ['useRef', false], ['useMemo', false]], 0.1),
      qcm('Les props d’un composant React sont :', 1, [['modifiables par l’enfant', false], ['en lecture seule', true], ['globales', false], ['asynchrones', false]], 0.2),
      qcm('Qu’est-ce qui provoque un nouveau rendu ?', 2, [['Un changement d’état ou de props', true], ['Un console.log', false], ['Un changement de CSS', false], ['Un commentaire', false]], 0.2),
      vf('useEffect s’exécute après le rendu du composant.', true, 0.2),
      qcm('Dans l’App Router de Next.js, les composants sont par défaut :', 2, [['des Client Components', false], ['des Server Components', true], ['du HTML statique', false], ['des Web Components', false]], 0.4),
      qcm('Quel fichier définit un segment de route dynamique ?', 1, [['page.tsx', false], ['[id]/page.tsx', true], ['route.ts', false], ['layout.tsx', false]], 0.3),
      qcm('Quelles directives existent en Next.js ? (plusieurs réponses)', 2, [['"use client"', true], ['"use server"', true], ['"use static"', false], ['"use edge"', false]], 0.5),
      vf('La prop key aide React à identifier les éléments d’une liste.', true, 0.2),
      qcm('Quel hook mémorise une valeur calculée entre deux rendus ?', 1, [['useMemo', true], ['useState', false], ['useId', false], ['useTransition', false]], 0.4),
    ],
  },
  {
    title: 'HTML, CSS & accessibilité', description: 'Sémantique HTML, mise en page Flexbox / Grid et accessibilité (WCAG).', duration: 15, passing: 50, cls: 'WEB-L3', published: true, daysAgo: [9, 11],
    questions: [
      qcm('Quelle balise contient le contenu principal d’une page ?', 1, [['<main>', true], ['<section>', false], ['<body>', false], ['<article>', false]], 0.2),
      qcm('Quelle propriété active Flexbox ?', 1, [['display: flex', true], ['position: flex', false], ['flex: on', false], ['float: flex', false]], 0.1),
      vf('L’attribut alt d’une image est inutile si l’image est décorative.', false, 0.4),
      qcm('Quelle unité est relative à la taille de police de l’élément racine ?', 1, [['rem', true], ['em', false], ['px', false], ['vh', false]], 0.3),
      qcm('Quels éléments sont focusables nativement au clavier ? (plusieurs réponses)', 2, [['<button>', true], ['<a href>', true], ['<div>', false], ['<span>', false]], 0.4),
      qcm('Contraste minimal WCAG AA pour un texte normal :', 2, [['4.5:1', true], ['2:1', false], ['7:1', false], ['3:1', false]], 0.5),
      vf('CSS Grid permet une mise en page en deux dimensions.', true, 0.1),
      qcm('Quel attribut ARIA nomme un bouton qui ne contient qu’une icône ?', 1, [['aria-label', true], ['aria-hidden', false], ['role', false], ['tabindex', false]], 0.4),
    ],
  },
  {
    title: 'Étude de cas : architecture d’une application web', description: 'Questions de cours et deux questions ouvertes corrigées par l’enseignant.', duration: 40, passing: 50, cls: 'WEB-L3', published: true, daysAgo: [2, 4],
    questions: [
      qcm('Quel code HTTP indique une ressource créée ?', 1, [['201', true], ['200', false], ['204', false], ['302', false]], 0.3),
      qcm('Où stocker un jeton de session de façon sûre ?', 2, [['Cookie httpOnly', true], ['localStorage', false], ['URL', false], ['Commentaire HTML', false]], 0.4),
      vf('Une API REST doit être sans état (stateless).', true, 0.3),
      qcm('Quels éléments relèvent du back-end ? (plusieurs réponses)', 2, [['Validation des données', true], ['Accès base de données', true], ['Animation CSS', false], ['Rendu des icônes', false]], 0.3),
      essay('Décrivez l’architecture que vous proposeriez pour une plateforme d’examens en ligne (front, API, base, services).', 5),
      essay('Expliquez comment vous protégeriez cette application contre les injections et le vol de session.', 5),
    ],
  },
  {
    title: 'JavaScript avancé', description: 'Closures, promesses, async/await et boucle d’événements.', duration: 25, passing: 60, cls: 'WEB-L3', published: false, daysAgo: [0, 0],
    questions: [
      qcm('Que retourne une fonction async ?', 1, [['Une Promise', true], ['undefined', false], ['Un callback', false], ['Un générateur', false]]),
      vf('Une closure capture les variables de sa portée englobante.', true),
      qcm('Quelle méthode attend que toutes les promesses soient résolues ?', 1, [['Promise.all', true], ['Promise.race', false], ['Promise.any', false], ['Promise.wait', false]]),
    ],
  },
  {
    title: 'SQL : requêtes et jointures', description: 'SELECT, jointures, agrégats, sous-requêtes et index.', duration: 25, passing: 60, cls: 'BDD-M1', published: true, daysAgo: [13, 15],
    questions: [
      qcm('Quelle jointure renvoie toutes les lignes de la table de gauche ?', 1, [['LEFT JOIN', true], ['INNER JOIN', false], ['CROSS JOIN', false], ['SELF JOIN', false]], 0.2),
      qcm('Quelle clause filtre le résultat d’un GROUP BY ?', 2, [['HAVING', true], ['WHERE', false], ['ORDER BY', false], ['LIMIT', false]], 0.4),
      vf('COUNT(*) compte aussi les lignes contenant des NULL.', true, 0.4),
      qcm('Quelle contrainte garantit l’unicité d’une colonne ?', 1, [['UNIQUE', true], ['CHECK', false], ['DEFAULT', false], ['INDEX', false]], 0.2),
      qcm('Quelles fonctions sont des agrégats ? (plusieurs réponses)', 2, [['SUM', true], ['AVG', true], ['UPPER', false], ['CONCAT', false]], 0.3),
      qcm('Un index accélère surtout :', 1, [['les recherches et les jointures', true], ['les insertions massives', false], ['la sauvegarde', false], ['les suppressions de tables', false]], 0.3),
      vf('Une clé étrangère référence la clé primaire d’une autre table.', true, 0.1),
      qcm('Quelle propriété ACID garantit qu’une transaction est « tout ou rien » ?', 2, [['Atomicité', true], ['Cohérence', false], ['Isolation', false], ['Durabilité', false]], 0.4),
      qcm('Que renvoie SELECT DISTINCT ville FROM clients ?', 1, [['Chaque ville une seule fois', true], ['Le nombre de villes', false], ['Les villes triées', false], ['Une erreur', false]], 0.2),
      qcm('Quelle forme normale élimine les dépendances transitives ?', 2, [['3FN', true], ['1FN', false], ['2FN', false], ['FNBC', false]], 0.6),
    ],
  },
  {
    title: 'MongoDB & NoSQL', description: 'Documents, collections, agrégation et index dans MongoDB.', duration: 20, passing: 60, cls: 'BDD-M1', published: true, daysAgo: [5, 7], leaveOpenForDemo: true,
    questions: [
      qcm('Dans MongoDB, une ligne SQL correspond à :', 1, [['un document', true], ['une collection', false], ['une base', false], ['un champ', false]], 0.1),
      qcm('Quel opérateur filtre les valeurs supérieures à un seuil ?', 1, [['$gt', true], ['$lt', false], ['$in', false], ['$ne', false]], 0.2),
      vf('MongoDB impose un schéma fixe à tous les documents d’une collection.', false, 0.3),
      qcm('Quelle étape d’agrégation regroupe des documents ?', 2, [['$group', true], ['$match', false], ['$project', false], ['$sort', false]], 0.4),
      qcm('Quels sont des avantages du NoSQL ? (plusieurs réponses)', 2, [['Schéma flexible', true], ['Montée en charge horizontale', true], ['Jointures complexes natives', false], ['Normalisation stricte', false]], 0.4),
      vf('Un replica set assure la haute disponibilité des données.', true, 0.3),
      qcm('Format de stockage interne des documents :', 1, [['BSON', true], ['XML', false], ['CSV', false], ['YAML', false]], 0.3),
      qcm('Quelle méthode insère plusieurs documents ?', 1, [['insertMany', true], ['insertAll', false], ['addMany', false], ['pushMany', false]], 0.2),
    ],
  },
  {
    title: 'Fondamentaux du Machine Learning', description: 'Apprentissage supervisé, surapprentissage, métriques et validation.', duration: 30, passing: 60, cls: 'IA-M1', published: true, daysAgo: [7, 9],
    questions: [
      qcm('La classification d’e-mails en spam / non-spam est :', 1, [['un apprentissage supervisé', true], ['un clustering', false], ['une réduction de dimension', false], ['un apprentissage par renforcement', false]], 0.1),
      qcm('Un modèle très bon sur l’entraînement mais mauvais sur le test :', 2, [['surapprend (overfitting)', true], ['sous-apprend', false], ['est bien calibré', false], ['manque de classes', false]], 0.2),
      qcm('Quelle métrique privilégier pour une classe rare ?', 2, [['Rappel / F1', true], ['Exactitude seule', false], ['Erreur quadratique', false], ['R²', false]], 0.5),
      vf('La validation croisée réutilise chaque exemple à la fois pour l’entraînement et le test.', true, 0.4),
      qcm('Quels algorithmes sont des méthodes d’ensemble ? (plusieurs réponses)', 2, [['Random Forest', true], ['XGBoost', true], ['k-means', false], ['Régression linéaire', false]], 0.4),
      qcm('Le rôle de l’ensemble de validation est :', 1, [['régler les hyperparamètres', true], ['entraîner le modèle', false], ['remplacer le test', false], ['nettoyer les données', false]], 0.4),
      vf('Normaliser les variables est inutile pour k plus proches voisins.', false, 0.5),
      qcm('Que mesure l’aire sous la courbe ROC ?', 2, [['La capacité à classer positifs avant négatifs', true], ['Le temps d’entraînement', false], ['Le nombre de variables', false], ['La taille du jeu', false]], 0.6),
      qcm('Les valeurs SHAP servent à :', 1, [['expliquer la contribution de chaque variable', true], ['accélérer l’entraînement', false], ['compresser le modèle', false], ['équilibrer les classes', false]], 0.5),
      qcm('La régularisation L2 :', 1, [['pénalise les grands poids', true], ['ajoute des données', false], ['supprime des classes', false], ['augmente le taux d’apprentissage', false]], 0.5),
    ],
  },
  {
    title: 'Deep Learning — contrôle continu', description: 'Réseaux de neurones, rétropropagation, CNN et fonctions d’activation.', duration: 25, passing: 60, cls: 'IA-M1', published: true, daysAgo: [1, 2], leaveOpenForDemo: true,
    questions: [
      qcm('Quelle fonction d’activation est la plus utilisée dans les couches cachées ?', 1, [['ReLU', true], ['Sigmoïde', false], ['Identité', false], ['Échelon', false]], 0.2),
      qcm('La rétropropagation calcule :', 2, [['les gradients de la perte', true], ['les prédictions', false], ['les données manquantes', false], ['le taux d’apprentissage', false]], 0.3),
      vf('Le dropout réduit le surapprentissage.', true, 0.3),
      qcm('Les CNN sont surtout adaptés :', 1, [['aux images', true], ['aux tableaux Excel', false], ['aux requêtes SQL', false], ['aux graphes', false]], 0.2),
      qcm('Quelles techniques stabilisent l’entraînement ? (plusieurs réponses)', 2, [['Batch normalization', true], ['Early stopping', true], ['Supprimer la validation', false], ['Augmenter le bruit des labels', false]], 0.5),
      qcm('Une époque (epoch) correspond à :', 1, [['un passage complet sur le jeu d’entraînement', true], ['un seul exemple', false], ['une couche', false], ['un neurone', false]], 0.2),
    ],
  },
  {
    title: 'Sécurité des réseaux', description: 'Menaces, protocoles sécurisés, pare-feu et bonnes pratiques.', duration: 20, passing: 70, cls: 'NET-L3', published: true, daysAgo: [10, 12],
    questions: [
      qcm('Qu’apporte HTTPS par rapport à HTTP ?', 1, [['Le chiffrement TLS', true], ['Plus de vitesse', false], ['Un meilleur SEO uniquement', false], ['La mise en cache', false]], 0.1),
      qcm('Le phishing cible principalement :', 1, [['les utilisateurs', true], ['les routeurs', false], ['les câbles', false], ['les pare-feu', false]], 0.1),
      qcm('Un pare-feu sert d’abord à :', 1, [['filtrer le trafic réseau', true], ['chiffrer les fichiers', false], ['sauvegarder les données', false], ['accélérer Internet', false]], 0.2),
      vf('Le protocole Telnet chiffre les échanges.', false, 0.3),
      qcm('Port par défaut de SSH :', 1, [['22', true], ['21', false], ['80', false], ['443', false]], 0.2),
      qcm('Quelles mesures limitent les attaques par force brute ? (plusieurs réponses)', 2, [['Verrouillage après échecs', true], ['Authentification à deux facteurs', true], ['Mots de passe courts', false], ['Désactiver les journaux', false]], 0.3),
      qcm('Une attaque DDoS vise :', 1, [['la disponibilité', true], ['la confidentialité', false], ['l’intégrité seule', false], ['la traçabilité', false]], 0.3),
      vf('Un VPN chiffre le trafic entre le poste et la passerelle.', true, 0.2),
      qcm('Quelle couche OSI gère le routage IP ?', 2, [['Réseau (3)', true], ['Liaison (2)', false], ['Transport (4)', false], ['Application (7)', false]], 0.4),
      qcm('Le principe du moindre privilège consiste à :', 1, [['donner uniquement les droits nécessaires', true], ['donner tous les droits aux admins', false], ['supprimer les comptes', false], ['partager les mots de passe', false]], 0.2),
    ],
  },
  {
    title: 'Scrum & gestion de projet agile', description: 'Rôles, cérémonies et artefacts Scrum, estimation et user stories.', duration: 15, passing: 60, cls: 'GL-L3', published: true, daysAgo: [3, 6],
    questions: [
      qcm('Qui priorise le Product Backlog ?', 1, [['Le Product Owner', true], ['Le Scrum Master', false], ['Le client final', false], ['L’équipe de test', false]], 0.2),
      qcm('Durée habituelle d’un sprint :', 1, [['1 à 4 semaines', true], ['1 jour', false], ['6 mois', false], ['1 an', false]], 0.1),
      vf('Le Daily Scrum dure au maximum 15 minutes.', true, 0.2),
      qcm('Quels sont des artefacts Scrum ? (plusieurs réponses)', 2, [['Product Backlog', true], ['Sprint Backlog', true], ['Diagramme de Gantt', false], ['Cahier des charges figé', false]], 0.4),
      qcm('Format classique d’une user story :', 1, [['En tant que… je veux… afin de…', true], ['Si… alors… sinon…', false], ['Entrée / sortie / erreur', false], ['Qui / quoi / où', false]], 0.2),
      qcm('La rétrospective sert à :', 1, [['améliorer la façon de travailler', true], ['présenter le produit au client', false], ['estimer le backlog', false], ['tester le code', false]], 0.3),
      vf('Le Scrum Master est le chef hiérarchique de l’équipe.', false, 0.3),
      qcm('Le planning poker sert à :', 1, [['estimer la complexité', true], ['choisir le Product Owner', false], ['planifier les congés', false], ['tester l’interface', false]], 0.2),
      qcm('La « Definition of Done » :', 2, [['fixe les critères pour qu’un élément soit terminé', true], ['liste les bugs connus', false], ['remplace les tests', false], ['est rédigée par le client seul', false]], 0.4),
      qcm('La vélocité mesure :', 1, [['le travail réalisé par sprint', true], ['la vitesse du serveur', false], ['le nombre de réunions', false], ['les heures supplémentaires', false]], 0.3),
    ],
  },
];

const ESSAY_ANSWERS = [
  'Je propose un front Next.js, une API REST sécurisée par JWT en cookie httpOnly, une base MongoDB en replica set et un service séparé pour la surveillance. Les examens sont chargés à la demande et les réponses enregistrées automatiquement.',
  'Architecture en trois couches : interface React, API Node.js/Express avec validation des entrées, base de données relationnelle. Un service de file d’attente traite les corrections et les notifications.',
  'Requêtes paramétrées via l’ORM pour éviter les injections, validation stricte avec un schéma, cookies httpOnly + SameSite, expiration courte des sessions et limitation du nombre de tentatives de connexion.',
  'Il faut échapper les entrées, utiliser HTTPS partout, stocker les mots de passe avec bcrypt et renouveler le jeton après connexion. Une politique CSP limite aussi les scripts injectés.',
];

const FEEDBACKS_GOOD = ['Très bonne maîtrise du sujet, continuez ainsi.', 'Excellent travail, réponses précises et bien argumentées.', 'Résultat solide : quelques détails à revoir.'];
const FEEDBACKS_MID = ['Bases acquises : revoyez les notions des questions manquées.', 'Travail correct, approfondissez les points vus en TD.', 'Des progrès à faire sur les questions de compréhension.'];

// ─── Service ML ──────────────────────────────────────────────────────────────
let mlAvailable = true;
async function scoreSession(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  if (!mlAvailable) return null;
  try {
    const res = await fetch(`${ML_API_URL}/score-session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    return res.ok ? ((await res.json()) as Record<string, unknown>) : null;
  } catch {
    mlAvailable = false;
    console.warn(`⚠️  Service ML injoignable (${ML_API_URL}) : rapports enregistrés en ML_UNAVAILABLE.`);
    return null;
  }
}

async function main() {
  console.log('🌱 Remplissage de la base ExamGuard…');
  if (process.argv.includes('--reset')) {
    // Vide le contenu de demonstration (les comptes et les CV sont conserves).
    console.log('  --reset : suppression des classes, examens, copies, rapports, badges et certificats');
    await prisma.answer.deleteMany(); await prisma.proctoringReport.deleteMany(); await prisma.submission.deleteMany();
    await prisma.option.deleteMany(); await prisma.question.deleteMany(); await prisma.exam.deleteMany();
    await prisma.classEnrollment.deleteMany(); await prisma.schoolClass.deleteMany();
    await prisma.userBadge.deleteMany(); await prisma.badge.deleteMany(); await prisma.certificate.deleteMany();
    await prisma.certificateTemplate.deleteMany(); await prisma.systemSetting.deleteMany(); await prisma.auditLog.deleteMany();
  }
  const password = await bcrypt.hash(PASSWORD, 10);

  // 1. Comptes ---------------------------------------------------------------
  const upsertUser = (email: string, name: string, role: string, createdAt: Date) =>
    prisma.user.upsert({ where: { email }, update: { name, role, password }, create: { email, name, role, password, createdAt } });
  const teachers: User[] = [];
  for (const [i, t] of TEACHERS.entries()) teachers.push(await upsertUser(t.email, t.name, 'TEACHER', new Date(Date.now() - (60 - i) * DAY)));
  const students: User[] = [];
  for (const [i, [email, name]] of STUDENTS.entries()) students.push(await upsertUser(email, name, 'STUDENT', new Date(Date.now() - (45 - i * 2) * DAY)));
  await prisma.user.updateMany({ where: { email: INACTIVE }, data: { isActive: false } });
  const ability = new Map(STUDENTS.map(([email, , a]) => [email, a]));
  const trend = new Map(STUDENTS.map(([email, , , t]) => [email, t ?? 0]));
  console.log(`  ${teachers.length} enseignants, ${students.length} étudiants`);

  // 2. Classes et inscriptions ---------------------------------------------
  const classes = new Map<string, { id: string; teacherId: string; teacherName: string; approved: User[] }>();
  for (const c of CLASSES) {
    const teacher = teachers[c.teacher];
    let cls = await prisma.schoolClass.findUnique({ where: { joinCode: c.code } });
    if (!cls) cls = await prisma.schoolClass.create({ data: { name: c.name, description: c.description, joinCode: c.code, teacherId: teacher.id, createdAt: new Date(Date.now() - 40 * DAY) } });
    const approved: User[] = [];
    for (const idx of c.students) {
      const s = students[idx];
      await prisma.classEnrollment.upsert({ where: { classId_userId: { classId: cls.id, userId: s.id } }, update: {}, create: { classId: cls.id, userId: s.id, status: 'APPROVED', createdAt: new Date(Date.now() - 35 * DAY) } });
      approved.push(s);
    }
    for (const idx of c.pending) {
      const s = students[idx];
      await prisma.classEnrollment.upsert({ where: { classId_userId: { classId: cls.id, userId: s.id } }, update: {}, create: { classId: cls.id, userId: s.id, status: 'PENDING' } });
    }
    classes.set(c.code, { id: cls.id, teacherId: teacher.id, teacherName: teacher.name, approved });
  }
  console.log(`  ${CLASSES.length} classes`);

  // 3. Badges et modeles de certificats -------------------------------------
  const BADGES: [string, string][] = [
    ['Excellence', 'Au moins 90 % à un examen publié.'],
    ['Sans faute', '100 % des points à un examen.'],
    ['Régularité', 'Au moins trois examens réussis.'],
    ['Progression', 'Plus de 15 points gagnés entre deux examens.'],
    ['Pionnier', 'Parmi les premiers inscrits sur la plateforme.'],
    ['Esprit d’équipe', 'Participation active aux projets de groupe.'],
  ];
  const badges = new Map<string, string>();
  for (const [name, description] of BADGES) badges.set(name, (await prisma.badge.upsert({ where: { name }, update: { description }, create: { name, description } })).id);
  for (const t of [
    { title: 'Certificat de réussite', description: 'Délivré pour un examen réussi.', issuerName: 'ITBS · Évaluation en ligne' },
    { title: 'Certificat d’excellence', description: 'Délivré pour un score supérieur à 90 %.', issuerName: 'Direction des études' },
    { title: 'Attestation de participation', description: 'Atteste la participation à un module.', issuerName: 'ITBS · Évaluation en ligne' },
  ]) await prisma.certificateTemplate.upsert({ where: { title: t.title }, update: t, create: t });

  // 4. Examens, copies et rapports de surveillance --------------------------
  const results = new Map<string, { pct: number; at: number }[]>(); // par etudiant
  let nSubs = 0, nAlerts = 0, nPending = 0;

  for (const def of EXAMS) {
    const cls = classes.get(def.cls)!;
    let exam = await prisma.exam.findFirst({ where: { title: def.title } });
    if (exam) { console.log(`  = ${def.title} (déjà présent)`); continue; }
    exam = await prisma.exam.create({
      data: { title: def.title, description: def.description, duration: def.duration, passingScore: def.passing, classId: cls.id, published: def.published, createdById: cls.teacherId, createdAt: new Date(Date.now() - (def.daysAgo[1] + 3) * DAY) },
    });
    const questions = [];
    for (const [i, q] of def.questions.entries()) {
      const question = await prisma.question.create({ data: { examId: exam.id, text: q.text, points: q.points, questionType: q.type, createdAt: new Date(exam.createdAt.getTime() + i * 1000) } });
      const options = [];
      for (const [text, isCorrect] of q.options) options.push(await prisma.option.create({ data: { questionId: question.id, text, isCorrect } }));
      questions.push({ def: q, id: question.id, options });
    }
    if (!def.published) { console.log(`  + ${def.title} (brouillon)`); continue; }

    const hasEssay = def.questions.some((q) => q.type === 'TEXT_ESSAY');
    const allotted = (def.duration * 60) / questions.length;
    const cohortTimes: number[] = [];
    const isCheater = (email: string) => CHEATERS.find(([e, t]) => e === email && t === def.title);
    const takers = cls.approved.filter((s) => s.email !== INACTIVE && !(def.leaveOpenForDemo && s.email === 'student@gmail.com') && (isCheater(s.email) || s.email === 'student@gmail.com' || rand() < 0.9));

    for (const student of takers) {
      const cheat = isCheater(student.email);
      const cheater = Boolean(cheat);
      const days = def.daysAgo[0] + rand() * (def.daysAgo[1] - def.daysAgo[0]);
      const base = (ability.get(student.email) ?? 0.6) + (trend.get(student.email) ?? 0) * (0.5 - days / 20);
      const completedAt = new Date(Date.now() - days * DAY - rand() * 5 * 3600_000);

      const ideal = cohortTimes.length >= 30 ? Math.max(5, Math.round(median(cohortTimes))) : Math.max(5, Math.round(0.77 * allotted));
      let score = 0, total = 0;
      const answersMl: { seconds: number; correct: boolean }[] = [];
      const answerRows: { questionId: string; selectedOptionId?: string; textResponse?: string; score: number }[] = [];

      for (const q of questions) {
        total += q.def.points;
        const seconds = cheater ? 4 + rand() * 9 : Math.max(8, gauss(allotted * 0.72, allotted * 0.28) * (q.def.type === 'TEXT_ESSAY' ? 2.2 : 1));
        if (q.def.type === 'TEXT_ESSAY') {
          answerRows.push({ questionId: q.id, textResponse: pick(ESSAY_ANSWERS), score: 0 });
          answersMl.push({ seconds, correct: false });
          continue;
        }
        const correct = cheater ? rand() < 0.97 : rand() < clamp01(base - (q.def.hard ?? 0.3) * 0.35 + 0.1 + gauss(0, 0.06));
        const right = q.options.filter((o) => o.isCorrect);
        const wrong = q.options.filter((o) => !o.isCorrect);
        let chosen = correct ? right : q.def.type === 'MULTIPLE' ? [right[0], pick(wrong)] : [pick(wrong)];
        if (!correct && q.def.type === 'MULTIPLE' && rand() < 0.4) chosen = [right[0]]; // reponse incomplete
        if (correct) score += q.def.points;
        for (const o of chosen) answerRows.push({ questionId: q.id, selectedOptionId: o.id, score: correct ? q.def.points / chosen.length : 0 });
        answersMl.push({ seconds, correct });
      }
      const sessionSeconds = Math.round(answersMl.reduce((s, a) => s + a.seconds, 0) + 20 + rand() * 60);
      const startedAt = new Date(completedAt.getTime() - sessionSeconds * 1000);

      // copie avec question ouverte : la moitie deja corrigee par l'enseignant
      const essayGraded = hasEssay && rand() < 0.45;
      let essayPoints = 0;
      if (essayGraded) {
        for (const row of answerRows) {
          const q = questions.find((x) => x.id === row.questionId)!;
          if (q.def.type === 'TEXT_ESSAY') { row.score = Math.round(q.def.points * clamp01(base + gauss(0, 0.12)) * 2) / 2; essayPoints += row.score; }
        }
      }
      const finalScore = score + essayPoints;
      const pct = total ? (finalScore / total) * 100 : 0;
      const status = hasEssay && !essayGraded ? 'SUBMITTED' : 'GRADED';
      const feedback = status === 'GRADED' ? pick(pct >= 75 ? FEEDBACKS_GOOD : FEEDBACKS_MID) : null;

      const sub = await prisma.submission.create({ data: { examId: exam.id, userId: student.id, score: finalScore, totalScore: total, status, startedAt, submittedAt: completedAt, completedAt, feedback } });
      for (const row of answerRows) await prisma.answer.create({ data: { submissionId: sub.id, ...row } });
      nSubs++;
      if (status === 'SUBMITTED') nPending++;
      if (status === 'GRADED') {
        const list = results.get(student.id) ?? [];
        list.push({ pct, at: completedAt.getTime() });
        results.set(student.id, list);
        if (pct >= def.passing) {
          const exists = await prisma.certificate.findFirst({ where: { userId: student.id, examTitle: def.title } });
          if (!exists) await prisma.certificate.create({ data: { userId: student.id, examTitle: def.title, description: `Délivré à ${student.name} pour la réussite de l’examen « ${def.title} » (${Math.round(pct)} %).`, issuerName: cls.teacherName, issuedAt: completedAt } });
        }
      }

      // Rapport de surveillance : meme requete que l'application (lib/proctoring.ts)
      const events = cheater
        ? { tabSwitches: 6 + Math.floor(rand() * 10), windowBlur: 5 + Math.floor(rand() * 8), copy: Math.floor(rand() * 3), paste: 1 + Math.floor(rand() * 4), cut: 0, contextMenu: Math.floor(rand() * 3), hiddenSeconds: 60 + Math.floor(rand() * 240) }
        : { tabSwitches: rand() < 0.75 ? 0 : 1, windowBlur: Math.floor(rand() * 2), copy: 0, paste: 0, cut: 0, contextMenu: 0, hiddenSeconds: Math.floor(rand() * 8) };
      const body = { exam_mode: 'remote', tot_question: questions.length, session_seconds: sessionSeconds, answers: answersMl, frames: [], ideal_seconds: ideal, k: 5 };
      const data = await scoreSession(body);
      const fusion = (data?.fusion ?? {}) as Record<string, unknown>;
      const nav = (data?.navigateur ?? {}) as { prediction?: { probabilite_deploiement?: number } };
      const alert = fusion.alerte === true;
      const report = await prisma.proctoringReport.create({
        data: {
          submissionId: sub.id,
          mlStatus: data ? 'OK' : 'ML_UNAVAILABLE',
          consentWebcam: false,
          browserScore: nav.prediction?.probabilite_deploiement ?? null,
          webcamScore: null,
          fusedScore: typeof fusion.score === 'number' ? fusion.score : null,
          threshold: typeof fusion.seuil === 'number' ? fusion.seuil : null,
          alert,
          fusionMode: typeof fusion.mode === 'string' ? fusion.mode : null,
          webcamFrames: 0,
          browserEvents: JSON.stringify(events),
          details: JSON.stringify({
            ...(data ?? { erreur: 'service ML injoignable lors du remplissage', requete: body }),
            temps_par_question: answersMl.map((a) => a.seconds),
            temps_ideal: { seconds: ideal, source: cohortTimes.length >= 30 ? `adaptatif : médiane de ${cohortTimes.length} temps de réponse de l'examen` : `adaptatif (repli, ${cohortTimes.length} temps < 30) : 77 % du temps alloué par question` },
          }),
          createdAt: completedAt,
        },
      });
      cohortTimes.push(...answersMl.map((a) => a.seconds));
      if (alert) nAlerts++;
      const decision = cheat?.[2];
      if (alert && decision) {
        const note = DECISION_NOTES[decision];
        await prisma.proctoringReport.update({ where: { id: report.id }, data: { status: decision, decisionNote: note, decidedById: cls.teacherId, decidedAt: new Date(completedAt.getTime() + DAY) } });
        await prisma.auditLog.create({ data: { actorId: cls.teacherId, action: 'PROCTORING_DECISION', target: sub.id, details: JSON.stringify({ status: decision, note }), createdAt: new Date(completedAt.getTime() + DAY) } });
      }
    }
    console.log(`  + ${def.title} : ${questions.length} questions, ${takers.length} copies`);
  }

  // 5. Badges merites --------------------------------------------------------
  const award = async (userId: string, badge: string, at = Date.now()) => {
    const badgeId = badges.get(badge)!;
    await prisma.userBadge.upsert({ where: { userId_badgeId: { userId, badgeId } }, update: {}, create: { userId, badgeId, awardedAt: new Date(at) } });
  };
  for (const s of students) {
    const list = (results.get(s.id) ?? []).sort((a, b) => a.at - b.at);
    const best = list.reduce((m, r) => Math.max(m, r.pct), 0);
    if (best >= 90) await award(s.id, 'Excellence', list.find((r) => r.pct >= 90)!.at);
    if (best >= 99.9) await award(s.id, 'Sans faute');
    if (list.filter((r) => r.pct >= 60).length >= 3) await award(s.id, 'Régularité');
    if (list.some((r, i) => i > 0 && r.pct - list[i - 1].pct >= 15)) await award(s.id, 'Progression');
  }
  for (const s of students.slice(0, 5)) await award(s.id, 'Pionnier', Date.now() - 40 * DAY);
  for (const s of [students[0], students[4], students[7]]) await award(s.id, 'Esprit d’équipe', Date.now() - 6 * DAY);

  // 6. Parametres et journal -------------------------------------------------
  const SETTINGS: [string, string][] = [['platformName', 'ITBS · Évaluation en ligne'], ['supportEmail', 'support@exemple.tn'], ['maintenanceMode', 'false'], ['proctoringEnabled', 'true']];
  for (const [key, value] of SETTINGS) {
    await prisma.systemSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  if ((await prisma.auditLog.count({ where: { action: 'EXAM_CREATED' } })) === 0) {
    const exams = await prisma.exam.findMany({ select: { id: true, title: true, createdById: true, createdAt: true, published: true } });
    for (const e of exams) {
      await prisma.auditLog.create({ data: { actorId: e.createdById, action: 'EXAM_CREATED', target: e.id, details: e.title, createdAt: e.createdAt } });
      if (e.published) await prisma.auditLog.create({ data: { actorId: e.createdById, action: 'EXAM_PUBLISHED', target: e.id, details: e.title, createdAt: new Date(e.createdAt.getTime() + 3600_000) } });
    }
  }

  const certs = await prisma.certificate.count();
  console.log('');
  console.log(`✅ Terminé : ${nSubs} copies (${nPending} à corriger), ${nAlerts} alertes de surveillance, ${certs} certificats.`);
  console.log(`   Service ML : ${mlAvailable ? 'utilisé pour tous les rapports' : 'injoignable (rapports ML_UNAVAILABLE)'}`);
  console.log(`   Connexion : teacher@gmail.com (enseignant) ou student@gmail.com (étudiant), mot de passe ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
