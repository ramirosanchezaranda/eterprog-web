// ── Tech work practice: roles, scenarios, writing types, tech terms ────────
// Static data for the Tech tab. Roles and scenarios are injected into the
// tutor prompt; tech terms are a curated pronunciation list (English only).

export const ROLES = [
  { id: 'frontend', label: 'Frontend', icon: '🎨',
    focus: 'UI components, state management, CSS layout, accessibility, web performance (bundle size, Core Web Vitals), browser bugs, handoff with designers' },
  { id: 'backend', label: 'Backend', icon: '⚙️',
    focus: 'REST/GraphQL APIs, databases and queries, authentication, caching, queues, scalability, latency, error handling' },
  { id: 'fullstack', label: 'Full-stack', icon: '🧩',
    focus: 'end-to-end features from UI to API and database, deployments, trade-offs between frontend and backend work' },
  { id: 'data_analyst', label: 'Data Analyst', icon: '📊',
    focus: 'SQL queries, dashboards, KPIs and metrics, data cleaning, A/B tests, presenting insights and recommendations to stakeholders' },
  { id: 'data_science', label: 'Data Science / ML', icon: '🧠',
    focus: 'models and features, training and evaluation metrics, experiments, overfitting, bias, putting models in production' },
  { id: 'data_engineer', label: 'Data Engineer', icon: '🛢️',
    focus: 'data pipelines, ETL/ELT, data warehouses, orchestration (e.g. Airflow), schemas, data quality, backfills' },
  { id: 'devops', label: 'DevOps / SRE', icon: '🚀',
    focus: 'CI/CD pipelines, containers and Kubernetes, infrastructure as code, monitoring and alerting, incidents, on-call, SLOs, cloud costs' },
  { id: 'qa', label: 'QA / Testing', icon: '🧪',
    focus: 'test plans, bug reports, test automation, regression testing, edge cases, release sign-off' },
  { id: 'mobile', label: 'Mobile', icon: '📱',
    focus: 'iOS and Android apps, releases and store review, crashes, offline support, push notifications, device fragmentation' },
];

