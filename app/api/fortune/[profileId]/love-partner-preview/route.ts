import { NextRequest, NextResponse } from "next/server";

import { getFortune, type LoveFortuneData } from "@/libs/supabase";

// ============================================================
// 연애 운세 예고편의 흐린 운명의 상대 사진.
// 결제 전 응답에는 사진 URL을 넣지 않고, 여기서 32px로 줄인 사본만 내려준다.
// 원본 URL이 브라우저에 가지 않게 서버에서 Next 이미지 최적화기를 거쳐 받아 그대로 넘긴다.
// 화면은 이 작은 사진을 키우고 흐림을 더해 보여 준다.
// ============================================================
export const runtime = "nodejs";

const THUMB_WIDTH = 32;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ profileId: string }> }
) {
  const { profileId } = await params;
  const row = await getFortune(profileId, "love", 0);
  const url = (row?.result as unknown as LoveFortuneData | undefined)
    ?.partnerImageUrl;
  if (!url) {
    return NextResponse.json(
      { success: false, error: "사진이 없어요." },
      { status: 404 }
    );
  }
  const optimized = new URL("/_next/image", request.nextUrl.origin);
  optimized.searchParams.set("url", url);
  optimized.searchParams.set("w", String(THUMB_WIDTH));
  optimized.searchParams.set("q", "50");
  const response = await fetch(optimized, {
    headers: { accept: "image/webp,image/jpeg" },
  });
  if (!response.ok) {
    return NextResponse.json(
      { success: false, error: "사진을 줄이지 못했어요." },
      { status: 502 }
    );
  }
  return new NextResponse(await response.arrayBuffer(), {
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "image/webp",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
