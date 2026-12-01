"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import type { LoveCardData, LoveTypeMatchCard } from "@/libs/fortune/love-card";

import styles from "./LoveTypeCard.module.css";

interface LoveTypeCardProps {
  name: string;
  card: LoveCardData;
  /** 있으면 카드 오른쪽 위에 이미지 공유 버튼을 둔다 (다른 운세 프로필 카드와 같은 자리) */
  onShareClick?: () => void;
}

interface MatchTileProps {
  label: string;
  match: LoveTypeMatchCard;
  accent?: boolean;
}

const MatchTile = ({ label, match, accent }: MatchTileProps) => (
  <div
    className={accent ? `${styles.match} ${styles.matchGood}` : styles.match}
  >
    <span className={accent ? styles.matchLabelGood : styles.matchLabel}>
      {label}
    </span>
    <Image
      src={`/images/love/types/${match.type.image}.png`}
      alt=""
      width={88}
      height={88}
      className={styles.matchArt}
    />
    <span className={styles.matchName}>{match.type.name}</span>
    <span className={styles.matchWhy}>{match.why}</span>
  </div>
);

const ShareIcon = () => (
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
      d="M11.4697 2.46967C11.7626 2.17678 12.2374 2.17678 12.5303 2.46967L15.5303 5.46967C15.8232 5.76256 15.8232 6.23744 15.5303 6.53033C15.2374 6.82322 14.7626 6.82322 14.4697 6.53033L12.75 4.81066V14C12.75 14.4142 12.4142 14.75 12 14.75C11.5858 14.75 11.25 14.4142 11.25 14V4.81066L9.53033 6.53033C9.23744 6.82322 8.76256 6.82322 8.46967 6.53033C8.17678 6.23744 8.17678 5.76256 8.46967 5.46967L11.4697 2.46967ZM5.05546 9.05546C5.57118 8.53973 6.27065 8.25 7 8.25H8C8.41421 8.25 8.75 8.58579 8.75 9C8.75 9.41421 8.41421 9.75 8 9.75H7C6.66848 9.75 6.35054 9.8817 6.11612 10.1161C5.8817 10.3505 5.75 10.6685 5.75 11V19C5.75 19.3315 5.8817 19.6495 6.11612 19.8839C6.35054 20.1183 6.66848 20.25 7 20.25H17C17.3315 20.25 17.6495 20.1183 17.8839 19.8839C18.1183 19.6495 18.25 19.3315 18.25 19V11C18.25 10.6685 18.1183 10.3505 17.8839 10.1161C17.6495 9.8817 17.3315 9.75 17 9.75H16C15.5858 9.75 15.25 9.41421 15.25 9C15.25 8.58579 15.5858 8.25 16 8.25H17C17.7293 8.25 18.4288 8.53973 18.9445 9.05546C19.4603 9.57118 19.75 10.2707 19.75 11V19C19.75 19.7293 19.4603 20.4288 18.9445 20.9445C18.4288 21.4603 17.7293 21.75 17 21.75H7C6.27065 21.75 5.57118 21.4603 5.05546 20.9445C4.53973 20.4288 4.25 19.7293 4.25 19V11C4.25 10.2707 4.53973 9.57118 5.05546 9.05546Z"
      fill="white"
      fillOpacity="0.7"
    />
  </svg>
);

/**
 * 연애 유형 카드. 예고편·본편·공유 페이지가 같은 카드를 쓴다.
 * 다른 운세 프로필 카드처럼 어두운 바탕에 회색 테두리, 분홍은 유형명에만 쓴다.
 */
export const LoveTypeCard = ({
  name,
  card,
  onShareClick,
}: LoveTypeCardProps) => {
  const t = useTranslations("fortune.love.card");
  const { type } = card;

  return (
    <article className={styles.card} aria-label={t("label", { name })}>
      <div className={styles.top}>
        <span className={styles.topLabel}>{t("label", { name })}</span>
        <span className={styles.topRight}>
          <span className={styles.topNo}>
            {t("no", { no: String(type.no).padStart(2, "0") })}
          </span>
          {onShareClick && (
            <button
              type="button"
              className={styles.shareButton}
              onClick={onShareClick}
              aria-label={t("share")}
            >
              <ShareIcon />
            </button>
          )}
        </span>
      </div>

      <div className={styles.hero}>
        <Image
          src={`/images/love/types/${type.image}.png`}
          alt=""
          width={168}
          height={168}
          className={styles.art}
          priority
        />
        <h2 className={styles.typeName}>{type.name}</h2>
        <p className={styles.typeLine}>{type.line}</p>
        <div className={styles.tags}>
          {type.tags.map((tag) => (
            <span key={tag} className={styles.tag}>
              #{tag}
            </span>
          ))}
        </div>
      </div>

      {card.checklist.length > 0 && (
        <>
          <div className={styles.divider} />
          <div className={styles.block}>
            <span className={styles.blockTitle}>{t("checklistTitle")}</span>
            <ul className={styles.checklist}>
              {card.checklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </>
      )}

      {card.good && card.bad && (
        <div className={styles.matches}>
          <MatchTile label={t("good")} match={card.good} accent />
          <MatchTile label={t("bad")} match={card.bad} />
        </div>
      )}

      <div className={styles.footer}>
        <span>{t("footer")}</span>
        <span>life-spoiler.com</span>
      </div>
    </article>
  );
};
