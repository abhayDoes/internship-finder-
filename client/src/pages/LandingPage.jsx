import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import RadarScene3D from '../components/RadarScene3D';

const INITIAL_BOARD_CARDS = [
  { id: 'c1', company: 'Richpanel', role: 'Software Engineer Intern', meta: 'Bengaluru · On-site', stage: 'Saved' },
  { id: 'c2', company: 'Solvendo', role: 'AI Engineering Intern', meta: 'India · Remote', stage: 'Saved' },
  { id: 'c3', company: 'Postman', role: 'Platform Engineering Intern', meta: 'Bengaluru · Hybrid', stage: 'Applied' },
  { id: 'c4', company: 'Razorpay', role: 'Backend Engineering Intern', meta: 'Bengaluru · On-site', stage: 'OA' },
  { id: 'c5', company: 'BrowserStack', role: 'Frontend Intern', meta: 'Mumbai · Hybrid', stage: 'Offer' },
];

const DEMO_DISCOVER_ROLES = [
  {
    id: 'd1',
    initials: 'RP',
    badgeClass: 'bg-[#10b981] text-white',
    company: 'Richpanel',
    role: 'Software Engineer Intern',
    city: 'Bengaluru',
    mode: 'On-site',
    duration: '3 months',
    excerpt: 'Build and ship React, Vue, Node.js, and MongoDB customer support features alongside product engineers in Bengaluru.',
    stack: ['Engineering', 'On-site', 'Intern'],
    dateLabel: '3 December 2026',
  },
  {
    id: 'd2',
    initials: 'ZP',
    badgeClass: 'bg-[#ea580c] text-white',
    company: 'Zepto',
    role: 'Backend Engineering Intern',
    city: 'Bengaluru',
    mode: 'On-site',
    duration: '6 months',
    excerpt: 'Work on low-latency order dispatch services, inventory pipelines, and database performance monitoring across high-volume hubs.',
    stack: ['Engineering', 'On-site', 'Intern'],
    dateLabel: '2 December 2026',
  },
  {
    id: 'd3',
    initials: 'BS',
    badgeClass: 'bg-[#0284c7] text-white',
    company: 'BrowserStack',
    role: 'Frontend Engineering Intern',
    city: 'Mumbai',
    mode: 'Hybrid',
    duration: '6 months',
    excerpt: 'Develop interactive browser telemetry panels and TypeScript UI components used by engineering teams worldwide.',
    stack: ['Engineering', 'Hybrid', 'Intern'],
    dateLabel: '1 December 2026',
  },
  {
    id: 'd4',
    initials: 'SL',
    badgeClass: 'bg-[#111827] text-[#dafa9c]',
    company: 'Solvendo',
    role: 'AI Systems Engineering Intern',
    city: 'Remote',
    mode: 'Remote',
    duration: '3 months',
    excerpt: 'Take AI product workflows from prototype into production alongside engineering leads with rapid code reviews.',
    stack: ['Engineering', 'Remote', 'Intern'],
    dateLabel: '30 November 2026',
  },
];

const DEMO_COMPANIES = [
  {
    name: 'Richpanel',
    hq: 'Bengaluru, India',
    size: '51–200 employees',
    stage: 'Series A',
    focus: 'Customer support automation platform built for ecommerce teams.',
    contacts: [
      { name: 'Amitabh Kulkarni', title: 'VP Engineering' },
      { name: 'Neha Deshmukh', title: 'Technical Recruiter' },
    ],
  },
  {
    name: 'Postman',
    hq: 'Bengaluru, India',
    size: '1,000+ employees',
    stage: 'Series D',
    focus: 'API design, automated testing, and developer collaboration platform.',
    contacts: [
      { name: 'Rohan Nair', title: 'Engineering Manager' },
      { name: 'Kavya Iyer', title: 'University Recruiting' },
    ],
  },
  {
    name: 'Razorpay',
    hq: 'Bengaluru, India',
    size: '1,000+ employees',
    stage: 'Series F',
    focus: 'Payments, banking infrastructure, and merchant APIs.',
    contacts: [
      { name: 'Siddharth Rao', title: 'Staff Engineer' },
      { name: 'Ananya Sen', title: 'Campus Hiring Lead' },
    ],
  },
];

