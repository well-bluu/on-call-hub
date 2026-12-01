"use client";

import {cn} from "@/lib/utils";
import {createClient} from "@/lib/supabase/client";
import {Button} from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Eye, EyeOff, KeyRound} from "lucide-react";
import {useRouter} from "next/navigation";
import {useState} from "react";

const MIN_LENGTH = 6;

export function UpdatePasswordForm({
	className,
	...props
}: React.ComponentPropsWithoutRef<"div">) {
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [visible, setVisible] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const router = useRouter();

	const handleUpdatePassword = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		if (password.length < MIN_LENGTH) {
			setError(`Use at least ${MIN_LENGTH} characters.`);
			return;
		}
		if (password !== confirm) {
			setError("The passwords don't match.");
			return;
		}

		const supabase = createClient();
		setIsLoading(true);
		try {
			const {error} = await supabase.auth.updateUser({password});
			if (error) throw error;
			const {data} = await supabase.auth.getClaims();
			router.push(data?.claims?.user_role === "owner" ? "/owner/dashboard" : "/dashboard");
		} catch (error: unknown) {
			const code = error && typeof error === "object" && "code" in error ? error.code : null;
			setError(
				code === "same_password"
					? "Choose a password you haven't used here before."
					: code === "weak_password"
						? "That password is too easy to guess. Try a longer one."
						: "We couldn't save your password. Open the link from your email again.",
			);
		} finally {
			setIsLoading(false);
		}
	};

	const field = (id: string, label: string, value: string, set: (v: string) => void, autoFocus = false) => (
		<div className="grid gap-2">
			<Label htmlFor={id}>{label}</Label>
			<Input
				id={id}
				type={visible ? "text" : "password"}
				autoComplete="new-password"
				placeholder={id === "password" ? "Enter a new password" : "Enter it again"}
				required
				minLength={MIN_LENGTH}
				autoFocus={autoFocus}
				value={value}
				onChange={(e) => set(e.target.value)}
			/>
		</div>
	);

	return (
		<div className={cn("flex flex-col gap-6", className)} {...props}>
			<Card>
				<CardHeader>
					<span className="mb-2 flex size-12 items-center justify-center rounded-full bg-[#E6EFFD] text-[var(--signup-button)]">
						<KeyRound className="size-6" aria-hidden />
					</span>
					<CardTitle className="text-2xl">Set your password</CardTitle>
					<CardDescription>
						Choose a password for your OnCall Hub account. You&apos;ll use it to log in and at the time station.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form onSubmit={handleUpdatePassword} className="flex flex-col gap-6">
						{field("password", "New password", password, setPassword, true)}
						{field("confirmPassword", "Confirm password", confirm, setConfirm)}
						<div className="-mt-3 flex items-center justify-between gap-3 text-sm text-[#737373]">
							<span>At least {MIN_LENGTH} characters</span>
							<button
								type="button"
								onClick={() => setVisible((v) => !v)}
								className="inline-flex items-center gap-1.5 font-semibold text-[var(--signup-button)] underline-offset-4 hover:underline"
							>
								{visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
								{visible ? "Hide" : "Show"}
							</button>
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
							{isLoading ? "Saving..." : "Save new password"}
						</Button>
					</form>
				</CardContent>
			</Card>
		</div>
	);
}
