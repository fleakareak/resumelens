'use strict';

/**
 * Curated skill taxonomy.
 * Each entry is [canonicalName, aliases]. Prefix an alias with "!" to make it
 * case-sensitive (useful for short or ambiguous names such as Go, R, C).
 */
const TAXONOMY = {
  'Programming Languages': [
    ['Python', ['python']],
    ['JavaScript', ['javascript', 'js', 'ecmascript']],
    ['TypeScript', ['typescript']],
    ['Java', ['java']],
    ['C#', ['c#', 'c sharp', 'csharp']],
    ['C++', ['c++', 'cpp']],
    ['C', ['!C']],
    ['Go', ['golang', '!Go']],
    ['Rust', ['rust']],
    ['Ruby', ['ruby']],
    ['PHP', ['php']],
    ['Swift', ['swift']],
    ['Kotlin', ['kotlin']],
    ['Scala', ['scala']],
    ['R', ['!R', 'rstudio']],
    ['MATLAB', ['matlab']],
    ['Perl', ['perl']],
    ['Dart', ['dart']],
    ['Elixir', ['elixir']],
    ['Haskell', ['haskell']],
    ['Lua', ['lua']],
    ['Bash', ['bash', 'shell scripting', 'shell script']],
    ['PowerShell', ['powershell']],
    ['SQL', ['sql']],
    ['HTML', ['html', 'html5']],
    ['CSS', ['css', 'css3']],
    ['Sass', ['sass', 'scss']],
    ['Solidity', ['solidity']],
    ['Objective-C', ['objective-c', 'objective c']],
    ['VBA', ['vba', 'visual basic']],
    ['COBOL', ['cobol']],
    ['Assembly', ['assembly language', 'x86 assembly']],
    ['LaTeX', ['latex']],
  ],
  'Frameworks & Libraries': [
    ['React', ['react', 'react.js', 'reactjs']],
    ['Next.js', ['next.js', 'nextjs']],
    ['Vue.js', ['vue', 'vue.js', 'vuejs']],
    ['Angular', ['angular', 'angularjs']],
    ['Svelte', ['svelte']],
    ['Node.js', ['node.js', 'nodejs', 'node js']],
    ['Express.js', ['express.js', 'expressjs', '!Express']],
    ['NestJS', ['nestjs']],
    ['Django', ['django']],
    ['Flask', ['flask']],
    ['FastAPI', ['fastapi']],
    ['Spring Boot', ['spring boot', 'spring']],
    ['ASP.NET', ['asp.net', 'asp net']],
    ['.NET', ['.net', 'dotnet']],
    ['Laravel', ['laravel']],
    ['Ruby on Rails', ['ruby on rails', 'rails']],
    ['jQuery', ['jquery']],
    ['Tailwind CSS', ['tailwind', 'tailwind css']],
    ['Bootstrap', ['bootstrap']],
    ['Material UI', ['material ui', 'mui']],
    ['React Native', ['react native']],
    ['Flutter', ['flutter']],
    ['Electron', ['electron.js', 'electron']],
    ['GraphQL', ['graphql']],
    ['REST APIs', ['rest api', 'rest apis', 'restful api', 'restful apis', 'restful']],
    ['gRPC', ['grpc']],
    ['WebSockets', ['websocket', 'websockets']],
    ['Redux', ['redux']],
    ['Zustand', ['zustand']],
    ['React Query', ['react query', 'tanstack query']],
    ['Jest', ['jest']],
    ['Vitest', ['vitest']],
    ['Cypress', ['cypress']],
    ['Playwright', ['playwright']],
    ['Selenium', ['selenium']],
    ['Pytest', ['pytest']],
    ['TensorFlow', ['tensorflow']],
    ['PyTorch', ['pytorch']],
    ['Keras', ['keras']],
    ['scikit-learn', ['scikit-learn', 'scikit learn', 'sklearn']],
    ['Pandas', ['pandas']],
    ['NumPy', ['numpy']],
    ['OpenCV', ['opencv']],
    ['LangChain', ['langchain']],
    ['Hugging Face', ['hugging face', 'huggingface']],
    ['Unity', ['unity engine', 'unity3d', '!Unity']],
    ['Unreal Engine', ['unreal engine', 'unreal']],
    ['Xamarin', ['xamarin']],
  ],
  'Data & Analytics': [
    ['Data Analysis', ['data analysis', 'data analytics']],
    ['Data Visualization', ['data visualization', 'data visualisation', 'dataviz']],
    ['Machine Learning', ['machine learning']],
    ['Deep Learning', ['deep learning']],
    ['NLP', ['natural language processing', 'nlp']],
    ['Computer Vision', ['computer vision']],
    ['Statistics', ['statistics', 'statistical analysis']],
    ['A/B Testing', ['a/b testing', 'ab testing', 'split testing']],
    ['ETL', ['etl', 'extract transform load']],
    ['Data Warehousing', ['data warehousing', 'data warehouse']],
    ['Data Modeling', ['data modeling', 'data modelling']],
    ['Big Data', ['big data']],
    ['Predictive Modeling', ['predictive modeling', 'predictive modelling']],
    ['Tableau', ['tableau']],
    ['Power BI', ['power bi', 'powerbi']],
    ['Looker', ['looker']],
    ['Google Analytics', ['google analytics', 'ga4']],
    ['Excel', ['excel', 'microsoft excel', 'advanced excel']],
    ['Google Sheets', ['google sheets']],
    ['SPSS', ['spss']],
    ['SAS', ['!SAS']],
    ['Stata', ['stata']],
    ['dbt', ['dbt']],
    ['Airflow', ['airflow', 'apache airflow']],
    ['Spark', ['spark', 'apache spark', 'pyspark']],
    ['Hadoop', ['hadoop']],
    ['Kafka', ['kafka', 'apache kafka']],
    ['Snowflake', ['snowflake']],
    ['Databricks', ['databricks']],
    ['Data Governance', ['data governance']],
    ['Data Quality', ['data quality']],
    ['Business Intelligence', ['business intelligence', 'bi reporting']],
  ],
  'Cloud & DevOps': [
    ['AWS', ['aws', 'amazon web services']],
    ['Azure', ['azure', 'microsoft azure']],
    ['GCP', ['gcp', 'google cloud', 'google cloud platform']],
    ['Docker', ['docker']],
    ['Kubernetes', ['kubernetes', 'k8s']],
    ['Terraform', ['terraform']],
    ['Ansible', ['ansible']],
    ['Jenkins', ['jenkins']],
    ['GitHub Actions', ['github actions']],
    ['GitLab CI', ['gitlab ci', 'gitlab ci/cd']],
    ['CircleCI', ['circleci']],
    ['CI/CD', ['ci/cd', 'continuous integration', 'continuous delivery', 'continuous deployment']],
    ['Linux', ['linux', 'unix']],
    ['Nginx', ['nginx']],
    ['Serverless', ['serverless', 'lambda functions', 'aws lambda']],
    ['Cloudflare', ['cloudflare']],
    ['Heroku', ['heroku']],
    ['Vercel', ['vercel']],
    ['Prometheus', ['prometheus']],
    ['Grafana', ['grafana']],
    ['Datadog', ['datadog']],
    ['Splunk', ['splunk']],
    ['OpenShift', ['openshift']],
    ['Helm', ['helm']],
    ['Infrastructure as Code', ['infrastructure as code', 'iac']],
    ['Site Reliability', ['site reliability', 'sre']],
    ['Microservices', ['microservices', 'microservice architecture']],
  ],
  'Databases': [
    ['PostgreSQL', ['postgresql', 'postgres']],
    ['MySQL', ['mysql']],
    ['SQL Server', ['sql server', 'microsoft sql server', 't-sql']],
    ['Oracle', ['oracle database', 'oracle db', 'pl/sql']],
    ['SQLite', ['sqlite']],
    ['MongoDB', ['mongodb', 'mongo']],
    ['Redis', ['redis']],
    ['Elasticsearch', ['elasticsearch', 'elastic search']],
    ['DynamoDB', ['dynamodb']],
    ['Cassandra', ['cassandra']],
    ['Neo4j', ['neo4j']],
    ['Firebase', ['firebase', 'firestore']],
    ['Supabase', ['supabase']],
    ['MariaDB', ['mariadb']],
    ['NoSQL', ['nosql']],
  ],
  'Tools & Platforms': [
    ['Git', ['git', 'version control']],
    ['GitHub', ['github']],
    ['GitLab', ['gitlab']],
    ['Bitbucket', ['bitbucket']],
    ['Jira', ['jira']],
    ['Confluence', ['confluence']],
    ['Slack', ['slack']],
    ['Notion', ['notion']],
    ['Trello', ['trello']],
    ['Asana', ['asana']],
    ['Monday.com', ['monday.com', 'monday']],
    ['Figma', ['figma']],
    ['Sketch', ['!Sketch']],
    ['Adobe XD', ['adobe xd']],
    ['Photoshop', ['photoshop', 'adobe photoshop']],
    ['Illustrator', ['illustrator', 'adobe illustrator']],
    ['InDesign', ['indesign', 'adobe indesign']],
    ['Canva', ['canva']],
    ['Postman', ['postman']],
    ['VS Code', ['vs code', 'visual studio code']],
    ['IntelliJ IDEA', ['intellij']],
    ['Visual Studio', ['visual studio']],
    ['Miro', ['miro']],
    ['Zapier', ['zapier']],
    ['Airtable', ['airtable']],
    ['Microsoft 365', ['microsoft 365', 'office 365', 'microsoft office']],
  ],
  'Product & Design': [
    ['Product Management', ['product management', 'product manager']],
    ['Project Management', ['project management', 'project manager']],
    ['Agile', ['agile', 'agile methodology']],
    ['Scrum', ['scrum']],
    ['Kanban', ['kanban']],
    ['Roadmapping', ['roadmapping', 'product roadmap', 'product roadmaps']],
    ['User Research', ['user research', 'ux research', 'user interviews']],
    ['UX Design', ['ux design', 'user experience', 'ux/ui']],
    ['UI Design', ['ui design', 'user interface design']],
    ['Wireframing', ['wireframing', 'wireframes']],
    ['Prototyping', ['prototyping', 'prototypes']],
    ['Design Thinking', ['design thinking']],
    ['Design Systems', ['design systems', 'design system']],
    ['Usability Testing', ['usability testing', 'usability tests']],
    ['Accessibility', ['accessibility', 'wcag', 'a11y']],
    ['Stakeholder Management', ['stakeholder management', 'stakeholder engagement']],
    ['Business Analysis', ['business analysis', 'business analyst']],
    ['Requirements Gathering', ['requirements gathering', 'requirements analysis']],
    ['Process Improvement', ['process improvement', 'process optimization']],
    ['Change Management', ['change management']],
    ['Strategic Planning', ['strategic planning', 'strategy']],
    ['Operations Management', ['operations management', 'operations']],
    ['Supply Chain', ['supply chain']],
    ['Inventory Management', ['inventory management']],
    ['Lean', ['lean methodology', 'lean six sigma', '!Lean']],
    ['Six Sigma', ['six sigma']],
    ['Risk Management', ['risk management']],
    ['Vendor Management', ['vendor management']],
    ['Quality Assurance', ['quality assurance', 'qa testing']],
  ],
  'Sales & Marketing': [
    ['Salesforce', ['salesforce']],
    ['HubSpot', ['hubspot']],
    ['CRM', ['crm', 'customer relationship management']],
    ['Customer Success', ['customer success']],
    ['Account Management', ['account management']],
    ['Sales', ['sales', 'b2b sales']],
    ['Negotiation', ['negotiation']],
    ['Lead Generation', ['lead generation', 'lead gen']],
    ['SEO', ['seo', 'search engine optimization']],
    ['SEM', ['sem', 'paid search']],
    ['Content Marketing', ['content marketing', 'content strategy']],
    ['Social Media Marketing', ['social media marketing', 'social media']],
    ['Email Marketing', ['email marketing']],
    ['Copywriting', ['copywriting', 'copywriter']],
    ['Branding', ['branding', 'brand strategy']],
    ['Market Research', ['market research']],
    ['Google Ads', ['google ads', 'adwords']],
    ['Meta Ads', ['facebook ads', 'meta ads']],
    ['Mailchimp', ['mailchimp']],
    ['Go-to-Market', ['go-to-market', 'gtm strategy', 'go to market']],
  ],
  'Finance & Accounting': [
    ['Financial Analysis', ['financial analysis', 'financial analyst']],
    ['Financial Modeling', ['financial modeling', 'financial modelling']],
    ['Forecasting', ['forecasting', 'forecast']],
    ['Budgeting', ['budgeting', 'budget management']],
    ['Accounting', ['accounting', 'general ledger']],
    ['Bookkeeping', ['bookkeeping']],
    ['QuickBooks', ['quickbooks']],
    ['SAP', ['!SAP']],
    ['Auditing', ['auditing', 'audit']],
    ['Tax Preparation', ['tax preparation', 'tax filing', 'tax compliance']],
    ['Payroll', ['payroll']],
    ['GAAP', ['gaap']],
    ['IFRS', ['ifrs']],
    ['Investment Analysis', ['investment analysis', 'equity research']],
    ['Portfolio Management', ['portfolio management']],
    ['Valuation', ['valuation', 'dcf']],
    ['Bloomberg Terminal', ['bloomberg terminal', 'bloomberg']],
    ['Accounts Payable', ['accounts payable', 'accounts receivable']],
  ],
  'Healthcare': [
    ['Patient Care', ['patient care']],
    ['EHR / EMR', ['ehr', 'emr', 'electronic health records', 'electronic medical records']],
    ['Epic', ['epic systems', '!Epic']],
    ['Cerner', ['cerner']],
    ['HIPAA', ['hipaa']],
    ['Phlebotomy', ['phlebotomy']],
    ['Triage', ['triage']],
    ['Clinical Research', ['clinical research', 'clinical trials']],
    ['Medical Coding', ['medical coding']],
    ['ICD-10', ['icd-10', 'icd 10']],
    ['CPT Coding', ['cpt coding']],
    ['Medical Terminology', ['medical terminology']],
    ['Nursing', ['nursing', 'registered nurse']],
    ['BLS', ['!BLS', 'basic life support']],
    ['ACLS', ['acls', 'advanced cardiovascular life support']],
    ['Pharmacology', ['pharmacology']],
  ],
  'Education & Research': [
    ['Curriculum Development', ['curriculum development', 'curriculum design']],
    ['Lesson Planning', ['lesson planning']],
    ['Classroom Management', ['classroom management']],
    ['Instructional Design', ['instructional design']],
    ['LMS', ['lms', 'learning management system', 'canvas lms', 'moodle']],
    ['Assessment', ['assessment design', 'student assessment']],
    ['Special Education', ['special education']],
    ['Tutoring', ['tutoring']],
    ['Academic Research', ['academic research', 'research methods']],
    ['Grant Writing', ['grant writing']],
    ['Qualitative Research', ['qualitative research']],
    ['Quantitative Research', ['quantitative research']],
  ],
  'Legal & Compliance': [
    ['Compliance', ['compliance', 'regulatory compliance']],
    ['Contract Law', ['contract law', 'contracts']],
    ['Legal Research', ['legal research']],
    ['Litigation', ['litigation']],
    ['Intellectual Property', ['intellectual property', 'patents']],
    ['Westlaw', ['westlaw']],
    ['LexisNexis', ['lexisnexis', 'lexis nexis']],
    ['Corporate Law', ['corporate law']],
    ['GDPR', ['gdpr']],
  ],
  'Soft Skills': [
    ['Leadership', ['leadership', 'team lead']],
    ['Communication', ['communication', 'written communication']],
    ['Teamwork', ['teamwork', 'team player']],
    ['Problem Solving', ['problem solving', 'problem-solving']],
    ['Critical Thinking', ['critical thinking']],
    ['Time Management', ['time management']],
    ['Adaptability', ['adaptability', 'adaptable']],
    ['Mentoring', ['mentoring', 'mentorship']],
    ['Coaching', ['coaching']],
    ['Collaboration', ['collaboration', 'cross-functional collaboration']],
    ['Presentation Skills', ['presentation skills', 'presentations']],
    ['Public Speaking', ['public speaking']],
    ['Writing', ['technical writing', 'report writing']],
    ['Attention to Detail', ['attention to detail', 'detail-oriented']],
    ['Conflict Resolution', ['conflict resolution']],
    ['Decision Making', ['decision making', 'decision-making']],
    ['Emotional Intelligence', ['emotional intelligence']],
    ['Creativity', ['creativity', 'creative thinking']],
  ],
};

