import { redirect } from "next/navigation";
import { getOptionalActor } from "@/server/auth/guards";
import { RegisterForm } from "@/features/auth/auth-forms";

export default async function RegisterPage() {
  const actor = await getOptionalActor();
  if (actor) {
    redirect("/library");
  }

  return (
    <div className="py-10">
      <RegisterForm />
    </div>
  );
}

