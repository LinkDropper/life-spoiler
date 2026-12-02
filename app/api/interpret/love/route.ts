import { NextRequest, NextResponse } from "next/server";

import type { LoveRelationshipStatus } from "@/libs/services/ai";
import { generateLoveInterpretation } from "@/libs/services/ai";
import { generatePartnerImage } from "@/libs/services/ai/love-partner-image";
import { toLoveCard } from "@/libs/fortune/love-card";
import { toLovePreview } from "@/libs/fortune/preview-payload";
import {
  getFortune,
  saveFortune,
  updateFortunePaidAt,
  type LoveFortuneData,
} from "@/libs/supabase";
import { checkFortuneAccess } from "@/libs/supabase/fortune-access";
import { calculateAge } from "@/libs/utils/date";
import { EARTHLY_BRANCHES } from "@/libs/zi-wei-dou-shu/constants/branches";
import { currentLunarYear } from "@/libs/zi-wei-dou-shu/calculators/love-seasons";
import { PARTNER_LOOK } from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-deep-facts";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";
import type { ZiweiInput } from "@/libs/zi-wei-dou-shu/types";
import { ZiweiInputSchema } from "@/libs/zi-wei-dou-shu/types";

// ============================================================
// 연애 운세 해석 API. 설계: specs/love-fortune-v2.md
// - 해석은 KO만 만든다(D6). 다른 언어로 들어와도 KO 결과를 돌려준다.
// - 본편 8섹션 병렬 + (솔로) 운명의 상대 사진을 같이 만들어 15~25초 걸린다.
// - 10년 타임라인이 만든 해(음력)부터라, 음력 해가 바뀌면 다시 만든다.
// - 명반 단위 전역 캐시(interpretation_cache)는 쓰지 않는다. 같은 명반이라도
//   연애 상태·나이에 따라 장면이 달라져서, 다른 사람 결과가 섞인다.
//   결과는 프로필별로 fortunes에 저장하고 다시 꺼낸다.
// - 결제 전이면 유형 카드와 예고편만 내려준다(toLovePreview).
// ============================================================
export const runtime = "nodejs";
export const maxDuration = 120;

const WUXING_JU_NAMES: Record<number, string> = {
  2: "수이국(水二局)",
  3: "목삼국(木三局)",
  4: "금사국(金四局)",
  5: "토오국(土五局)",
  6: "화육국(火六局)",
};

const LOVE_STATUSES: readonly LoveRelationshipStatus[] = [
  "solo",
  "dating",
  "married",
  "divorced",
  "custom",
];

const toLoveStatus = (
  status: ZiweiInput["relationshipStatus"]
): LoveRelationshipStatus =>
  LOVE_STATUSES.includes(status as LoveRelationshipStatus)
    ? (status as LoveRelationshipStatus)
    : "solo";

/** 한국 시간 기준 올해 */
const currentYearKst = (): number =>
  new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCFullYear();

const respond = (data: LoveFortuneData, isPaid: boolean) =>
  NextResponse.json({
    success: true,
    data: isPaid
      ? { ...data, card: toLoveCard(data.interpretation.sheet) }
      : toLovePreview(data),
    isPaid,
  });

