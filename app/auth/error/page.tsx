import { AuthShell } from "@/components/auth-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

async function ErrorMessage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return <>{params?.error || "Something went wrong while signing you in."}</>;
}

export default function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <AuthShell>
      <Card>
        <CardHeader>
          <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-[#FBDEDE] text-red-600">
            <CircleAlert className="size-6" aria-hidden />
          </span>
          <CardTitle className="text-2xl">That link didn&apos;t work</CardTitle>
          <CardDescription>
            <Suspense>
              <ErrorMessage searchParams={searchParams} />
            </Suspense>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-[#737373]">
            Links from our emails work once and expire. Ask for a new one, or
            ask the owner to send a new invitation.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 font-semibold text-[var(--signup-button)]">
            <Link href="/auth/login" className="underline-offset-4 hover:underline">Back to log in</Link>
            <Link href="/auth/forgot-password" className="underline-offset-4 hover:underline">Reset your password</Link>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
