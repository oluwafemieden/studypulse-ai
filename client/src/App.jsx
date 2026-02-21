import { useAuth } from "./hooks/useAuth";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";

export default function App() {
  const { user, loggedIn, login, register, logout } = useAuth();

  if (!loggedIn) {
    return <AuthPage onLogin={login} onRegister={register} />;
  }

  return <Dashboard user={user} onLogout={logout} />;
}
