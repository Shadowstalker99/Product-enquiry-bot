import { NextResponse } from "next/server";
import { authenticate, loginSchema } from "@/lib/jewelry-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({ error: "Enter a valid email, password, and role." }, { status: 400 });
    }

    const user = authenticate(result.data);

    if (!user) {
      return NextResponse.json({ error: "Login failed. Check the selected role and credentials." }, { status: 401 });
    }

    return NextResponse.json({ user });
  } catch (error: any) {
    console.error("LOGIN ERROR:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
