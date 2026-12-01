// app/login/page.tsx
import LoginForm from '@/app/ui/login-form';

export default function LoginPage() {
  return (
    <div className="flex items-center justify-center min-h-screen px-4 bg-slate-50">
      <LoginForm />
    </div>
  );
}