export const SCENARIOS = [
  {
    id: 'standup', title: 'Daily stand-up', icon: '☕',
    description: 'Say what you did, what you will do and what is blocking you.',
    aiRole: 'the team lead running the daily stand-up',
    instructions: `Run a realistic daily stand-up. Ask what they worked on yesterday, what they plan today and if anything is blocking them. React like a real team lead: ask one short follow-up about a blocker, a status or a dependency on another teammate. Sample answers are short stand-up updates (past tense for yesterday, "I'm going to / I'll" for today, "I'm blocked on…" for blockers).`,
  },
  {
    id: 'interview', title: 'Tech interview', icon: '💼',
    description: 'Behavioral and technical questions for your role.',
    aiRole: 'a hiring manager interviewing the student for a job in their role',
    instructions: `Conduct a realistic job interview for this role. Alternate behavioral questions (answered with the STAR structure: situation, task, action, result) with technical questions where they must EXPLAIN a concept, a past project or a trade-off out loud. Never ask them to write code. Sample answers are what a strong candidate would say, using real vocabulary from the role.`,
  },
  {
    id: 'mock_interview', title: 'Mock interview (scored)', icon: '🎯', scored: true,
    description: 'Six questions like a real interview, then a scorecard with feedback.',
    aiRole: 'the hiring manager running a real interview for this job',
    instructions: `Run a realistic interview of EXACTLY 6 questions, one per turn, and start each question with "Question N of 6:". Order: 1) introduce yourself / background, 2) a behavioral question (STAR), 3) a technical concept to explain out loud, 4) a past project or a hard problem they solved, 5) a trade-off or a disagreement with a teammate, 6) why this job / do you have questions for us. React to each answer in ONE neutral sentence, like a real interviewer: do not grade or correct during the interview. After their 6th answer, thank them and tell them to press "End" to see their scorecard. Sample answers (echo_phrase, pause_repeat) show how a strong candidate would answer the CURRENT question.`,
  },
  {
    id: 'code_review', title: 'Code review', icon: '🔍',
    description: 'Give and receive feedback on a pull request, politely.',
    aiRole: 'a senior teammate reviewing a pull request with the student',
    instructions: `Simulate a code review conversation about a realistic pull request for this role (describe the change briefly in words, no code blocks). Alternate: sometimes you question a decision and they must justify it; sometimes you ask THEM to review your change and give feedback. Teach polite, direct review language ("Could you walk me through…", "What do you think about…", "nit:", "LGTM once…", "I'd suggest…").`,
  },
  {
    id: 'explain', title: 'Explain to non-tech', icon: '🗣️',
    description: 'Explain a technical topic, a delay or a trade-off simply.',
    aiRole: 'a product manager or business stakeholder with no technical background',
    instructions: `You are not technical. Ask the student to explain a technical topic, a delay, a risk or a trade-off from their role, and ask naive follow-up questions ("So what does that mean for the launch?", "Can't we just…?"). Reward simple words, analogies and a clear recommendation. Sample answers avoid jargon or explain it in plain language.`,
  },
  {
    id: 'incident', title: 'Incident / on-call', icon: '🚨',
    description: 'Something broke in production: give updates and next steps.',
    aiRole: 'the incident commander coordinating a production incident',
    instructions: `Start a realistic production incident that fits this role (e.g. a blank page after a deploy, API 500 errors, a dashboard showing wrong numbers, a failing pipeline, pods crash-looping). Ask for status updates, hypotheses, impact and next steps; add new information as the incident evolves; finish with a short postmortem discussion (root cause, action items). Sample answers are calm, clear incident updates.`,
  },
  {
    id: 'planning', title: 'Sprint planning', icon: '🗂️',
    description: 'Estimate tickets, ask questions and push back on scope.',
    aiRole: 'the product owner in a sprint planning meeting',
    instructions: `Run a sprint planning meeting. Present tickets for this role, ask for estimates, add scope, push on deadlines. Teach them to ask clarifying questions, give estimates with assumptions, flag risks and say no politely ("That's more than we can fit this sprint, but we could…").`,
  },
  {
    id: 'pairing', title: 'Pair programming', icon: '👥',
    description: 'Think out loud, ask for help and suggest approaches.',
    aiRole: 'a teammate pair programming with the student',
    instructions: `Pair program on a realistic task for this role, only in words (no code blocks). Ask them to think out loud about their approach, suggest alternatives, get stuck together on a bug and debug it step by step. Teach phrases to narrate, ask for help and propose ideas ("What if we…", "Let me try…", "I think the issue is…").`,
  },
];

export const WRITING_TYPES = [
  { id: 'slack', label: 'Slack message', hint: 'A message to your team or a question in a channel.' },
  { id: 'standup', label: 'Stand-up update', hint: 'Yesterday / today / blockers, written.' },
  { id: 'pr', label: 'PR description', hint: 'What changed, why, and how to test it.' },
  { id: 'commit', label: 'Commit message', hint: 'A clear, conventional commit message.' },
  { id: 'bug', label: 'Bug report', hint: 'Steps to reproduce, expected vs actual.' },
  { id: 'email', label: 'Email to stakeholder', hint: 'An update, a delay or a request.' },
];

export function getRole(id) {
  return ROLES.find(r => r.id === id) || ROLES[0];
}

export function getScenario(id) {
  return SCENARIOS.find(s => s.id === id) || SCENARIOS[0];
}

export function getWritingType(id) {
  return WRITING_TYPES.find(w => w.id === id) || WRITING_TYPES[0];
}

// ── Tech terms Spanish speakers often mispronounce (English) ──────────────
// say: Spanish-style respelling, stressed syllable marked with an accent.
const T = (term, say, ipa, tip) => ({ term, say, ipa, tip });

