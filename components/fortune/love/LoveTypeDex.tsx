"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { LOVE_TYPES } from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-deep-facts";

import { SectionHeader } from "../common";

import styles from "./LoveExtras.module.css";

const ALL_TYPES = Object.values(LOVE_TYPES).sort((a, b) => a.no - b.no);

/** 연애 유형 14종 도감. 내 유형 칸만 분홍 테두리로 표시한다 */
interface LoveTypeDexProps {
  myTypeNo: number;
  /** 표시한 칸 라벨. 공유 페이지에서는 "○○님" */
  mineLabel?: string;
}

export const LoveTypeDex = ({ myTypeNo, mineLabel }: LoveTypeDexProps) => {
  const t = useTranslations("fortune.love.dex");
  const [expanded, setExpanded] = useState(true);

  return (
    <>
      <SectionHeader
        title={t("title")}
        expanded={expanded}
        onToggle={() => setExpanded((v) => !v)}
      />
      {expanded && (
        <section className={styles.dex}>
          <p className={styles.lockedDesc}>{t("desc")}</p>
          <ul className={styles.dexGrid}>
            {ALL_TYPES.map((type) => {
              const mine = type.no === myTypeNo;
              return (
                <li
                  key={type.no}
                  className={mine ? styles.dexItemMine : styles.dexItem}
                  aria-current={mine ? "true" : undefined}
                >
                  <span className={styles.dexNo}>
                    No.{String(type.no).padStart(2, "0")}
                  </span>
                  {mine && (
                    <span className={styles.dexMine}>
                      {mineLabel ?? t("mine")}
                    </span>
                  )}
                  <Image
                    src={`/images/love/types/${type.image}.png`}
                    alt=""
                    width={96}
                    height={96}
                    className={styles.dexArt}
                  />
                  <span className={styles.dexName}>{type.name}</span>
                  <span className={styles.dexLine}>{type.line}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
};