/** 상대 나이대: 손님 나이의 10단위 (20대 미만은 20대) */
const partnerDecade = (age: number): number =>
  Math.max(20, Math.floor(age / 10) * 10);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const parseResult = ZiweiInputSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: "입력값이 유효하지 않습니다.",
          details: parseResult.error.issues,
        },
        { status: 400 }
      );
    }

    const input: ZiweiInput = parseResult.data;
    const profileId =
      typeof body.profileId === "string" ? body.profileId : undefined;
    const relationshipStatus = toLoveStatus(input.relationshipStatus);

    // 로그인·프로필 소유 확인, 결제 여부 판정
    const access = await checkFortuneAccess(profileId, "love", 0);
    if (!access.ok) {
      return NextResponse.json(
        { success: false, error: access.error },
        { status: access.status }
      );
    }
    const { isPaid } = access;

    const existing = profileId ? await getFortune(profileId, "love", 0) : null;
    // 무료 이용권으로 본편을 연 경우 결과에 결제 시각을 남긴다. 공유 링크는 paid_at이
    // 있는 결과만 보여 주므로, 남기지 않으면 공유받은 사람이 "찾을 수 없음"을 본다.
    // (다른 운세는 본편 화면이 payment-status API를 불러 같은 일을 한다)
    const markPaidIfFree = async () => {
      if (!profileId || !isPaid || existing?.paid_at) return;
      await updateFortunePaidAt(profileId, "love", 0);
    };

    // 1. 저장된 결과가 있고 연애 상태가 같으면 그대로 쓴다
    if (existing) {
      const stored = existing?.result as unknown as LoveFortuneData | undefined;
      if (
        stored?.version === 2 &&
        // 장소를 서버에서 정하기 전(2026-11-30 이전)에 만든 결과는 map이 없어 다시 만든다
        stored.interpretation?.map &&
        stored.rawChart &&
        stored.relationshipStatus === relationshipStatus &&
        stored.lunarYear === currentLunarYear(Date.now())
      ) {
        await markPaidIfFree();
        return respond(stored, isPaid);
      }
    }

    // 2. 새로 만든다
    const chart = generateZiweiChart(input);
    const now = Date.now();
    const age = calculateAge(input.birthDate);
    const interpretationPromise = generateLoveInterpretation(
      chart,
      {
        gender: input.gender,
        age,
        relationshipStatus,
        ...(input.relationshipStatusCustom
          ? { relationshipStatusCustom: input.relationshipStatusCustom }
          : {}),
        currentYear: currentYearKst(),
      },
      now,
      // 명반 사실 해석 + 대운 우선 시기 + 생성 뒤 편집 (PR #252)
      { engine: "facts", polish: true }
    );
    // 사진은 솔로만 (연애 중·기혼에게 "운명의 상대" 얼굴을 보여 주지 않는다, v2 §3-A).
    // 상대 성별은 프로필 성별의 반대(D3). 같은 프로필이면 저장한 한 장을 계속 쓴다.
    const solo =
      relationshipStatus !== "dating" && relationshipStatus !== "married";
    const spouse = chart.palaces.find((p) => p.name === "부처궁");
    const spouseStar = spouse
      ? [...spouse.mainStars, ...(spouse.borrowedMainStars ?? [])][0]?.name
      : undefined;
    const look =
      spouseStar && spouseStar in PARTNER_LOOK
        ? PARTNER_LOOK[spouseStar as keyof typeof PARTNER_LOOK].prompt
        : undefined;
    const imagePromise =
      solo && profileId && look
        ? generatePartnerImage(
            {
              gender: input.gender === "male" ? "female" : "male",
              ageDecade: partnerDecade(age),
              look,
            },
            profileId
          )
        : Promise.resolve(null);
    const [interpretation, imageUrl] = await Promise.all([
      interpretationPromise,
      imagePromise,
    ]);
    // 사진 프롬프트는 주성 키워드만 쓴다(사화·홍란 보정은 화면 키워드에만 붙는다).
    // 시트 계산을 기다리지 않고 글과 병렬로 만들기 위해서다.

    const data: LoveFortuneData = {
      version: 2,
      lunarYear: currentLunarYear(now),
      partnerImageUrl: imageUrl,
      language: "ko",
      relationshipStatus,
      chart: {
        wuxingJu: WUXING_JU_NAMES[chart.wuxingJu] ?? `${chart.wuxingJu}국`,
        mingGong: EARTHLY_BRANCHES[chart.mingGong],
        shenGong: EARTHLY_BRANCHES[chart.shenGong],
        sihua: chart.sihua,
      },
      rawChart: chart,
      interpretation,
    };

    if (profileId) {
      const saved = await saveFortune({
        profileId,
        fortuneType: "love",
        year: 0,
        result: data,
      });
      if (!saved) {
        console.error("연애 운세 저장 실패:", { profileId });
      } else {
        await markPaidIfFree();
      }
    }

    return respond(data, isPaid);
  } catch (error) {
    console.error("연애 운세 API 오류:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          "연애 운세를 만드는 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
      },
      { status: 500 }
    );
  }
}
