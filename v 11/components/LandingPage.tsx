import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown, ArrowRight, AudioLines, BookOpen, Bot, CalendarDays, Check,
  ChevronDown, CircleHelp, FileText, Globe, Inbox, Layers3, Menu, MessageCircle,
  MessagesSquare, PanelTop, Send, Sparkles, UsersRound, Workflow, X,
} from 'lucide-react';
import { User } from '../types';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { InstagramIcon } from './icons/InstagramIcon';
import { FacebookIcon } from './icons/FacebookIcon';
import { TelegramIcon } from './icons/TelegramIcon';

interface LandingPageProps {
  onNavigateToAuth: () => void;
  onLoginAs: (user: User) => void;
}

const services = [
  { icon: Bot, title: 'AI agent builder', description: 'Create an assistant, shape its personality, and configure how it responds.', color: 'bg-blue-100 text-blue-700' },
  { icon: BookOpen, title: 'Knowledge & training', description: 'Give your agent the information it needs to answer customer questions.', color: 'bg-violet-100 text-violet-700' },
  { icon: Inbox, title: 'One shared inbox', description: 'Bring customer conversations together and pick up where your agent left off.', color: 'bg-cyan-100 text-cyan-700' },
  { icon: AudioLines, title: 'Voice experiences', description: 'Explore voice agents and calling tools for more natural conversations.', color: 'bg-pink-100 text-pink-700' },
  { icon: UsersRound, title: 'Contacts & pipeline', description: 'Keep customer details and sales follow-ups organized in your workspace.', color: 'bg-emerald-100 text-emerald-700' },
  { icon: CalendarDays, title: 'Calendar & bookings', description: 'See appointments, schedule entries, and keep your team on the same page.', color: 'bg-amber-100 text-amber-700' },
  { icon: Workflow, title: 'Automation flows', description: 'Build workflows that help your team move from conversation to action.', color: 'bg-indigo-100 text-indigo-700' },
  { icon: FileText, title: 'Forms & lead capture', description: 'Collect the details your team needs to follow up with new leads.', color: 'bg-rose-100 text-rose-700' },
  { icon: PanelTop, title: 'Brand your experience', description: 'Customize your workspace branding and customer-facing appearance.', color: 'bg-orange-100 text-orange-700' },
];

const channels = [
  { label: 'Website', Icon: Globe, color: 'text-blue-600 bg-blue-50' },
  { label: 'WhatsApp', Icon: WhatsAppIcon, color: 'text-green-600 bg-green-50' },
  { label: 'Instagram', Icon: InstagramIcon, color: 'text-pink-600 bg-pink-50' },
  { label: 'Messenger', Icon: FacebookIcon, color: 'text-blue-600 bg-blue-50' },
  { label: 'Telegram', Icon: TelegramIcon, color: 'text-sky-600 bg-sky-50' },
];

const questions = [
  { question: 'What can I build with CoReply?', answer: 'You can configure an AI agent, organize conversations in an inbox, manage contacts, and explore tools for workflows, forms, bookings, and voice.' },
  { question: 'Can I connect my existing social accounts?', answer: 'CoReply offers channel integrations for supported business accounts. Setup and approval requirements depend on the provider; some channels require credentials or business verification.' },
  { question: 'Can a person join a conversation?', answer: 'Your team can review conversations and reply from the inbox. Configure your agent and channels to suit your workflow.' },
  { question: 'Can I use CoReply on my phone?', answer: 'Yes. CoReply is designed for mobile browsers and can be installed as a home-screen web app on supported devices.' },
];

const Reveal: React.FC<{ children: React.ReactNode; className?: string; delay?: number }> = ({ children, className = '', delay = 0 }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, delay }}
    >
      {children}
    </motion.div>
  );
};