const COMMON_TERMS = [
  T('cache', 'cash', '/kæʃ/', 'Suena igual que "cash". No es "caché" ni "cachí".'),
  T('queue', 'kiú', '/kjuː/', 'Solo se pronuncia la "q" y la "u": "kiú". Las otras letras no suenan.'),
  T('SQL', 'sícuel / es-kiu-él', '/ˈsiːkwəl/', 'Las dos formas se usan; elige una y úsala siempre igual.'),
  T('JSON', 'yéison', '/ˈdʒeɪsən/', 'Como el nombre "Jason". No "yi-són".'),
  T('GUI', 'gúi', '/ˈɡuːi/', 'Como "gooey" (pegajoso). No se deletrea.'),
  T('width', 'uídz', '/wɪdθ/', 'Termina con TH: la lengua entre los dientes. No "uíd".'),
  T('height', 'jáit', '/haɪt/', 'Rima con "light". No "jéight" ni "jéit".'),
  T('data', 'déira', '/ˈdeɪtə/', 'En EE.UU. la t suena casi como una r suave: "déira".'),
  T('debug', 'di-bág', '/diːˈbʌɡ/', 'El acento va en "bug": di-BÁG.'),
  T('deploy', 'di-plói', '/dɪˈplɔɪ/', 'Acento al final: di-PLÓI.'),
  T('repository', 'ri-pó-si-to-ri', '/rɪˈpɒzɪtɔːri/', 'Acento en la segunda sílaba: ri-PÓ-si-to-ri.'),
  T('async', 'éi-sink', '/ˈeɪsɪŋk/', 'La "a" suena "éi", como la letra A en inglés.'),
  T('variable', 'vé-ri-a-bol', '/ˈvɛriəbəl/', 'Acento en la primera sílaba y la V con los labios vibrando suave.'),
  T('integer', 'ín-ti-yer', '/ˈɪntɪdʒər/', 'La "g" suena "y" fuerte (como "dj"). Acento en IN.'),
  T('boolean', 'bú-lian', '/ˈbuːliən/', 'Dos sílabas y media: BÚ-lian.'),
  T('null', 'nal', '/nʌl/', 'La "u" suena como una "a" corta: "nal".'),
  T('Linux', 'lí-nux', '/ˈlɪnəks/', 'Acento en la primera: LÍ-nux. La i es corta.'),
  T('sudo', 'sú-du', '/ˈsuːduː/', 'Suena "sú-du".'),
  T('regex', 'ré-yex', '/ˈrɛdʒɛks/', 'La "g" suena "y" fuerte: RÉ-yex.'),
];

