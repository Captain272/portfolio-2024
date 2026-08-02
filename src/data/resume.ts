export const personalInfo = {
  name: "Abhijeeth Baba Lopinti",
  title: "Full Stack Engineer",
  email: "www.abhijeeeth@gmail.com",
  phone: "+91 9100196360",
  location: "Berlin, Germany",
  bio: "Full stack engineer who designs scalable APIs, optimizes databases, and builds React interfaces that turn complex data workflows into clean products. I've built and shipped FastAPI services with Celery async pipelines processing audio, image, and video data at scale — serving 300K+ users across multiple startups. From PostgreSQL schema design to end-to-end feature ownership, I build the infrastructure that powers data-driven platforms.",
  social: {
    github: "https://github.com/captain272",
    linkedin: "https://www.linkedin.com/in/lopinti-abhijeeth-90942b178/",
  }
};

export const education = {
  institution: "Rajiv Gandhi University of Knowledge Technologies, Nuzvid",
  degree: "B.Tech in Computer Science & Engineering",
  year: "2023",
  cgpa: "8.5",
};

export const experiences = [
  {
    title: "Founding Engineer & Team Lead",
    company: "Hamhey",
    location: "Berlin",
    period: "JUN 2025 - Present",
    description: "Owned both backend and frontend — designed the database, built scalable APIs, and created React interfaces for a live platform serving 500+ monthly users.",
    responsibilities: [
      "Designed PostgreSQL schema on AWS RDS with indexing and query optimization for complex relocation datasets",
      "Built React/Next.js frontend and internal REST APIs translating complex data workflows into clean, usable product",
      "Integrated LangGraph-powered AI data pipeline for intelligent accommodation and job matching",
      "Collaborated with cross-functional teams to ship integrated platform features end-to-end",
      "Scaled to 500+ monthly active users with CI/CD pipeline from Git to Vercel",
    ],
    techStack: ["Next.js", "React", "PostgreSQL", "MongoDB", "LangGraph", "AWS RDS", "TypeScript", "CI/CD"],
  },
  {
    title: "Python AI Developer",
    company: "KNInnovate",
    location: "Bengaluru",
    period: "Dec 2024 - May 2025",
    description: "Built Python-based AI automation systems for enterprise clients including Singapore Airlines and Royal Plaza.",
    responsibilities: [
      "Built FastAPI services powering automated bidding system, securing 80% of Singapore Airlines accommodation biddings",
      "Developed async data processing pipelines for mail automation at Royal Plaza Singapore",
      "Created AI-driven finance planner with PostgreSQL-backed analytics and reporting",
    ],
    techStack: ["Python", "FastAPI", "PostgreSQL", "AI/ML", "Async Processing"],
  },
  {
    title: "Backend Developer",
    company: "Vtopia",
    location: "Remote",
    period: "JUL 2024 - Oct 2024",
    description: "Optimized backend infrastructure and API performance for a high-traffic marketplace platform.",
    responsibilities: [
      "Built and optimized REST APIs with k6 load testing and Prometheus monitoring, achieving 3x response time improvement",
      "Managed servers on DigitalOcean with Docker containerization and auto-scaling for traffic spikes",
      "Integrated external data APIs improving data processing efficiency by 30%",
      "Developed background job scripts and cron jobs for automated data synchronization, maintaining 98% uptime",
    ],
    techStack: ["Express.js", "Node.js", "Docker", "DigitalOcean", "MongoDB", "k6", "Prometheus"],
  },
  {
    title: "Full Stack Developer",
    company: "StormHatt Technologies",
    location: "Bengaluru",
    period: "JAN 2024 - JULY 2024",
    description: "Led migration of legacy systems to modern React + PostgreSQL stack with third-party integrations.",
    responsibilities: [
      "Migrated legacy Python codebase to React frontend with Prisma ORM on PostgreSQL",
      "Built internal REST APIs for business process automation and data management",
      "Integrated authentication (NextAuth), payments (Stripe), media storage (Cloudinary), and email (Mailjet)",
    ],
    techStack: ["React", "PostgreSQL", "Prisma", "NextAuth", "Stripe", "REST APIs"],
  },
  {
    title: "Python Backend & AI Developer",
    company: "ModelsLab AI",
    location: "Bengaluru",
    period: "JUNE 2023 - JAN 2024",
    description: "Designed and maintained FastAPI services and async data pipelines processing image, video, and 3D data for 300K+ users.",
    responsibilities: [
      "Designed and maintained FastAPI services powering the data collection and delivery pipeline for image, 3D, and video generation",
      "Built async processing pipelines with Celery task queues handling 10K+ concurrent requests across distributed workers",
      "Wrote and optimized complex PostgreSQL queries; managed S3-compatible object storage for large media assets",
      "Improved API response times by 25% through query optimization, caching with Redis, and infrastructure tuning",
      "Owned features end-to-end from architecture to deployment and monitoring with Docker in production",
    ],
    techStack: ["FastAPI", "Celery", "Python", "PostgreSQL", "Docker", "S3", "Redis", "ML/AI"],
  },
  {
    title: "ML Engineer",
    company: "StrawHat Labs",
    location: "Bengaluru",
    period: "JULY 2022 - JUNE 2023",
    description: "Built data pipelines and recommendation systems processing contributor data at scale, deployed on GCP.",
    responsibilities: [
      "Deployed scalable Recommender System API on GCP via Vertex AI, serving personalized recommendations to thousands of users",
      "Built end-to-end data collection pipeline aggregating developer profiles from LinkedIn and GitHub, ranking candidates against job requirements",
      "Designed async audio processing pipeline using Whisper and GPT-3 for transcription, summarization, and content generation",
      "Automated image data processing pipeline for NFT art collections, reducing manual creation time by 90%",
    ],
    techStack: ["Python", "GCP", "Vertex AI", "React", "OpenAI", "Data Pipelines"],
  },
];

