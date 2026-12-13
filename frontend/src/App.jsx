import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { Loader2 } from "lucide-react";

import Home from "@/pages/home";
import AuthPage from "@/pages/auth";
import ResourceDetail from "@/pages/resource-detail";
import UploadPage from "@/pages/upload";
import ProfilePage from "@/pages/profile";
import BookmarksPage from "@/pages/bookmarks";
import AdminPage from "@/pages/admin";
import AssignmentsPage from "@/pages/assignments";
import PYQPage from "@/pages/pyq";
import ImportantTopicsPage from "@/pages/important-topics";
import PapersPage from "@/pages/papers";
import AiChatPage from "@/pages/ai-chat";
import DashboardPage from "@/pages/dashboard";
import PyqAnalyzerPage from "@/pages/pyq-analyzer";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ProtectedRoute({ component: Component }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#1C2128]">
        <Loader2 className="w-7 h-7 animate-spin text-[#539BF5]" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login">
        <AuthPage mode="login" />
      </Route>
      <Route path="/register">
        <AuthPage mode="register" />
      </Route>
      <Route path="/" component={() => <ProtectedRoute component={Home} />} />
      <Route path="/dashboard" component={() => <ProtectedRoute component={DashboardPage} />} />
      <Route path="/pyq-analyzer" component={() => <ProtectedRoute component={PyqAnalyzerPage} />} />
      <Route path="/resource/:id">
        {(params) => <ProtectedRoute component={() => <ResourceDetail params={params} />} />}
      </Route>
      <Route path="/upload" component={() => <ProtectedRoute component={UploadPage} />} />
      <Route path="/profile" component={() => <ProtectedRoute component={ProfilePage} />} />
      <Route path="/bookmarks" component={() => <ProtectedRoute component={BookmarksPage} />} />
      <Route path="/admin" component={() => <ProtectedRoute component={AdminPage} />} />
      <Route path="/assignments" component={() => <ProtectedRoute component={AssignmentsPage} />} />
      <Route path="/pyq" component={() => <ProtectedRoute component={PYQPage} />} />
      <Route path="/important-topics" component={() => <ProtectedRoute component={ImportantTopicsPage} />} />
      <Route path="/papers" component={() => <ProtectedRoute component={PapersPage} />} />
      <Route path="/ai-chat" component={() => <ProtectedRoute component={AiChatPage} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
