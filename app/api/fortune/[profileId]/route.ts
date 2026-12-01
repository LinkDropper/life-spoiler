import { NextRequest, NextResponse } from "next/server";

import {
  isYearlyEdition,
  resolveTargetYear,
} from "@/libs/fortune/yearly-editions";
import { createServerClient } from "@/libs/supabase/client";
import { getFortune, updateFortunePaidAt } from "@/libs/supabase/fortune";
import { hasFreeAccess } from "@/libs/supabase/fortune-access";
import type { FortuneType } from "@/libs/supabase/fortune";
import type { Database, ProfileRow } from "@/libs/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";

type SupabaseDB = SupabaseClient<Database>;

interface RouteContext {
  params: Promise<{ profileId: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { profileId } = await context.params;
    const { searchParams } = new URL(request.url);

    const fortuneType = (searchParams.get("type") || "lifetime") as FortuneType;
    const year = isYearlyEdition(fortuneType)
      ? parseInt(
          searchParams.get("year") || String(resolveTargetYear(fortuneType)),
          10
        )
      : 0;

    const supabase = createServerClient() as SupabaseDB;
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(
        "name, birth_date, birth_time, birth_time_unknown, calendar_type, gender"
      )
      .eq("id", profileId)
      .single<
        Pick<
          ProfileRow,
          | "name"
          | "birth_date"
          | "birth_time"
          | "birth_time_unknown"
          | "calendar_type"
          | "gender"
        >
      >();

    if (profileError || !profile) {
      return NextResponse.json(
        { success: false, error: "프로필을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const fortune = await getFortune(profileId, fortuneType, year);

    // 공유 링크는 결제(또는 무료 이용권으로 paid_at이 찍힌) 결과만 보여 준다.
    // 예고편 단계에서 저장된 본편을 공유 URL로 열어 보는 것을 막는다.
    // 프로모션 코드 이용권은 profile_free_access만 만들고 paid_at은 본편을 열 때
    // 찍힌다. 그 전에 공유된 링크도 열리도록 여기서도 이용권을 보고 paid_at을 찍는다
    // (payment-status API와 같은 규칙).
    if (
      fortune &&
      !fortune.paid_at &&
      (await hasFreeAccess(profileId, fortuneType)) &&
      (await updateFortunePaidAt(profileId, fortuneType, year))
    ) {
      fortune.paid_at = new Date().toISOString();
    }

    if (!fortune || !fortune.paid_at) {
      return NextResponse.json(
        { success: false, error: "운세 데이터를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        profile,
        fortune: fortune.result,
        year: isYearlyEdition(fortuneType) ? year : undefined,
      },
    });
  } catch (error) {
    console.error("Error in GET /api/fortune/[profileId]:", error);
    return NextResponse.json(
      { success: false, error: "서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