export const skills = {
  languages: ["Python", "TypeScript", "Go", "Node.js", "Solidity", "SQL", "Bash"],
  frameworks: ["FastAPI", "React", "Next.js", "Express.js", "Flask", "Celery", "LangGraph", "TensorFlow"],
  platforms: ["AWS (RDS, S3, EC2)", "GCP / Vertex AI", "Docker", "Vercel", "DigitalOcean", "Git", "Linux", "CI/CD"],
  databases: ["PostgreSQL", "MongoDB", "Redis", "Prisma", "SQLite"],
  blockchain: ["AAVE V3", "The Graph", "Aptos / Move", "Solidity", "EVM"],
};

export const projects = [
  {
    title: "Agentic AI Engineering — Field Guide",
    description: "Interactive, beginner-friendly companion to a 9-phase, research-grade textbook on building production AI agents — async Python foundations, RAG, tool use, MCP, memory, multi-agent orchestration, and guardrails. Progress-tracked, quiz-style recall checks, self-contained no-build HTML.",
    tech: ["Interactive Docs", "Vanilla JS", "LocalStorage", "AI Agents"],
    category: "AI / Interactive Guide",
    link: "/guides/agentic-ai-field-guide.html",
  },
  {
    title: "MLOps & Production ML Systems — Field Guide",
    description: "Interactive companion to a 9-phase textbook on production ML infrastructure — GPU internals, distributed training, and the modern LLM inference stack (PagedAttention, continuous batching, quantization, multi-LoRA serving). Progress-tracked, quiz-style recall checks, self-contained no-build HTML.",
    tech: ["Interactive Docs", "Vanilla JS", "LocalStorage", "MLOps", "LLM Serving"],
    category: "AI / Interactive Guide",
    link: "/guides/mlops-field-guide.html",
  },
  {
    title: "Hamhey — Relocation Platform",
    description: "Live data platform serving 500+ monthly users. Owned both backend and frontend end-to-end: designed PostgreSQL schema with indexing on AWS RDS, built React/Next.js interfaces, scalable REST APIs, LangGraph-powered AI data pipeline, MongoDB for async chat processing, and full CI/CD from Git to Vercel.",
    tech: ["Next.js", "React", "PostgreSQL", "AWS RDS", "MongoDB", "LangGraph", "CI/CD"],
    category: "Full Stack / AI",
    link: "https://hamhey.com",
  },
  {
    title: "ModelsLab AI — Data Pipeline Platform",
    description: "AI data platform serving 300K+ users globally. Designed and maintained FastAPI services with Celery async pipelines for processing image, video, and 3D data. Handled 10K+ concurrent requests, managed S3-compatible object storage, optimized PostgreSQL queries, and deployed with Docker.",
    tech: ["FastAPI", "Celery", "Python", "PostgreSQL", "Docker", "S3", "Redis"],
    category: "Full Stack / Data Pipeline",
    link: "https://modelslab.com",
  },
  {
    title: "Vtopia — Marketplace Platform",
    description: "Marketplace platform where I owned backend infrastructure. Built optimized REST APIs with 3x response time improvement, designed auto-scaling with Docker, integrated external data APIs, and developed background job systems for automated data synchronization maintaining 98% uptime.",
    tech: ["Express.js", "Node.js", "Docker", "MongoDB", "REST APIs", "Load Testing"],
    category: "Backend / Infrastructure",
    link: "https://vtopia.io",
  },
  {
    title: "Multi-Chain DeFi Data Pipeline",
    description: "Cross-chain data pipeline indexing AAVE V2/V3 across Ethereum, Polygon, Arbitrum, Optimism, and Avalanche. Pulls historical lending data via The Graph subgraphs, normalizes across protocol versions, and persists to SQLite for analytics.",
    tech: ["Go", "The Graph", "GraphQL", "SQLite", "Data Pipelines"],
    category: "Data Engineering",
  },
  {
    title: "Aptos AAVE V3 Indexer",
    description: "Production data indexer for AAVE V3 on Aptos. Custom Go RPC client scanning events, tracking supply/borrow/liquidation with checkpoint recovery and rate-limited retries. Reads on-chain data to enumerate user positions and health factors.",
    tech: ["Go", "Aptos RPC", "SQLite", "AAVE V3", "Data Processing"],
    category: "Data Engineering",
  },
  {
    title: "Natural Disaster Detection",
    description: "Real-time detection system analyzing spatial video feeds with async processing pipelines, supporting emergency response teams with accurate location and severity data.",
    tech: ["Python", "TensorFlow", "Computer Vision", "Real-time Processing"],
    category: "AI / Machine Learning",
  },
  {
    title: "Skin Disease Detection App",
    description: "Deep learning model achieving 95% detection accuracy for skin conditions, with React-based interface for image upload and results visualization.",
    tech: ["Python", "Deep Learning", "TensorFlow", "React"],
    category: "AI / Machine Learning",
  },
  {
    title: "On-Chain Lending Protocol",
    description: "Solidity-based lending/borrowing protocol implementing collateralized loans with dynamic interest rates, liquidation mechanics, and flash loan support. Includes Chainlink oracle integration for asset pricing.",
    tech: ["Solidity", "Hardhat", "Chainlink", "OpenZeppelin", "Ethers.js"],
    category: "Blockchain / DeFi",
  },
  {
    title: "Ethernaut CTF — All 30+ Levels Cleared",
    description: "Completed all Ethernaut challenges exploiting reentrancy, delegate call attacks, storage manipulation, proxy vulnerabilities, and more. Documented attack vectors and mitigation patterns.",
    tech: ["Solidity", "Foundry", "EVM Internals", "Security"],
    category: "Smart Contract Security",
  },
];
