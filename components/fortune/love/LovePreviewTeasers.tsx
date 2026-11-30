"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import type { LovePreviewResult } from "@/libs/hooks/fortune";

import styles from "./LovePreviewTeasers.module.css";

// ============================================================
// 연애 운세 v2 예고편 티저 (무료). 엔진 값만 쓴다.
// - 솔로: 흐린 운명의 상대 사진 + 첫인상 한 줄 (사진은 32px 사본만 받는다)
// - 연애 중·기혼: 오래 편한 연인 체크리스트 첫 칸
// - 공통: 앞으로 10년 시즌 수 (어느 해인지는 본편)
// ============================================================

const LockIcon = () => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    aria-hidden="true"
  >
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

interface TeaserProps {
  profileId: string;
  result: LovePreviewResult;
}

export const LovePartnerTeaser = ({ profileId, result }: TeaserProps) => {
  const t = useTranslations("fortune.love.v2.teaser");
  const [imageFailed, setImageFailed] = useState(false);
  if (result.frame !== "solo") {
    const who = result.frame === "married" ? "spouse" : "partner";
    return (
      <section className={styles.section}>
        <span className={styles.label}>{t("usLabel")}</span>
        <h2 className={styles.title}>{t(`usTitle.${who}`)}</h2>
        <div className={styles.checkBox}>
          <span className={styles.caption}>{t("usFirst")}</span>
          <div className={styles.checkRow}>
            <span className={styles.check} aria-hidden="true" />
            <span className={styles.checkText}>{result.firstCheck}</span>
          </div>
          <div className={styles.blurRows} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={styles.checkRow}>
                <span className={styles.checkDim} />
                <span className={styles.blurLine} />
              </div>
            ))}
          </div>
          <span className={styles.note}>{t(`usNote.${who}`)}</span>
        </div>
      </section>
    );
  }
  return (
    <section className={styles.section}>
      <span className={styles.label}>{t("partnerLabel")}</span>
      <h2 className={styles.title}>{t("partnerTitle")}</h2>
      <div className={styles.photo}>
        {result.hasPartnerImage && !imageFailed ? (
          // 32px 사본을 키워 흐리게 보여 준다 (원본 URL은 결제 전에 내려가지 않는다)
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/fortune/${profileId}/love-partner-preview`}
            alt={t("photoAlt")}
            className={styles.photoImg}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className={styles.photoEmpty} aria-hidden="true" />
        )}
        <div className={styles.photoLock}>
          <LockIcon />
          <span>{t("photoLock")}</span>
        </div>
        <span className={styles.aiBadge}>{t("aiBadge")}</span>
      </div>
      {result.firstImpression && (
        <dl className={styles.facts}>
          <dt>{t("firstImpression")}</dt>
          <dd>{result.firstImpression}</dd>
          <dt>{t("mood")}</dt>
          <dd className={styles.blurText} aria-hidden="true">
            ●●●●● ●●●●
          </dd>
          <dt>{t("catchphrase")}</dt>
          <dd className={styles.blurText} aria-hidden="true">
            ●●●●● ●●● ●●●●
          </dd>
        </dl>
      )}
    </section>
  );
};

export const LoveSeasonTeaser = ({ result }: { result: LovePreviewResult }) => {
  const t = useTranslations("fortune.love.v2.teaser");
  const mode = result.frame === "solo" ? "solo" : result.frame;
  return (
    <section className={styles.seasonBox}>
      <span className={styles.label}>{t(`seasonLabel.${mode}`)}</span>
      <h2 className={styles.title}>
        {t.rich(`seasonTitle.${mode}`, {
          count: result.seasonCount,
          big: (chunks) => <span className={styles.bigNumber}>{chunks}</span>,
        })}
      </h2>
      <div className={styles.strip} aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={styles.stripCell} />
        ))}
      </div>
      <p className={styles.note}>{t("seasonNote")}</p>
    </section>
  );
};