const DEMO_STAGES = ['Saved', 'Applied', 'OA', 'Offer'];

const TICKER_ITEMS = [
  'Bengaluru · Software Engineering',
  'Mumbai · Frontend Systems',
  'Remote · AI and Full-Stack',
  'Hyderabad · Backend Infrastructure',
  'Gurugram · Product Design',
  'Pune · Platform Engineering',
];

const FUNNEL_METRICS = [
  { stage: 'Saved', count: 14, width: '100%' },
  { stage: 'Applied', count: 11, width: '78%' },
  { stage: 'OA', count: 6, width: '48%' },
  { stage: 'Phone', count: 4, width: '34%' },
  { stage: 'Onsite', count: 3, width: '26%' },
  { stage: 'Offer', count: 2, width: '18%' },
];

const WORKFLOW_STEPS = [
  {
    index: '01',
    title: 'Discover open internships',
    description:
      'Filter synced Engineering, Product, and Design internships in India by workplace mode, company size, and posting window.',
  },
  {
    index: '02',
    title: 'Move cards across six stages',
    description:
      'Save roles directly from search into Saved, then move applications through Applied, OA, Phone, Onsite, and Offer.',
  },
  {
    index: '03',
    title: 'Inspect teams before applying',
    description:
      'Open company profiles inside the drawer to review headcount, domain, funding stage, and hiring contacts.',
  },
];

