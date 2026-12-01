"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { HeaderClient } from "@/components/landing";
import { Loading } from "@/components/loading";
import {
  ErrorState,
  ProfileInfo,
  SectionHeader,
  ZiweiChartGrid,
} from "@/components/fortune";
import {
  LoveChapter,
  LoveMeChapter,
  LovePartnerChapter,
  LovePrescriptionChapter,
  LoveTypeCard,
  LoveTypeDex,
  LoveUsChapter,
  LoveWhenChapter,
  LoveWhereChapter,
} from "@/components/fortune/love";
import { useLoveShare } from "@/libs/hooks/fortune";
import { useReferral } from "@/libs/hooks/useReferral";

import styles from "./page.module.css";

/**
 * 연애 운세 공유 페이지. 인생 운세 공유 페이지처럼 본편 내용을 그대로 보여 주고,
 * 공유 아이콘·후기 버튼 없이 "내 연애 운세도 확인해 보기" 버튼 하나만 둔다.
 * 본편 페이지 CSS를 빌려 쓰지 않는다(공유 페이지가 깨진 적이 있다, #205 → #206).
 */
export default function LoveSharePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { saveReferrer } = useReferral();
  const t = useTranslations("fortune.love");
  const tCommon = useTranslations("fortune.common");
  const tPreview = useTranslations("fortune.preview");

  useEffect(() => {
    const ref = searchParams.get("ref");
    if (ref) saveReferrer(ref);
  }, [searchParams, saveReferrer]);

  const { isLoading, error, result, profile, handleCheckMyFortune } =
    useLoveShare(
      tCommon("fortuneNotFound", { default: "운세 데이터를 찾을 수 없습니다." })
    );
  const [chartExpanded, setChartExpanded] = useState(true);

  if (isLoading) return <Loading />;

  if (error || !result || !profile) {
    return (
      <div className={styles.page}>
        <HeaderClient />
        <main className={styles.main}>
          <ErrorState
            message={error ?? t("interpretError")}
            buttonText={tCommon("backToHome")}
            onButtonClick={() => router.push("/")}
          />
        </main>
      </div>
    );
  }

  const { sheet, frame, sections } = result.interpretation;

  return (
    <div className={styles.page}>
      <HeaderClient />

      <main className={styles.main}>
        <ProfileInfo
          name={profile.name}
          fortuneType="love"
          birthDate={profile.birth_date}
          birthTime={profile.birth_time}
          birthTimeUnknown={profile.birth_time_unknown}
          calendarType={profile.calendar_type}
          gender={profile.gender}
        />

        <div className={styles.cardWrap}>
          <LoveTypeCard name={profile.name} card={result.card} />
          <p className={styles.rarity}>
            {t("v2.rarity", { percent: Math.round(sheet.rarity) })}
          </p>
        </div>

        <SectionHeader
          title={tPreview("chartTitle")}
          expanded={chartExpanded}
          onToggle={() => setChartExpanded((v) => !v)}
        />
        {chartExpanded && (
          <section className={styles.chartSection}>
            <ZiweiChartGrid
              chart={result.rawChart}
              profileName={profile.name}
              wuxingJu={result.chart.wuxingJu}
              interactive={false}
            />
          </section>
        )}

        {frame === "solo" ? (
          <LoveChapter
            no={1}
            label={t("v2.ch1.solo.label")}
            title={t("v2.ch1.solo.title")}
          >
            <LovePartnerChapter
              name={profile.name}
              sheet={sheet}
              section={sections.love_partner}
              imageUrl={result.partnerImageUrl}
              onFindFriend={handleCheckMyFortune}
            />
          </LoveChapter>
        ) : (
          <LoveChapter
            no={1}
            label={t("v2.ch1.together.label")}
            title={t("v2.ch1.together.title")}
          >
            <LoveUsChapter
              sheet={sheet}
              frame={frame}
              section={sections.love_us}
              onAskPartner={handleCheckMyFortune}
              onCompatibility={handleCheckMyFortune}
            />
          </LoveChapter>
        )}
        <LoveChapter
          no={2}
          label={t("v2.ch2.label")}
          title={t(frame === "solo" ? "v2.ch2.solo" : "v2.ch2.together")}
        >
          <LoveWhenChapter
            sheet={sheet}
            frame={frame}
            section={sections.love_seasons}
          />
        </LoveChapter>
        <LoveChapter
          no={3}
          label={t("v2.ch3.label")}
          title={t(frame === "solo" ? "v2.ch3.solo" : "v2.ch3.together")}
        >
          <LoveWhereChapter
            sheet={sheet}
            frame={frame}
            section={sections.love_places}
            map={result.interpretation.map}
          />
        </LoveChapter>
        <LoveChapter no={4} label={t("v2.ch4.label")} title={t("v2.ch4.title")}>
          <LoveMeChapter
            name={profile.name}
            sheet={sheet}
            frame={frame}
            sections={sections}
            onSendManual={handleCheckMyFortune}
          />
        </LoveChapter>
        <LoveChapter no={5} label={t("v2.ch5.label")} title={t("v2.ch5.title")}>
          <LovePrescriptionChapter section={sections.love_prescription} />
        </LoveChapter>

        <button
          type="button"
          className={styles.friendCta}
          onClick={handleCheckMyFortune}
        >
          <span className={styles.friendCtaText}>
            <span className={styles.friendCtaTitle}>
              {t("friend.shareTitle")}
            </span>
            <span className={styles.friendCtaDesc}>
              {t("friend.shareDesc", { name: profile.name })}
            </span>
          </span>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M9 6l6 6-6 6"
              stroke="#ffccd9"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <LoveTypeDex
          myTypeNo={result.card.type.no}
          mineLabel={t("dex.owner", { name: profile.name })}
        />

        <p className={styles.disclaimer}>{t("disclaimer")}</p>
      </main>

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.paymentButton}
          onClick={handleCheckMyFortune}
        >
          {t("share.cta")}
        </button>
      </footer>
    </div>
  );
}