const CATEGORY_ORDER = [
  'Programming Languages',
  'Frameworks & Libraries',
  'Data & Analytics',
  'Cloud & DevOps',
  'Databases',
  'Tools & Platforms',
  'Product & Design',
  'Sales & Marketing',
  'Finance & Accounting',
  'Healthcare',
  'Education & Research',
  'Legal & Compliance',
  'Soft Skills',
  'Additional Skills',
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMPILED = [];

for (const [category, entries] of Object.entries(TAXONOMY)) {
  for (const [name, aliases] of entries) {
    for (const rawAlias of aliases) {
      const caseSensitive = rawAlias.startsWith('!');
      const alias = caseSensitive ? rawAlias.slice(1) : rawAlias;
      // Negative lookarounds keep "Java" out of "JavaScript" and ".js" out of
      // filenames such as "app.js". The trailing guard also separates C/C#/C++.
      const pattern = new RegExp(
        `(?<![A-Za-z0-9+#.])${escapeRegExp(alias)}(?![A-Za-z0-9+#])`,
        caseSensitive ? 'g' : 'gi'
      );
      COMPILED.push({ name, category, alias, caseSensitive, pattern });
    }
  }
}

// Longest aliases first, so "React Native" wins over "React" in highlights.
COMPILED.sort((a, b) => b.alias.length - a.alias.length);

// Avoid quadratic scanning: run each regex once and collect every hit.
const ALL_SKILL_REGEXES = COMPILED;

/**
 * Detect known skills in a block of text.
 * Returns { byCategory, found, terms } where found maps canonical name to info.
 */
function detectSkills(text) {
  const found = new Map();
  const terms = new Set();
  if (!text) return { byCategory: {}, found, terms: [] };

  for (const entry of ALL_SKILL_REGEXES) {
    entry.pattern.lastIndex = 0;
    if (entry.pattern.test(text)) {
      entry.pattern.lastIndex = 0;
      const match = text.match(entry.pattern);
      if (match) {
        if (!found.has(entry.name)) {
          found.set(entry.name, {
            name: entry.name,
            category: entry.category,
            aliases: new Set(),
            count: 0,
          });
        }
        const info = found.get(entry.name);
        info.aliases.add(entry.alias);
        info.count += match.length;
        for (const hit of match) terms.add(hit);
      }
    }
  }

  const byCategory = {};
  for (const category of CATEGORY_ORDER) {
    const names = [...found.values()]
      .filter((item) => item.category === category)
      .map((item) => item.name)
      .sort((a, b) => a.localeCompare(b));
    if (names.length) byCategory[category] = names;
  }

  const sortedTerms = [...terms]
    .filter((term) => term.trim().length >= 2)
    .sort((a, b) => b.length - a.length);

  return { byCategory, found, terms: sortedTerms };
}

/**
 * Find a known skill by a free-text label from a resume skills section.
 */
function canonicalSkill(label) {
  const cleaned = label.trim().replace(/\s*\([^)]*\)\s*$/, '').trim();
  const lower = cleaned.toLowerCase();
  for (const entry of COMPILED) {
    if (entry.alias.toLowerCase() === lower || entry.name.toLowerCase() === lower) {
      return { name: entry.name, category: entry.category };
    }
  }
  return null;
}

module.exports = {
  CATEGORY_ORDER,
  detectSkills,
  canonicalSkill,
  escapeRegExp,
  allSkillNames: [...new Set(COMPILED.map((entry) => entry.name))],
};
