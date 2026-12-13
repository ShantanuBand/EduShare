import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useLogin,
  useRegister,
  useListColleges,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { MAHARASHTRA_CITIES } from "../lib/constants";
import { AnimatePresence, motion } from "framer-motion";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  collegeName: z.string().optional(),
  branch: z.string().optional(),
  semester: z.coerce.number().optional(),
});

function GreenStarburst({ className }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g transform="translate(100 100)">
        {[0, 45, 90, 135].map((angle) => (
          <rect
            key={angle}
            x="-21"
            y="-94"
            width="42"
            height="188"
            rx="2"
            transform={`rotate(${angle})`}
            fill="#8DE02A"
          />
        ))}
      </g>
    </svg>
  );
}

function PinkCloud({ className }) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g fill="#F2A4E8">
        <circle cx="120" cy="120" r="68" />
        <circle cx="120" cy="48" r="36" />
        <circle cx="171" cy="69" r="36" />
        <circle cx="192" cy="120" r="36" />
        <circle cx="171" cy="171" r="36" />
        <circle cx="120" cy="192" r="36" />
        <circle cx="69" cy="171" r="36" />
        <circle cx="48" cy="120" r="36" />
        <circle cx="69" cy="69" r="36" />
      </g>
    </svg>
  );
}

const lightInputClass =
  "w-full h-10 sm:h-11 rounded-[6px] border border-[#D1D5DB] bg-white px-3.5 text-sm text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#4B7BEC] focus:ring-2 focus:ring-[#4B7BEC]/20 transition-colors";

const lightSelectClass =
  "w-full h-10 rounded-[6px] border border-[#D1D5DB] bg-white px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#4B7BEC] focus:ring-2 focus:ring-[#4B7BEC]/20 disabled:opacity-50 transition-colors cursor-pointer [&>option]:bg-white [&>option]:text-[#1F2937]";

