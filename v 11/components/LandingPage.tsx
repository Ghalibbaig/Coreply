import React, { useState, useEffect, useRef } from "react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { User } from "../types";
import { useInstallPrompt } from "../hooks/useInstallPrompt";

interface LandingPageProps {
  onNavigateToAuth: () => void;
  onLoginAs: (user: User) => void;
}

const FEATURES = [
  { icon: "Brain", title: "Multi-LLM BYOK", desc: "OpenAI, Gemini, Claude, Groq — plug in your own keys and own your AI costs.", accent: "#3B82F6" },
  { icon: "Chat", title: "Omnichannel Inbox", desc: "WhatsApp, Instagram, Facebook, SMS, Web — one unified conversation feed.", accent: "#10B981" },
  { icon: "Mic", title: "Voice AI Agents", desc: "Real-time voice conversations with Gemini Live Audio. Sounds genuinely human.", accent: "#EC4899" },
  { icon: "Chart", title: "CRM & Pipeline", desc: "Built-in contacts, deals pipeline, tasks, and calendar — zero extra tools.", accent: "#F59E0B" },
  { icon: "Bolt", title: "Automation Flows", desc: "Visual trigger-based workflows with conditional branches and custom actions.", accent: "#8B5CF6" },
  { icon: "Lock", title: "Enterprise Security", desc: "AES-256 encrypted keys, row-level security, team roles, and SSO-ready.", accent: "#EF4444" },
];

const FEATURE_ICONS: Record<string, React.ReactNode> = {
  Brain: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" /></svg>,
  Chat: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" /></svg>,
  Mic: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" /></svg>,
  Chart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg>,
  Bolt: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" /></svg>,
  Lock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>,
};

const STATS = [
  { value: "6+", label: "LLM Providers" },
  { value: "5+", label: "Channels" },
  { value: "99.9%", label: "Uptime" },
  { value: "<200ms", label: "Response" },
];

const TESTIMONIALS = [
  { name: "Sarah Chen", role: "Head of Customer Success", company: "TechFlow", text: "CoReply cut our response time by 80%. The multi-channel inbox is a game changer for the whole team." },
  { name: "Marcus Williams", role: "Founder & CEO", company: "GrowthLab", text: "We replaced 3 tools with CoReply. The BYOK model means we control our AI costs and own our data." },
  { name: "Aisha Patel", role: "Operations Manager", company: "ScaleUp", text: "The voice AI handles 60% of our inbound calls now. Our team focuses only on complex, high-value issues." },
];

const CHANNELS = [
  { id: "web", name: "Website", color: "#3B82F6", sample: "Hey! I can help you choose the right plan in under 2 minutes." },
  { id: "whatsapp", name: "WhatsApp", color: "#10B981", sample: "Hi! Your order is confirmed. Want live delivery updates here?" },
  { id: "instagram", name: "Instagram", color: "#EC4899", sample: "Love this? I will send the size guide and checkout link right now!" },
  { id: "facebook", name: "Messenger", color: "#3B82F6", sample: "Thanks for reaching out! I can check pricing and availability now." },
  { id: "voice", name: "Voice Agent", color: "#8B5CF6", sample: "Hello, I am your AI assistant. How can I help you today?" },
];

const STEPS = [
  { n: "01", title: "Create Your Agent", desc: "Pick a template or start blank. Set personality, knowledge, and tone in minutes.", color: "#3B82F6" },
  { n: "02", title: "Connect Channels", desc: "Link WhatsApp, Instagram, Facebook or embed on your site with one click.", color: "#10B981" },
  { n: "03", title: "Deploy & Monitor", desc: "Go live instantly. Watch conversations, train from feedback, iterate fast.", color: "#8B5CF6" },
];

