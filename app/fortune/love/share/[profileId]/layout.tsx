import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createServerClient } from "@/libs/supabase/client";
import type { LoveFortuneData } from "@/libs/supabase/fortune";
import type { Database, FortuneRow, ProfileRow } from "@/libs/supabase/types";
import { getOpenGraphImage } from "@/libs/utils/og";

type SupabaseDB = SupabaseClient<Database>;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://life-spoiler.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ profileId: string }>;
}): Promise<Metadata> {
  const { profileId } = await params;
  const locale = await getLocale();
  const ogImage = getOpenGraphImage(locale);
  const t = await getTranslations("fortune.love");
  const tMeta = await getTranslations("metadata");

  let profileName = "";
  let typeName = "";
  let typeLine = "";

  try {
    const supabase = createServerClient() as SupabaseDB;
    const { data: profile } = await supabase
      .from("profiles")
      .select("name")
      .eq("id", profileId)
      .single<Pick<ProfileRow, "name">>();
    if (profile) profileName = profile.name;

    // 결제된 결과만 공유 페이지에 보이므로 메타데이터도 결제된 결과에서만 꺼낸다
    const { data: fortune } = await supabase
      .from("fortunes")
      .select("result, paid_at")
      .eq("profile_id", profileId)
      .eq("fortune_type", "love")
      .single<Pick<FortuneRow, "result" | "paid_at">>();
    if (fortune?.paid_at && fortune.result) {
      const data = fortune.result as unknown as LoveFortuneData;
      typeName = data.interpretation?.sheet?.type?.name ?? "";
      typeLine = data.interpretation?.sheet?.type?.line ?? "";
    }
  } catch {
    // 기본 메타데이터로 대체
  }

  const ogTitle =
    profileName && typeName
      ? t("share.ogTitleWithType", { name: profileName, type: typeName })
      : profileName
        ? t("share.ogTitle", { name: profileName })
        : tMeta("title");
  const ogDescription = typeLine
    ? t("share.ogDescriptionWithLine", { line: typeLine })
    : t("share.ogDescription");
  const pageUrl = `${SITE_URL}/fortune/love/share/${profileId}`;

  return {
    title: ogTitle,
    description: ogDescription,
    openGraph: {
      type: "website",
      locale: locale === "ko" ? "ko_KR" : locale === "ja" ? "ja_JP" : "en_US",
      url: pageUrl,
      siteName: "인생스포",
      title: ogTitle,
      description: ogDescription,
      images: [{ url: ogImage, width: 1200, height: 600, alt: ogTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [ogImage],
    },
  };
}

export default function LoveShareLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
