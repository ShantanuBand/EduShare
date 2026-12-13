import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  Search,
  Upload,
  Bookmark,
  User as UserIcon,
  LogOut,
  ShieldAlert,
  Library,
  BookOpen,
  Menu,
  X,
  Home,
  ClipboardList,
  FileQuestion,
  Sparkles,
  Layers,
  ChevronDown,
  Bot,
  LayoutDashboard,
  BarChart3,
  Bell,
  Languages,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui-elements.jsx";
import { AiChatbot } from "./AiChatbot.jsx";
import { useLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";

const SECTIONS = [
  {
    href: "/assignments",
    label: "Assignments",
    icon: ClipboardList,
    color: "text-[#F78166]",
    dot: "bg-[#F78166]",
  },
  {
    href: "/pyq",
    label: "Previous Year Questions",
    icon: FileQuestion,
    color: "text-[#B083F0]",
    dot: "bg-[#B083F0]",
  },
  {
    href: "/important-topics",
    label: "Important Topics",
    icon: Sparkles,
    color: "text-[#3FB950]",
    dot: "bg-[#3FB950]",
  },
  {
    href: "/papers",
    label: "Semester Papers",
    icon: Layers,
    color: "text-[#539BF5]",
    dot: "bg-[#539BF5]",
  },
  {
    href: "/ai-chat",
    label: "AI Assistant",
    icon: Bot,
    color: "text-[#39C5CF]",
    dot: "bg-[#39C5CF]",
  },
];

function NavUnderline() {
  return (
    <motion.span
      layoutId="gh-nav-underline"
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="absolute bottom-0 left-1 right-1 h-[2px] rounded-full bg-[#F78166]"
    />
  );
}

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { lang, setLang, t } = useI18n();
  const [location, setLocation] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/notifications", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => Array.isArray(data) && setNotifications(data))
      .catch(() => {});
  }, [isAuthenticated, location]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    try {
      await fetch("/api/notifications/read-all", { method: "PUT", credentials: "include" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  const { mutate: logout } = useLogout({
    mutation: {
      onSuccess: () => {
        try {
          localStorage.removeItem("auth_user");
        } catch {}
        queryClient.setQueryData(getGetMeQueryKey(), null);
        setLocation("/login");
      },
    },
  });

  const closeMobileMenu = () => setMobileMenuOpen(false);
  const isSectionActive = SECTIONS.some((s) => location.startsWith(s.href));
  const activeResourceMatch = location.match(/^\/resource\/(\d+)/);
  const activeResourceId = activeResourceMatch ? Number(activeResourceMatch[1]) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#1C2128] text-[#ADBAC7]">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-[#444C56] bg-[#22272E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Logo & Left Nav */}
          <div className="flex items-center gap-3 lg:gap-4 h-full shrink-0">
            <Link href="/" className="flex items-center gap-2.5 group shrink-0">
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                className="w-8 h-8 rounded-md bg-[#2D333B] border border-[#444C56] flex items-center justify-center text-[#3FB950] group-hover:border-[#539BF5] transition-colors"
              >
                <BookOpen className="w-4 h-4" />
              </motion.div>
              <span className="font-semibold text-base tracking-tight text-[#CDD9E5]">
                EduShare
              </span>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-0.5 h-full">
              <Link
                href="/"
                className={`relative h-full flex items-center px-0.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  location === "/" ? "text-[#CDD9E5]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                }`}
              >
                <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                  <Search className="w-4 h-4 text-[#539BF5] shrink-0" />
                  {t("browse")}
                </span>
                {location === "/" && <NavUnderline />}
              </Link>

              {isAuthenticated && (
                <Link
                  href="/dashboard"
                  className={`relative h-full flex items-center px-0.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    location === "/dashboard" ? "text-[#CDD9E5]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                    <LayoutDashboard className="w-4 h-4 text-[#3FB950] shrink-0" />
                    {t("dashboard")}
                  </span>
                  {location === "/dashboard" && <NavUnderline />}
                </Link>
              )}

              {isAuthenticated && (
                <Link
                  href="/pyq-analyzer"
                  className={`relative h-full flex items-center px-0.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    location === "/pyq-analyzer" ? "text-[#CDD9E5]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                    <BarChart3 className="w-4 h-4 text-[#B083F0] shrink-0" />
                    <span className="hidden xl:inline">{t("pyqAnalyzer")}</span>
                    <span className="xl:hidden">PYQ AI</span>
                  </span>
                  {location === "/pyq-analyzer" && <NavUnderline />}
                </Link>
              )}

              {/* Sections Dropdown */}
              <div className="relative h-full flex items-center">
                <button
                  onClick={() => setSectionsOpen(!sectionsOpen)}
                  className={`relative h-full flex items-center px-0.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSectionActive ? "text-[#CDD9E5]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                    <Layers className="w-4 h-4 text-[#E3B341] shrink-0" />
                    {t("sections")}
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#768390] transition-transform duration-150 ${
                        sectionsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                  {isSectionActive && <NavUnderline />}
                </button>
                <AnimatePresence>
                  {sectionsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.97 }}
                      transition={{ duration: 0.14, ease: "easeOut" }}
                      className="absolute top-[calc(100%-4px)] left-0 z-50"
                    >
                      <div className="fixed inset-0 -z-10" onClick={() => setSectionsOpen(false)} />
                      <div className="w-64 bg-[#22272E] rounded-lg border border-[#444C56] shadow-xl shadow-black/40 p-1.5 relative">
                        {SECTIONS.map((s) => {
                          const Icon = s.icon;
                          const active = location === s.href;
                          return (
                            <Link
                              key={s.href}
                              href={s.href}
                              onClick={() => setSectionsOpen(false)}
                              className={`flex items-center justify-between gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                                active
                                  ? "bg-[#2D333B] text-[#CDD9E5]"
                                  : "text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5]"
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className={`w-4 h-4 shrink-0 ${s.color}`} />
                                <span>{s.label}</span>
                              </span>
                              <span className={`w-2 h-2 rounded-full ${s.dot} opacity-80`} />
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {isAuthenticated && (
                <>
                  <Link
                    href="/upload"
                    className={`relative h-full flex items-center px-0.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                      location === "/upload" ? "text-[#CDD9E5]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                      <Upload className="w-4 h-4 text-[#3FB950] shrink-0" />
                      {t("upload")}
                    </span>
                    {location === "/upload" && <NavUnderline />}
                  </Link>
                  <Link
                    href="/bookmarks"
                    className={`relative h-full hidden xl:flex items-center px-0.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                      location === "/bookmarks" ? "text-[#CDD9E5]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                      <Bookmark className="w-4 h-4 text-[#E3B341] shrink-0" />
                      {t("bookmarks")}
                    </span>
                    {location === "/bookmarks" && <NavUnderline />}
                  </Link>
                </>
              )}
              {isAdmin && (
                <Link
                  href="/admin"
                  className={`relative h-full flex items-center px-0.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    location.startsWith("/admin") ? "text-[#F47067]" : "text-[#ADBAC7] hover:text-[#F47067]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[#2D333B]/80 transition-colors whitespace-nowrap">
                    <ShieldAlert className="w-4 h-4 text-[#F47067] shrink-0" />
                    {t("admin")}
                  </span>
                  {location.startsWith("/admin") && <NavUnderline />}
                </Link>
              )}
            </nav>
          </div>

          {/* Desktop Right */}
          <div className="hidden lg:flex items-center gap-2 shrink-0 relative z-10">
            {/* Language Toggle EN / मराठी */}
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "mr" : "en")}
              title="Switch language (English / मराठी)"
              className="h-9 px-2.5 rounded-md border border-[#444C56] bg-[#2D333B] text-xs font-medium text-[#ADBAC7] hover:text-[#CDD9E5] hover:border-[#539BF5] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#539BF5]" />
              {lang === "en" ? "EN" : "मराठी"}
            </button>

            {isAuthenticated ? (
              <>
                {/* Notifications */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen(!notifOpen)}
                    aria-label="Notifications"
                    className="relative h-9 w-9 rounded-md border border-[#444C56] bg-[#2D333B] text-[#ADBAC7] hover:text-[#CDD9E5] hover:border-[#539BF5] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F78166] text-[#1C2128] text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                      <div className="absolute right-0 mt-2 w-80 bg-[#22272E] border border-[#444C56] rounded-lg shadow-xl shadow-black/40 z-50 overflow-hidden">
                        <div className="px-3.5 py-2.5 border-b border-[#373E47] flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#CDD9E5]">Notifications</span>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllRead}
                              className="text-[11px] text-[#539BF5] hover:underline cursor-pointer"
                            >
                              Mark all read
                            </button>
                          )}
                        </div>
                        <div className="max-h-64 overflow-y-auto divide-y divide-[#373E47]">
                          {notifications.length === 0 ? (
                            <p className="p-4 text-xs text-[#768390] text-center">No notifications yet.</p>
                          ) : (
                            notifications.slice(0, 8).map((n) => (
                              <Link
                                key={n.id}
                                href={n.link || "/dashboard"}
                                onClick={() => setNotifOpen(false)}
                                className={`block px-3.5 py-2.5 text-xs hover:bg-[#2D333B] transition-colors ${
                                  n.isRead ? "text-[#768390]" : "text-[#CDD9E5] bg-[#539BF5]/5"
                                }`}
                              >
                                <p className="leading-snug">{n.message}</p>
                              </Link>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <Link href="/profile">
                  <div className="flex items-center gap-2 px-2 py-1 rounded-md border border-transparent hover:border-[#444C56] hover:bg-[#2D333B] cursor-pointer transition-colors">
                    <div className="relative">
                      <div className="w-7 h-7 rounded-full bg-[#2D333B] text-[#539BF5] flex items-center justify-center font-semibold text-xs border border-[#444C56]">
                        {user?.name?.charAt(0).toUpperCase() || "U"}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#3FB950] border-2 border-[#22272E]" />
                    </div>
                    <div className="hidden xl:block text-left">
                      <p className="text-sm font-medium text-[#CDD9E5] leading-none truncate max-w-[120px]">
                        {user?.name}
                      </p>
                      <p className="text-[11px] text-[#768390] mt-0.5 capitalize">
                        {user?.role?.replace("_", " ")}
                      </p>
                    </div>
                  </div>
                </Link>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => logout()}
                  title={t("logout")}
                  className="border-[#444C56] bg-[#2D333B] hover:border-[#E5534B]/50 hover:text-[#F47067]"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setLocation("/login")}>
                  {t("login")}
                </Button>
                <Button onClick={() => setLocation("/register")}>
                  {t("signup")}
                </Button>
              </>
            )}
          </div>

          {/* Mobile & Tablet Right */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "mr" : "en")}
              className="px-2 py-1.5 rounded-md border border-[#444C56] bg-[#2D333B] text-[11px] font-medium text-[#ADBAC7]"
            >
              {lang === "en" ? "EN" : "मर"}
            </button>
            {isAuthenticated && (
              <Link href="/profile">
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-[#2D333B] text-[#539BF5] flex items-center justify-center font-semibold text-xs border border-[#444C56]">
                    {user?.name?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#3FB950] border-2 border-[#22272E]" />
                </div>
              </Link>
            )}
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="p-2 rounded-md border border-[#444C56] bg-[#2D333B] text-[#ADBAC7] hover:text-[#CDD9E5] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </motion.button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-[#1C2128]/75 lg:hidden"
              onClick={closeMobileMenu}
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="fixed right-0 top-0 bottom-0 z-50 w-72 bg-[#22272E] border-l border-[#444C56] lg:hidden flex flex-col overflow-y-auto"
            >
              <div className="flex items-center justify-between p-4 border-b border-[#444C56] shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-[#2D333B] border border-[#444C56] flex items-center justify-center text-[#3FB950]">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-base text-[#CDD9E5]">
                    EduShare
                  </span>
                </div>
                <button
                  onClick={closeMobileMenu}
                  aria-label="Close menu"
                  className="p-1.5 rounded-md text-[#768390] hover:text-[#CDD9E5] hover:bg-[#2D333B] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {isAuthenticated && (
                <div className="px-4 py-3 bg-[#1C2128] border-b border-[#444C56] shrink-0 gh-dot-grid">
                  <p className="font-semibold text-sm text-[#CDD9E5]">{user?.name}</p>
                  <p className="text-xs text-[#768390] truncate">{user?.email}</p>
                  <span className="inline-block mt-1.5 text-[11px] bg-[#539BF5]/15 text-[#539BF5] border border-[#539BF5]/30 px-2 py-0.5 rounded-full font-medium capitalize">
                    {user?.role?.replace("_", " ")}
                  </span>
                </div>
              )}

              <nav className="flex-1 p-3 space-y-1">
                {[
                  { href: "/", label: t("browse"), icon: Search, color: "text-[#539BF5]" },
                  ...(isAuthenticated
                    ? [
                        { href: "/dashboard", label: t("dashboard"), icon: LayoutDashboard, color: "text-[#3FB950]" },
                        { href: "/pyq-analyzer", label: t("pyqAnalyzer"), icon: BarChart3, color: "text-[#B083F0]" },
                        { href: "/upload", label: t("upload"), icon: Upload, color: "text-[#3FB950]" },
                        { href: "/bookmarks", label: t("bookmarks"), icon: Bookmark, color: "text-[#E3B341]" },
                        { href: "/profile", label: "Profile", icon: UserIcon, color: "text-[#539BF5]" },
                      ]
                    : []),
                  ...(isAdmin
                    ? [{ href: "/admin", label: t("admin"), icon: ShieldAlert, color: "text-[#F47067]" }]
                    : []),
                ].map((link, idx) => {
                  const Icon = link.icon;
                  const isActive = location === link.href;
                  return (
                    <motion.div
                      key={link.href}
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.03, duration: 0.18 }}
                      whileTap={{ scale: 0.97 }}
                    >
                      <Link
                        href={link.href}
                        onClick={closeMobileMenu}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors border ${
                          isActive
                            ? "bg-[#2D333B] text-[#CDD9E5] border-[#444C56] border-l-2 border-l-[#F78166]"
                            : "border-transparent text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5]"
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${link.color}`} />
                        {link.label}
                      </Link>
                    </motion.div>
                  );
                })}

                {/* Sections Group */}
                <div className="pt-3 mt-2 border-t border-[#373E47]">
                  <p className="px-3 py-1.5 text-[11px] font-semibold text-[#768390] uppercase tracking-wider">
                    {t("sections")}
                  </p>
                  {SECTIONS.map((s, idx) => {
                    const Icon = s.icon;
                    const isActive = location === s.href;
                    return (
                      <motion.div
                        key={s.href}
                        initial={{ opacity: 0, x: 14 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.12 + idx * 0.03, duration: 0.18 }}
                        whileTap={{ scale: 0.97 }}
                      >
                        <Link
                          href={s.href}
                          onClick={closeMobileMenu}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors border ${
                            isActive
                              ? "bg-[#2D333B] text-[#CDD9E5] border-[#444C56] border-l-2 border-l-[#F78166]"
                              : "border-transparent text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5]"
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${s.color}`} />
                          {s.label}
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              </nav>

              <div className="p-3 border-t border-[#444C56] shrink-0">
                {isAuthenticated ? (
                  <button
                    onClick={() => {
                      logout();
                      closeMobileMenu();
                    }}
                    className="flex items-center gap-3 w-full px-3 py-2.5 rounded-md text-sm font-medium text-[#F47067] hover:bg-[#E5534B]/15 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    {t("logout")}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <Button
                      className="w-full"
                      onClick={() => {
                        setLocation("/login");
                        closeMobileMenu();
                      }}
                    >
                      {t("login")}
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setLocation("/register");
                        closeMobileMenu();
                      }}
                    >
                      {t("signup")}
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        {children}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#22272E] border-t border-[#444C56] md:hidden">
        <div className="flex items-center justify-around h-16 px-1">
          {[
            { href: "/", icon: Home, label: "Home" },
            { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
            { href: "/pyq-analyzer", icon: BarChart3, label: "PYQ AI" },
            { href: "/upload", icon: Upload, label: "Upload" },
            ...(isAuthenticated
              ? [{ href: "/profile", icon: UserIcon, label: "Profile" }]
              : [{ href: "/login", icon: UserIcon, label: "Login" }]),
          ].map((link) => {
            const Icon = link.icon;
            const isActive = location === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="relative flex-1 flex justify-center h-full items-center"
              >
                <motion.div
                  whileTap={{ scale: 0.9 }}
                  className={`relative flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-md transition-colors ${
                    isActive
                      ? "text-[#CDD9E5] bg-[#2D333B]"
                      : "text-[#768390] hover:text-[#ADBAC7]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="gh-mobile-bottom-bar"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute -top-[9px] left-2 right-2 h-[2px] rounded-full bg-[#F78166]"
                    />
                  )}
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#539BF5]" : ""}`} />
                  <span className="text-[10px] font-medium truncate max-w-[56px] text-center">
                    {link.label}
                  </span>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="h-16 md:hidden" />

      <footer className="bg-[#1C2128] border-t border-[#444C56] py-6 mt-auto hidden md:block">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[#768390] text-xs">
          <div className="flex items-center gap-2">
            <Library className="w-4 h-4 text-[#539BF5]" />
            <span className="font-semibold text-sm text-[#ADBAC7]">EduShare</span>
            <span className="text-[#444C56]">•</span>
            <span>Maharashtra Student Academic Resource Platform</span>
          </div>
          <p>© {new Date().getFullYear()} EduShare. All rights reserved.</p>
        </div>
      </footer>

      {isAuthenticated && !location.startsWith("/ai-chat") && (
        <AiChatbot resourceId={activeResourceId} />
      )}
    </div>
  );
}