const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({ children, delay = 0, className = "" }) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 32 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 32 }}
      transition={{ duration: 0.6, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

const DashboardMockup: React.FC = () => (
  <div className="relative w-full rounded-2xl overflow-hidden bg-[#080c14] border border-white/10 shadow-2xl">
    <div className="bg-[#0d1117] px-4 py-2.5 flex items-center gap-2 border-b border-white/5">
      <div className="flex gap-1.5">
        <div className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
        <div className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
      </div>
      <div className="flex-1 bg-white/5 rounded-md px-3 py-1 text-[10px] text-gray-500 ml-2">app.coreply.ai/dashboard</div>
    </div>
    <div className="flex min-h-[280px]">
      <div className="w-14 bg-[#050810] border-r border-white/5 p-2 flex flex-col gap-2 pt-4">
        <div className="w-full aspect-square rounded-xl bg-blue-500/30 ring-1 ring-blue-500/40" />
        <div className="w-full aspect-square rounded-xl bg-white/5" />
        <div className="w-full aspect-square rounded-xl bg-white/5" />
        <div className="w-full aspect-square rounded-xl bg-white/5" />
      </div>
      <div className="flex-1 p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="h-3 w-28 bg-white/15 rounded mb-1.5" />
            <div className="h-2 w-16 bg-white/5 rounded" />
          </div>
          <div className="h-7 w-20 bg-blue-500/30 rounded-lg border border-blue-500/30" />
        </div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { bg: "bg-blue-500/20", ring: "ring-blue-500/20", val: "2.4K", label: "Messages" },
            { bg: "bg-emerald-500/20", ring: "ring-emerald-500/20", val: "98%", label: "Resolution" },
            { bg: "bg-violet-500/20", ring: "ring-violet-500/20", val: "142ms", label: "Avg Reply" },
          ].map((s, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.1 }}
              className={"ring-1 rounded-xl p-3 " + s.bg + " " + s.ring}>
              <div className="text-xs font-bold text-white mb-0.5">{s.val}</div>
              <div className="text-[9px] text-white/50">{s.label}</div>
            </motion.div>
          ))}
        </div>
        <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 space-y-2">
          {[
            { role: "user", text: "What is my account balance?", delay: 0.7 },
            { role: "ai", text: "Your balance is $2,340.00", delay: 0.9 },
            { role: "user", text: "Thanks! Schedule a callback.", delay: 1.1 },
          ].map((msg, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: msg.role === "user" ? 10 : -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: msg.delay }}
              className={"flex gap-2 " + (msg.role === "user" ? "justify-end" : "justify-start")}>
              {msg.role === "ai" && (
                <div className="w-5 h-5 rounded-full bg-blue-500/50 flex items-center justify-center text-[7px] font-bold text-white shrink-0">AI</div>
              )}
              <div className={"text-[9px] px-2.5 py-1.5 rounded-xl max-w-[70%] text-white/80 " + (msg.role === "user" ? "bg-blue-600/40" : "bg-white/5")}>
                {msg.text}
              </div>
            </motion.div>
          ))}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} className="flex gap-1 px-2">
            {[0, 0.2, 0.4].map((d, i) => (
              <motion.div key={i} animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d }}
                className="w-1.5 h-1.5 rounded-full bg-blue-400/60" />
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  </div>
);

