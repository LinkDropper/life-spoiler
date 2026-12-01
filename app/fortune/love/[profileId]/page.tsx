"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { HeaderClient } from "@/components/landing";
import { Loading } from "@/components/loading";
import {
  CopyToast,
  ErrorState,
  EventBadge,
  ProfileInfo,
  SectionHeader,
  ShareDrawer,
  ZiweiChartGrid,
} from "@/components/fortune";
import { ReviewDrawer } from "@/components/fortune/ReviewDrawer";
import { FollowUpEntry } from "@/components/fortune/FollowUpEntry";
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
import EventSection from "@/components/landing/EventSection";
import { useLoveFortune } from "@/libs/hooks/fortune";
import { useImageDownload } from "@/libs/hooks/useImageDownload";
import { shareToKakao, shareToKakaoWithImage } from "@/libs/kakao";
import { useUser } from "@/libs/stores/user";

import styles from "./page.module.css";

export default function LoveFortunePage() {
  const router = useRouter();
  const user = useUser();
  const t = useTranslations("fortune.love");
  const tCommon = useTranslations("fortune.common");
  const tPreview = useTranslations("fortune.preview");

  const { isLoading, error, result, profile, profileId } = useLoveFortune(
    "full",
    t("interpretError")
  );

  const [chartExpanded, setChartExpanded] = useState(true);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [showCopyToast, setShowCopyToast] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 유형 카드 이미지 공유 (다른 운세 프로필 카드 공유와 같은 흐름)
  const [isCardShareOpen, setIsCardShareOpen] = useState(false);
  const [showCardImage, setShowCardImage] = useState(false);
  const cardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const {
    ref: cardImageRef,
    download: downloadCardImage,
    toBlob: cardImageToBlob,
    isDownloading,
  } = useImageDownload({ filename: "life_spoiler_love_type", pixelRatio: 2 });

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (cardTimerRef.current) clearTimeout(cardTimerRef.current);
    },
    []
  );

  const shareUrl = useCallback(
    () =>
      `${window.location.origin}/fortune/love/share/${profileId}?ref=${user?.id ?? ""}`,
    [profileId, user]
  );

  const handleCopyLink = useCallback(async () => {
    const url = shareUrl();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    try {
      await navigator.clipboard.writeText(url);
      setShowCopyToast(true);
      toastTimerRef.current = setTimeout(() => setShowCopyToast(false), 2000);
    } catch {
      window.prompt(
        tCommon("copyFallback", { default: "링크를 복사해 주세요" }),
        url
      );
    }
  }, [shareUrl, tCommon]);

  const handleShareKakao = useCallback(() => {
    if (!result || !profile) return;
    shareToKakao({
      title: t("share.kakaoTitle", {
        name: profile.name,
        type: result.card.type.name,
      }),
      description: result.card.type.line,
      name: profile.name,
      webDomain: shareUrl(),
    });
    setIsShareOpen(false);
  }, [result, profile, shareUrl, t]);

  // 숨긴 카드를 그린 뒤 이미지로 만들고, 끝나면 숨기고 창을 닫는다
  const withCardImage = useCallback(async (run: () => Promise<void>) => {
    setShowCardImage(true);
    await new Promise((resolve) => setTimeout(resolve, 100));
    try {
      await run();
    } finally {
      cardTimerRef.current = setTimeout(() => {
        setShowCardImage(false);
        setIsCardShareOpen(false);
      }, 500);
    }
  }, []);

  const handleCardDownload = useCallback(
    () => withCardImage(downloadCardImage),
    [withCardImage, downloadCardImage]
  );

  const handleCardShareKakao = useCallback(
    () =>
      withCardImage(async () => {
        if (!profile) return;
        const blob = await cardImageToBlob();
        if (!blob) return;
        await shareToKakaoWithImage({
          imageBlob: blob,
          name: profile.name,
          webDomain: shareUrl(),
        });
      }),
    [withCardImage, cardImageToBlob, profile, shareUrl]
  );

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
          <LoveTypeCard
            name={profile.name}
            card={result.card}
            onShareClick={() => setIsCardShareOpen(true)}
          />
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
              interactive={true}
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
              onFindFriend={() => setIsShareOpen(true)}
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
              onAskPartner={() => setIsShareOpen(true)}
              onCompatibility={() => router.push("/compatibility")}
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
          />
        </LoveChapter>

        <LoveChapter no={5} label={t("v2.ch5.label")} title={t("v2.ch5.title")}>
          <LovePrescriptionChapter section={sections.love_prescription} />
        </LoveChapter>

        <FollowUpEntry
          profileId={profileId}
          fortuneType="love"
          fortuneName={t("v2.followUpName")}
          examplePrompts={[
            t(`v2.ask.${frame}.0`),
            t(`v2.ask.${frame}.1`),
            t(`v2.ask.${frame}.2`),
          ]}
        />

        <button
          type="button"
          className={styles.friendCta}
          onClick={() => setIsShareOpen(true)}
        >
          <span className={styles.friendCtaText}>
            <span className={styles.friendCtaTitle}>
              {t(frame === "solo" ? "friend.title" : `v2.friend.${frame}`)}
            </span>
            <span className={styles.friendCtaDesc}>{t("friend.desc")}</span>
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

        <LoveTypeDex myTypeNo={result.card.type.no} />

        <p className={styles.disclaimer}>{t("disclaimer")}</p>

        <EventSection isResultPage />
      </main>

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.reviewButton}
          onClick={() => setIsReviewOpen(true)}
        >
          {t("reviewButton")}
        </button>
        <div className={styles.shareButtonWrapper}>
          <EventBadge />
          <button
            type="button"
            className={styles.shareButton}
            onClick={() => setIsShareOpen(true)}
          >
            {t("shareButton")}
          </button>
        </div>
      </footer>

      <ReviewDrawer
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        profileId={profileId}
        fortuneType="love"
      />

      <ShareDrawer
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        onCopyLink={handleCopyLink}
        onShareKakao={handleShareKakao}
        showLine={false}
        showDownloadImage={false}
        showEventBanner={true}
      />

      <ShareDrawer
        isOpen={isCardShareOpen}
        onClose={() => setIsCardShareOpen(false)}
        title={t("card.share")}
        showCopyLink={false}
        showLine={false}
        onShareKakao={handleCardShareKakao}
        onDownloadImage={handleCardDownload}
        isDownloading={isDownloading}
      />

      {showCardImage && (
        <div className={styles.cardImageHolder} aria-hidden="true">
          <div ref={cardImageRef} className={styles.cardImage}>
            <LoveTypeCard name={profile.name} card={result.card} />
          </div>
        </div>
      )}

      {showCopyToast && <CopyToast message={tCommon("copySuccess")} />}
    </div>
  );
}