const ProductIllustration: React.FC = () => (
  <div className="relative mx-auto w-full max-w-[600px]" aria-label="Illustration of a customer conversation in CoReply">
    <div className="absolute -left-4 top-12 h-44 w-44 rounded-full bg-cyan-300/50 blur-3xl" />
    <div className="absolute -right-4 bottom-5 h-52 w-52 rounded-full bg-violet-300/60 blur-3xl" />
    <div className="relative overflow-hidden rounded-[26px] border border-blue-100 bg-white shadow-[0_30px_90px_-35px_rgba(37,99,235,0.5)]">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white"><Sparkles size={16} /></span>
          <span className="text-sm font-bold text-slate-900">CoReply workspace</span>
        </div>
        <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-semibold text-blue-600">Example preview</span>
      </div>
      <div className="flex min-h-[310px]">
        <div className="hidden w-40 shrink-0 border-r border-slate-100 bg-slate-50/80 p-4 sm:block">
          <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400">Workspace</p>
          {[{ Icon: Bot, label: 'Agents' }, { Icon: Inbox, label: 'Inbox' }, { Icon: UsersRound, label: 'Contacts' }, { Icon: CalendarDays, label: 'Calendar' }].map(({ Icon, label }) => (
            <div key={label} className={`mb-2 flex items-center gap-2 rounded-lg px-2 py-2 text-xs ${label === 'Inbox' ? 'bg-blue-100 font-semibold text-blue-700' : 'text-slate-500'}`}>
              <Icon size={15} />{label}
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-600"><MessageCircle size={19} /></span>
            <div><p className="text-sm font-bold text-slate-800">Customer conversation</p><p className="text-xs text-slate-400">Your team and AI, together</p></div>
          </div>
          <div className="flex flex-col gap-3 text-xs leading-relaxed sm:text-sm">
            <div className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-blue-600 px-4 py-3 text-white">Hi! Can I book an appointment?</div>
            <div className="max-w-[88%] self-start rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-slate-700">Of course! I can help you find a convenient time.</div>
            <div className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-blue-600 px-4 py-3 text-white">Tomorrow afternoon would be great.</div>
          </div>
          <div className="mt-auto flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-400">
            Write a reply <Send size={15} className="text-blue-500" />
          </div>
        </div>
      </div>
    </div>
    <div className="absolute -bottom-5 left-2 flex items-center gap-2 rounded-2xl border border-white bg-white px-4 py-3 shadow-xl sm:-left-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600"><Check size={18} /></span>
      <span className="text-xs font-semibold text-slate-700">Ready for your team</span>
    </div>
  </div>
);

const LandingPage: React.FC<LandingPageProps> = ({ onNavigateToAuth }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [installMessage, setInstallMessage] = useState('');
  const { isPromptAvailable, promptInstall, isInstalled } = useInstallPrompt();
  const reduced = useReducedMotion();

  const install = async () => {
    if (isInstalled) {
      setInstallMessage('CoReply is already installed on this device.');
    } else if (isPromptAvailable) {
      await promptInstall();
    } else {
      setInstallMessage('Use your browser menu to install CoReply or add it to your home screen.');
    }
  };

  return (
    <div className="h-full min-h-0 w-full overflow-x-hidden overflow-y-auto bg-[#f8faff] text-slate-900">
      <header className="relative z-30 border-b border-blue-100/70 bg-white/90">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8" aria-label="Main navigation">
          <a href="#top" className="flex shrink-0 items-center gap-2.5 font-bold text-slate-900">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-lg text-white">C</span>
            <span className="text-xl tracking-tight">CoReply<span className="text-blue-600">.</span></span>
          </a>
          <div className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#services" className="hover:text-blue-600">What we do</a>
            <a href="#channels" className="hover:text-blue-600">Channels</a>
            <a href="#how-it-works" className="hover:text-blue-600">How it works</a>
            <a href="#faq" className="hover:text-blue-600">FAQ</a>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onNavigateToAuth} className="hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-blue-50 sm:block">Sign in</button>
            <button type="button" onClick={onNavigateToAuth} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 sm:px-5">Get started</button>
            <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} className="rounded-xl p-2 text-slate-700 hover:bg-blue-50 md:hidden">
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </nav>
        {menuOpen && (
          <div className="grid gap-1 border-t border-blue-100 bg-white px-5 py-3 text-sm font-semibold text-slate-700 md:hidden">
            {[['#services', 'What we do'], ['#channels', 'Channels'], ['#how-it-works', 'How it works'], ['#faq', 'FAQ']].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-3 hover:bg-blue-50">{label}</a>
            ))}
            <button type="button" onClick={onNavigateToAuth} className="rounded-lg px-3 py-3 text-left hover:bg-blue-50">Sign in</button>
          </div>
        )}
      </header>

      <main id="top">
        <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50 to-violet-100">
          <div className="pointer-events-none absolute -left-24 top-20 h-72 w-72 rounded-full bg-cyan-200/50 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 top-0 h-96 w-96 rounded-full bg-violet-200/50 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-2 lg:gap-16 lg:pb-32 lg:pt-28">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-4 py-2 text-xs font-bold text-blue-700"><Sparkles size={14} /> AI + your team, in one place</span>
              <h1 className="mt-6 text-5xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl xl:text-7xl">Make every conversation <span className="text-blue-600">count.</span></h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">Build AI agents, connect your channels, and give your team one place to manage conversations and follow-ups.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button type="button" onClick={onNavigateToAuth} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700">Build your agent <ArrowRight size={17} /></button>
                <a href="#services" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-blue-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-400">Explore CoReply <ArrowDown size={16} /></a>
              </div>
              <p className="mt-5 text-xs font-medium text-slate-500">Built for teams that want more meaningful conversations.</p>
            </Reveal>
            <motion.div initial={reduced ? false : { opacity: 0, y: 30 }} animate={reduced ? undefined : { opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 }}>
              <ProductIllustration />
            </motion.div>
          </div>
        </section>

        <section id="channels" className="scroll-mt-6 border-y border-blue-100 bg-white px-5 py-12 sm:px-8">
          <Reveal className="mx-auto max-w-6xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Meet customers where they are</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">More channels. One workspace.</h2>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {channels.map(({ label, Icon, color }) => (
                <div key={label} className="flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
                  <span className="text-sm font-semibold text-slate-700">{label}</span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">Channel availability, setup, and approvals depend on the provider.</p>
          </Reveal>
        </section>

        <section id="services" className="scroll-mt-6 px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-7xl">
            <Reveal className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Your workspace, connected</p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">Everything your conversations need.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">From the first hello to the next follow-up, explore the tools inside CoReply.</p>
            </Reveal>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {services.map(({ icon: Icon, title, description, color }, index) => (
                <Reveal key={title} delay={(index % 3) * 0.06}>
                  <article className="group h-full rounded-3xl border border-blue-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/5">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}><Icon size={22} /></span>
                    <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="overflow-hidden bg-[#101c42] px-5 py-20 text-white sm:px-8 sm:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-cyan-200"><MessagesSquare size={15} /> The shared inbox</span>
              <h2 className="mt-6 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">A better way to keep the conversation going.</h2>
              <p className="mt-5 max-w-xl text-base leading-7 text-blue-100/80">See customer messages, review context, and give your team a place to respond. AI and people can work side by side.</p>
              <ul className="mt-7 space-y-4 text-sm text-blue-50">
                {['Keep conversations organized', 'See customer information alongside chats', 'Bring your team into the conversation'].map(item => (
                  <li key={item} className="flex items-center gap-3"><span className="rounded-full bg-cyan-400/20 p-1 text-cyan-300"><Check size={14} /></span>{item}</li>
                ))}
              </ul>
            </Reveal>
            <Reveal><ProductIllustration /></Reveal>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-6 bg-white px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-7xl">
            <Reveal className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Get started</p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">From idea to conversation.</h2>
            </Reveal>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {[
                { n: '01', title: 'Create your agent', body: 'Set up an assistant and give it a personality that fits your business.', icon: Bot, color: 'bg-blue-50 text-blue-600' },
                { n: '02', title: 'Add your knowledge', body: 'Configure the information and behavior your agent should use.', icon: BookOpen, color: 'bg-violet-50 text-violet-600' },
                { n: '03', title: 'Connect & collaborate', body: 'Set up a supported channel and manage conversations with your team.', icon: Layers3, color: 'bg-cyan-50 text-cyan-600' },
              ].map(({ n, title, body, icon: Icon, color }, index) => (
                <Reveal key={n} delay={index * 0.1}>
                  <div className="h-full rounded-3xl border border-slate-100 bg-[#f8faff] p-7">
                    <div className="flex items-center justify-between"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}><Icon size={22} /></span><span className="text-3xl font-bold text-blue-100">{n}</span></div>
                    <h3 className="mt-6 text-xl font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-6 bg-[#f1f5ff] px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.3fr]">
            <Reveal>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600"><CircleHelp size={23} /></span>
              <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Good questions.<br />Clear answers.</h2>
              <p className="mt-4 text-sm leading-6 text-slate-600">A little more about getting started with CoReply.</p>
            </Reveal>
            <div className="space-y-3">
              {questions.map(({ question, answer }) => (
                <details key={question} className="group rounded-2xl border border-blue-100 bg-white p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900">{question}<ChevronDown size={18} className="shrink-0 text-blue-500 transition-transform group-open:rotate-180" /></summary>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-20 sm:px-8">
          <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-gradient-to-br from-blue-700 via-blue-600 to-violet-600 px-6 py-14 text-center text-white sm:px-12 sm:py-20">
            <Sparkles className="mx-auto text-cyan-200" size={28} />
            <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">Ready to make a better first reply?</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">Bring your team, tools, and customer conversations together in CoReply.</p>
            <button type="button" onClick={onNavigateToAuth} className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-blue-700 shadow-lg transition hover:bg-blue-50">Get started <ArrowRight size={17} /></button>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-slate-100 bg-white px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div><p className="text-lg font-bold">CoReply<span className="text-blue-600">.</span></p><p className="mt-1 text-xs text-slate-500">Better conversations, together.</p></div>
          <div className="flex flex-wrap gap-5 text-sm text-slate-500">
            <a href="/privacy.html" className="hover:text-blue-600">Privacy</a><a href="/terms.html" className="hover:text-blue-600">Terms</a>
            <a href="https://github.com/Ghalibbaig/Coreply#readme" target="_blank" rel="noreferrer" className="hover:text-blue-600">Docs</a>
            <a href="https://github.com/Ghalibbaig/Coreply/issues" target="_blank" rel="noreferrer" className="hover:text-blue-600">Support</a>
            <button type="button" onClick={() => void install()} className="hover:text-blue-600">Install app</button>
          </div>
        </div>
        {installMessage && <p role="status" className="mx-auto mt-4 max-w-7xl text-xs text-blue-700">{installMessage}</p>}
        <p className="mx-auto mt-6 max-w-7xl text-xs text-slate-400">© {new Date().getFullYear()} CoReply. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default LandingPage;
