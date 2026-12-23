// The skill dictionary. Each line is:  Name | other wording | other wording
// Put "=" before a term to match capitals exactly (for short or ordinary words).
// After editing, open the Resumes tab and press "Re-scan skills".
const RAW = `
# Roles
Business Analyst | business systems analyst | business analysis | =BSA
Solution Architect | solutions architect | solution architecture | solutions architecture
Enterprise Architect | enterprise architecture
Data Architect | data architecture
Cloud Architect | cloud architecture
Application Architect | application architecture
Security Architect | security architecture
Technical Architect | technology architect | technical architecture
Business Architect | business architecture
Data Engineer | data engineering
Data Analyst | data analysis | data analytics
Data Scientist | data science
Software Developer | software engineer | software development | application developer | application development
Project Manager | project management
Program Manager | program management | programme management
Product Owner | product ownership
Product Manager | product management
Scrum Master | scrummaster
Management Consultant | management consulting
QA Analyst | quality assurance | qa tester | qa engineer | software testing
Help Desk | service desk | technical support | user support
Network Engineer | network engineering | network administrator
System Administrator | systems administrator | system administration
# Cloud
Azure | microsoft azure
AWS | amazon web services
Google Cloud | gcp | google cloud platform
Oracle Cloud | =OCI
Azure DevOps | ms ado
Azure Functions | function apps
Azure API Management | =APIM
Azure Data Factory | =ADF
Azure Data Lake | =ADLS
Azure Synapse | synapse analytics
Azure SQL
Microsoft Fabric | =OneLake
Cloud Migration | migration to cloud | migrate to cloud | cloud transformation
Hybrid Cloud | multi-cloud | multi cloud
Kubernetes | =AKS | =EKS | k8s
Docker | containerization | containerized
OpenShift
Terraform
CloudFormation
Infrastructure as Code | =IaC
Ansible
CI/CD | ci cd | continuous integration | continuous delivery | continuous deployment
Jenkins
DevOps
GitLab
GitHub
Git
Linux | =RHEL | red hat
Unix | =AIX | solaris
VMware | vsphere
Serverless | aws lambda
Disaster Recovery | business continuity | =HA/DR
# Security
IAM | identity and access management | identity & access management | identity management
Microsoft Entra ID | entra id | azure ad | azure active directory | =AAD
Active Directory
SSO | single sign-on | single sign on
MFA | multi-factor authentication | multifactor authentication
OAuth | oauth 2.0 | openid connect | =OIDC
SAML
ADFS
Conditional Access
PAM | privileged access management | cyberark
SailPoint
Zero Trust
Cybersecurity | cyber security | information security
Threat Modelling | threat modeling
Vulnerability Management | vulnerability assessment
Incident Response
Penetration Testing | pen testing
SIEM | siem/soar
Splunk
Microsoft Sentinel | azure sentinel
Microsoft Defender | defender xdr
Microsoft Purview | purview
CrowdStrike
Risk Assessment | threat risk assessment | =TRA
Privacy Impact Assessment | =PIA
NIST
ISO 27001
SOC 2 | soc2
PCI DSS | pci-dss
PIPEDA
PHIPA
COBIT
# Data
SQL | t-sql | structured query language
PL/SQL | plsql
SQL Server | ms sql | mssql
Oracle Database | oracle db | oracle sql developer
PostgreSQL | postgres
MySQL
MongoDB | nosql
Cosmos DB
Snowflake
Databricks | data bricks
BigQuery | big query
Redshift
Apache Spark | pyspark | spark sql | =Spark
Hadoop
Kafka
ETL | elt | etl/elt
SSIS
SSRS
Informatica | =IDMC
DataStage
Airflow
DBT
Data Modelling | data modeling | data model
Data Warehouse | data warehousing
Data Lake | lakehouse
Data Migration
Data Governance | data stewardship | data steward
Data Quality
Master Data Management | =MDM
Data Mapping | source-to-target mapping
Power BI | powerbi
Tableau
Looker
Cognos
Business Intelligence | bi platform
Excel | microsoft excel
SAS
# AI
Artificial Intelligence | ai
Generative AI | genai | gen ai
LLM | large language model | llms
RAG | retrieval augmented generation | retrieval-augmented generation
Agentic AI | ai agents
Prompt Engineering
Machine Learning | =ML
TensorFlow
PyTorch
Microsoft Copilot | copilot studio | m365 copilot
AI Governance
# Development
Java
J2EE | java ee | jakarta ee
Spring Boot | spring framework
JavaScript | ecmascript
TypeScript
Python
C# | c sharp
C++
.NET | dotnet | .net core | asp.net
React | react.js | reactjs
Angular | angularjs
Vue | vue.js | vuejs
Node.js | nodejs | node js
PHP
Ruby on Rails | =Ruby
Golang
Scala
Swift | =iOS
Kotlin | android development
HTML | html5
CSS | css3
PowerShell
Shell Scripting | bash | shell script
COBOL
VBA
REST API | restful | rest/soap | rest apis | rest services
SOAP
API Integration | api design | api gateway | apis | api-first
Microservices | micro-services
SOA | service-oriented architecture | service oriented architecture
Event-Driven Architecture | event-driven | event driven | event streaming
MuleSoft
Apigee
IBM MQ | mq series
WebLogic
WebSphere
System Integration | systems integration | enterprise integration
# Platforms
Dynamics 365 | microsoft dynamics | dynamics crm | =D365
Power Platform | microsoft power platform
Power Apps | powerapps | canvas apps
Power Automate
Dataverse
SharePoint | sharepoint online
Microsoft 365 | office 365 | =M365 | =O365
Salesforce
ServiceNow | service now
SAP | s/4hana | sap hana
Oracle EBS | e-business suite
PeopleSoft
Workday
NetSuite
Pega
Guidewire
Shopify
CRM | customer relationship management
ERP | enterprise resource planning
Jira
Confluence
Visio
Lucidchart | lucid chart | lucid charts
Figma
MS Project | microsoft project
# Analysis and delivery
Requirements Gathering | requirements elicitation | requirements analysis | elicitation | gathering requirements | gather requirements | business requirements | gathered requirements
User Stories | user story
Use Cases | use case
Acceptance Criteria
BRD | business requirements document
Functional Specifications | functional requirements | functional specification | =FSD | =FRD
Non-Functional Requirements | =NFR | =NFRs
Requirements Traceability | traceability matrix | =RTM
Process Mapping | process modelling | process modeling | process maps | as-is/to-be | as-is / to-be | swim lane | swimlane
Business Process Improvement | process improvement | process re-engineering | process reengineering | business process re-engineering | process optimization
BPMN
UML
Gap Analysis
Wireframes | wireframing | prototyping | mockups
JAD Sessions | =JAD | workshop facilitation | facilitated workshops | facilitating workshops
UAT | user acceptance testing | acceptance testing
Regression Testing
Test Automation | automated testing | selenium
Business Case | business cases | cost-benefit analysis | cost benefit analysis
RFP | request for proposal | rfp/rfs
Agile
Scrum
Kanban
SAFe | =SAFe | scaled agile
Waterfall
SDLC | software development life cycle | software development lifecycle
Stakeholder Management | stakeholder engagement | stakeholder relations
Change Management | organizational change
Risk Management
Vendor Management
Budget Management | budgeting | managed budget
Digital Transformation | digital modernization
Application Modernization | legacy modernization | modernization
Team Leadership | leading teams | team lead | people management
Strategic Planning | business strategy
Operating Model | target operating model
Lean Six Sigma | six sigma
Supply Chain | logistics
Financial Modelling | financial modeling
ITIL | =ITSM | it service management
Architecture Governance | architecture review board | =ARB
TOGAF
Zachman
ArchiMate
AODA | wcag | accessibility standards
# Domains
Public Sector | government | ministry | ministries | ontario public service | =OPS
Federal Government | government of canada | shared services canada
Banking | =TD | scotiabank | =RBC | =CIBC | =BMO | financial services
Insurance | property & casualty | property and casualty
Healthcare | health care | hospital
Telecom | telecommunications | telco
Retail
Energy | oil & gas | oil and gas | utilities
Payments | payment processing
Capital Markets | wealth management
# Certifications
PMP | project management professional
PMI-ACP
CBAP
CCBA
CSM | certified scrum master | certified scrummaster
CSPO
TOGAF Certified | togaf 9 certified | togaf® 9 certified | togaf certified enterprise architect | togaf 10 certified
CISSP
CISM
CISA
CCNA
CCNP
CompTIA Security+ | security+
AZ-900
AZ-104
AZ-305
AZ-500
SC-100
SC-300
SC-900
PL-200
PL-300
MS-700
AWS Certified Solutions Architect | aws solutions architect
AWS Certified Developer
AWS Certified Cloud Practitioner
GCP Professional Cloud Architect | google professional cloud architect
SnowPro
GIAC | =GCIH | =GSEC
# Clearances
Reliability Clearance | reliability status | level 1 reliability | reliability clearance
Secret Clearance | secret level ii | level ii secret | federal secret | secret security clearance | secret and reliability clearance
Top Secret Clearance | top secret
OPP Clearance | opp level
# Languages
French | bilingual
Spanish
Mandarin
`;