export default function AuthPage({ mode = "login" }) {
  // view: 'login' | 'register' | 'forgot' | 'reset'
  const [view, setView] = useState(mode === "register" ? "register" : "login");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: colleges } = useListColleges();

  const [selectedCity, setSelectedCity] = useState("");
  const [selectedUniversity, setSelectedUniversity] = useState("");

  const cities = MAHARASHTRA_CITIES;
  const universities = [
    ...new Set(
      colleges
        ?.filter(
          (c) =>
            c.state?.toLowerCase() === "maharashtra" && c.city === selectedCity,
        )
        .map((c) => c.university)
        .filter(Boolean),
    ),
  ].sort();
  const filteredColleges =
    colleges?.filter(
      (c) =>
        c.state?.toLowerCase() === "maharashtra" &&
        (!selectedCity || c.city === selectedCity) &&
        (!selectedUniversity || c.university === selectedUniversity),
    ) || [];

  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
  });

  const registerForm = useForm({
    resolver: zodResolver(registerSchema),
  });

  const { mutate: login, isPending: isLoggingIn } = useLogin({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetMeQueryKey(), data.user);
        toast({
          title: "Welcome back!",
          description: "You have successfully logged in.",
        });
        setLocation("/");
      },
      onError: (err) => {
        toast({
          title: "Login failed",
          description: err.message || "Invalid credentials",
          variant: "destructive",
        });
      },
    },
  });

  const { mutate: register, isPending: isRegistering } = useRegister({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetMeQueryKey(), data.user);
        toast({
          title: "Account created!",
          description: "Welcome to EduShare!",
        });
        setLocation("/");
      },
      onError: (err) => {
        toast({
          title: "Registration failed",
          description: err.message || "Something went wrong",
          variant: "destructive",
        });
      },
    },
  });

  const onLoginSubmit = (data) => {
    login({ data });
  };

  const onRegisterSubmit = (data) => {
    register({
      data: {
        ...data,
        semester: data.semester ? Number(data.semester) : undefined,
      },
    });
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Request failed");
      toast({
        title: "Reset instructions sent",
        description: data.message,
      });
      setView("reset");
    } catch (err) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken.trim(), newPassword: resetPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Reset failed");
      toast({
        title: "Password updated",
        description: data.message,
      });
      setResetToken("");
      setResetPassword("");
      setView("login");
    } catch (err) {
      toast({
        title: "Reset failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setResetLoading(false);
    }
  };

  const emailValue = loginForm.watch("email");
  const passwordValue = loginForm.watch("password");
  const isLoginFilled = Boolean(emailValue?.trim() && passwordValue?.trim());

  const titleText =
    view === "login"
      ? "Sign in"
      : view === "register"
        ? "Create account"
        : view === "forgot"
          ? "Forgot password"
          : "Reset password";

  const subtitleText =
    view === "login"
      ? "to continue to your EduShare account."
      : view === "register"
        ? "to start sharing with your EduShare campus."
        : view === "forgot"
          ? "Enter your registered email to receive a reset token."
          : "Enter your reset token and choose a new password.";

  return (
    <div className="light-auth-scope min-h-screen flex flex-col justify-between bg-white text-[#1A1A1A] relative overflow-x-hidden">
      {/* Top-Left Green Starburst */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85, rotate: -18 }}
        animate={{ opacity: 1, scale: 1, rotate: -10 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="pointer-events-none select-none fixed -top-12 -left-16 sm:-top-10 sm:-left-16 md:-top-6 md:-left-14 z-0"
      >
        <motion.div
          animate={{ rotate: [0, 6, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        >
          <GreenStarburst className="w-44 h-44 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-96 lg:h-96" />
        </motion.div>
      </motion.div>

      {/* Bottom-Right Pink Scalloped Cloud */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
        className="pointer-events-none select-none fixed bottom-8 -right-16 sm:bottom-10 sm:-right-20 md:bottom-12 md:-right-16 z-0"
      >
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        >
          <PinkCloud className="w-48 h-48 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-[360px] lg:h-[360px]" />
        </motion.div>
      </motion.div>

      {/* Main Centered Form */}
      <div className="flex-1 flex flex-col justify-center px-5 py-6 sm:py-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-[356px] mx-auto my-auto"
        >
          {/* Centered Brand Mark */}
          <div className="flex justify-center mb-3">
            <div className="w-11 h-11 rounded-xl bg-[#00A82D] flex items-center justify-center text-white shadow-sm">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>

          {/* Centered Title & Subtitle */}
          <div className="text-center mb-5">
            <h1 className="text-[28px] sm:text-[32px] font-bold text-[#1A1A1A] tracking-tight leading-tight">
              {titleText}
            </h1>
            <p className="text-[13px] text-[#374151] mt-1.5">{subtitleText}</p>
          </div>

          <AnimatePresence mode="wait">
            {view === "login" && (
              <motion.form
                key="login-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                className="space-y-3"
              >
                <div>
                  <input
                    type="email"
                    placeholder="Email address"
                    className={lightInputClass}
                    {...loginForm.register("email")}
                  />
                  {loginForm.formState.errors.email && (
                    <p className="text-xs text-[#DC2626] mt-1">
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <input
                    type="password"
                    placeholder="Password"
                    className={lightInputClass}
                    {...loginForm.register("password")}
                  />
                  {loginForm.formState.errors.password && (
                    <p className="text-xs text-[#DC2626] mt-1">
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={isLoggingIn}
                  className={`w-full h-11 rounded-[6px] text-sm font-semibold text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60 ${
                    isLoginFilled
                      ? "bg-[#00A82D] hover:bg-[#008F26]"
                      : "bg-[#B8B8B8] hover:bg-[#00A82D]"
                  }`}
                >
                  {isLoggingIn && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Continue
                </motion.button>
              </motion.form>
            )}

            {view === "register" && (
              <motion.form
                key="register-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                className="space-y-2.5"
              >
                <div>
                  <input
                    type="text"
                    placeholder="Full Name"
                    className={lightInputClass}
                    {...registerForm.register("name")}
                  />
                  {registerForm.formState.errors.name && (
                    <p className="text-xs text-[#DC2626] mt-1">
                      {registerForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <input
                    type="email"
                    placeholder="Email address"
                    className={lightInputClass}
                    {...registerForm.register("email")}
                  />
                  {registerForm.formState.errors.email && (
                    <p className="text-xs text-[#DC2626] mt-1">
                      {registerForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <input
                    type="password"
                    placeholder="Password (min. 6 chars, letter + number)"
                    className={lightInputClass}
                    {...registerForm.register("password")}
                  />
                  {registerForm.formState.errors.password && (
                    <p className="text-xs text-[#DC2626] mt-1">
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                {/* Academic Details (Optional) */}
                <div className="pt-2 space-y-2 border-t border-[#E5E7EB]">
                  <p className="text-[11px] font-medium text-[#6B7280] uppercase tracking-wider">
                    Academic Details (Optional)
                  </p>

                  <select
                    aria-label="Select City"
                    value={selectedCity}
                    onChange={(e) => {
                      setSelectedCity(e.target.value);
                      setSelectedUniversity("");
                      registerForm.setValue("collegeName", "");
                    }}
                    className={lightSelectClass}
                  >
                    <option value="">Select City</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Select University"
                    value={selectedUniversity}
                    onChange={(e) => {
                      setSelectedUniversity(e.target.value);
                      registerForm.setValue("collegeName", "");
                    }}
                    disabled={!selectedCity}
                    className={lightSelectClass}
                  >
                    <option value="">Select University</option>
                    {universities.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Select College"
                    {...registerForm.register("collegeName")}
                    className={lightSelectClass}
                  >
                    <option value="">Select College</option>
                    {filteredColleges.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-2 gap-2">
                    <select aria-label="Select Branch" {...registerForm.register("branch")} className={lightSelectClass}>
                      <option value="">Branch</option>
                      <option value="Computer Science">Computer Science</option>
                      <option value="Information Technology">Information Technology</option>
                      <option value="Electronics">Electronics</option>
                      <option value="Mechanical">Mechanical</option>
                      <option value="Civil">Civil</option>
                      <option value="Electrical">Electrical</option>
                    </select>
                    <select aria-label="Select Semester" {...registerForm.register("semester")} className={lightSelectClass}>
                      <option value="">Semester</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Sem {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={isRegistering}
                  className="w-full h-11 rounded-[6px] text-sm font-semibold text-white bg-[#00A82D] hover:bg-[#008F26] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isRegistering && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Create account
                </motion.button>
              </motion.form>
            )}

            {view === "forgot" && (
              <motion.form
                key="forgot-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                onSubmit={handleForgotSubmit}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  placeholder="Registered email address"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className={lightInputClass}
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={forgotLoading}
                  className="w-full h-11 rounded-[6px] text-sm font-semibold text-white bg-[#00A82D] hover:bg-[#008F26] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  {forgotLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Send reset instructions
                </motion.button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setView("reset")}
                    className="text-xs text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Already have a reset token?
                  </button>
                </div>
              </motion.form>
            )}

            {view === "reset" && (
              <motion.form
                key="reset-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                onSubmit={handleResetSubmit}
                className="space-y-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Paste reset token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className={lightInputClass}
                />
                <input
                  type="password"
                  required
                  placeholder="New password (min. 6 chars, letter + number)"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className={lightInputClass}
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={resetLoading}
                  className="w-full h-11 rounded-[6px] text-sm font-semibold text-white bg-[#00A82D] hover:bg-[#008F26] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  {resetLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Reset password
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* "or" Divider */}
          <div className="flex items-center gap-3 my-5">
            <span className="flex-1 h-px bg-[#E5E7EB]" />
            <span className="text-xs text-[#9CA3AF]">or</span>
            <span className="flex-1 h-px bg-[#E5E7EB]" />
          </div>

          {/* Footer Links */}
          <div className="text-center space-y-2 text-[13px] text-[#374151]">
            <p>
              {view === "register"
                ? "Already have an account? "
                : "Don't have an account? "}
              <button
                type="button"
                onClick={() => setView(view === "register" ? "login" : "register")}
                className="text-[#2563EB] font-medium hover:underline cursor-pointer"
              >
                {view === "register" ? "Sign in" : "Sign up"}
              </button>
            </p>
            {view === "login" ? (
              <p>
                Can&apos;t sign in?{" "}
                <button
                  type="button"
                  onClick={() => setView("forgot")}
                  className="text-[#2563EB] font-medium hover:underline cursor-pointer"
                >
                  Click here
                </button>
              </p>
            ) : (
              <p>
                <button
                  type="button"
                  onClick={() => setView("login")}
                  className="text-[#2563EB] font-medium hover:underline cursor-pointer"
                >
                  Back to Sign in
                </button>
              </p>
            )}
          </div>
        </motion.div>
      </div>

      {/* Minimal Bottom Footer */}
      <footer className="relative z-10 w-full px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
        <p>© {new Date().getFullYear()} EduShare. All rights reserved.</p>
        <div className="flex items-center gap-5">
          <a href="#" className="hover:text-[#4B5563] transition-colors">
            Security
          </a>
          <a href="#" className="hover:text-[#4B5563] transition-colors">
            Legal
          </a>
          <a href="#" className="hover:text-[#4B5563] transition-colors">
            Privacy
          </a>
        </div>
      </footer>
    </div>
  );
}
