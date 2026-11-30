import { Logo } from '@/components/ui/logo';
import { RouteMap } from '@/components/sections/route-map';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-form">
        <div className="auth-logo"><Logo /></div>
        {children}
      </div>
      <div className="auth-side" aria-hidden="true"><RouteMap /></div>
    </div>
  );
}