export type Skill = { name: string; group: string; terms: { re: RegExp; len: number }[] };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function termRegex(term: string, exactCase = false): RegExp {
  const body = term.trim().split(/[\s-]+/).map(esc).join("[\\s\\-\\u2010-\\u2015]+");
  const plural = /[a-z]$/i.test(term) && !/s$/i.test(term) ? "s?" : "";
  return new RegExp(`(?<![A-Za-z0-9])${body}${plural}(?![A-Za-z0-9+#])`, exactCase ? "g" : "gi");
}

export const SKILLS: Skill[] = [];
{
  let group = "";
  for (const line of RAW.split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith("# ")) { group = line.slice(2); continue; }
    const parts = line.split("|").map((p) => p.trim());
    const exactOnly = parts.some((p, i) => i > 0 && p === "=" + parts[0]);
    const terms = parts
      .filter((p, i) => !(i === 0 && exactOnly))
      .map((p) => { const t = p.replace(/^=/, ""); return { re: termRegex(t, p.startsWith("=")), len: t.length }; });
    SKILLS.push({ name: parts[0], group, terms });
  }
}
export const SKILL_BY_NAME = new Map(SKILLS.map((s) => [s.name.toLowerCase(), s]));

export type Hit = { name: string; start: number; end: number };

/** Every mention of one skill in a text. */
export function findSkill(skill: Skill, text: string): Hit[] {
  const hits: Hit[] = [];
  for (const { re } of skill.terms)
    for (const m of text.matchAll(re)) hits.push({ name: skill.name, start: m.index!, end: m.index! + m[0].length });
  return hits.sort((a, b) => a.start - b.start);
}

/** Dictionary skills present in a resume, most-mentioned first. */
export function detectSkills(text: string): { name: string; group: string; count: number }[] {
  return SKILLS.map((s) => ({ name: s.name, group: s.group, count: new Set(findSkill(s, text).map((h) => h.start)).size }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** Skills in a requirement; longer names win, so "Azure DevOps" does not also add "Azure". */
export function parseSkills(text: string): Hit[] {
  const all = SKILLS.flatMap((s) => findSkill(s, text)).sort((a, b) => b.end - b.start - (a.end - a.start));
  const kept: Hit[] = [];
  for (const h of all) if (!kept.some((k) => h.start < k.end && k.start < h.end)) kept.push(h);
  return kept.sort((a, b) => a.start - b.start);
}
