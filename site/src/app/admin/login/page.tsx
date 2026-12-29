import { StudioCredit } from "@/components/ui/StudioCredit";
import { LoginForm } from "@/components/admin/LoginForm";
import s from "@/components/admin/admin.module.css";
import c from "@/components/admin/credits.module.css";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className={s.login}>
      <div className={s.loginCard}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/slmga-logo-light.svg" alt="SL Mini Golf Association" />
        <div>
          <p className={s.kicker}>Admin</p>
          <h1 className={s.title} style={{ fontSize: "1.75rem" }}>
            Sign in
          </h1>
        </div>
        <LoginForm />
        <p className={c.secure}>
          <span aria-hidden="true">🔒</span> Secure access · personal accounts
        </p>
        <StudioCredit className={s.loginStudio} />
      </div>
    </div>
  );
}
