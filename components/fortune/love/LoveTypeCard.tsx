"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import type { LoveCardData, LoveTypeMatchCard } from "@/libs/fortune/love-card";

import styles from "./LoveTypeCard.module.css";

interface LoveTypeCardProps {
  name: string;
  card: LoveCardData;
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

/**
 * 연애 유형 카드. 예고편·본편·공유 페이지가 같은 카드를 쓴다.
 * 다른 운세 프로필 카드처럼 어두운 바탕에 회색 테두리, 분홍은 유형명에만 쓴다.
 */
export const LoveTypeCard = ({ name, card }: LoveTypeCardProps) => {
  const t = useTranslations("fortune.love.card");
  const { type } = card;

  return (
    <article className={styles.card} aria-label={t("label", { name })}>
      <div className={styles.top}>
        <span className={styles.topLabel}>{t("label", { name })}</span>
        <span className={styles.topNo}>
          {t("no", { no: String(type.no).padStart(2, "0") })}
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
