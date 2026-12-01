"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      // This URL must be listed under Redirect URLs in the Supabase dashboard.
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });
      if (error) throw error;
      setSentTo(email.trim());
    } catch {
      setError("We couldn't send the email. Check the address and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const backToLogin = (
    <Link
      href="/auth/login"
      className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[var(--signup-button)] underline-offset-4 hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back to log in
    </Link>
  );

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        {sentTo ? (
          <>
            <CardHeader>
              <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-[#E6EFFD] text-[var(--signup-button)]">
                <MailCheck className="size-6" aria-hidden />
              </span>
              <CardTitle className="text-2xl">Check your email</CardTitle>
              <CardDescription>
                If an account uses <span className="font-semibold text-foreground">{sentTo}</span>,
                we&apos;ve sent it a link to set a new password.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="rounded-lg bg-[#E6EFFD] px-4 py-3 text-sm text-[#012247]">
                The link works once. If it doesn&apos;t arrive in a few minutes,
                check your spam folder or ask the owner for help.
              </p>
              {backToLogin}
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader>
              <CardTitle className="text-2xl">Forgot your password?</CardTitle>
              <CardDescription>
                Enter the email you use for OnCall Hub and we&apos;ll send you
                a link to set a new one.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleForgotPassword} className="flex flex-col gap-6">
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email address"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm text-red-600">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="w-full bg-[var(--signup-button)] hover:bg-[#003da6]"
                  disabled={isLoading}
                >
                  {isLoading ? "Sending..." : "Send reset link"}
                </Button>
                {backToLogin}
              </form>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
