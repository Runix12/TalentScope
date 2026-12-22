import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle, MailCheck } from "lucide-react";

import { AuthFrame, MicrosoftIcon } from "@/components/auth/auth-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { signInWithEmailLink, signInWithMicrosoft, signInWithPassword } from "@/lib/auth/actions";
import {
  isDevPasswordLoginEnabled,
  isEmailLinkSignInEnabled,
  parseAllowedDomains,
  safeNextPath,
  signInErrorMessage,
} from "@/lib/auth/rules";
import { getAuthContext } from "@/lib/auth/session.server";
import { getServerEnv } from "@/lib/env.server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign in" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function SignInContent({ searchParams }: { searchParams: SearchParams }) {
  const auth = await getAuthContext();
  if (auth.status === "member" || auth.status === "demo") redirect("/dashboard");
  if (auth.status === "no_access") redirect("/access-pending");

  const params = await searchParams;
  const next = safeNextPath(params.next);
  const error = signInErrorMessage(params.error);
  const env = getServerEnv();
  const devLogin = env.ok && isDevPasswordLoginEnabled(env.data.TALENTSCOPE_DEV_PASSWORD_LOGIN, getSupabaseConfig()?.url);
  const emailLink =
    env.ok &&
    isEmailLinkSignInEnabled(env.data.TALENTSCOPE_EMAIL_LINK_SIGNIN, parseAllowedDomains(env.data.AUTH_ALLOWED_EMAIL_DOMAINS));
  const sent = params.sent === "1";

  return (
    <>
      {error ? (
        <div role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {sent ? (
        <div role="status" className="flex gap-2 rounded-md border border-abn-teal/30 bg-abn-teal/5 p-3 text-sm text-abn-navy">
          <MailCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            If this address may use TalentScope, a sign-in link is on its way. Open it in this browser. The link works
            once and expires after an hour.
          </span>
        </div>
      ) : null}

      <form action={signInWithMicrosoft}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" size="lg" className="w-full gap-2">
          <MicrosoftIcon />
          Sign in with Microsoft
        </Button>
      </form>
      <p className="text-center text-xs font-light text-muted-foreground">
        Access is by invitation. Ask a TalentScope admin if you cannot get in.
      </p>

      {emailLink ? (
        <>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" />
            Or sign in with an e-mail link
            <Separator className="flex-1" />
          </div>
          <form action={signInWithEmailLink} className="space-y-3" aria-label="E-mail link sign-in">
            <input type="hidden" name="next" value={next} />
            <div className="space-y-1.5">
              <Label htmlFor="link-email">Work e-mail</Label>
              <Input id="link-email" name="email" type="email" autoComplete="email" required />
            </div>
            <Button type="submit" variant="outline" className="w-full">
              Email me a sign-in link
            </Button>
          </form>
        </>
      ) : null}

      {devLogin ? (
        <>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" />
            Local development only
            <Separator className="flex-1" />
          </div>
          <form action={signInWithPassword} className="space-y-3" aria-label="Local password sign-in">
            <input type="hidden" name="next" value={next} />
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" name="email" type="email" autoComplete="username" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
            <Button type="submit" variant="outline" className="w-full">
              Sign in with password
            </Button>
          </form>
        </>
      ) : null}
    </>
  );
}

export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthFrame title="Sign in" description="Use your ABN Cleanroom Technology Microsoft account.">
      <Suspense fallback={<Skeleton className="h-10 w-full" />}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
    </AuthFrame>
  );
}
