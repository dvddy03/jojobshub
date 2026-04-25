import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    app: process.env.NEXT_PUBLIC_APP_NAME || "JOJ Ops Hub",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
