"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
  LoveLockedList,
  LovePartnerTeaser,
  LoveSeasonTeaser,
  LoveTypeCard,
} from "@/components/fortune/love";
import { useLoveFortune } from "@/libs/hooks/fortune";
import {
  toEventPriceText,
  useFirstPaymentEligibility,
} from "@/libs/hooks/payment";

import styles from "./page.module.css";

export default function LovePreviewPage() {
  const router = useRouter();
  const t = useTranslations("fortune.love");
  const tCommon = useTranslations("fortune.common");
  const tPreview = useTranslations("fortune.preview");

  const { isLoading, error, result, profile, profileId } = useLoveFortune(
    "preview",
    t("interpretError")
  );
  const [chartExpanded, setChartExpanded] = useState(true);
  const firstPaymentEligible = useFirstPaymentEligibility(profile?.id, "love");

  if (isLoading) return <Loading />;

  if (error || !result || !profile) {
    return (
      <div className={styles.page}>
        <HeaderClient />
        <main className={styles.main}>
          <ErrorState
            message={error ?? t("interpretError")}
            buttonText={tCommon("backToHome")}
            onButtonClick={() => router.push("/home")}
          />
        </main>
      </div>
    );
  }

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

        <div className={styles.cardWrap}>
          <LoveTypeCard name={profile.name} card={result.card} />
          <p className={styles.rarity}>
            {t("v2.rarity", { percent: Math.round(result.rarity) })}
          </p>
        </div>

        <LovePartnerTeaser profileId={profileId} result={result} />
        <LoveSeasonTeaser result={result} />

        <LoveLockedList name={profile.name} frame={result.frame} />

        <p className={styles.disclaimer}>{t("disclaimer")}</p>
      </main>

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.backButton}
          onClick={() => router.push("/home")}
          aria-label={tCommon("back")}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M15.5303 5.46967C15.8232 5.76256 15.8232 6.23744 15.5303 6.53033L10.0607 12L15.5303 17.4697C15.8232 17.7626 15.8232 18.2374 15.5303 18.5303C15.2374 18.8232 14.7626 18.8232 14.4697 18.5303L8.46967 12.5303C8.17678 12.2374 8.17678 11.7626 8.46967 11.4697L14.4697 5.46967C14.7626 5.17678 15.2374 5.17678 15.5303 5.46967Z"
              fill="#18181B"
            />
          </svg>
        </button>
        <button
          type="button"
          className={styles.paymentButton}
          onClick={() => router.push(`/payment/love/${profileId}`)}
        >
          {firstPaymentEligible
            ? toEventPriceText(t("ctaButton"))
            : t("ctaButton")}
        </button>
      </footer>
    </div>
  );
}