const LandingPage: React.FC<LandingPageProps> = ({ onNavigateToAuth }) => {
  const [activeTestimonial, setActiveTestimonial] = useState(0);
  const [activeChannel, setActiveChannel] = useState(CHANNELS[0].id);
  const [installMessage, setInstallMessage] = useState("");
  const { isPromptAvailable, promptInstall } = useInstallPrompt();

  useEffect(() => {
    const id = setInterval(() => setActiveTestimonial((p) => (p + 1) % TESTIMONIALS.length), 5000);
    return () => clearInterval(id);
  }, []);

  const ch = CHANNELS.find((c) => c.id === activeChannel) || CHANNELS[0];

  const handleDownloadOption = async (target: "mobile" | "desktop") => {
    if (isPromptAvailable) {
      await promptInstall();
      return;
    }

    if (target === "mobile") {
      setInstallMessage("Mobile install: open your browser menu and choose 'Add to Home Screen'.");
      return;
    }

    setInstallMessage("Desktop install: use your browser install icon in the address bar to install the app.");
  };

  return (
    <div className="w-full min-h-screen overflow-y-auto overflow-x-hidden bg-[#060912] text-white relative" style={{ minHeight: "100dvh" }}>

      {/* Ambient orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.6, 0.4] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="absolute rounded-full blur-[100px] w-[700px] h-[700px] bg-blue-600/20 top-[-200px] left-[-150px]" />
        <motion.div animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          className="absolute rounded-full blur-[100px] w-[500px] h-[500px] bg-cyan-500/15 top-[30%] right-[-100px]" />
        <motion.div animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute rounded-full blur-[100px] w-[400px] h-[400px] bg-violet-600/15 bottom-[10%] left-[20%]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:60px_60px]" />
      </div>

      {/* Nav */}
      <motion.nav initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5 }}
        className="relative z-20 flex items-center justify-between px-6 sm:px-12 py-4 border-b border-white/[0.05] backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-500 flex items-center justify-center shadow-lg shadow-blue-500/40">
            <span className="font-bold text-lg text-white leading-none">C</span>
          </div>
          <span className="font-bold text-white text-lg hidden sm:block tracking-tight">CoReply</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onNavigateToAuth} className="text-sm font-medium text-gray-400 hover:text-white transition-colors px-4 py-2 rounded-xl hover:bg-white/5">
            Sign In
          </button>
          <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} onClick={onNavigateToAuth}
            className="text-sm font-semibold bg-blue-500 hover:bg-blue-400 text-white px-5 py-2.5 rounded-xl shadow-lg shadow-blue-500/30 transition-colors">
            Get Started
          </motion.button>
        </div>
      </motion.nav>

      {/* Hero */}
      <section className="relative z-10 flex flex-col items-center text-center pt-20 sm:pt-32 pb-16 sm:pb-24 px-6">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-full px-4 py-1.5 mb-8 backdrop-blur-sm">
          <motion.span animate={{ scale: [1, 1.4, 1] }} transition={{ repeat: Infinity, duration: 2 }}
            className="w-2 h-2 bg-emerald-400 rounded-full inline-block" />
          <span className="text-xs font-semibold text-blue-200">New: Multi-LLM Voice Agents with Gemini Live</span>
        </motion.div>

        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
          className="text-5xl sm:text-7xl md:text-8xl font-extrabold tracking-tight leading-[1.05] max-w-5xl mb-6">
          AI Agents That
          <br />
          <span className="text-blue-400">Actually Work</span>
        </motion.h1>

        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
          className="text-base sm:text-xl text-gray-400 max-w-2xl mb-10 leading-relaxed">
          Build, deploy, and manage AI voice and chat agents across WhatsApp, Instagram, Facebook, and more with your own LLM keys.
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center gap-3 mb-16 w-full max-w-md">
          <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} onClick={onNavigateToAuth}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-400 text-white font-bold px-8 py-4 rounded-2xl shadow-xl shadow-blue-500/30 transition-colors text-base">
            Start Building Free
            <motion.span animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.5 }}>
              {">"}
            </motion.span>
          </motion.button>
          <button onClick={onNavigateToAuth}
            className="w-full sm:w-auto bg-white/[0.06] hover:bg-white/[0.1] text-white font-semibold px-8 py-4 rounded-2xl transition-all backdrop-blur-xl border border-white/10 hover:border-white/20 text-base">
            See a Demo
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.35 }}
          className="w-full max-w-3xl mb-14"
        >
          <div className="rounded-3xl border border-white/10 bg-white/[0.05] backdrop-blur-xl p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-base sm:text-lg font-bold text-white">Download CoReply App</h3>
              <span className="text-[10px] uppercase tracking-[0.2em] text-blue-200 bg-blue-500/15 border border-blue-500/20 rounded-full px-3 py-1">
                Mobile and Desktop
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => handleDownloadOption("mobile")}
                className="text-left rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition-colors p-4"
              >
                <p className="text-sm font-bold text-white">Download Mobile App</p>
                <p className="text-xs text-gray-400 mt-1">Install on Android or iPhone as a home-screen app.</p>
              </button>

              <button
                onClick={() => handleDownloadOption("desktop")}
                className="text-left rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition-colors p-4"
              >
                <p className="text-sm font-bold text-white">Download Desktop App</p>
                <p className="text-xs text-gray-400 mt-1">Install on Windows or Mac for app-like desktop usage.</p>
              </button>
            </div>

            {installMessage && (
              <p className="mt-3 text-xs text-cyan-300">{installMessage}</p>
            )}
          </div>
        </motion.div>

        {/* Dashboard mockup */}
        <motion.div initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.4, type: "spring" }} className="w-full max-w-5xl px-2 sm:px-0">
          <div className="relative">
            <div className="absolute inset-0 bg-blue-500/10 blur-3xl rounded-3xl scale-95" />
            <div className="relative bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl">
              <DashboardMockup />
              <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.2 }}
                className="absolute -left-4 top-20 hidden sm:flex items-center gap-2.5 bg-white/[0.08] backdrop-blur-lg border border-white/15 rounded-2xl px-3 py-2.5 shadow-xl">
                <div className="w-7 h-7 rounded-full bg-emerald-500/30 flex items-center justify-center text-xs font-bold text-emerald-300">+</div>
                <div>
                  <div className="text-[10px] font-semibold text-white">New conversation</div>
                  <div className="text-[9px] text-gray-400">WhatsApp - just now</div>
                </div>
              </motion.div>
              <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.5 }}
                className="absolute -right-4 bottom-20 hidden sm:flex items-center gap-2.5 bg-white/[0.08] backdrop-blur-lg border border-white/15 rounded-2xl px-3 py-2.5 shadow-xl">
                <div className="w-7 h-7 rounded-full bg-blue-500/30 flex items-center justify-center text-xs font-bold text-blue-300">!</div>
                <div>
                  <div className="text-[10px] font-semibold text-white">Automation triggered</div>
                  <div className="text-[9px] text-gray-400">Lead scored - 94 pts</div>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <Reveal delay={0.2} className="grid grid-cols-2 sm:grid-cols-4 gap-8 sm:gap-12 w-full max-w-3xl border-t border-white/[0.06] pt-12 mt-16">
          {STATS.map((stat, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ delay: i * 0.1 }} className="text-center">
              <div className="text-3xl sm:text-4xl font-extrabold text-white mb-1">{stat.value}</div>
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{stat.label}</div>
            </motion.div>
          ))}
        </Reveal>
      </section>

      {/* Features Grid */}
      <section className="relative z-10 px-6 sm:px-12 py-20 sm:py-28 max-w-7xl mx-auto">
        <Reveal className="text-center mb-14">
          <div className="inline-block text-xs font-bold text-blue-400 uppercase tracking-widest bg-blue-500/10 border border-blue-500/20 rounded-full px-4 py-1.5 mb-4">Features</div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white mb-4 leading-tight">Everything to scale AI support</h2>
          <p className="text-gray-400 max-w-xl mx-auto text-lg">One platform. Every channel. Complete control.</p>
        </Reveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f, i) => (
            <Reveal key={i} delay={i * 0.07}>
              <motion.div whileHover={{ y: -6 }}
                className="group relative bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.07] hover:border-white/15 rounded-3xl p-7 transition-colors cursor-default h-full overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 rounded-bl-full opacity-10 group-hover:opacity-20 transition-opacity"
                  style={{ background: f.accent }} />
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5"
                  style={{ background: f.accent + "22", border: "1px solid " + f.accent + "33", color: f.accent }}>
                  {FEATURE_ICONS[f.icon]}
                </div>
                <h3 className="text-base font-bold text-white mb-2 group-hover:text-blue-300 transition-colors">{f.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Channel Showcase */}
      <section className="relative z-10 px-6 sm:px-12 py-20 sm:py-28 max-w-7xl mx-auto">
        <Reveal className="text-center mb-14">
          <div className="inline-block text-xs font-bold text-cyan-400 uppercase tracking-widest bg-cyan-500/10 border border-cyan-500/20 rounded-full px-4 py-1.5 mb-4">Channels</div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white mb-4 leading-tight">One agent, every platform</h2>
          <p className="text-gray-400 max-w-2xl mx-auto text-lg">Tap a channel to preview how your AI adapts its tone and format per platform.</p>
        </Reveal>
        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6 items-start">
          <div className="bg-white/[0.04] border border-white/[0.07] rounded-2xl p-3 space-y-1.5 backdrop-blur-md">
            {CHANNELS.map((c) => {
              const isActive = c.id === activeChannel;
              return (
                <motion.button key={c.id} onClick={() => setActiveChannel(c.id)} whileTap={{ scale: 0.97 }}
                  className={"w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all " + (isActive ? "bg-white/10 text-white" : "text-gray-400 hover:text-white hover:bg-white/5")}>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0 inline-block" style={{ background: c.color, opacity: isActive ? 1 : 0.5 }} />
                  {c.name}
                  {isActive && (
                    <motion.span layoutId="channelBar" className="ml-auto w-1 h-4 rounded-full inline-block" style={{ background: c.color }} />
                  )}
                </motion.button>
              );
            })}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={activeChannel} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }} className="bg-white/[0.04] border border-white/[0.07] rounded-2xl overflow-hidden backdrop-blur-md">
              <div className="border-b border-white/5 px-5 py-4 flex items-center gap-3" style={{ background: ch.color + "12" }}>
                <span className="w-3 h-3 rounded-full inline-block" style={{ background: ch.color, boxShadow: "0 0 10px " + ch.color }} />
                <span className="font-bold text-white text-sm">{ch.name} Chat</span>
                <div className="ml-auto flex items-center gap-1.5 text-xs text-green-400 font-medium">
                  <motion.span animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 2 }}
                    className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block" />
                  Online
                </div>
              </div>
              <div className="p-5 sm:p-6 space-y-3 min-h-[220px]">
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                    style={{ background: ch.color + "60" }}>AI</div>
                  <div className="bg-white/[0.07] rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-gray-200 max-w-[80%] border border-white/5">
                    {ch.sample}
                  </div>
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="flex justify-end">
                  <div className="px-4 py-3 text-sm text-white rounded-2xl rounded-tr-sm max-w-[80%]"
                    style={{ background: ch.color + "55", border: "1px solid " + ch.color + "33" }}>
                    Perfect, please continue.
                  </div>
                </motion.div>
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                    style={{ background: ch.color + "40" }}>AI</div>
                  <div className="bg-white/[0.05] rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1 border border-white/5">
                    {[0, 0.2, 0.4].map((d, i) => (
                      <motion.span key={i} animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d }}
                        className="w-2 h-2 rounded-full bg-white/30 inline-block" />
                    ))}
                  </div>
                </motion.div>
              </div>
              <div className="border-t border-white/5 px-4 py-3 flex gap-2">
                <div className="flex-1 bg-white/5 rounded-xl px-3 py-2 text-xs text-gray-500">Type a message...</div>
                <motion.button whileTap={{ scale: 0.9 }} className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: ch.color }}>
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </motion.button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 px-6 sm:px-12 py-20 sm:py-28 max-w-5xl mx-auto">
        <Reveal className="text-center mb-14">
          <div className="inline-block text-xs font-bold text-violet-400 uppercase tracking-widest bg-violet-500/10 border border-violet-500/20 rounded-full px-4 py-1.5 mb-4">How It Works</div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white mb-4 leading-tight">Live in 3 steps</h2>
          <p className="text-gray-400 max-w-xl mx-auto text-lg">From zero to deployed AI agent in under 10 minutes.</p>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step, i) => (
            <Reveal key={i} delay={i * 0.12}>
              <motion.div whileHover={{ y: -6 }}
                className="relative bg-white/[0.04] border border-white/[0.07] rounded-3xl p-8 text-center group hover:border-white/15 transition-colors">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-black text-white mx-auto mb-5 shadow-lg"
                  style={{ background: step.color + "33", border: "1px solid " + step.color + "44" }}>
                  {step.n}
                </div>
                <h3 className="text-base font-bold text-white mb-2 group-hover:text-blue-300 transition-colors">{step.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{step.desc}</p>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Live activity ticker */}
      <Reveal className="relative z-10 px-6 sm:px-12 py-8 max-w-7xl mx-auto">
        <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl px-5 py-4 flex items-center gap-4 overflow-hidden">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-widest shrink-0">Live</div>
          <div className="flex items-center gap-1.5 shrink-0">
            <motion.span animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}
              className="w-2 h-2 bg-green-400 rounded-full inline-block" />
            <span className="text-xs text-green-400 font-semibold">Active</span>
          </div>
          <div className="flex gap-6 overflow-hidden flex-1">
            {[
              { text: "New agent deployed - E-commerce Assistant", time: "2s ago" },
              { text: "WhatsApp conversation resolved automatically", time: "12s ago" },
              { text: "Lead scored 96 pts - routed to sales", time: "31s ago" },
              { text: "Voice call completed - 98% satisfaction", time: "1m ago" },
            ].map((item, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}
                className="flex items-center gap-2 whitespace-nowrap text-xs text-gray-400">
                <span>{item.text}</span>
                <span className="text-gray-600">{item.time}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </Reveal>

      {/* Testimonials */}
      <section className="relative z-10 px-6 sm:px-12 py-20 sm:py-28 max-w-4xl mx-auto">
        <Reveal className="text-center mb-12">
          <div className="inline-block text-xs font-bold text-emerald-400 uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/20 rounded-full px-4 py-1.5 mb-4">Testimonials</div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white mb-4 leading-tight">Trusted by fast teams</h2>
        </Reveal>
        <div className="relative bg-white/[0.04] backdrop-blur-md border border-white/[0.07] rounded-3xl p-8 sm:p-12 min-h-[200px] overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-blue-500/30 rounded-t-3xl" />
          <AnimatePresence mode="wait">
            {TESTIMONIALS.map((t, i) => i === activeTestimonial && (
              <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.4 }}>
                <div className="flex gap-1 mb-5">
                  {[0, 1, 2, 3, 4].map((s) => (
                    <span key={s} className="text-amber-400 text-lg">*</span>
                  ))}
                </div>
                <p className="text-lg sm:text-xl text-gray-200 mb-8 leading-relaxed">&ldquo;{t.text}&rdquo;</p>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-500/20 border border-blue-500/30 rounded-full flex items-center justify-center text-blue-200 font-bold text-lg">
                    {t.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-white text-sm">{t.name}</div>
                    <div className="text-xs text-gray-400">{t.role}, {t.company}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div className="flex gap-2 mt-8">
            {TESTIMONIALS.map((_, i) => (
              <motion.button key={i} onClick={() => setActiveTestimonial(i)}
                animate={{ width: i === activeTestimonial ? 28 : 8, backgroundColor: i === activeTestimonial ? "#3B82F6" : "rgba(255,255,255,0.2)" }}
                className="h-2 rounded-full" />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 px-6 sm:px-12 py-16 sm:py-24 max-w-4xl mx-auto text-center">
        <Reveal>
          <div className="relative bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-[40px] p-10 sm:p-16 overflow-hidden">
            <div className="absolute top-0 left-0 w-48 h-48 bg-blue-500/15 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute bottom-0 right-0 w-48 h-48 bg-cyan-500/15 rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />
            <div className="relative z-10">
              <h2 className="text-3xl sm:text-5xl font-extrabold text-white mb-4 leading-tight">Ready to build your AI team?</h2>
              <p className="text-gray-400 mb-8 text-lg">Start free. No credit card. Deploy in minutes.</p>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }} onClick={onNavigateToAuth}
                className="bg-blue-500 hover:bg-blue-400 text-white font-bold px-12 py-4 rounded-2xl text-lg shadow-2xl shadow-blue-500/30 transition-colors">
                Get Started Free
              </motion.button>
              <p className="text-xs text-gray-600 mt-4">No credit card required &middot; Cancel any time</p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.05] px-6 sm:px-12 py-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center shadow-md shadow-blue-500/30">
              <span className="font-bold text-sm text-white">C</span>
            </div>
            <span className="font-semibold text-sm text-gray-500">CoReply AI Studio</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-gray-600">
            <a href="/privacy.html" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms.html" className="hover:text-white transition-colors">Terms</a>
            <a href="https://github.com/Ghalibbaig/Coreply#readme" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">Docs</a>
            <a href="https://github.com/Ghalibbaig/Coreply/issues" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">Support</a>
          </div>
          <p className="text-xs text-gray-700">&copy; {new Date().getFullYear()} CoReply. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;