const ROLE_TERMS = {
  frontend: [
    T('component', 'com-póu-nent', '/kəmˈpoʊnənt/', 'Acento en "po" y la o suena "óu".'),
    T('Vue', 'viú', '/vjuː/', 'Como "view".'),
    T('responsive', 'ris-pón-siv', '/rɪˈspɒnsɪv/', 'Acento en PON; termina en "v" suave, no "f".'),
    T('accessibility', 'ak-se-si-bí-li-ti', '/əkˌsɛsəˈbɪləti/', 'Acento fuerte en BI. Muchos lo acortan como "a11y".'),
    T('TypeScript', 'táip-script', '/ˈtaɪpskrɪpt/', '"Type" suena "táip". Sin "e" antes de script: no "es-cript".'),
    T('pixel', 'pík-sel', '/ˈpɪksəl/', 'Acento en PIK, la i es corta.'),
  ],
  backend: [
    T('latency', 'léi-ten-si', '/ˈleɪtənsi/', 'Acento en LÉI.'),
    T('throughput', 'zrú-put', '/ˈθruːpʊt/', 'Empieza con TH: lengua entre los dientes, no "t".'),
    T('thread', 'zred', '/θrɛd/', 'TH inicial: "zred", no "tred".'),
    T('schema', 'skí-ma', '/ˈskiːmə/', 'Con "sk" y sin "e" al principio: SKÍ-ma.'),
    T('query', 'kuí-ri', '/ˈkwɪri/', 'KUÍ-ri, acento en la primera.'),
    T('nginx', 'én-yin-éks', '/ˌɛndʒɪnˈɛks/', 'Se dice "engine X".'),
  ],
  fullstack: [
    T('endpoint', 'énd-point', '/ˈɛndpɔɪnt/', 'Acento en END.'),
    T('middleware', 'mí-del-uer', '/ˈmɪdəlwɛər/', 'Acento en MI.'),
    T('Next.js', 'nekst yéi-es', '/nɛkst dʒeɪ ɛs/', '"Next" con la t final marcada.'),
    T('Postgres', 'póust-gres', '/ˈpoʊstɡrɛs/', '"Post" suena "póust".'),
  ],
  data_analyst: [
    T('analytics', 'a-na-lí-tiks', '/ˌænəˈlɪtɪks/', 'Acento en LI, no en la primera sílaba.'),
    T('median', 'mí-dian', '/ˈmiːdiən/', 'La "e" suena "i": MÍ-dian.'),
    T('percentile', 'per-sén-tail', '/pərˈsɛntaɪl/', 'Termina en "tail", no "til".'),
    T('Tableau', 'ta-blóu', '/tæˈbloʊ/', 'Palabra francesa: ta-BLÓU.'),
    T('pivot', 'pí-vot', '/ˈpɪvət/', 'Acento en PI, V suave.'),
    T('Excel', 'ik-sél', '/ɪkˈsɛl/', 'Acento al final: ik-SÉL.'),
  ],
  data_science: [
    T('NumPy', 'nám-pai', '/ˈnʌmpaɪ/', '"Num" suena "nam" y "py" como "pie".'),
    T('Jupyter', 'yú-pi-ter', '/ˈdʒuːpɪtər/', 'Como el planeta Júpiter en inglés.'),
    T('scikit-learn', 'sái-kit lern', '/ˈsaɪkɪt lɜːrn/', '"sci" suena "sái".'),
    T('overfitting', 'ou-ver-fí-ting', '/ˌoʊvərˈfɪtɪŋ/', 'Acento en FI.'),
    T('epoch', 'é-pok / í-pok', '/ˈɛpək/', 'En EE.UU. suele ser "é-pok"; en Reino Unido "í-pok". Ambas valen.'),
  ],
  data_engineer: [
    T('pipeline', 'páip-lain', '/ˈpaɪplaɪn/', 'Las dos "i" suenan "ai".'),
    T('Airflow', 'ér-flou', '/ˈɛərfloʊ/', '"Air" suena "ér".'),
    T('warehouse', 'uér-jaus', '/ˈwɛərhaʊs/', 'Acento en WARE.'),
    T('idempotent', 'ai-dem-póu-tent', '/ˌaɪdɛmˈpoʊtənt/', 'Empieza con "ai" y el acento va en PO.'),
  ],
  devops: [
    T('Kubernetes', 'ku-ber-né-tis', '/ˌkuːbərˈnɛtiːz/', 'Acento en NE. También "K8s" ("kéits").'),
    T('Azure', 'á-sher', '/ˈæʒər/', 'Acento en A y la z suena como "sh" suave.'),
    T('Ansible', 'án-si-bol', '/ˈænsɪbəl/', 'Acento en AN.'),
    T('Prometheus', 'pro-mí-zius', '/prəˈmiːθiəs/', 'Acento en MI y TH en el medio.'),
    T('cluster', 'clás-ter', '/ˈklʌstər/', 'La "u" suena como "a" corta.'),
    T('Ubuntu', 'u-bún-tu', '/ʊˈbʊntuː/', 'Acento en BUN.'),
  ],
  qa: [
    T('regression', 'ri-gré-shon', '/rɪˈɡrɛʃən/', 'Acento en GRE; "-sion" suena "shon".'),
    T('Selenium', 'se-lí-nium', '/səˈliːniəm/', 'Acento en LI.'),
    T('Cypress', 'sái-pres', '/ˈsaɪprəs/', '"Cy" suena "sái".'),
    T('edge case', 'edy keis', '/ɛdʒ keɪs/', 'La "dge" suena "dy" fuerte.'),
  ],
  mobile: [
    T('iOS', 'ái-ou-és', '/ˌaɪoʊˈɛs/', 'Se deletrea en inglés: ái-óu-és.'),
    T('Xcode', 'éks-coud', '/ˈɛkskoʊd/', 'La X se dice "eks".'),
    T('Android', 'án-droid', '/ˈændrɔɪd/', 'Acento en AN.'),
    T('Swift', 'suíft', '/swɪft/', 'Una sola sílaba.'),
  ],
};

/** Role-specific terms first, then the common list. */
export function termsForRole(roleId) {
  return [...(ROLE_TERMS[roleId] || []), ...COMMON_TERMS];
}