export default function LandingPage({ allowAuthenticated = false }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedStage, setSelectedStage] = useState(undefined);
  const [workspaceTab, setWorkspaceTab] = useState('discover');
  const [boardCards, setBoardCards] = useState(INITIAL_BOARD_CARDS);
  const [cityFilter, setCityFilter] = useState('All');
  const [selectedCompany, setSelectedCompany] = useState(DEMO_COMPANIES[0].name);
  const [hoveredFunnel, setHoveredFunnel] = useState('Offer');

  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!nodes.length) return undefined;

    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.setAttribute('data-visible', 'true'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-visible', 'true');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  if (!allowAuthenticated && !isLoading && isAuthenticated) {
    return <Navigate to="/discover" replace />;
  }

  const advanceCard = (cardId) => {
    setBoardCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        const idx = DEMO_STAGES.indexOf(card.stage);
        const nextStage = DEMO_STAGES[(idx + 1) % DEMO_STAGES.length];
        return { ...card, stage: nextStage };
      })
    );
  };

  const saveDiscoverRole = (role) => {
    const exists = boardCards.some((c) => c.company === role.company && c.role === role.role);
    if (exists) return;
    setBoardCards((prev) => [
      {
        id: `saved-${role.id}`,
        company: role.company,
        role: role.role,
        meta: `${role.city} · ${role.mode}`,
        stage: 'Saved',
      },
      ...prev,
    ]);
  };

  const resetDemo = () => {
    setBoardCards(INITIAL_BOARD_CARDS);
    setCityFilter('All');
  };

  const visibleRoles =
    cityFilter === 'All'
      ? DEMO_DISCOVER_ROLES
      : DEMO_DISCOVER_ROLES.filter((r) => r.city === cityFilter);

  const activeCompanyData =
    DEMO_COMPANIES.find((c) => c.name === selectedCompany) || DEMO_COMPANIES[0];

  const hasBoardEdits =
    boardCards.length !== INITIAL_BOARD_CARDS.length ||
    boardCards.some((c, idx) => c.stage !== INITIAL_BOARD_CARDS[idx]?.stage);

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#111827] overflow-x-clip">
      {/* Fixed opaque inverse header matching Discover bar and design-taste nav rules */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0f0f0f] text-white">
        <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-4 px-6">
          <Link to={isAuthenticated ? '/welcome' : '/'} className="flex items-center gap-2.5 shrink-0">
            <img
              src="/launchpad-logo.jpg"
              alt="Launchpad logo"
              className="h-9 w-9 rounded-[9px] object-cover border border-white/15"
            />
            <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">
              Launchpad
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-[15px] font-medium text-[#a3a3a3]">
            <a href="#workspace" className="hover:text-white transition-colors">
              Workspace
            </a>
            <a href="#telemetry" className="hover:text-white transition-colors">
              Telemetry
            </a>
            <a href="#workflow" className="hover:text-white transition-colors">
              Workflow
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {!isLoading && isAuthenticated ? (
              <>
                <Link
                  to="/board"
                  className="text-[15px] font-medium text-[#d4d4d4] hover:text-white transition-colors px-2"
                >
                  Board
                </Link>
                <Link
                  to="/discover"
                  className="inline-flex h-[44px] items-center justify-center rounded-[8px] bg-[#dafa9c] px-5 text-[15px] font-medium text-[#0f0f0f] transition-colors hover:bg-[#e6ffaf]"
                >
                  Browse internships
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-[15px] font-medium text-[#d4d4d4] hover:text-white transition-colors px-2"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-[44px] items-center justify-center rounded-[8px] bg-[#dafa9c] px-5 text-[15px] font-medium text-[#0f0f0f] transition-colors hover:bg-[#e6ffaf]"
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* First-Screen Hero on crisp light canvas with interactive 3D dark hardware viewport */}
        <section className="mx-auto flex min-h-[calc(100svh-68px)] max-w-[1200px] items-center px-6 py-10">
          <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 ir-enter">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#e5e7eb] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#374151]">
                <span className="h-2 w-2 rounded-full bg-[#10b981]" />
                <span>Synced for engineering, product, and design applicants in India</span>
              </div>

              <h1 className="mt-6 text-[40px] font-semibold leading-[1.06] tracking-[-0.03em] text-[#111827] sm:text-[50px] lg:text-[56px]">
                Track internships from search to offer
              </h1>

              <p className="mt-5 max-w-[500px] text-[17px] leading-[1.6] text-[#374151]">
                Browse open Indian tech roles, filter by city and company size, save listings to your Kanban board, and review hiring teams in one workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {!isLoading && isAuthenticated ? (
                  <>
                    <Link
                      to="/discover"
                      className="inline-flex h-[44px] items-center justify-center rounded-[8px] bg-[#111827] px-6 text-[15px] font-medium text-white transition-colors hover:bg-[#1f2937]"
                    >
                      Browse internships
                    </Link>
                    <Link
                      to="/board"
                      className="inline-flex h-[44px] items-center justify-center rounded-[8px] border border-[#d1d5db] bg-white px-6 text-[15px] font-medium text-[#111827] transition-colors hover:bg-[#f3f4f6]"
                    >
                      Open board
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex h-[44px] items-center justify-center rounded-[8px] bg-[#111827] px-6 text-[15px] font-medium text-white transition-colors hover:bg-[#1f2937]"
                    >
                      Create account
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex h-[44px] items-center justify-center rounded-[8px] border border-[#d1d5db] bg-white px-6 text-[15px] font-medium text-[#111827] transition-colors hover:bg-[#f3f4f6]"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>

              <dl className="mt-10 grid max-w-[500px] grid-cols-3 gap-6 border-t border-[#e5e7eb] pt-7">
                <div>
                  <dt className="text-[13px] font-medium text-[#4b5563]">Pipeline stages</dt>
                  <dd className="mt-1 font-mono text-[22px] font-semibold text-[#111827]">6</dd>
                </div>
                <div>
                  <dt className="text-[13px] font-medium text-[#4b5563]">Target region</dt>
                  <dd className="mt-1 font-mono text-[22px] font-semibold text-[#111827]">India</dd>
                </div>
                <div>
                  <dt className="text-[13px] font-medium text-[#4b5563]">Sync interval</dt>
                  <dd className="mt-1 font-mono text-[22px] font-semibold text-[#111827]">12h</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <RadarScene3D
                variant="hero"
                interactiveStages
                selectedStage={selectedStage}
                onSelectStage={setSelectedStage}
                className="h-[420px] sm:h-[490px] lg:h-[535px] w-full shadow-[0_24px_60px_rgba(17,24,39,0.16)]"
              />
            </div>
          </div>
        </section>

        {/* Continuous horizontal India hub ticker */}
        <section
          aria-label="India internship hubs"
          className="ir-ticker-wrap overflow-hidden border-y border-[#e5e7eb] bg-white py-4"
        >
          <div className="ir-ticker-track">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                className="flex items-center gap-5 px-6 font-mono text-[13px] text-[#4b5563] whitespace-nowrap"
              >
                <span className="inline-block h-2 w-2 rounded-full bg-[#10b981]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Workspace Preview matching the live Discover & Board UI */}
        <section id="workspace" data-reveal="" className="ir-reveal py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-[13px] font-medium text-[#4b5563]">Interactive demo</p>
                <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#111827] sm:text-[34px]">
                  Inspect live Indian roles. <span className="font-normal text-[#4b5563]">Move them through six stages.</span>
                </h2>
              </div>
              <p className="max-w-[420px] text-[16px] leading-[1.55] text-[#4b5563]">
                Switch tabs below to filter roles by city, save cards straight into Saved, and advance applications across stages.
              </p>
            </div>

            <div className="rounded-[20px] border border-[#e5e7eb] bg-white p-4 shadow-[0_8px_30px_rgba(17,24,39,0.05)] sm:p-6">
              {/* Demo Window Bar matching #0f0f0f navbar aesthetic */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#0f0f0f] px-4 py-3 text-white">
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src="/launchpad-logo.jpg"
                    alt="Launchpad logo"
                    className="h-7 w-7 rounded-[6px] object-cover border border-white/15"
                  />
                  <div className="flex items-center gap-1 rounded-[8px] bg-white/[0.08] p-1">
                    {[
                      { id: 'discover', label: 'Find Internships' },
                      { id: 'board', label: 'Application Board' },
                      { id: 'intel', label: 'Company Intel' },
                    ].map((tab) => {
                      const active = workspaceTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setWorkspaceTab(tab.id)}
                          className={`rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#dafa9c] text-[#0f0f0f]'
                              : 'text-[#d4d4d4] hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[13px]">
                  <span className="font-mono text-[#d4d4d4]">
                    {boardCards.length} tracked
                  </span>
                  {hasBoardEdits && (
                    <button
                      type="button"
                      onClick={resetDemo}
                      className="rounded-[6px] border border-white/20 bg-white/[0.08] px-3 py-1 text-[13px] font-medium text-white hover:bg-white/[0.16] cursor-pointer"
                    >
                      Reset demo
                    </button>
                  )}
                </div>
              </div>

              {/* Tab 1: Discover Cards matching exact DiscoverPage card layout */}
              {workspaceTab === 'discover' && (
                <div>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {['All', 'Bengaluru', 'Mumbai', 'Remote'].map((city) => (
                        <button
                          key={city}
                          type="button"
                          onClick={() => setCityFilter(city)}
                          className={`h-9 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors cursor-pointer ${
                            cityFilter === city
                              ? 'bg-[#111827] text-white'
                              : 'border border-[#d1d5db] bg-[#f6f7f9] text-[#374151] hover:bg-[#e5e7eb]'
                          }`}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono text-[13px] text-[#4b5563]">
                      {visibleRoles.length} Internships Found
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {visibleRoles.map((role) => {
                      const alreadySaved = boardCards.some(
                        (c) => c.company === role.company && c.role === role.role
                      );
                      return (
                        <article
                          key={role.id}
                          className="flex flex-col justify-between rounded-[14px] border border-[#e5e7eb] bg-white p-5 transition-all hover:border-[#111827]/30 hover:shadow-[0_8px_24px_rgba(17,24,39,0.06)]"
                        >
                          <div>
                            <div className="flex items-start gap-3">
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] font-mono text-[13px] font-bold ${role.badgeClass}`}
                              >
                                {role.initials}
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-[16px] font-semibold leading-snug text-[#111827]">
                                  {role.role}
                                </h3>
                                <p className="mt-0.5 text-[13px] font-medium text-[#4b5563]">
                                  {role.company} · {role.city}, India
                                </p>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-3 gap-2 text-[13px] font-semibold text-[#111827]">
                              <span>Intern</span>
                              <span className="text-center">{role.mode}</span>
                              <span className="text-right font-mono">{role.duration}</span>
                            </div>

                            <p className="mt-3 text-[16px] leading-[1.55] text-[#374151]">
                              {role.excerpt}
                            </p>

                            <div className="mt-3.5 flex flex-wrap gap-1.5">
                              {role.stack.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-[6px] bg-[#f3f4f6] px-2.5 py-1 text-[13px] font-medium text-[#374151]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[#f1f3f5] pt-3">
                            <span className="text-[13px] text-[#4b5563]">{role.dateLabel}</span>
                            <button
                              type="button"
                              disabled={alreadySaved}
                              onClick={() => saveDiscoverRole(role)}
                              className={`inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors ${
                                alreadySaved
                                  ? 'bg-[#d9f99d] text-[#14532d] cursor-default'
                                  : 'bg-[#111827] text-white hover:bg-[#1f2937] cursor-pointer'
                              }`}
                            >
                              <span>{alreadySaved ? '♥ Saved' : '♡ Save to board'}</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 2: Live Interactive Kanban Board */}
              {workspaceTab === 'board' && (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  {DEMO_STAGES.map((stage) => {
                    const items = boardCards.filter((c) => c.stage === stage);
                    return (
                      <div
                        key={stage}
                        className="flex min-h-[260px] flex-col gap-3 rounded-[12px] border border-[#e5e7eb] bg-[#eef0f4] p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[14px] font-semibold text-[#111827]">{stage}</span>
                          <span className="rounded-full border border-[#e5e7eb] bg-white px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#374151]">
                            {items.length}
                          </span>
                        </div>

                        <div className="flex-1 space-y-2.5">
                          {items.length === 0 ? (
                            <div className="flex min-h-[140px] items-center justify-center rounded-[10px] border border-dashed border-[#d1d5db] text-[13px] text-[#6b7280]">
                              No cards in {stage}
                            </div>
                          ) : (
                            items.map((item) => (
                              <div
                                key={item.id}
                                className="rounded-[10px] border border-[#e5e7eb] bg-white p-3.5 transition-all hover:border-[#111827]/30 hover:shadow-sm"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-[15px] font-semibold text-[#111827]">{item.company}</p>
                                  <button
                                    type="button"
                                    onClick={() => advanceCard(item.id)}
                                    className="shrink-0 rounded-[6px] bg-[#d9f99d] px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#14532d] hover:bg-[#bef264] transition-colors cursor-pointer"
                                  >
                                    Next →
                                  </button>
                                </div>
                                <p className="mt-1 text-[14px] text-[#374151]">{item.role}</p>
                                <p className="mt-2 font-mono text-[13px] text-[#4b5563]">{item.meta}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 3: Company Intel Preview */}
              {workspaceTab === 'intel' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="space-y-2 lg:col-span-4">
                    {DEMO_COMPANIES.map((comp) => {
                      const active = comp.name === selectedCompany;
                      return (
                        <button
                          key={comp.name}
                          type="button"
                          onClick={() => setSelectedCompany(comp.name)}
                          className={`w-full rounded-[12px] border p-4 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#111827] bg-[#f6f7f9]'
                              : 'border-[#e5e7eb] bg-white hover:border-[#9ca3af]'
                          }`}
                        >
                          <p className="text-[16px] font-semibold text-[#111827]">{comp.name}</p>
                          <p className="mt-0.5 text-[14px] text-[#4b5563]">{comp.hq}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f6f7f9] p-5 lg:col-span-8">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e7eb] pb-4">
                      <div>
                        <span className="inline-block rounded-full bg-[#d9f99d] px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#14532d]">
                          {activeCompanyData.stage}
                        </span>
                        <h3 className="mt-2 text-[22px] font-semibold text-[#111827]">
                          {activeCompanyData.name}
                        </h3>
                        <p className="mt-1 text-[16px] text-[#374151]">{activeCompanyData.focus}</p>
                      </div>
                      <span className="rounded-[8px] border border-[#d1d5db] bg-white px-3 py-1.5 font-mono text-[13px] font-medium text-[#111827]">
                        {activeCompanyData.size}
                      </span>
                    </div>

                    <div className="mt-4">
                      <p className="mb-3 text-[13px] font-medium text-[#4b5563]">Team contacts preview</p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {activeCompanyData.contacts.map((person) => (
                          <div
                            key={person.name}
                            className="rounded-[10px] border border-[#e5e7eb] bg-white p-3.5"
                          >
                            <p className="text-[16px] font-semibold text-[#111827]">{person.name}</p>
                            <p className="mt-0.5 font-mono text-[13px] text-[#4b5563]">{person.title}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Telemetry & Search Precision Bento */}
        <section id="telemetry" data-reveal="" className="ir-reveal border-t border-[#e5e7eb] bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="mb-10">
              <p className="text-[13px] font-medium text-[#4b5563]">Pipeline telemetry</p>
              <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#111827] sm:text-[34px]">
                Built to keep progress measurable. <span className="font-normal text-[#4b5563]">Every stage stays accountable.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-6 rounded-[16px] border border-[#e5e7eb] bg-[#f6f7f9] p-6 sm:p-7 lg:col-span-7">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[18px] font-semibold text-[#111827]">
                      Stage conversion breakdown
                    </h3>
                    <span className="rounded-full bg-[#d9f99d] px-3 py-0.5 font-mono text-[13px] font-medium text-[#14532d]">
                      Focus: {hoveredFunnel}
                    </span>
                  </div>
                  <p className="mt-2 text-[16px] leading-[1.55] text-[#374151]">
                    Move across stages from initial save to final offer while keeping interview notes and deadlines attached to each role.
                  </p>
                </div>

                <div className="space-y-3">
                  {FUNNEL_METRICS.map((row) => {
                    const active = row.stage === hoveredFunnel;
                    return (
                      <div
                        key={row.stage}
                        onMouseEnter={() => setHoveredFunnel(row.stage)}
                        className="grid cursor-default grid-cols-12 items-center gap-3"
                      >
                        <span
                          className={`col-span-3 sm:col-span-2 font-mono text-[13px] font-medium ${
                            active ? 'text-[#111827]' : 'text-[#4b5563]'
                          }`}
                        >
                          {row.stage}
                        </span>
                        <div className="col-span-7 sm:col-span-8 h-3.5 overflow-hidden rounded-full border border-[#e5e7eb] bg-white">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              active ? 'bg-[#111827]' : 'bg-[#cbd5e1]'
                            }`}
                            style={{ width: row.width }}
                          />
                        </div>
                        <span className="col-span-2 text-right font-mono text-[13px] font-semibold text-[#111827]">
                          {row.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:col-span-5">
                <div className="rounded-[16px] border border-[#e5e7eb] bg-[#f6f7f9] p-6">
                  <span className="text-[13px] font-medium text-[#4b5563]">Search precision</span>
                  <h3 className="mt-2 text-[18px] font-semibold text-[#111827]">
                    Student query expansion
                  </h3>
                  <p className="mt-2 text-[16px] leading-[1.55] text-[#374151]">
                    Searching shorthand like <code className="font-mono text-[#111827]">swe</code> matches software engineering and developer roles across India.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-[13px]">
                    <span className="rounded-[6px] border border-[#d1d5db] bg-white px-2.5 py-1 text-[#111827]">
                      swe
                    </span>
                    <span className="text-[#4b5563]">→</span>
                    <span className="rounded-[6px] bg-[#d9f99d] px-2.5 py-1 font-medium text-[#14532d]">
                      software / developer
                    </span>
                  </div>
                </div>

                <div className="rounded-[16px] border border-[#e5e7eb] bg-[#f6f7f9] p-6">
                  <span className="text-[13px] font-medium text-[#4b5563]">Structured briefs</span>
                  <h3 className="mt-2 text-[18px] font-semibold text-[#111827]">
                    Readable role breakdowns
                  </h3>
                  <p className="mt-2 text-[16px] leading-[1.55] text-[#374151]">
                    Long postings are organized into Quick Highlights, internship duration, joining dates, stack tags, and eligibility requirements.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three-Step Workflow */}
        <section id="workflow" data-reveal="" className="ir-reveal border-t border-[#e5e7eb] py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="mb-10">
              <p className="text-[13px] font-medium text-[#4b5563]">Workflow</p>
              <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#111827] sm:text-[34px]">
                Built around how students apply
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.index}
                  className="flex flex-col justify-between gap-4 rounded-[14px] border border-[#e5e7eb] bg-white p-6"
                >
                  <div>
                    <span className="inline-block rounded-full bg-[#d9f99d] px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#14532d]">
                      {step.index}
                    </span>
                    <h3 className="mt-4 text-[18px] font-semibold text-[#111827]">{step.title}</h3>
                    <p className="mt-2 text-[16px] leading-[1.6] text-[#374151]">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing Inverse Band */}
        <section data-reveal="" className="ir-reveal border-t border-[#e5e7eb] py-20">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="flex flex-col justify-between gap-6 rounded-[20px] bg-[#0f0f0f] p-8 text-white sm:p-11 md:flex-row md:items-center">
              <div>
                <h2 className="text-[26px] font-semibold tracking-tight text-white sm:text-[34px]">
                  Organize your internship pipeline today
                </h2>
                <p className="mt-2 max-w-[520px] text-[16px] text-[#d4d4d4]">
                  Create a free workspace to save Indian tech internships and track every interview round.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {!isLoading && isAuthenticated ? (
                  <Link
                    to="/discover"
                    className="inline-flex h-[44px] items-center justify-center rounded-[8px] bg-[#dafa9c] px-6 text-[15px] font-medium text-[#0f0f0f] transition-colors hover:bg-[#e6ffaf]"
                  >
                    Browse internships
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex h-[44px] items-center justify-center rounded-[8px] bg-[#dafa9c] px-6 text-[15px] font-medium text-[#0f0f0f] transition-colors hover:bg-[#e6ffaf]"
                    >
                      Create account
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex h-[44px] items-center justify-center rounded-[8px] border border-white/25 px-6 text-[15px] font-medium text-white transition-colors hover:bg-white/[0.1]"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e5e7eb] bg-white py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-3 px-6 text-[14px] text-[#4b5563] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <img
              src="/launchpad-logo.jpg"
              alt="Launchpad logo"
              className="h-7 w-7 rounded-[7px] object-cover border border-[#e5e7eb]"
            />
            <span className="font-semibold text-[#111827]">Launchpad</span>
            <span>·</span>
            <span>Internship discovery and pipeline workspace</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-[#111827] transition-colors">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-[#111827] transition-colors">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
